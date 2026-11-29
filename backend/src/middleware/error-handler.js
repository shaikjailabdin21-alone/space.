export function notFoundHandler(_request, response) {
  response.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found" } });
}

export function errorHandler(error, _request, response, _next) {
  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 600 ? error.status : 500;
  if (status >= 500) {
    const details = { status, code: error.code ?? "INTERNAL_ERROR", name: error.name ?? "Error" };
    if (process.env.NODE_ENV === "development") {
      // AppError messages are authored as safe operational messages. For unexpected
      // errors, avoid printing arbitrary messages that could contain request data.
      if (error.name === "AppError") details.message = error.message;
      else details.message = "Unexpected server failure; see sanitized stack below.";
      console.error("Request failed", details);
      if (error.name !== "AppError" && error.stack) {
        console.error("Request failure stack", sanitizeStack(error.stack));
      }
      if (error.cause instanceof Error) {
        console.error("Request failure cause", { name: error.cause.name, message: sanitizeMessage(error.cause.message) });
      }
    } else {
      console.error("Request failed", details);
    }
  }
  response.status(status).json({
    error: {
      code: error.code ?? (status >= 500 ? "INTERNAL_ERROR" : "REQUEST_ERROR"),
      message: status >= 500
        ? (process.env.NODE_ENV === "development" && error.name === "AppError" ? error.message : "An unexpected server error occurred")
        : error.message,
    },
  });
}

function sanitizeMessage(message) {
  let safe = String(message ?? "");
  for (const name of ["JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET", "OTP_HASH_SECRET", "SMTP_PASS", "MONGODB_URI"]) {
    const value = process.env[name];
    if (value && value.length >= 8) safe = safe.split(value).join("[REDACTED]");
  }
  return safe.replace(/(password|passwd|secret|token|otp|api[_ -]?key)(\s*[=:]\s*)[^\s,;]+/ig, "$1$2[REDACTED]");
}

function sanitizeStack(stack) {
  return sanitizeMessage(stack);
}
