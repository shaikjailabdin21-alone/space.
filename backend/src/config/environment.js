import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { z } from "zod";

// Resolve backend/.env from this file, not from whichever directory starts Node.
dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

const booleanFromEnv = (fallback) => z.enum(["true", "false"]).default(fallback).transform((value) => value === "true");
const secret = z.string().default("").refine((value) => value.length === 0 || value.length >= 32, "Must be empty or at least 32 characters");
const authSecretKeys = ["JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET", "OTP_HASH_SECRET"];

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  MONGODB_URI: z.string().trim().default("").refine((value) => !value || /^mongodb(?:\+srv)?:\/\//.test(value), "Must be a MongoDB connection URI"),
  FRONTEND_URL: z.string().url().default("http://localhost:5173"),
  CORS_ORIGINS: z.string().default(""),
  JWT_ACCESS_SECRET: secret,
  JWT_REFRESH_SECRET: secret,
  OTP_HASH_SECRET: secret,
  ACCESS_TOKEN_EXPIRY: z.string().regex(/^[1-9]\d*[smhd]$/).default("15m"),
  REFRESH_TOKEN_EXPIRY: z.string().regex(/^[1-9]\d*[smhd]$/).default("7d"),
  OTP_EXPIRY_MINUTES: z.coerce.number().int().min(1).max(15).default(5),
  OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().min(30).max(3600).default(60),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().min(3).max(10).default(5),
  OTP_MAX_RESENDS: z.coerce.number().int().min(1).max(10).default(5),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
  SMTP_HOST: z.string().trim().default(""),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_SECURE: booleanFromEnv("false"),
  SMTP_USER: z.string().default(""),
  SMTP_PASS: z.string().default(""),
  SMTP_FROM: z.string().default("").refine((value) => !value || z.email().safeParse(value).success, "Must be a valid email address"),
  CLOUDINARY_CLOUD_NAME: z.string().default(""),
  CLOUDINARY_API_KEY: z.string().default(""),
  CLOUDINARY_API_SECRET: z.string().default(""),
  COOKIE_NAME: z.string().min(1).default("fulnesslabs_access"),
  REFRESH_COOKIE_NAME: z.string().min(1).default("fulnesslabs_refresh"),
  COOKIE_SECURE: booleanFromEnv("false"),
  COOKIE_SAME_SITE: z.enum(["strict", "lax", "none"]).default("lax"),
  COOKIE_DOMAIN: z.string().default(""),
  LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(100).default(5),
  LOGIN_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(900000),
  OTP_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(100).default(5),
  OTP_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(900000),
}).superRefine((value, context) => {
  const production = value.NODE_ENV === "production";
  if (production) {
    if (!process.env.FRONTEND_URL) context.addIssue({ code: "custom", path: ["FRONTEND_URL"], message: "Required in production" });
    if (!value.MONGODB_URI) context.addIssue({ code: "custom", path: ["MONGODB_URI"], message: "Required in production" });
    for (const key of authSecretKeys) {
      if (!value[key]) context.addIssue({ code: "custom", path: [key], message: "Required in production" });
    }
    if (!value.SMTP_HOST || !value.SMTP_USER || !value.SMTP_PASS || !value.SMTP_FROM) {
      context.addIssue({ code: "custom", path: ["SMTP_HOST"], message: "Complete SMTP configuration is required in production" });
    }
    if (!value.COOKIE_SECURE) context.addIssue({ code: "custom", path: ["COOKIE_SECURE"], message: "Must be true in production" });
  }
  if (value.JWT_ACCESS_SECRET && value.JWT_ACCESS_SECRET === value.JWT_REFRESH_SECRET) {
    context.addIssue({ code: "custom", path: ["JWT_REFRESH_SECRET"], message: "Must differ from the access-token secret" });
  }
  if (value.COOKIE_NAME === value.REFRESH_COOKIE_NAME) {
    context.addIssue({ code: "custom", path: ["REFRESH_COOKIE_NAME"], message: "Access and refresh cookies must use different names" });
  }
  if (value.COOKIE_SAME_SITE === "none" && !value.COOKIE_SECURE) {
    context.addIssue({ code: "custom", path: ["COOKIE_SECURE"], message: "Must be true when COOKIE_SAME_SITE is none" });
  }
  const configuredOrigins = value.CORS_ORIGINS.split(",").map((entry) => entry.trim()).filter(Boolean);
  const developmentOrigins = value.NODE_ENV === "development" ? ["http://localhost:5173", "http://127.0.0.1:5173"] : [];
  const origins = [value.FRONTEND_URL, ...configuredOrigins, ...developmentOrigins];
  for (const origin of origins) {
    try {
      const parsed = new URL(origin);
      if (parsed.origin !== origin.replace(/\/$/, "")) throw new Error("Origins must contain only scheme and host, without paths or trailing slashes");
    } catch {
      context.addIssue({ code: "custom", path: ["CORS_ORIGINS"], message: "Origins must be valid scheme and host values without paths" });
      break;
    }
  }
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const summary = parsed.error.issues.map(({ path, message }) => `${path.join(".")}: ${message}`).join("; ");
  throw new Error(`Invalid environment configuration: ${summary}`);
}

const value = parsed.data;
const configuredOrigins = value.CORS_ORIGINS.split(",").map((entry) => entry.trim()).filter(Boolean);
const developmentOrigins = value.NODE_ENV === "development" ? ["http://localhost:5173", "http://127.0.0.1:5173"] : [];
const productionOrigins = ["https://fullnesslabs.online"];
const allowedOrigins = [...new Set([value.FRONTEND_URL, ...configuredOrigins, ...developmentOrigins, ...productionOrigins].map((origin) => new URL(origin).origin))];

export const env = Object.freeze({
  nodeEnv: value.NODE_ENV,
  port: value.PORT,
  mongoUri: value.MONGODB_URI,
  frontendUrl: value.FRONTEND_URL,
  corsOrigins: allowedOrigins,
  jwtAccessSecret: value.JWT_ACCESS_SECRET,
  jwtRefreshSecret: value.JWT_REFRESH_SECRET,
  otpHashSecret: value.OTP_HASH_SECRET,
  accessTokenExpiry: value.ACCESS_TOKEN_EXPIRY,
  refreshTokenExpiry: value.REFRESH_TOKEN_EXPIRY,
  otpExpiryMinutes: value.OTP_EXPIRY_MINUTES,
  otpResendCooldownSeconds: value.OTP_RESEND_COOLDOWN_SECONDS,
  otpMaxAttempts: value.OTP_MAX_ATTEMPTS,
  otpMaxResends: value.OTP_MAX_RESENDS,
  bcryptSaltRounds: value.BCRYPT_SALT_ROUNDS,
  smtpHost: value.SMTP_HOST,
  smtpPort: value.SMTP_PORT,
  smtpSecure: value.SMTP_SECURE,
  smtpUser: value.SMTP_USER,
  smtpPass: value.SMTP_PASS,
  smtpFrom: value.SMTP_FROM,
  smtpConfigured: Boolean(value.SMTP_HOST && value.SMTP_USER && value.SMTP_PASS && value.SMTP_FROM),
  authConfigured: authSecretKeys.every((key) => value[key].length >= 32),
  cloudinaryCloudName: value.CLOUDINARY_CLOUD_NAME,
  cloudinaryApiKey: value.CLOUDINARY_API_KEY,
  cloudinaryApiSecret: value.CLOUDINARY_API_SECRET,
  accessCookieName: value.COOKIE_NAME,
  refreshCookieName: value.REFRESH_COOKIE_NAME,
  cookieSecure: value.COOKIE_SECURE,
  cookieSameSite: value.COOKIE_SAME_SITE,
  cookieDomain: value.COOKIE_DOMAIN || undefined,
  loginRateLimitMax: value.LOGIN_RATE_LIMIT_MAX,
  loginRateLimitWindowMs: value.LOGIN_RATE_LIMIT_WINDOW_MS,
  otpRateLimitMax: value.OTP_RATE_LIMIT_MAX,
  otpRateLimitWindowMs: value.OTP_RATE_LIMIT_WINDOW_MS,
});
