import mongoose from "mongoose";
import { Portfolio } from "../models/Portfolio.model.js";
import { AppError } from "../utils/app-error.js";
import { getCloudinary } from "../config/cloudinary.js";
import { PortfolioView } from "../models/PortfolioView.model.js";
import { createHash, randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { env } from "../config/environment.js";

export const TEMPLATE_IDS = ["developer", "minimal", "creative", "corporate", "midnight", "luxury", "cyberpunk", "glass", "student", "freelancer", "ai-engineer", "data-scientist", "aurora", "editorial"];

function portfolioUrl(slug) {
  const domain = process.env.PUBLIC_PORTFOLIO_DOMAIN || "fullnesslabs.online";
  return `https://${slug}.${domain}`;
}

function slugFor(portfolioId, content, title) {
  const base = String(content?.personal?.name || title).normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 38) || "portfolio";
  return `${base}-${String(portfolioId)}`;
}

function validateMedia(content, ownerId) {
  const assets = Array.isArray(content?.media) ? content.media : [];
  if (!assets.length) return;
  const cloudinary = getCloudinary();
  for (const asset of assets) {
    let imageUrl;
    try { imageUrl = new URL(asset?.secureUrl); } catch {}
    const ownerAssetId = new RegExp(`^fulnesslabs/${String(ownerId).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/[\\da-f-]{36}$`, "i");
    const isPdf = asset?.format === "pdf";
    const validFormat = ["jpg", "jpeg", "png", "webp", "avif", "gif", "pdf"].includes(asset?.format);
    const sizeLimit = isPdf ? 15 * 1024 * 1024 : 10 * 1024 * 1024;
    if (!asset || typeof asset.publicId !== "string" || !ownerAssetId.test(asset.publicId) || !imageUrl || imageUrl.protocol !== "https:" || imageUrl.hostname !== "res.cloudinary.com" || (env.cloudinaryCloudName && !imageUrl.pathname.startsWith(`/${env.cloudinaryCloudName}/`)) || !["image", "raw"].includes(asset.resourceType) || !validFormat || !Number.isFinite(asset.bytes) || asset.bytes < 0 || asset.bytes > sizeLimit || !Number.isInteger(asset.version) || typeof asset.signature !== "string" || !cloudinary.utils.verify_api_response_signature(asset.publicId, asset.version, asset.signature)) {
      throw new AppError(400, "MEDIA_INVALID", "One or more uploaded portfolio assets are invalid.");
    }
  }
}

function logPublishTiming(request, stages, totalMs) {
  console.info("portfolio.publish.timing", { requestId: request.id || randomUUID(), ownerId: String(request.authUser?.id || ""), portfolioId: request.params?.id, stagesMs: stages, totalMs: Number(totalMs.toFixed(1)) });
}

function validId(id) {
  if (!mongoose.isValidObjectId(id)) throw new AppError(404, "PORTFOLIO_NOT_FOUND", "Portfolio not found.");
}

export const portfolioController = {
  async publicGet(request, response) {
    const started = performance.now();
    const dbStarted = performance.now();
    const portfolio = await Portfolio.findOne({ slug: request.params.slug, status: "PUBLISHED" }).select("title description template templateId content design slug publicUrl publishedAt ownerId").lean();
    const databaseMs = performance.now() - dbStarted;
    if (!portfolio) {
      response.set("Cache-Control", "no-store");
      throw new AppError(404, "PORTFOLIO_NOT_FOUND", "Published portfolio not found.");
    }
    const address = request.ip || request.socket.remoteAddress || "unknown";
    const visitorId = createHash("sha256").update(address).digest("hex");
    const agent = request.get("user-agent") || "";
    const device = /tablet|ipad/i.test(agent) ? "tablet" : /mobile|android|iphone/i.test(agent) ? "mobile" : "desktop";
    void Promise.resolve().then(() => PortfolioView.create({ portfolioId: portfolio._id, ownerId: portfolio.ownerId, visitorId, device, referral: safeReferral(request.get("referer")) })).catch(() => {
      // Analytics must not make an otherwise available published portfolio fail.
      console.warn("Portfolio view tracking failed.");
    });
    const publicPortfolio = { ...portfolio };
    delete publicPortfolio.ownerId;
    if (Array.isArray(publicPortfolio.content?.media)) publicPortfolio.content = { ...publicPortfolio.content, media: publicPortfolio.content.media.map((asset) => { if (!asset || typeof asset !== "object") return asset; const publicAsset = { ...asset }; delete publicAsset.signature; delete publicAsset.uploadId; delete publicAsset.contentHash; return publicAsset; }) };
    response.set("Cache-Control", "public, max-age=0, must-revalidate");
    console.info("portfolio.public-fetch.timing", { slug: request.params.slug, databaseMs: Number(databaseMs.toFixed(1)), totalMs: Number((performance.now() - started).toFixed(1)) });
    response.json({ data: { portfolio: publicPortfolio } });
  },
  async get(request, response) {
    validId(request.params.id);
    const portfolio = await Portfolio.findOne({ _id: request.params.id, ownerId: request.authUser.id }).lean();
    if (!portfolio) throw new AppError(404, "PORTFOLIO_NOT_FOUND", "Portfolio not found.");
    response.json({ data: { portfolio } });
  },
  async list(request, response) {
    const portfolios = await Portfolio.find({ ownerId: request.authUser.id }).sort({ updatedAt: -1 }).lean();
    response.json({ data: { portfolios } });
  },
  async create(request, response) {
    const started = performance.now();
    const title = typeof request.body?.title === "string" ? request.body.title.trim() : "";
    const description = typeof request.body?.description === "string" ? request.body.description.trim() : "";
    if (title.length < 2 || title.length > 100 || description.length > 500) throw new AppError(400, "VALIDATION_ERROR", "Enter a portfolio title between 2 and 100 characters.");
    const templateId = normalizeTemplate(request.body?.templateId ?? request.body?.template);
    const content = safeObject(request.body?.content);
    const design = safeObject(request.body?.design);
    const assetCheckStarted = performance.now();
    validateMedia(content, request.authUser.id);
    const assetValidationMs = performance.now() - assetCheckStarted;
    const status = request.body?.status ?? "DRAFT";
    if (!["DRAFT", "PUBLISHED"].includes(status)) throw new AppError(400, "VALIDATION_ERROR", "Status must be DRAFT or PUBLISHED.");
    const idempotencyKey = request.get("idempotency-key");
    if (idempotencyKey && !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(idempotencyKey)) throw new AppError(400, "VALIDATION_ERROR", "The request key is invalid.");
    const validatedAt = performance.now();
    const id = new mongoose.Types.ObjectId();
    const slugStarted = performance.now();
    const slug = slugFor(id, content, title);
    const publicUrl = status === "PUBLISHED" ? portfolioUrl(slug) : "";
    const slugMs = performance.now() - slugStarted;
    const data = { _id: id, ownerId: request.authUser.id, title, description, template: templateId, templateId, slug, publicUrl, content, design, status, publishedAt: status === "PUBLISHED" ? new Date() : null, ...(idempotencyKey ? { idempotencyKey } : {}) };
    const dbStarted = performance.now();
    let portfolio;
    if (idempotencyKey) {
      try {
        portfolio = await Portfolio.findOneAndUpdate({ ownerId: request.authUser.id, idempotencyKey }, { $setOnInsert: data }, { new: true, upsert: true, runValidators: true });
      } catch (error) {
        if (error?.code !== 11000) throw error;
        portfolio = await Portfolio.findOne({ ownerId: request.authUser.id, idempotencyKey });
      }
    } else portfolio = await Portfolio.create(data);
    const dbMs = performance.now() - dbStarted;
    const timings = { validation: validatedAt - started, assetValidation: assetValidationMs, slugAndUrl: slugMs, database: dbMs };
    if (status === "PUBLISHED") logPublishTiming(request, timings, performance.now() - started);
    response.status(201).json({ data: { portfolio }, meta: { timingsMs: timings } });
  },
  async update(request, response) {
    const started = performance.now();
    validId(request.params.id);
    const updates = {};
    if (typeof request.body?.title === "string") {
      const title = request.body.title.trim();
      if (title.length < 2 || title.length > 100) throw new AppError(400, "VALIDATION_ERROR", "Title must be between 2 and 100 characters.");
      updates.title = title;
    }
    if (typeof request.body?.description === "string") {
      const description = request.body.description.trim();
      if (description.length > 500) throw new AppError(400, "VALIDATION_ERROR", "Description must be 500 characters or fewer.");
      updates.description = description;
    }
    if (request.body?.templateId !== undefined || request.body?.template !== undefined) {
      const templateId = normalizeTemplate(request.body.templateId ?? request.body.template);
      updates.templateId = templateId;
      updates.template = templateId;
    }
    if (request.body?.content !== undefined) updates.content = safeObject(request.body.content);
    if (request.body?.design !== undefined) updates.design = safeObject(request.body.design);
    let slugMs = 0;
    if (request.body?.status !== undefined) {
      if (!["DRAFT", "PUBLISHED"].includes(request.body.status)) throw new AppError(400, "VALIDATION_ERROR", "Status must be DRAFT or PUBLISHED.");
      updates.status = request.body.status;
      if (request.body.status === "PUBLISHED") {
        const content = updates.content ?? {};
        const slugStarted = performance.now();
        updates.slug = slugFor(request.params.id, content, updates.title ?? "Portfolio");
        updates.publicUrl = portfolioUrl(updates.slug);
        updates.publishedAt = new Date();
        slugMs = performance.now() - slugStarted;
      } else {
        updates.publicUrl = "";
        updates.publishedAt = null;
      }
    }
    if (!Object.keys(updates).length) throw new AppError(400, "VALIDATION_ERROR", "There are no portfolio changes to save.");
    const assetCheckStarted = performance.now();
    if (updates.content) validateMedia(updates.content, request.authUser.id);
    const assetValidationMs = performance.now() - assetCheckStarted;
    const validatedAt = performance.now();
    const dbStarted = performance.now();
    const portfolio = await Portfolio.findOneAndUpdate({ _id: request.params.id, ownerId: request.authUser.id }, { $set: updates }, { new: true, runValidators: true });
    if (!portfolio) throw new AppError(404, "PORTFOLIO_NOT_FOUND", "Portfolio not found.");
    const dbMs = performance.now() - dbStarted;
    const timings = { validation: validatedAt - started, assetValidation: assetValidationMs, slugAndUrl: slugMs, database: dbMs };
    if (request.body?.status === "PUBLISHED") logPublishTiming(request, timings, performance.now() - started);
    response.json({ data: { portfolio }, meta: { timingsMs: timings } });
  },
  async remove(request, response) {
    validId(request.params.id);
    const portfolio = await Portfolio.findOneAndDelete({ _id: request.params.id, ownerId: request.authUser.id });
    if (!portfolio) throw new AppError(404, "PORTFOLIO_NOT_FOUND", "Portfolio not found.");
    response.json({ data: { deleted: true } });
  },
  async togglePublish(request, response) {
    const started = performance.now();
    validId(request.params.id);
    const readStarted = performance.now();
    const portfolio = await Portfolio.findOne({ _id: request.params.id, ownerId: request.authUser.id });
    const readMs = performance.now() - readStarted;
    if (!portfolio) throw new AppError(404, "PORTFOLIO_NOT_FOUND", "Portfolio not found.");
    const assetCheckStarted = performance.now();
    validateMedia(portfolio.content, request.authUser.id);
    const assetValidationMs = performance.now() - assetCheckStarted;
    const requestedStatus = request.body?.status;
    if (requestedStatus !== undefined && !["DRAFT", "PUBLISHED"].includes(requestedStatus)) {
      throw new AppError(400, "VALIDATION_ERROR", "Status must be DRAFT or PUBLISHED.");
    }
    portfolio.status = requestedStatus ?? (portfolio.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED");
    const slugStarted = performance.now();
    if (portfolio.status === "PUBLISHED" && !portfolio.slug) {
      portfolio.slug = slugFor(portfolio._id, portfolio.content, portfolio.title);
    }
    if (portfolio.status === "PUBLISHED") portfolio.publicUrl = portfolioUrl(portfolio.slug);
    else portfolio.publicUrl = "";
    const slugMs = performance.now() - slugStarted;
    portfolio.publishedAt = portfolio.status === "PUBLISHED" ? new Date() : null;
    const saveStarted = performance.now();
    await portfolio.save();
    const saveMs = performance.now() - saveStarted;
    const timings = { ownershipRead: readMs, assetValidation: assetValidationMs, slugAndUrl: slugMs, databaseSave: saveMs };
    if (portfolio.status === "PUBLISHED") logPublishTiming(request, timings, performance.now() - started);
    response.json({ data: { portfolio }, meta: { timingsMs: timings } });
  },
  uploadSignature(request, response) {
    const started = performance.now();
    const cloudinary = getCloudinary();
    const uploadId = request.body?.uploadId;
    if (typeof uploadId !== "string" || !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(uploadId)) throw new AppError(400, "VALIDATION_ERROR", "A valid upload ID is required.");
    const timestamp = Math.floor(Date.now() / 1000);
    const publicId = `fulnesslabs/${request.authUser.id}/${uploadId}`;
    const params = { timestamp, public_id: publicId, overwrite: true };
    const signature = cloudinary.utils.api_sign_request(params, cloudinary.config().api_secret);
    console.info("portfolio.upload-signature.timing", { uploadId, durationMs: Number((performance.now() - started).toFixed(1)) });
    response.json({ data: { timestamp, signature, publicId, cloudName: cloudinary.config().cloud_name, apiKey: cloudinary.config().api_key } });
  },
};

function safeReferral(value) {
  try { return value ? new URL(value).hostname.slice(0, 120) : "direct"; } catch { return "direct"; }
}

function safeObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const json = JSON.stringify(value);
  if (json.length > 200_000) throw new AppError(400, "VALIDATION_ERROR", "Portfolio content is too large.");
  return JSON.parse(json);
}

function normalizeTemplate(value) {
  const candidate = typeof value === "string" ? value.trim().toLowerCase() : "midnight";
  if (!TEMPLATE_IDS.includes(candidate)) throw new AppError(400, "TEMPLATE_NOT_FOUND", "Choose an available portfolio template.");
  return candidate;
}
