import { Router } from "express";
import { authController } from "../controllers/auth.controller.js";
import { requireAuth, requireTrustedOrigin } from "../middleware/auth.middleware.js";
import { authLimiter } from "../middleware/rateLimit.middleware.js";

export const authRoutes = Router();

authRoutes.post("/register", authLimiter, authController.register);
authRoutes.post("/login", authLimiter, authController.login);
authRoutes.post("/refresh-token", requireTrustedOrigin, authController.refresh);
authRoutes.post("/refresh", requireTrustedOrigin, authController.refresh);
authRoutes.post("/logout", requireTrustedOrigin, authController.logout);
authRoutes.get("/me", requireAuth, authController.me);
authRoutes.patch("/me", requireAuth, authController.updateProfile);
