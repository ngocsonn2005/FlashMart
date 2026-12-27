# FlashMart Load & Concurrency Tests (`k6`)

This folder contains reproducible load and concurrency test suites verifying FlashMart's core production invariants:

| Script | Scenario | Invariants Verified |
|---|---|---|
| `flash-sale-spike.js` | 150 VUs simultaneously racing for 20 Flash Sale slots | `202 Accepted <= sale_stock`, `0` 5xx errors, `p95 < 500ms`, zero overselling |
| `webhook-duplicate.js` | 20 concurrent HMAC-SHA256 webhooks with identical `providerTransactionId` | All `200 OK`, exactly `1` `processed: true`, single stock deduction |
| `checkout-idempotency.js` | 20 concurrent `POST /api/v1/orders` with identical `Idempotency-Key` | Exactly `1` `201 Created`, `19` `200 OK` replays, single reservation |

## Prerequisites

Ensure the API and infrastructure (`postgres:5434`, `redis:6380`, `rabbitmq:5672`) are running on `http://localhost:5080`.

## Running with Local `k6`

```bash
# 1. Flash Sale Spike (default: 150 VUs -> 20 slots)
k6 run load-tests/flash-sale-spike.js

# Custom VU / slot count
k6 run -e VUS=200 -e SALE_STOCK=20 load-tests/flash-sale-spike.js

# 2. Duplicate HMAC Webhook Concurrency
k6 run -e PAYMENT_WEBHOOK_SECRET=FlashMart_Dev_Webhook_Hmac_Secret_2026! load-tests/webhook-duplicate.js

# 3. Checkout Idempotency-Key Race
k6 run load-tests/checkout-idempotency.js
```

## Running via Docker (No Local `k6` Installation Needed)

On Windows / macOS Docker Desktop, point `BASE_URL` to `http://host.docker.internal:5080`:

```powershell
docker run --rm -i -e BASE_URL=http://host.docker.internal:5080 -e VUS=150 -e SALE_STOCK=20 grafana/k6 run - < load-tests/flash-sale-spike.js
docker run --rm -i -e BASE_URL=http://host.docker.internal:5080 -e PAYMENT_WEBHOOK_SECRET=FlashMart_Dev_Webhook_Hmac_Secret_2026! grafana/k6 run - < load-tests/webhook-duplicate.js
docker run --rm -i -e BASE_URL=http://host.docker.internal:5080 grafana/k6 run - < load-tests/checkout-idempotency.js
```
