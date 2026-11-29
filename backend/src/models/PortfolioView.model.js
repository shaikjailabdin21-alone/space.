import mongoose from "mongoose";

const portfolioViewSchema = new mongoose.Schema({
  portfolioId: { type: mongoose.Schema.Types.ObjectId, ref: "Portfolio", required: true, index: true },
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  visitorId: { type: String, required: true },
  viewedAt: { type: Date, default: Date.now, index: true },
  referral: { type: String, default: "direct" },
  device: { type: String, enum: ["desktop", "mobile", "tablet", "unknown"], default: "unknown" },
}, { versionKey: false });
portfolioViewSchema.index({ ownerId: 1, viewedAt: -1 });
export const PortfolioView = mongoose.models.PortfolioView ?? mongoose.model("PortfolioView", portfolioViewSchema);
