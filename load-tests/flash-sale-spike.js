import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';

/**
 * FlashMart — High-Concurrency Flash Sale Spike Load Test (k6)
 *
 * Spawns N virtual users (default: 150 VUs) simultaneously racing for SALE_STOCK (default: 20)
 * Flash Sale slots via Redis Lua atomic reservation + RabbitMQ async order materialization.
 *
 * Guarantees verified:
 *   1. Accepted (202) count <= SALE_STOCK (zero overselling).
 *   2. Zero 5xx server errors under burst concurrency.
 *   3. Fast p95 latency on hot reservation path (Redis Lua, zero synchronous DB writes).
 */

const BASE_URL = __ENV.BASE_URL || 'http://localhost:5080';
const ADMIN_EMAIL = __ENV.ADMIN_EMAIL || 'admin@flashmart.dev';
const ADMIN_PASSWORD = __ENV.ADMIN_PASSWORD || 'Admin@123456';
const VUS = Number(__ENV.VUS || 150);
const SALE_STOCK = Number(__ENV.SALE_STOCK || 20);
const PER_USER_LIMIT = Number(__ENV.PER_USER_LIMIT || 1);

const accepted202 = new Counter('flash_accepted_202');
const soldOut409 = new Counter('flash_sold_out_409');
const serverErrors5xx = new Counter('flash_server_errors_5xx');

export const options = {
  scenarios: {
    flash_sale_spike: {
      executor: 'per-vu-iterations',
      vus: VUS,
      iterations: 1,
      maxDuration: '60s',
    },
  },
  thresholds: {
    flash_accepted_202: [`count<=${SALE_STOCK}`],
    flash_server_errors_5xx: ['count==0'],
    http_req_duration: ['p(95)<500'],
  },
};

function jsonHeaders(token, extra = {}) {
  const headers = { 'Content-Type': 'application/json', ...extra };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export function setup() {
  // 1. Admin login
  const adminLogin = http.post(
    `${BASE_URL}/api/v1/auth/login`,
    JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
    { headers: jsonHeaders() }
  );
  check(adminLogin, { 'setup: admin login 200': (r) => r.status === 200 });
  const adminToken = adminLogin.json('accessToken');

  // 2. Pick a seeded SKU with plenty of inventory
  const prodRes = http.get(`${BASE_URL}/api/v1/products/sony-wh-1000xm5`);
  check(prodRes, { 'setup: fetch target product 200': (r) => r.status === 200 });
  const sku = prodRes.json('skus')[0];

  // Ensure SKU has enough stock for the test run
  const targetStock = Math.max(sku.stockQuantity, SALE_STOCK + 50);
  if (sku.availableQuantity < SALE_STOCK) {
    http.put(
      `${BASE_URL}/api/v1/admin/skus/${sku.id}`,
      JSON.stringify({ stockQuantity: targetStock }),
      { headers: jsonHeaders(adminToken) }
    );
  }

  // 3. Create Flash Sale campaign
  const now = Date.now();
  const startsAt = new Date(now - 60_000).toISOString();
  const endsAt = new Date(now + 2 * 60 * 60_000).toISOString();

  const createFs = http.post(
    `${BASE_URL}/api/v1/admin/flash-sales`,
    JSON.stringify({
      name: `k6 Spike Test (${VUS} VU -> ${SALE_STOCK} slots) ${now}`,
      description: 'Automated k6 concurrency verification campaign',
      startsAt,
      endsAt,
      items: [
        {
          skuId: sku.id,
          flashPrice: 3990000,
          saleStock: SALE_STOCK,
          perUserLimit: PER_USER_LIMIT,
        },
      ],
    }),
    { headers: jsonHeaders(adminToken) }
  );
  check(createFs, { 'setup: create flash sale 201': (r) => r.status === 201 });

  const flashSaleId = createFs.json('id');
  const flashSaleItemId = createFs.json('items')[0].id;

  // 4. Warmup Redis
  const warmup = http.post(
    `${BASE_URL}/api/v1/admin/flash-sales/${flashSaleId}/warmup`,
    JSON.stringify({ activateNow: true }),
    { headers: jsonHeaders(adminToken) }
  );
  check(warmup, { 'setup: warmup Redis 200': (r) => r.status === 200 });

  // 5. Provision distinct customer JWTs so every VU is an independent shopper
  const runTag = `${now}`;
  const tokens = [];
  for (let i = 1; i <= VUS; i++) {
    const reg = http.post(
      `${BASE_URL}/api/v1/auth/register`,
      JSON.stringify({
        email: `k6_spike_${runTag}_${i}@flashmart.dev`,
        password: 'Password@123',
        fullName: `K6 Shopper ${i}`,
      }),
      { headers: jsonHeaders() }
    );
    if (reg.status === 201) {
      tokens.push(reg.json('accessToken'));
    }
  }

  if (tokens.length < VUS) {
    throw new Error(`Expected ${VUS} shopper tokens, got ${tokens.length}`);
  }

  return { flashSaleId, flashSaleItemId, tokens, runTag };
}

export default function (data) {
  const vuIndex = __VU - 1;
  const token = data.tokens[vuIndex];
  const idemKey = `k6-fs-${data.runTag}-vu${__VU}`;

  const payload = JSON.stringify({
    quantity: 1,
    idempotencyKey: idemKey,
    shippingAddress: {
      recipientName: `K6 Shopper ${__VU}`,
      phone: '0909123456',
      street: '123 Le Loi',
      ward: 'Ben Thanh',
      district: 'District 1',
      city: 'Ho Chi Minh City',
    },
  });

  const res = http.post(
    `${BASE_URL}/api/v1/flash-sales/${data.flashSaleId}/items/${data.flashSaleItemId}/reserve`,
    payload,
    {
      headers: jsonHeaders(token, { 'Idempotency-Key': idemKey }),
      tags: { endpoint: 'flash_sale_reserve' },
    }
  );

  if (res.status === 202) {
    accepted202.add(1);
  } else if (res.status === 409) {
    soldOut409.add(1);
  } else if (res.status >= 500) {
    serverErrors5xx.add(1);
  }

  check(res, {
    'status is 202 Accepted or 409 Conflict': (r) => r.status === 202 || r.status === 409,
    'no 5xx server error': (r) => r.status < 500,
  });
}

export function teardown(data) {
  // Allow RabbitMQ consumers a brief window to flush, then verify remainingStock == 0
  sleep(2);
  const active = http.get(`${BASE_URL}/api/v1/flash-sales/active`);
  if (active.status === 200) {
    const campaigns = active.json('flashSales') || [];
    const target = campaigns.find((c) => c.id === data.flashSaleId);
    if (target && target.items && target.items[0]) {
      const item = target.items[0];
      console.log(
        `[TEARDOWN] FlashSale=${data.flashSaleId} | saleStock=${item.saleStock} | soldCount=${item.soldCount} | redisRemaining=${item.remainingStock}`
      );
    }
  }
}
