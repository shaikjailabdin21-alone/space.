import { env } from "../config/environment.js";
import { OtpChallenge } from "../models/OtpChallenge.model.js";
import { User } from "../models/User.model.js";
import { emailService } from "./email.service.js";
import { AppError } from "../utils/app-error.js";
import { createChallengeId, createOtp, hashChallengeId, hashOtp, secureHexEqual } from "../utils/token.utils.js";

const mailerByPurpose = {
  EMAIL_VERIFICATION: "sendVerificationOTP",
  LOGIN: "sendLoginOTP",
  PASSWORD_RESET: "sendPasswordResetOTP",
};

export const otpService = {
  async create({ user, purpose }) {
    const now = new Date();
    const prior = await OtpChallenge.findOne({ userId: user._id, purpose, consumedAt: null, expiresAt: { $gt: now } });
    if (prior) {
      if (prior.resendCount >= env.otpMaxResends) throw new AppError(429, "OTP_RESEND_LIMIT", "The resend limit was reached. Start again later.");
      if (now.getTime() - prior.lastSentAt.getTime() < env.otpResendCooldownSeconds * 1000) {
        throw new AppError(429, "OTP_RESEND_COOLDOWN", "Please wait before requesting another code.");
      }
    }
    const otp = createOtp();
    const challengeId = createChallengeId();
    const challenge = {
      userId: user._id,
      challengeIdHash: hashChallengeId(challengeId),
      otpHash: hashOtp(otp, challengeId, purpose),
      purpose,
      expiresAt: new Date(now.getTime() + env.otpExpiryMinutes * 60_000),
      attempts: 0,
      maxAttempts: env.otpMaxAttempts,
      lastSentAt: now,
      resendCount: prior ? prior.resendCount + 1 : 0,
    };
    await OtpChallenge.deleteMany({ userId: user._id, purpose });
    await OtpChallenge.create(challenge);
    try {
      await emailService[mailerByPurpose[purpose]]({ email: user.email, name: user.name, otp });
    } catch (error) {
      error.challengeId = challengeId;
      error.challengeExpiresAt = challenge.expiresAt;
      error.resendAt = new Date(now.getTime() + env.otpResendCooldownSeconds * 1000);
      throw error;
    }
    return { challengeId, expiresAt: challenge.expiresAt, resendAt: new Date(now.getTime() + env.otpResendCooldownSeconds * 1000) };
  },

  async resend({ challengeId, purpose }) {
    const current = await OtpChallenge.findOne({ challengeIdHash: hashChallengeId(challengeId), purpose }).select("+otpHash");
    if (!current || current.consumedAt || current.expiresAt <= new Date() || current.attempts >= current.maxAttempts) {
      throw new AppError(400, "OTP_CHALLENGE_INVALID", "This verification request is no longer valid. Start again.");
    }
    const now = new Date();
    if (current.resendCount >= env.otpMaxResends) throw new AppError(429, "OTP_RESEND_LIMIT", "The resend limit was reached. Start again later.");
    if (now.getTime() - current.lastSentAt.getTime() < env.otpResendCooldownSeconds * 1000) {
      throw new AppError(429, "OTP_RESEND_COOLDOWN", "Please wait before requesting another code.");
    }
    const user = await User.findById(current.userId);
    if (!user || !user.isActive) throw new AppError(400, "OTP_CHALLENGE_INVALID", "This verification request is no longer valid. Start again.");
    const otp = createOtp();
    const nextChallengeId = createChallengeId();
    current.challengeIdHash = hashChallengeId(nextChallengeId);
    current.otpHash = hashOtp(otp, nextChallengeId, purpose);
    current.expiresAt = new Date(now.getTime() + env.otpExpiryMinutes * 60_000);
    current.attempts = 0;
    current.lastSentAt = now;
    current.resendCount += 1;
    current.verifiedAt = null;
    current.resetGrantHash = null;
    current.resetGrantExpiresAt = null;
    current.consumedAt = null;
    await current.save();
    try {
      await emailService[mailerByPurpose[purpose]]({ email: user.email, name: user.name, otp });
    } catch (error) {
      error.challengeId = nextChallengeId;
      error.challengeExpiresAt = current.expiresAt;
      error.resendAt = new Date(now.getTime() + env.otpResendCooldownSeconds * 1000);
      throw error;
    }
    return { challengeId: nextChallengeId, expiresAt: current.expiresAt, resendAt: new Date(now.getTime() + env.otpResendCooldownSeconds * 1000) };
  },

  async verify({ challengeId, code, purpose, consume = true }) {
    const challengeIdHash = hashChallengeId(challengeId);
    const current = await OtpChallenge.findOne({ challengeIdHash, purpose }).select("+otpHash");
    if (!current || current.consumedAt || current.expiresAt <= new Date() || current.attempts >= current.maxAttempts) {
      throw new AppError(400, "OTP_INVALID", "The code is invalid or expired.");
    }
    const expected = hashOtp(code, challengeId, purpose);
    if (!secureHexEqual(current.otpHash, expected)) {
      await OtpChallenge.updateOne({ _id: current._id, consumedAt: null, expiresAt: { $gt: new Date() }, attempts: { $lt: current.maxAttempts } }, { $inc: { attempts: 1 } });
      throw new AppError(400, "OTP_INVALID", "The code is invalid or expired.");
    }
    if (consume) {
      const consumed = await OtpChallenge.findOneAndUpdate(
        { _id: current._id, consumedAt: null, expiresAt: { $gt: new Date() }, attempts: { $lt: current.maxAttempts } },
        { $set: { consumedAt: new Date() } },
        { new: true },
      );
      if (!consumed) throw new AppError(400, "OTP_INVALID", "The code is invalid or expired.");
      return { userId: String(current.userId) };
    }
    const grant = createChallengeId();
    const updated = await OtpChallenge.findOneAndUpdate(
      { _id: current._id, consumedAt: null, expiresAt: { $gt: new Date() }, attempts: { $lt: current.maxAttempts } },
      { $set: { verifiedAt: new Date(), resetGrantHash: hashChallengeId(grant), resetGrantExpiresAt: new Date(Date.now() + 10 * 60_000), expiresAt: new Date(Date.now() + 10 * 60_000) } },
      { new: true },
    );
    if (!updated) throw new AppError(400, "OTP_INVALID", "The code is invalid or expired.");
    return { userId: String(current.userId), resetToken: grant };
  },

  async consumeResetGrant(resetToken) {
    const current = await OtpChallenge.findOneAndUpdate(
      { resetGrantHash: hashChallengeId(resetToken), purpose: "PASSWORD_RESET", verifiedAt: { $ne: null }, resetGrantExpiresAt: { $gt: new Date() }, consumedAt: null },
      { $set: { consumedAt: new Date(), resetGrantHash: null } },
      { new: true },
    );
    if (!current) throw new AppError(400, "RESET_TOKEN_INVALID", "The password reset request is invalid or expired.");
    return String(current.userId);
  },
};
