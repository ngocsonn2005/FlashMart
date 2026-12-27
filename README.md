# FlashMart — High-Concurrency E-Commerce & Flash Sale Platform

A production-grade full-stack e-commerce platform engineered to handle **Flash Sale traffic spikes with zero overselling**, **idempotent payment webhooks**, and **eventual-consistency order processing** via Redis Lua Scripts, RabbitMQ (MassTransit Outbox/Inbox), and PostgreSQL 17.

## Tech Stack

| Layer | Technologies |
|---|---|
| **Backend** | ASP.NET Core 9 (Clean Architecture: Domain, Application, Infrastructure, Api), EF Core 9, FluentValidation, Swagger/OpenAPI |
| **Database** | PostgreSQL 17 (CHECK constraints, Partial Indexes, GIN JSONB, `FOR UPDATE SKIP LOCKED`, Optimistic Concurrency) |
| **Cache & Atomic Stock** | Redis 7 (`noeviction` + AOF, Embedded Lua Scripts, Cache-Aside with automatic invalidation) |
| **Messaging** | RabbitMQ 4 + MassTransit EF Core Transactional Outbox & Idempotent Inbox |
| **Frontend** | React 19, TypeScript (strict, 0 `any`), Vite, Tailwind CSS v4, TanStack Query v5, Zustand v5, Axios (single-flight refresh) |
| **DevOps & Testing** | Docker Compose, multi-stage Dockerfiles + Nginx reverse proxy, xUnit, k6 Load Testing |

---

## Core Production Features

- **2-Layer Overselling Prevention**: Redis Lua atomic stock & per-user quota checks on the hot path + PostgreSQL `CHECK (stock_quantity >= 0)` / `CHECK (reserved_quantity <= stock_quantity)` / `CHECK (sold_count <= sale_stock)` as the final database invariant.
- **Zero-DB-Hit Flash Sale Reservation (`202 Accepted`)**: Warmed-up campaign stock & metadata live in Redis (`noeviction`); `reserve_flash_sale.lua` atomically validates idempotency, user limit, and remaining stock before publishing `FlashSaleReservedEvent` to RabbitMQ.
- **Transactional Outbox & Idempotent Inbox**: MassTransit EF Core Outbox guarantees atomic DB commit + event publication (`OrderCreated`, `OrderPaid`, `OrderCancelled`, `OrderExpired`), while Consumer Inbox prevents duplicate message processing. Cancelled or expired orders automatically restore both PostgreSQL inventory and Redis Flash Sale quotas (`release_flash_sale.lua`).
- **HMAC-SHA256 Idempotent Payment Webhooks**: Constant-time signature verification (`CryptographicOperations.FixedTimeEquals`) on raw payloads + `UNIQUE(provider_transaction_id)` and partial unique `uq_payments_one_succeeded_per_order` eliminate double-charges and double stock deductions under concurrent duplicate webhooks.
- **JWT Auth with Refresh Token Rotation & Reuse Detection**: 15-minute JWTs + SHA-256 hashed refresh tokens grouped by `token_family_id`; replaying a revoked token immediately revokes the entire token family (`401 token_reuse_detected`).
- **Server-Clock Synced Storefront & Admin Console**: Flash Sale countdowns sync to backend `serverTimeUtc` (`useServerTimeOffset`), auto-poll queued orders after `202 Accepted`, and support full Admin Product/SKU CRUD + one-click Redis Warmup.

---

## System Architecture

```mermaid
flowchart LR
    Client["React SPA (Vite / Nginx)"]
    API["ASP.NET Core 9 API"]
    Redis["Redis 7 (noeviction + Lua Scripts)"]
    RMQ["RabbitMQ 4 (MassTransit)"]
    Consumer["MassTransit Consumers (Inbox / Outbox)"]
    PG["PostgreSQL 17 (CHECK Constraints + Outbox)"]
    Worker["OrderExpirationWorker (SKIP LOCKED)"]
    GW["Payment Gateway (HMAC-SHA256 Webhook)"]

    Client -->|"REST / JWT / Idempotency-Key"| API
    API -->|"Cache-Aside & reserve_flash_sale.lua"| Redis
    API -->|"FlashSaleReservedEvent (202 Accepted)"| RMQ
    API -->|"Core Orders & Outbox"| PG
    RMQ --> Consumer
    Consumer -->|"Atomic Stock & Order Materialization"| PG
    Consumer -->|"Compensate / release_flash_sale.lua"| Redis
    Worker -->|"Expire Pending & Release Stock"| PG
    PG -->|"Outbox Relay (OrderCancelled / Expired)"| RMQ
    GW -->|"POST /api/v1/payments/webhook (X-Signature)"| API
```

---

## Key Engineering Decisions

1. **Redis `noeviction` + Embedded Lua Scripts**: Running Redis with `--maxmemory-policy noeviction` prevents stock counters from ever being silently evicted under memory pressure, while executing idempotency, per-user quota, and stock decrement in a single Lua script eliminates TOCTOU race conditions.
2. **Deadlock-Free Conditional Stock Updates**: Multi-SKU orders sort `SkuId` deterministically before issuing atomic `UPDATE product_skus SET reserved_quantity = reserved_quantity + @qty WHERE id = @id AND (stock_quantity - reserved_quantity) >= @qty`, combined with `IsolationLevel.ReadCommitted` on MassTransit's EF Core Outbox to prevent PostgreSQL `40001` serialization aborts on hot rows.
3. **Compensating Rollbacks Only on Terminal Rejections**: `CreateFlashSaleOrderConsumer` runs inside PostgreSQL savepoints when participating in MassTransit's ambient Inbox transaction — compensating Redis only on terminal business rejections while letting transient DB/network errors retry cleanly via `UseMessageRetry`.
4. **Multi-Instance Safe Order Expiration**: `OrderExpirationWorker` scans overdue orders using partial index `idx_orders_pending_expiration` (`WHERE status = 'pending_payment'`) with `FOR UPDATE SKIP LOCKED`, ensuring horizontal scalability without duplicate stock releases.
5. **Single-Flight Token Refresh on Frontend**: Axios interceptors coalesce concurrent `401` responses into a single `/api/v1/auth/refresh` call so Refresh Token Rotation never triggers false-positive reuse detection from parallel React Query fetches.

---

## Quick Start

### Option 1: Full-Stack Docker Compose

```bash
cp .env.example .env

# 1. Start infrastructure first & apply EF Core migrations
docker compose up -d postgres redis rabbitmq
dotnet ef database update \
  --project backend/src/FlashMart.Infrastructure \
  --startup-project backend/src/FlashMart.Api

# 2. Build & start Backend API + Nginx Frontend
docker compose up -d --build
```

- **Frontend (Nginx)**: `http://localhost:3001`
- **Backend API & Swagger**: `http://localhost:5080/swagger`
- **RabbitMQ Management UI**: `http://localhost:15672` (`flashmart` / see `.env`)
- **Isolated Local Ports**: PostgreSQL `5434`, Redis `6380`, RabbitMQ `5672`/`15672`

### Option 2: Local Development

```bash
# 1. Infrastructure
docker compose up -d postgres redis rabbitmq

# 2. Backend (port 5080)
dotnet ef database update \
  --project backend/src/FlashMart.Infrastructure \
  --startup-project backend/src/FlashMart.Api
dotnet run --project backend/src/FlashMart.Api

# 3. Frontend (port 5173)
cd frontend && npm install && npm run dev
```

**Seeded Demo Accounts** (auto-seeded idempotently on first boot):
- **Admin**: `admin@flashmart.dev` / `Admin@123456`
- **Customer**: `customer@flashmart.dev` / `Customer@123456`

---

## Benchmarks & Verification Results

### Automated Tests & Live Concurrency Verification

| Verification Suite | Scope | Result |
|---|---|---|
| **xUnit Suite** (`dotnet test`) | Domain invariants, JWT/HMAC crypto, FluentValidation, Lua code mapping | **22 / 22 Passed** (0 warnings) |
| **Live Flash Sale Spike Smoke Test** | 15 simultaneous distinct shoppers racing for `sale_stock = 3` (`per_user_limit = 1`) | **3 × `202 Accepted`**, **12 × `409 SoldOut`**, **3/3 orders materialized**, **0% oversell** |
| **Order Cancel -> Redis Release** | Cancel Flash Sale order via API -> Outbox -> RabbitMQ -> `ReleaseFlashSaleStockConsumer` | Redis stock `0 -> 1`, user quota `1 -> 0`, DB `sold_count` `3 -> 2` automatically |
| **Webhook Idempotency & HMAC** | Invalid signature, valid HMAC-SHA256, and duplicate `provider_transaction_id` replay | `401` on tampered sig, `200` on valid, `200 alreadyProcessed=true` on replay (single stock deduction) |
| **Refresh Token Reuse Detection** | Rotate `rt1 -> rt2`, then replay revoked `rt1` | `401 token_reuse_detected` & entire `token_family_id` (`rt2`) revoked |

### Reproducible `k6` Load Tests

Run full high-VU benchmarks (150–200 VUs) using the scripts in [load-tests/](load-tests/README.md):

```bash
# 150 concurrent VUs racing for 20 Flash Sale slots (verifies 202 <= 20, 0 5xx, p95 < 500ms)
k6 run -e VUS=150 -e SALE_STOCK=20 load-tests/flash-sale-spike.js

# 20 concurrent HMAC-signed duplicate webhooks for the same providerTransactionId
k6 run -e PAYMENT_WEBHOOK_SECRET=FlashMart_Dev_Webhook_Hmac_Secret_2026! load-tests/webhook-duplicate.js

# 20 concurrent checkout requests with the same Idempotency-Key
k6 run load-tests/checkout-idempotency.js
```

> No local `k6` binary? Run any script directly via Docker (`grafana/k6`) — see [load-tests/README.md](load-tests/README.md).
