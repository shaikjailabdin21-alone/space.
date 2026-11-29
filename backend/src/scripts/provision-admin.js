import { connectDatabase } from "../config/database.js";
import { env } from "../config/environment.js";
import { User } from "../models/User.model.js";
import mongoose from "mongoose";

try {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!email) throw new Error("ADMIN_EMAIL is required");
  if (!env.mongoUri) throw new Error("MONGODB_URI is required");
  await connectDatabase();
  const updated = await User.findOneAndUpdate(
    { email, emailVerified: true, isActive: true },
    { $set: { role: "ADMIN" } },
    { new: true },
  );
  if (!updated) throw new Error("No active, verified account matched ADMIN_EMAIL");
  console.info("Admin role provisioned for the selected verified account.");
} catch {
  console.error("Admin provisioning failed. Check that configuration is complete and the selected account exists and is verified.");
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
