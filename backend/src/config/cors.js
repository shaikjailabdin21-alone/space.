import cors from "cors";
import { env } from "./environment.js";
import { AppError } from "../utils/app-error.js";

// CORS_ORIGINS and FRONTEND_URL are parsed and validated once by environment.js.
// Matching is deliberately exact because credentialed requests cannot use a wildcard.
export const corsOptions = Object.freeze({
  origin(origin, callback) {
    // Requests from curl, server-to-server clients, health checks, etc. have no Origin.
    if (!origin) return callback(null, true);
    if (env.corsOrigins.includes(origin)) return callback(null, true);
    console.warn("CORS origin denied", { origin });
    return callback(new AppError(403, "CORS_ORIGIN_DENIED", "This website is not allowed to access the API."));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "Idempotency-Key"],
  optionsSuccessStatus: 204,
  maxAge: 600,
});

export const corsMiddleware = cors(corsOptions);
