-- Atomic Flash Sale Reservation Script
-- KEYS[1] = stock_key          (fs:{saleId}:item:{itemId}:stock)
-- KEYS[2] = user_bought_key    (fs:{saleId}:item:{itemId}:user:{userId})
-- KEYS[3] = idempotency_key    (fs:{saleId}:item:{itemId}:idem:{userId}:{idemKey})
-- ARGV[1] = quantity           (positive integer)
-- ARGV[2] = per_user_limit     (positive integer)
-- ARGV[3] = user_key_ttl_sec   (seconds)
-- ARGV[4] = idem_key_ttl_sec   (seconds)
--
-- Return array: { status_code, remaining_stock }
--   2  = Idempotent replay (already reserved with this idempotency key)
--   1  = Reserved successfully
--   0  = Sold out / insufficient stock
--  -1  = Exceeds per-user purchase limit
--  -2  = Campaign item not warmed up / closed

local qty = tonumber(ARGV[1])
local per_user_limit = tonumber(ARGV[2])
local user_ttl = tonumber(ARGV[3])
local idem_ttl = tonumber(ARGV[4])

local raw_stock = redis.call('GET', KEYS[1])
if not raw_stock then
    return { -2, 0 }
end

local stock = tonumber(raw_stock)

-- Idempotent replay check: return 2 without decrementing again
if redis.call('EXISTS', KEYS[3]) == 1 then
    return { 2, stock }
end

local current_bought = tonumber(redis.call('GET', KEYS[2]) or '0')
if (current_bought + qty) > per_user_limit then
    return { -1, stock }
end

if stock < qty then
    return { 0, stock }
end

local remaining = redis.call('DECRBY', KEYS[1], qty)
redis.call('INCRBY', KEYS[2], qty)

if user_ttl and user_ttl > 0 then
    redis.call('EXPIRE', KEYS[2], user_ttl)
end

if idem_ttl and idem_ttl > 0 then
    redis.call('SET', KEYS[3], '1', 'EX', idem_ttl)
else
    redis.call('SET', KEYS[3], '1')
end

return { 1, remaining }
