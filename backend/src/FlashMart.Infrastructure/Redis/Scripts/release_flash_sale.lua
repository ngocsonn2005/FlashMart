-- Atomic Flash Sale Stock & Per-User Quota Release Script
-- KEYS[1] = stock_key          (fs:{saleId}:item:{itemId}:stock)
-- KEYS[2] = user_bought_key    (fs:{saleId}:item:{itemId}:user:{userId})
-- KEYS[3] = idempotency_key    (optional, cleared only when ARGV[2] == '1')
-- ARGV[1] = quantity           (positive integer)
-- ARGV[2] = clear_idem_flag    ('1' for compensating rollback, '0' for normal cancel/expire)
--
-- Return array: { released_flag, current_stock, current_user_bought }

local qty = tonumber(ARGV[1])
local clear_idem = ARGV[2]

local current_stock = 0
if redis.call('EXISTS', KEYS[1]) == 1 then
    current_stock = redis.call('INCRBY', KEYS[1], qty)
end

local current_bought = 0
local raw_bought = redis.call('GET', KEYS[2])
if raw_bought then
    local next_bought = tonumber(raw_bought) - qty
    if next_bought <= 0 then
        redis.call('DEL', KEYS[2])
        current_bought = 0
    else
        redis.call('SET', KEYS[2], tostring(next_bought), 'KEEPTTL')
        current_bought = next_bought
    end
end

if clear_idem == '1' and KEYS[3] and KEYS[3] ~= '' then
    redis.call('DEL', KEYS[3])
end

return { 1, current_stock, current_bought }
