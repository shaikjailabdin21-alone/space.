import { User } from "../models/User.model.js";
import { env } from "../config/environment.js";
import { AppError } from "../utils/app-error.js";
import { verifyAccessToken } from "../utils/token.utils.js";

export async function requireAuth(request, _response, next) {
  const token = request.cookies?.[env.accessCookieName];
  if (!token) return next(new AppError(401, "UNAUTHENTICATED", "Authentication is required."));
  try {
    const claims = verifyAccessToken(token);
    const user = await User.findById(claims.sub);
    if (!user || !user.isActive) throw new AppError(401, "UNAUTHENTICATED", "Authentication is required.");
    request.authUser = { id: String(user._id), role: user.role };
    return next();
  } catch (error) {
    return next(error);
  }
}

export function requireAdmin(request, _response, next) {
  if (request.authUser?.role !== "ADMIN") return next(new AppError(403, "FORBIDDEN", "You do not have permission to access this resource."));
  return next();
}

export function requireTrustedOrigin(request, _response, next) {
  const origin = request.get("origin");
  if (origin && !env.corsOrigins.includes(origin)) return next(new AppError(403, "ORIGIN_FORBIDDEN", "This request origin is not allowed."));
  return next();
}
