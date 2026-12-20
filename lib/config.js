export function requiredEnv(name, minLength = 1) {
  const value = process.env[name];
  if (!value || value.trim().length < minLength) {
    throw new Error(`Missing or invalid environment variable: ${name}`);
  }
  return value.trim();
}

export function getOtpConfig() {
  return {
    secret: requiredEnv("OTP_HMAC_SECRET", 32),
    ttlSeconds: 600,
    cooldownSeconds: 60,
    lockSeconds: 300,
  };
}

export function getJwtConfig() {
  return {
    secret: requiredEnv("JWT_SECRET", 32),
    issuer: "hat-trick-auth",
    audience: "hat-trick-app",
    expiresIn: "7d",
  };
}

export function getSmtpConfig() {
  const user = requiredEnv("SMTP_USER");
  const pass = requiredEnv("SMTP_PASS").replace(/\s+/g, "");
  return {
    host: process.env.SMTP_HOST?.trim() || "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT || 465),
    secure: String(process.env.SMTP_SECURE || "true").toLowerCase() === "true",
    user,
    pass,
    from: process.env.EMAIL_FROM?.trim() || `Hat Trick <${user}>`,
    appName: process.env.APP_NAME?.trim() || "Hat Trick",
  };
}

export function getRedisConfig() {
  return {
    url: requiredEnv("UPSTASH_REDIS_REST_URL"),
    token: requiredEnv("UPSTASH_REDIS_REST_TOKEN"),
  };
}
