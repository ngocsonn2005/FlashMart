-- ============================================================================
-- FlashMart - PostgreSQL 17 Reference Schema DDL
-- Note: Runtime schema is managed by EF Core Migrations (InitialCreate).
-- Transactional Outbox/Inbox tables (`inbox_state`, `outbox_message`, `outbox_state`)
-- are provisioned automatically via MassTransit.EntityFrameworkCore.
-- ============================================================================

CREATE OR REPLACE FUNCTION trigger_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ----------------------------------------------------------------------------
-- 1. USERS & REFRESH TOKENS
-- ----------------------------------------------------------------------------
CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email           VARCHAR(255) NOT NULL,
    password_hash   VARCHAR(512) NOT NULL,
    full_name       VARCHAR(150) NOT NULL,
    phone           VARCHAR(20),
    role            VARCHAR(20)  NOT NULL DEFAULT 'customer',
    is_active       BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_users_role CHECK (role IN ('customer', 'admin'))
);

CREATE UNIQUE INDEX uq_users_email_lower ON users (LOWER(email));

CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TABLE refresh_tokens (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                 UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash              VARCHAR(128) NOT NULL,
    token_family_id         UUID         NOT NULL,
    expires_at              TIMESTAMPTZ  NOT NULL,
    revoked_at              TIMESTAMPTZ,
    replaced_by_token_id    UUID         REFERENCES refresh_tokens(id) ON DELETE SET NULL,
    created_by_ip           VARCHAR(45),
    user_agent              VARCHAR(512),
    created_at              TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_refresh_tokens_token_hash UNIQUE (token_hash),
    CONSTRAINT chk_refresh_tokens_expires CHECK (expires_at > created_at)
);

CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens (user_id);
CREATE INDEX idx_refresh_tokens_family_id ON refresh_tokens (token_family_id);
CREATE INDEX idx_refresh_tokens_active
    ON refresh_tokens (user_id, expires_at)
    WHERE revoked_at IS NULL;

-- ----------------------------------------------------------------------------
-- 2. PRODUCTS & PRODUCT SKUS
-- ----------------------------------------------------------------------------
CREATE TABLE products (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(255) NOT NULL,
    slug            VARCHAR(255) NOT NULL,
    description     TEXT,
    category        VARCHAR(100) NOT NULL,
    brand           VARCHAR(100),
    thumbnail_url   VARCHAR(500),
    status          VARCHAR(20)  NOT NULL DEFAULT 'active',
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_products_slug UNIQUE (slug),
    CONSTRAINT chk_products_status CHECK (status IN ('draft', 'active', 'archived'))
);

CREATE INDEX idx_products_category_status ON products (category, status);
CREATE INDEX idx_products_created_at ON products (created_at DESC);

CREATE TRIGGER trg_products_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TABLE product_skus (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id          UUID           NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    sku_code            VARCHAR(100)   NOT NULL,
    attributes          JSONB          NOT NULL DEFAULT '{}'::jsonb,
    price               NUMERIC(18, 2) NOT NULL,
    original_price      NUMERIC(18, 2),
    stock_quantity      INTEGER        NOT NULL DEFAULT 0,
    reserved_quantity   INTEGER        NOT NULL DEFAULT 0,
    version             INTEGER        NOT NULL DEFAULT 1,
    is_active           BOOLEAN        NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ    NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_product_skus_sku_code UNIQUE (sku_code),
    CONSTRAINT chk_product_skus_price_non_negative CHECK (price >= 0),
    CONSTRAINT chk_product_skus_original_price CHECK (original_price IS NULL OR original_price >= price),
    CONSTRAINT chk_product_skus_stock_non_negative CHECK (stock_quantity >= 0),
    CONSTRAINT chk_product_skus_reserved_valid CHECK (reserved_quantity >= 0 AND reserved_quantity <= stock_quantity)
);

CREATE INDEX idx_product_skus_product_id ON product_skus (product_id);
CREATE INDEX idx_product_skus_attributes_gin ON product_skus USING GIN (attributes);

CREATE TRIGGER trg_product_skus_updated_at
    BEFORE UPDATE ON product_skus
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. FLASH SALES & FLASH SALE ITEMS
-- ----------------------------------------------------------------------------
CREATE TABLE flash_sales (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(255) NOT NULL,
    description     TEXT,
    starts_at       TIMESTAMPTZ  NOT NULL,
    ends_at         TIMESTAMPTZ  NOT NULL,
    status          VARCHAR(20)  NOT NULL DEFAULT 'scheduled',
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_flash_sales_status CHECK (status IN ('draft', 'scheduled', 'active', 'ended', 'cancelled')),
    CONSTRAINT chk_flash_sales_time_range CHECK (ends_at > starts_at)
);

CREATE INDEX idx_flash_sales_active_window
    ON flash_sales (starts_at, ends_at)
    WHERE status IN ('scheduled', 'active');

CREATE TRIGGER trg_flash_sales_updated_at
    BEFORE UPDATE ON flash_sales
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TABLE flash_sale_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    flash_sale_id   UUID           NOT NULL REFERENCES flash_sales(id) ON DELETE CASCADE,
    sku_id          UUID           NOT NULL REFERENCES product_skus(id) ON DELETE RESTRICT,
    flash_price     NUMERIC(18, 2) NOT NULL,
    sale_stock      INTEGER        NOT NULL,
    sold_count      INTEGER        NOT NULL DEFAULT 0,
    per_user_limit  INTEGER        NOT NULL DEFAULT 1,
    version         INTEGER        NOT NULL DEFAULT 1,
    created_at      TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ    NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_flash_sale_items_sale_sku UNIQUE (flash_sale_id, sku_id),
    CONSTRAINT chk_flash_sale_items_price_non_negative CHECK (flash_price >= 0),
    CONSTRAINT chk_flash_sale_items_sale_stock_positive CHECK (sale_stock > 0),
    CONSTRAINT chk_flash_sale_items_per_user_limit_positive CHECK (per_user_limit > 0),
    CONSTRAINT chk_flash_sale_items_sold_valid CHECK (sold_count >= 0 AND sold_count <= sale_stock)
);

CREATE INDEX idx_flash_sale_items_sku_id ON flash_sale_items (sku_id);

CREATE TRIGGER trg_flash_sale_items_updated_at
    BEFORE UPDATE ON flash_sale_items
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. ORDERS & ORDER ITEMS
-- ----------------------------------------------------------------------------
CREATE TABLE orders (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number        VARCHAR(32)    NOT NULL,
    user_id             UUID           NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    status              VARCHAR(30)    NOT NULL DEFAULT 'pending_payment',
    total_amount        NUMERIC(18, 2) NOT NULL,
    currency            CHAR(3)        NOT NULL DEFAULT 'VND',
    idempotency_key     VARCHAR(128)   NOT NULL,
    shipping_address    JSONB          NOT NULL,
    expires_at          TIMESTAMPTZ    NOT NULL,
    paid_at             TIMESTAMPTZ,
    cancelled_at        TIMESTAMPTZ,
    cancel_reason       VARCHAR(255),
    version             INTEGER        NOT NULL DEFAULT 1,
    created_at          TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ    NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_orders_order_number UNIQUE (order_number),
    CONSTRAINT uq_orders_user_idempotency UNIQUE (user_id, idempotency_key),
    CONSTRAINT chk_orders_status CHECK (status IN ('pending_payment', 'paid', 'cancelled', 'expired')),
    CONSTRAINT chk_orders_total_non_negative CHECK (total_amount >= 0),
    CONSTRAINT chk_orders_expires_after_created CHECK (expires_at > created_at)
);

CREATE INDEX idx_orders_user_created ON orders (user_id, created_at DESC);
CREATE INDEX idx_orders_pending_expiration
    ON orders (expires_at)
    WHERE status = 'pending_payment';

CREATE TRIGGER trg_orders_updated_at
    BEFORE UPDATE ON orders
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TABLE order_items (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id                UUID           NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    sku_id                  UUID           NOT NULL REFERENCES product_skus(id) ON DELETE RESTRICT,
    flash_sale_item_id      UUID           REFERENCES flash_sale_items(id) ON DELETE SET NULL,
    product_name_snapshot   VARCHAR(255)   NOT NULL,
    sku_code_snapshot       VARCHAR(100)   NOT NULL,
    attributes_snapshot     JSONB          NOT NULL DEFAULT '{}'::jsonb,
    unit_price              NUMERIC(18, 2) NOT NULL,
    original_unit_price     NUMERIC(18, 2) NOT NULL,
    quantity                INTEGER        NOT NULL,
    line_total              NUMERIC(18, 2) GENERATED ALWAYS AS (unit_price * quantity) STORED,
    created_at              TIMESTAMPTZ    NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_order_items_order_sku UNIQUE (order_id, sku_id),
    CONSTRAINT chk_order_items_unit_price CHECK (unit_price >= 0),
    CONSTRAINT chk_order_items_original_price CHECK (original_unit_price >= 0),
    CONSTRAINT chk_order_items_quantity_positive CHECK (quantity > 0)
);

CREATE INDEX idx_order_items_order_id ON order_items (order_id);
CREATE INDEX idx_order_items_sku_id ON order_items (sku_id);
CREATE INDEX idx_order_items_flash_sale_item_id
    ON order_items (flash_sale_item_id)
    WHERE flash_sale_item_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 5. PAYMENTS (IDEMPOTENT WEBHOOK PROTECTION)
-- ----------------------------------------------------------------------------
CREATE TABLE payments (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id                UUID           NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
    provider                VARCHAR(50)    NOT NULL,
    idempotency_key         VARCHAR(128)   NOT NULL,
    provider_transaction_id VARCHAR(255),
    amount                  NUMERIC(18, 2) NOT NULL,
    currency                CHAR(3)        NOT NULL DEFAULT 'VND',
    status                  VARCHAR(30)    NOT NULL DEFAULT 'pending',
    raw_webhook_payload     JSONB,
    processed_at            TIMESTAMPTZ,
    created_at              TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ    NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_payments_idempotency_key UNIQUE (idempotency_key),
    CONSTRAINT uq_payments_provider_tx_id UNIQUE (provider_transaction_id),
    CONSTRAINT chk_payments_amount_non_negative CHECK (amount >= 0),
    CONSTRAINT chk_payments_status CHECK (status IN ('pending', 'succeeded', 'failed', 'refunded'))
);

CREATE INDEX idx_payments_order_id ON payments (order_id);
CREATE UNIQUE INDEX uq_payments_one_succeeded_per_order
    ON payments (order_id)
    WHERE status = 'succeeded';

CREATE TRIGGER trg_payments_updated_at
    BEFORE UPDATE ON payments
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();
