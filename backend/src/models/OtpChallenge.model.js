import mongoose from "mongoose";

const otpChallengeSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  challengeIdHash: { type: String, required: true, select: false },
  otpHash: { type: String, required: true, select: false },
  purpose: { type: String, enum: ["EMAIL_VERIFICATION", "LOGIN", "PASSWORD_RESET"], required: true },
  expiresAt: { type: Date, required: true },
  attempts: { type: Number, default: 0, min: 0, required: true },
  maxAttempts: { type: Number, required: true },
  consumedAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now, required: true },
  lastSentAt: { type: Date, default: Date.now, required: true },
  resendCount: { type: Number, default: 0, min: 0, required: true },
  verifiedAt: { type: Date, default: null },
  resetGrantHash: { type: String, default: null, select: false },
  resetGrantExpiresAt: { type: Date, default: null },
}, { versionKey: false });

otpChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
otpChallengeSchema.index({ userId: 1, purpose: 1 });
otpChallengeSchema.index({ challengeIdHash: 1 }, { unique: true });

export const OtpChallenge = mongoose.models.OtpChallenge ?? mongoose.model("OtpChallenge", otpChallengeSchema);
