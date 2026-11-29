import { z } from "zod";

const email = z.string().trim().email().transform((value) => value.toLowerCase());
const challengeId = z.string().min(40).max(64).regex(/^[\w-]+$/);
const otpCode = z.string().regex(/^\d{6}$/);
const password = z.string().min(12).max(128);

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email,
  password,
  confirmPassword: z.string().min(1).max(128),
}).refine((value) => value.password === value.confirmPassword, { path: ["confirmPassword"], message: "Passwords do not match" });

export const loginSchema = z.object({ email, password: z.string().min(1).max(128) });
export const verifyOtpSchema = z.object({ challengeId, code: otpCode });
export const forgotPasswordSchema = z.object({ email });
export const resendOtpSchema = z.object({
  challengeId: challengeId.optional(),
  email: email.optional(),
  purpose: z.enum(["EMAIL_VERIFICATION", "LOGIN", "PASSWORD_RESET"]),
}).refine((value) => value.challengeId || (["EMAIL_VERIFICATION", "PASSWORD_RESET"].includes(value.purpose) && value.email), {
  path: ["challengeId"], message: "A verification request is required",
});
export const verifyResetOtpSchema = z.object({ challengeId, code: otpCode });
export const resetPasswordSchema = z.object({
  resetToken: challengeId,
  password,
  confirmPassword: z.string().min(1).max(128),
}).refine((value) => value.password === value.confirmPassword, { path: ["confirmPassword"], message: "Passwords do not match" });
