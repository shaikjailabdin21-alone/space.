import { app } from "./app.js";
import { connectDatabase } from "./config/database.js";
import { env } from "./config/environment.js";

try {
  const connected = await connectDatabase();
  if (!connected) console.warn("MongoDB is not configured; database features are unavailable.");
  app.listen(env.port, () => console.info(`API listening on port ${env.port} (${env.nodeEnv})`));
} catch {
  console.error("Server startup failed while connecting to MongoDB.");
  process.exitCode = 1;
}
