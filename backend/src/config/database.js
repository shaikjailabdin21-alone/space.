import mongoose from "mongoose";
import { env } from "./environment.js";

export async function connectDatabase() {
  if (!env.mongoUri) return false;
  await mongoose.connect(env.mongoUri);
  return true;
}
