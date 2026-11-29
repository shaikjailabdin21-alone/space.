import mongoose from "mongoose";

const portfolioSchema = new mongoose.Schema({
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  title: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  description: { type: String, trim: true, maxlength: 500, default: "" },
  template: { type: String, trim: true, default: "midnight" },
  // Stable registry key used by the builder and public renderer. `template` is
  // retained for older clients and existing documents.
  templateId: { type: String, trim: true, lowercase: true, default: "midnight", index: true },
  slug: { type: String, trim: true, lowercase: true, unique: true, sparse: true, index: true },
  publicUrl: { type: String, trim: true, default: "" },
  idempotencyKey: { type: String, select: false },
  content: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
  design: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
  status: { type: String, enum: ["DRAFT", "PUBLISHED"], default: "DRAFT", index: true },
  publishedAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });

portfolioSchema.index({ ownerId:  1, updatedAt: -1 });
portfolioSchema.index({ slug: 1, status: 1 });
portfolioSchema.index({ ownerId: 1, idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $type: "string" } } });
export const Portfolio = mongoose.models.Portfolio ?? mongoose.model("Portfolio", portfolioSchema);
