// Atomic Redis scripts prevent parallel requests from bypassing cooldowns or attempt limits.
export const SEND_OTP_SCRIPT = `
local lockTtl = redis.call('TTL', KEYS[3])
if redis.call('EXISTS', KEYS[3]) == 1 then
  return {0, 'LOCKED', lockTtl}
end

local cooldownTtl = redis.call('TTL', KEYS[2])
if redis.call('EXISTS', KEYS[2]) == 1 then
  return {0, 'COOLDOWN', cooldownTtl}
end

local ipCount = redis.call('INCR', KEYS[4])
if ipCount == 1 then
  redis.call('EXPIRE', KEYS[4], tonumber(ARGV[3]))
end
if ipCount > tonumber(ARGV[4]) then
  return {0, 'IP_LIMIT', redis.call('TTL', KEYS[4])}
end

redis.call('SET', KEYS[1], ARGV[1], 'EX', tonumber(ARGV[2]))
redis.call('SET', KEYS[2], '1', 'EX', 60)
redis.call('DEL', KEYS[5])
return {1, 'OK', 0}
`;

export const ROLLBACK_SEND_SCRIPT = `
if redis.call('GET', KEYS[1]) == ARGV[1] then
  redis.call('DEL', KEYS[1])
  redis.call('DEL', KEYS[2])
end
return 1
`;

export const VERIFY_OTP_SCRIPT = `
local lockTtl = redis.call('TTL', KEYS[3])
if redis.call('EXISTS', KEYS[3]) == 1 then
  return {0, 'LOCKED', lockTtl}
end

local savedHash = redis.call('GET', KEYS[1])
if not savedHash then
  return {0, 'EXPIRED', 0}
end

if savedHash == ARGV[1] then
  redis.call('DEL', KEYS[1])
  redis.call('DEL', KEYS[2])
  return {1, 'VERIFIED', 0}
end

local attempts = redis.call('INCR', KEYS[2])
if attempts == 1 then
  redis.call('EXPIRE', KEYS[2], tonumber(ARGV[2]))
end

if attempts >= 3 then
  redis.call('SET', KEYS[3], '1', 'EX', 300)
  redis.call('DEL', KEYS[1])
  redis.call('DEL', KEYS[2])
  return {0, 'LOCKED', 300}
end

return {0, 'WRONG', 3 - attempts}
`;
