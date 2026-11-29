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
import { corsMiddleware } from "./config/cors.js";

export const app = express();

app.disable("x-powered-by");
// CORS handles OPTIONS before body parsing, rate limits, authentication, and routes.
app.use(corsMiddleware);
app.use(helmet());
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use("/api", rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: "draft-8", legacyHeaders: false, skip: (request) => request.method === "OPTIONS" }));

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
