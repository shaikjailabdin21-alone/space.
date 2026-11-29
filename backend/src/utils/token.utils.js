import { createHash, createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/environment.js";
import { AppError } from "./app-error.js";

export function createOtp() {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function createChallengeId() {
  return randomBytes(32).toString("base64url");
}

export function hashChallengeId(value) {
  return createHash("sha256").update(value).digest("hex");
}

export function hashOtp(value, challengeId, purpose) {
  return createHmac("sha256", env.otpHashSecret).update(`${purpose}:${challengeId}:${value}`).digest("hex");
}

export function secureHexEqual(left, right) {
  if (typeof left !== "string" || typeof right !== "string" || !/^[\da-f]+$/i.test(left) || !/^[\da-f]+$/i.test(right)) return false;
  const leftBuffer = Buffer.from(left, "hex");
  const rightBuffer = Buffer.from(right, "hex");
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

export function hashRefreshToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

export function signAccessToken(user) {
  ensureAuthConfigured();
  return jwt.sign({ type: "access", role: user.role }, env.jwtAccessSecret, { subject: String(user._id ?? user.id), expiresIn: env.accessTokenExpiry });
}

export function signRefreshToken(user) {
  ensureAuthConfigured();
  // A unique token ID makes rotations distinct even when multiple tokens are
  // issued for the same user within one second (JWT timestamps have 1s precision).
  return jwt.sign({ type: "refresh", jti: randomUUID() }, env.jwtRefreshSecret, { subject: String(user._id ?? user.id), expiresIn: env.refreshTokenExpiry });
}

export function verifyAccessToken(token) {
  try {
    const payload = jwt.verify(token, env.jwtAccessSecret);
    if (typeof payload === "string" || payload.type !== "access" || typeof payload.sub !== "string") throw new Error("Invalid claims");
    return payload;
  } catch {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication is required.");
  }
}

export function verifyRefreshToken(token) {
  try {
    const payload = jwt.verify(token, env.jwtRefreshSecret);
    if (typeof payload === "string" || payload.type !== "refresh" || typeof payload.sub !== "string") throw new Error("Invalid claims");
    return payload;
  } catch {
    throw new AppError(401, "INVALID_REFRESH_TOKEN", "Your session has expired. Please log in again.");
  }
}

export function ensureAuthConfigured() {
  if (!env.authConfigured) throw new AppError(503, "AUTH_NOT_CONFIGURED", "Authentication is not configured on this server.");
}

export function toPublicUser(user) {
  return { id: String(user._id ?? user.id), name: user.name, email: user.email, role: user.role, avatar: user.avatar ?? "" };
}
