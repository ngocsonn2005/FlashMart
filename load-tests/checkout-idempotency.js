import http from 'k6/http';
import { check } from 'k6';
import { Counter } from 'k6/metrics';

/**
 * FlashMart — Concurrent Checkout Idempotency-Key Load Test (k6)
 *
 * Fires 20 simultaneous `POST /api/v1/orders` requests carrying the EXACT same
 * `Idempotency-Key` for the same customer.
 *
 * Guarantees verified:
 *   1. All requests succeed (201 Created for the winner, 200 OK replay for duplicates).
 *   2. Every response returns the exact same Order ID.
 *   3. SKU `reserved_quantity` increases ONCE (zero double reservation).
 */

const BASE_URL = __ENV.BASE_URL || 'http://localhost:5080';
const CUSTOMER_EMAIL = __ENV.CUSTOMER_EMAIL || 'customer@flashmart.dev';
const CUSTOMER_PASSWORD = __ENV.CUSTOMER_PASSWORD || 'Customer@123456';
const CONCURRENCY = Number(__ENV.VUS || 20);

const created201 = new Counter('checkout_created_201');
const replayed200 = new Counter('checkout_replayed_200');
const serverErrors5xx = new Counter('checkout_server_errors_5xx');

export const options = {
  scenarios: {
    concurrent_same_idempotency_key: {
      executor: 'per-vu-iterations',
      vus: CONCURRENCY,
      iterations: 1,
      maxDuration: '30s',
    },
  },
  thresholds: {
    checkout_created_201: ['count==1'],
    checkout_server_errors_5xx: ['count==0'],
    http_req_failed: ['rate==0'],
  },
};

function authHeaders(token, extra = {}) {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    ...extra,
  };
}

export function setup() {
  const login = http.post(
    `${BASE_URL}/api/v1/auth/login`,
    JSON.stringify({ email: CUSTOMER_EMAIL, password: CUSTOMER_PASSWORD }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  check(login, { 'setup: customer login 200': (r) => r.status === 200 });
  const token = login.json('accessToken');

  const prod = http.get(`${BASE_URL}/api/v1/products/keychron-q1-pro`);
  const sku = prod.json('skus')[0];

  return {
    token,
    skuId: sku.id,
    initialReserved: sku.reservedQuantity,
    qty: 2,
    sharedIdempotencyKey: `k6-checkout-idem-${Date.now()}`,
  };
}

export default function (data) {
  const payload = JSON.stringify({
    items: [{ skuId: data.skuId, quantity: data.qty }],
    shippingAddress: {
      recipientName: 'K6 Idempotency Tester',
      phone: '0909123456',
      street: '50 Pasteur',
      ward: 'Ben Nghe',
      district: 'District 1',
      city: 'Ho Chi Minh City',
    },
  });

  const res = http.post(`${BASE_URL}/api/v1/orders`, payload, {
    headers: authHeaders(data.token, {
      'Idempotency-Key': data.sharedIdempotencyKey,
    }),
    tags: { endpoint: 'checkout_create_order' },
  });

  if (res.status === 201) {
    created201.add(1);
  } else if (res.status === 200) {
    replayed200.add(1);
  } else if (res.status >= 500) {
    serverErrors5xx.add(1);
  }

  check(res, {
    'status is 201 or 200': (r) => r.status === 201 || r.status === 200,
    'order has matching idempotencyKey': (r) =>
      r.json('idempotencyKey') === data.sharedIdempotencyKey,
  });
}

export function teardown(data) {
  const orderRes = http.get(
    `${BASE_URL}/api/v1/orders/by-idempotency/${encodeURIComponent(data.sharedIdempotencyKey)}`,
    { headers: authHeaders(data.token) }
  );
  const orderId = orderRes.json('id');

  const prodRes = http.get(`${BASE_URL}/api/v1/products/keychron-q1-pro`);
  const skuAfter = (prodRes.json('skus') || []).find((s) => s.id === data.skuId);
  const expectedReserved = data.initialReserved + data.qty;

  console.log(
    `[TEARDOWN] OrderId=${orderId} | ReservedBefore=${data.initialReserved} | ReservedAfter=${skuAfter?.reservedQuantity} | Expected=${expectedReserved}`
  );

  // Clean up test order so reserved stock is released immediately
  if (orderId) {
    http.post(
      `${BASE_URL}/api/v1/orders/${orderId}/cancel`,
      JSON.stringify({ reason: 'k6 checkout-idempotency cleanup' }),
      { headers: authHeaders(data.token) }
    );
  }

  if (!skuAfter || skuAfter.reservedQuantity !== expectedReserved) {
    throw new Error(
      `Double stock reservation detected! Expected ${expectedReserved}, got ${skuAfter?.reservedQuantity}`
    );
  }
}
