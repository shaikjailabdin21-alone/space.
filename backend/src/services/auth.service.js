import bcrypt from "bcrypt";
import { env } from "../config/environment.js";
import { User } from "../models/User.model.js";
import { AppError } from "../utils/app-error.js";
import { createChallengeId, ensureAuthConfigured, hashRefreshToken, secureHexEqual, signAccessToken, signRefreshToken, toPublicUser, verifyRefreshToken } from "../utils/token.utils.js";
import { emailService } from "./email.service.js";
import { otpService } from "./otp.service.js";

const genericCredentialsError = () => new AppError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
const genericResetMessage = "If that address is eligible, a reset code will be sent.";

async function setSession(user) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  await User.findByIdAndUpdate(user._id, { $set: { refreshTokenHash: hashRefreshToken(refreshToken) } });
  return { accessToken, refreshToken, user: toPublicUser(user) };
}

async function invalidateRefreshSessions(userId) {
  await User.updateOne({ _id: userId }, { $set: { refreshTokenHash: null } });
}

export const authService = {
  async register({ name, email, password }) {
    ensureAuthConfigured();
    const normalizedEmail = email.trim().toLowerCase();
    if (await User.exists({ email: normalizedEmail })) throw new AppError(409, "EMAIL_ALREADY_REGISTERED", "An account with that email already exists.");
    const passwordHash = await bcrypt.hash(password, env.bcryptSaltRounds);
    let user;
    try {
      user = await User.create({ name: name.trim(), email: normalizedEmail, passwordHash, role: "USER", emailVerified: true, isActive: true });
    } catch (error) {
      if (error?.code === 11000) throw new AppError(409, "EMAIL_ALREADY_REGISTERED", "An account with that email already exists.");
      throw error;
    }
    return setSession(user);
  },

  async verifyEmail({ challengeId, code }) {
    ensureAuthConfigured();
    const result = await otpService.verify({ challengeId, code, purpose: "EMAIL_VERIFICATION" });
    const user = await User.findOneAndUpdate({ _id: result.userId, emailVerified: false, isActive: true }, { $set: { emailVerified: true } }, { new: true });
    if (!user) throw new AppError(400, "VERIFICATION_UNAVAILABLE", "This account could not be verified. Please sign in or request a new code.");
    return { user: toPublicUser(user) };
  },

  async login({ email, password }) {
    ensureAuthConfigured();
    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select("+passwordHash");
    const dummyHash = await bcrypt.hash("non-matching-password", env.bcryptSaltRounds);
    const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? dummyHash);
    if (!user || !passwordMatches) throw genericCredentialsError();
    if (!user.isActive) throw genericCredentialsError();
    return setSession(user);
  },

  async verifyLogin({ challengeId, code }) {
    ensureAuthConfigured();
    const result = await otpService.verify({ challengeId, code, purpose: "LOGIN" });
    const user = await User.findOne({ _id: result.userId, isActive: true });
    if (!user) throw genericCredentialsError();
    return setSession(user);
  },

  async forgotPassword({ email }) {
    ensureAuthConfigured();
    const user = await User.findOne({ email: email.trim().toLowerCase(), isActive: true });
    if (!user) return { accepted: true, message: genericResetMessage, challengeId: createChallengeId() };
    const challenge = await otpService.create({ user, purpose: "PASSWORD_RESET" });
    return { accepted: true, message: genericResetMessage, challengeId: challenge.challengeId, expiresAt: challenge.expiresAt, resendAt: challenge.resendAt };
  },

  async verifyResetOtp({ challengeId, code }) {
    ensureAuthConfigured();
    const result = await otpService.verify({ challengeId, code, purpose: "PASSWORD_RESET", consume: false });
    return { resetToken: result.resetToken };
  },

  async resetPassword({ resetToken, password }) {
    ensureAuthConfigured();
    const userId = await otpService.consumeResetGrant(resetToken);
    const passwordHash = await bcrypt.hash(password, env.bcryptSaltRounds);
    const user = await User.findOneAndUpdate({ _id: userId, isActive: true }, { $set: { passwordHash, refreshTokenHash: null } }, { new: true });
    if (!user) throw new AppError(400, "RESET_TOKEN_INVALID", "The password reset request is invalid or expired.");
    const notificationSent = await emailService.sendPasswordChangedNotification({ email: user.email, name: user.name }).catch(() => false);
    return { passwordUpdated: true, notificationSent };
  },

  async resendOtp({ challengeId, email, purpose }) {
    ensureAuthConfigured();
    if (["EMAIL_VERIFICATION", "PASSWORD_RESET"].includes(purpose) && email) {
      const conditions = purpose === "EMAIL_VERIFICATION" ? { emailVerified: false } : { emailVerified: true };
      const user = await User.findOne({ email: email.trim().toLowerCase(), isActive: true, ...conditions });
      if (!user) return { accepted: true, challengeId: createChallengeId(), message: "If the account needs a code, one will be sent." };
      const challenge = await otpService.create({ user, purpose });
      return { accepted: true, challengeId: challenge.challengeId, expiresAt: challenge.expiresAt, resendAt: challenge.resendAt };
    }
    if (!challengeId) throw new AppError(400, "OTP_CHALLENGE_REQUIRED", "A verification request is required.");
    return otpService.resend({ challengeId, purpose });
  },

  async refresh(refreshToken) {
    ensureAuthConfigured();
    if (!refreshToken) throw new AppError(401, "INVALID_REFRESH_TOKEN", "Your session has expired. Please log in again.");
    const claims = verifyRefreshToken(refreshToken);
    const user = await User.findById(claims.sub).select("+refreshTokenHash");
    const tokenHash = hashRefreshToken(refreshToken);
    if (!user || !user.isActive || !user.refreshTokenHash || !secureHexEqual(user.refreshTokenHash, tokenHash)) {
      throw new AppError(401, "INVALID_REFRESH_TOKEN", "Your session has expired. Please log in again.");
    }
    const nextRefreshToken = signRefreshToken(user);
    const rotated = await User.findOneAndUpdate(
      { _id: user._id, refreshTokenHash: tokenHash, isActive: true },
      { $set: { refreshTokenHash: hashRefreshToken(nextRefreshToken) } },
      { new: true },
    );
    if (!rotated) throw new AppError(401, "INVALID_REFRESH_TOKEN", "Your session has expired. Please log in again.");
    return { accessToken: signAccessToken(rotated), refreshToken: nextRefreshToken, user: toPublicUser(rotated) };
  },

  async logout(refreshToken) {
    if (refreshToken) {
      try {
        const claims = verifyRefreshToken(refreshToken);
        await User.updateOne({ _id: claims.sub, refreshTokenHash: hashRefreshToken(refreshToken) }, { $set: { refreshTokenHash: null } });
      } catch {
        // Clearing client cookies still ends the browser session if the token is expired or invalid.
      }
    }
    return { loggedOut: true };
  },

  async currentUser(userId) {
    const user = await User.findOne({ _id: userId, isActive: true });
    if (!user) throw new AppError(401, "UNAUTHENTICATED", "Authentication is required.");
    return toPublicUser(user);
  },

  async updateProfile(userId, { name }) {
    const normalizedName = name.trim();
    if (normalizedName.length < 2 || normalizedName.length > 100) throw new AppError(400, "VALIDATION_ERROR", "Name must be between 2 and 100 characters.");
    const user = await User.findOneAndUpdate({ _id: userId, isActive: true }, { $set: { name: normalizedName } }, { new: true, runValidators: true });
    if (!user) throw new AppError(401, "UNAUTHENTICATED", "Authentication is required.");
    return toPublicUser(user);
  },
};

export async function resendByChallenge(challengeId, purpose) {
  if (!challengeId) throw new AppError(400, "OTP_CHALLENGE_REQUIRED", "A verification request is required.");
  return otpService.resend({ challengeId, purpose });
}
