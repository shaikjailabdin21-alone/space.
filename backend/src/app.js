import cors from "cors";
import cookieParser from "cookie-parser";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import mongoose from "mongoose";
import { env } from "./config/environment.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { authRoutes } from "./routes/auth.routes.js";
import { portfolioRoutes } from "./routes/portfolio.routes.js";
import { analyticsController } from "./controllers/analytics.controller.js";
import { requireAuth } from "./middleware/auth.middleware.js";
import { AppError } from "./utils/app-error.js";

export const app = express();

app.disable("x-powered-by");
app.use(helmet());
const corsOptions = {
  origin(origin, callback) {
    const isPortfolioSubdomain = (() => {
      try {
        const hostname = new URL(origin).hostname.toLowerCase();
        return hostname.endsWith(".fullnesslabs.online") && hostname.split(".").length === 3;
      } catch { return false; }
    })();
    const allowed = !origin || env.corsOrigins.includes(origin) || isPortfolioSubdomain;
    if (env.nodeEnv === "development") {
      // Log origin decisions only; never log request bodies, cookies, or headers.
      console.info("CORS origin check", {
        origin: origin ?? "<no origin>",
        allowed,
        reason: !origin ? "non-browser or same-origin request" : allowed ? "exact configured origin match" : "origin is not in the configured allowlist",
      });
    }
    if (allowed) return callback(null, true);
    return callback(new AppError(403, "CORS_ORIGIN_DENIED", "This website is not allowed to access the API."));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "Idempotency-Key"],
  optionsSuccessStatus: 204,
  maxAge: 600,
};
// The cors middleware responds to OPTIONS preflights before parsers, auth, or routes.
app.use(cors(corsOptions));
app.use(cookieParser());
app.use(express.json({ limit: "1mb" }));
app.use("/api", rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: "draft-8", legacyHeaders: false }));

app.get("/api/health", (_request, response) => {
  const database = mongoose.connection.readyState === 1 ? "connected" : env.mongoUri ? "disconnected" : "not_configured";
  response.status(200).json({ status: "ok", services: { database, authentication: env.authConfigured ? "configured" : "not_configured", email: env.smtpConfigured ? "configured" : "not_configured" } });
});

app.use("/api/auth", (request, _response, next) => {
  if (env.nodeEnv !== "test" && mongoose.connection.readyState !== 1) {
    return next(new AppError(503, "DATABASE_UNAVAILABLE", "Authentication services are temporarily unavailable."));
  }
  return next();
});
app.use("/api/auth", authRoutes);
app.use("/api/portfolios", portfolioRoutes);
app.get("/api/analytics", requireAuth, analyticsController.summary);
app.use(notFoundHandler);
app.use(errorHandler);
