import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ["USER", "ADMIN"], default: "USER", required: true },
  emailVerified: { type: Boolean, default: false, required: true },
  isActive: { type: Boolean, default: true, required: true },
  avatar: { type: String, default: "" },
  refreshTokenHash: { type: String, default: null, select: false },
}, { timestamps: true, versionKey: false });

export const User = mongoose.models.User ?? mongoose.model("User", userSchema);
