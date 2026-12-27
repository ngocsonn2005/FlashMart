import http from 'k6/http';
import crypto from 'k6/crypto';
import { check } from 'k6';
import { Counter } from 'k6/metrics';

/**
 * FlashMart — Concurrent Duplicate Payment Webhook Idempotency Test (k6)
 *
 * Fires 20 simultaneous valid HMAC-SHA256 signed webhooks with the EXACT same
 * `providerTransactionId` for a single pending order.
 *
 * Guarantees verified:
 *   1. All 20 concurrent requests return 200 OK (0 errors, 0 5xx).
 *   2. Exactly 1 request processes the payment (`processed: true`); all others are safe no-ops.
 *   3. SKU stock is deducted ONCE (never double-deducted).
 */

const BASE_URL = __ENV.BASE_URL || 'http://localhost:5080';
const CUSTOMER_EMAIL = __ENV.CUSTOMER_EMAIL || 'customer@flashmart.dev';
const CUSTOMER_PASSWORD = __ENV.CUSTOMER_PASSWORD || 'Customer@123456';
const WEBHOOK_SECRET =
  __ENV.PAYMENT_WEBHOOK_SECRET || 'FlashMart_Dev_Webhook_Hmac_Secret_2026!';
const CONCURRENCY = Number(__ENV.VUS || 20);

const processedCount = new Counter('webhook_processed_true');
const alreadyProcessedCount = new Counter('webhook_already_processed');
const serverErrors5xx = new Counter('webhook_server_errors_5xx');

export const options = {
  scenarios: {
    duplicate_webhooks: {
      executor: 'per-vu-iterations',
      vus: CONCURRENCY,
      iterations: 1,
      maxDuration: '30s',
    },
  },
  thresholds: {
    webhook_processed_true: ['count==1'],
    webhook_server_errors_5xx: ['count==0'],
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
  const initialStock = sku.stockQuantity;
  const orderQty = 2;

  const orderIdemKey = `k6-wh-order-${Date.now()}`;
  const orderRes = http.post(
    `${BASE_URL}/api/v1/orders`,
    JSON.stringify({
      items: [{ skuId: sku.id, quantity: orderQty }],
      shippingAddress: {
        recipientName: 'K6 Webhook Tester',
        phone: '0909123456',
        street: '100 Nguyen Hue',
        ward: 'Ben Nghe',
        district: 'District 1',
        city: 'Ho Chi Minh City',
      },
    }),
    { headers: authHeaders(token, { 'Idempotency-Key': orderIdemKey }) }
  );
  check(orderRes, { 'setup: create order 201': (r) => r.status === 201 });
  const order = orderRes.json();

  const intentRes = http.post(
    `${BASE_URL}/api/v1/orders/${order.id}/payments/intent`,
    JSON.stringify({ provider: 'mock_pay' }),
    { headers: authHeaders(token, { 'Idempotency-Key': `k6-intent-${order.id}` }) }
  );
  check(intentRes, { 'setup: create payment intent 200': (r) => r.status === 200 });
  const intent = intentRes.json();

  const rawBody = JSON.stringify({
    provider: 'mock_pay',
    providerTransactionId: intent.suggestedProviderTransactionId,
    orderId: order.id,
    paymentId: intent.paymentId,
    eventStatus: 'succeeded',
    amount: order.totalAmount,
    currency: order.currency,
  });

  const signatureHex = crypto.hmac('sha256', WEBHOOK_SECRET, rawBody, 'hex');

  return {
    token,
    orderId: order.id,
    skuId: sku.id,
    initialStock,
    orderQty,
    rawBody,
    signatureHeader: `sha256=${signatureHex}`,
  };
}

export default function (data) {
  const res = http.post(`${BASE_URL}/api/v1/payments/webhook`, data.rawBody, {
    headers: {
      'Content-Type': 'application/json',
      'X-Signature': data.signatureHeader,
    },
    tags: { endpoint: 'payment_webhook' },
  });

  if (res.status >= 500) {
    serverErrors5xx.add(1);
  } else if (res.status === 200) {
    const body = res.json();
    if (body.processed === true) {
      processedCount.add(1);
    } else if (body.alreadyProcessed === true) {
      alreadyProcessedCount.add(1);
    }
  }

  check(res, {
    'webhook returns 200 OK': (r) => r.status === 200,
    'webhook has valid idempotent response': (r) => {
      const b = r.json();
      return b.processed === true || b.alreadyProcessed === true;
    },
  });
}

export function teardown(data) {
  const orderRes = http.get(`${BASE_URL}/api/v1/orders/${data.orderId}`, {
    headers: authHeaders(data.token),
  });
  const prodRes = http.get(`${BASE_URL}/api/v1/products/keychron-q1-pro`);
  const skuAfter = (prodRes.json('skus') || []).find((s) => s.id === data.skuId);
  const expectedStock = data.initialStock - data.orderQty;

  console.log(
    `[TEARDOWN] OrderStatus=${orderRes.json('status')} | StockBefore=${data.initialStock} | StockAfter=${skuAfter?.stockQuantity} | Expected=${expectedStock}`
  );

  if (!skuAfter || skuAfter.stockQuantity !== expectedStock) {
    throw new Error(
      `Double stock deduction detected! Expected ${expectedStock}, got ${skuAfter?.stockQuantity}`
    );
  }
}
