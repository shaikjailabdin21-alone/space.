import { env } from "../config/environment.js";
import { authService } from "../services/auth.service.js";
import { AppError } from "../utils/app-error.js";
import { resendOtpSchema, forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema, verifyOtpSchema, verifyResetOtpSchema } from "../validators/auth.validator.js";

function parse(schema, body) {
  const result = schema.safeParse(body);
  if (!result.success) throw new AppError(400, "VALIDATION_ERROR", "Check the submitted details and try again.");
  return result.data;
}

function cookieOptions(maxAge, path = "/api") {
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path,
    maxAge,
    ...(env.cookieDomain ? { domain: env.cookieDomain } : {}),
  };
}

function expiryMilliseconds(value) {
  const [, amount, unit] = value.match(/^(\d+)([smhd])$/) ?? [];
  const scale = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  return Number(amount) * scale[unit];
}

function setSessionCookies(response, session) {
  response.cookie(env.accessCookieName, session.accessToken, cookieOptions(expiryMilliseconds(env.accessTokenExpiry)));
  response.cookie(env.refreshCookieName, session.refreshToken, cookieOptions(expiryMilliseconds(env.refreshTokenExpiry), "/api/auth"));
}

function clearSessionCookies(response) {
  response.clearCookie(env.accessCookieName, cookieOptions(undefined));
  response.clearCookie(env.refreshCookieName, cookieOptions(undefined, "/api/auth"));
}

function includeChallengeFailure(response, error) {
  if (!error.challengeId) return false;
  response.status(error.status ?? 503).json({
    error: { code: error.code ?? "EMAIL_DELIVERY_FAILED", message: error.message },
    data: { challengeId: error.challengeId, expiresAt: error.challengeExpiresAt, resendAt: error.resendAt },
  });
  return true;
}

export const authController = {
  async register(request, response) {
    try {
      const session = await authService.register(parse(registerSchema, request.body));
      setSessionCookies(response, session);
      response.status(201).json({ data: { user: session.user }, message: "Account created." });
    } catch (error) {
      if (includeChallengeFailure(response, error)) return;
      throw error;
    }
  },
  async verifyEmailOtp(request, response) {
    const result = await authService.verifyEmail(parse(verifyOtpSchema, request.body));
    response.json({ data: result, message: "Email verified. You can now sign in." });
  },
  async resendOtp(request, response) {
    try {
      const result = await authService.resendOtp(parse(resendOtpSchema, request.body));
      response.json({ data: result });
    } catch (error) {
      if (includeChallengeFailure(response, error)) return;
      throw error;
    }
  },
  async login(request, response) {
    try {
      const result = await authService.login(parse(loginSchema, request.body));
      setSessionCookies(response, result);
      response.json({ data: { user: result.user }, message: "You are signed in." });
    } catch (error) {
      if (includeChallengeFailure(response, error)) return;
      throw error;
    }
  },
  async verifyLoginOtp(request, response) {
    const result = await authService.verifyLogin(parse(verifyOtpSchema, request.body));
    setSessionCookies(response, result);
    response.json({ data: { user: result.user }, message: "You are signed in." });
  },
  async forgotPassword(request, response) {
    try {
      const result = await authService.forgotPassword(parse(forgotPasswordSchema, request.body));
      response.status(202).json({ data: result });
    } catch (error) {
      if (includeChallengeFailure(response, error)) return;
      throw error;
    }
  },
  async verifyResetOtp(request, response) {
    const result = await authService.verifyResetOtp(parse(verifyResetOtpSchema, request.body));
    response.json({ data: result });
  },
  async resetPassword(request, response) {
    const result = await authService.resetPassword(parse(resetPasswordSchema, request.body));
    response.json({ data: result, message: result.notificationSent ? "Password updated and confirmation email sent." : "Password updated, but the confirmation email could not be delivered." });
  },
  async refresh(request, response) {
    try {
      const result = await authService.refresh(request.cookies?.[env.refreshCookieName]);
      setSessionCookies(response, result);
      response.json({ data: { user: result.user } });
    } catch (error) {
      clearSessionCookies(response);
      throw error;
    }
  },
  async logout(request, response) {
    await authService.logout(request.cookies?.[env.refreshCookieName]);
    clearSessionCookies(response);
    response.json({ data: { loggedOut: true } });
  },
  async me(request, response) {
    const user = await authService.currentUser(request.authUser.id);
    response.json({ data: { user } });
  },
  async updateProfile(request, response) {
    const name = typeof request.body?.name === "string" ? request.body.name : "";
    const user = await authService.updateProfile(request.authUser.id, { name });
    response.json({ data: { user } });
  },
};
