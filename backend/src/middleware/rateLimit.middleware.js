import { rateLimit } from "express-rate-limit";
import { env } from "../config/environment.js";

function makeLimiter(windowMs, limit, code) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: { code, message: "Too many requests. Please wait before trying again." } },
  });
}

// Per-challenge OTP attempt limits also live in MongoDB; these IP limits are an additional layer.
export const authLimiter = makeLimiter(env.loginRateLimitWindowMs, env.loginRateLimitMax, "LOGIN_RATE_LIMITED");
export const otpLimiter = makeLimiter(env.otpRateLimitWindowMs, env.otpRateLimitMax, "OTP_RATE_LIMITED");
