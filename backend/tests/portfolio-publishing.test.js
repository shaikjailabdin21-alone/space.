import assert from "node:assert/strict";
import { mock, test } from "node:test";
import mongoose from "mongoose";
import { portfolioController } from "../src/controllers/portfolio.controller.js";
import { Portfolio } from "../src/models/Portfolio.model.js";
import { PortfolioView } from "../src/models/PortfolioView.model.js";

function responseCapture() {
  return { statusCode: 200, body: null, headers: {}, status(code) { this.statusCode = code; return this; }, set(name,value) { this.headers[name]=value;return this; }, json(body) { this.body = body; return this; } };
}

test("portfolio creation stores the selected template registry ID", async (context) => {
  const id = new mongoose.Types.ObjectId();
  let created;
  context.mock.method(Portfolio, "create", async (input) => { created = input; return { ...input, _id: id }; });
  const response = responseCapture();
  await portfolioController.create({ authUser: { id: "owner-1" }, get: () => undefined, body: { title: "My Portfolio", templateId: "data-scientist", content: {}, design: {}, status: "PUBLISHED" } }, response);
  assert.equal(created.templateId, "data-scientist");
  assert.equal(created.template, "data-scientist");
  assert.equal(response.body.data.portfolio.templateId, "data-scientist");
  assert.equal(response.body.data.portfolio.status, "PUBLISHED");
  assert.match(response.body.data.portfolio.publicUrl, /^https:\/\/.+\.fullnesslabs\.online$/);
});

test("publish-on-create is a single insert and retries reuse the idempotency key", async (context) => {
  const key = "a9f2c725-8fc6-4dc3-9d9c-2fbbf42d267a";
  const created = { _id: new mongoose.Types.ObjectId(), status: "PUBLISHED", publicUrl: "https://ari.fullnesslabs.online" };
  let write;
  context.mock.method(Portfolio, "findOneAndUpdate", async (...args) => { write = args; return created; });
  const request = { authUser: { id: "owner-1" }, get: () => key, body: { title: "Ari", templateId: "minimal", content: {}, status: "PUBLISHED" } };
  const response = responseCapture();
  const retryResponse = responseCapture();
  await portfolioController.create(request, response);
  await portfolioController.create(request, retryResponse);
  assert.equal(write[0].idempotencyKey, key);
  assert.equal(write[2].upsert, true);
  assert.equal(response.body.data.portfolio, created);
  assert.equal(retryResponse.body.data.portfolio, created);
});

test("portfolio model retains profile and project image metadata in content", () => {
  const media = [
    { slot: "personal.photo", secureUrl: "https://res.cloudinary.com/demo/image/upload/profile.jpg", publicId: "fulnesslabs/owner/upload-profile", format: "jpg" },
    { slot: "projects.0.image", secureUrl: "https://res.cloudinary.com/demo/image/upload/project.jpg", publicId: "fulnesslabs/owner/upload-project", format: "jpg" },
  ];
  const portfolio = new Portfolio({ ownerId: new mongoose.Types.ObjectId(), title: "Ari Portfolio", content: { media } });
  assert.deepEqual(portfolio.content.media, media);
  assert.equal(portfolio.validateSync(), undefined);
});

test("owned portfolio save can persist content and publish status in one database update", async (context) => {
  const id = new mongoose.Types.ObjectId();
  let update;
  context.mock.method(Portfolio, "findOneAndUpdate", async (...args) => { update = args; return { _id: id, status: "PUBLISHED", templateId: "creative" }; });
  const response = responseCapture();
  await portfolioController.update({ params: { id: String(id) }, authUser: { id: "owner-1" }, body: { title: "Ari Portfolio", templateId: "creative", content: { personal: { name: "Ari" } }, design: {}, status: "PUBLISHED" } }, response);
  assert.equal(update[1].$set.status, "PUBLISHED");
  assert.equal(update[1].$set.templateId, "creative");
  assert.match(update[1].$set.publicUrl, /^https:\/\/.+\.fullnesslabs\.online$/);
});

test("publishing assigns a URL-safe unique slug and public subdomain URL", async (context) => {
  const id = new mongoose.Types.ObjectId();
  const portfolio = { _id: id, title: "My Portfolio", content: { personal: { name: "Ari Example" } }, status: "DRAFT", slug: undefined, save: async () => {} };
  context.mock.method(Portfolio, "findOne", async () => portfolio);
  const response = responseCapture();
  await portfolioController.togglePublish({ params: { id: String(id) }, authUser: { id: "owner-1" }, body: { status: "PUBLISHED" } }, response);
  assert.match(portfolio.slug, /^ari-example-[a-f\d]{24}$/);
  assert.ok(portfolio.slug.length <= 63, "slug must fit within a DNS label");
  assert.equal(portfolio.publicUrl, `https://${portfolio.slug}.fullnesslabs.online`);
  assert.equal(portfolio.status, "PUBLISHED");
});

test("public retrieval filters to published portfolios and excludes the owner ID", async (context) => {
  const ownerId = new mongoose.Types.ObjectId();
  let query;
  const portfolio = { _id: new mongoose.Types.ObjectId(), ownerId, slug: "ari-example", status: "PUBLISHED", templateId: "minimal", content: { media: [{ publicId: "asset-id", secureUrl: "https://res.cloudinary.com/cloud/image/upload/asset", signature: "upload-proof", uploadId: "private-upload-id", contentHash: "private-file-hash" }] } };
  context.mock.method(Portfolio, "findOne", (filter) => { query = filter; return { select: () => ({ lean: async () => portfolio }) }; });
  context.mock.method(PortfolioView, "create", async () => { throw new Error("analytics unavailable"); });
  const response = responseCapture();
  await portfolioController.publicGet({ params: { slug: "ari-example" }, ip: "127.0.0.1", socket: {}, get: () => "test" }, response);
  assert.deepEqual(query, { slug: "ari-example", status: "PUBLISHED" });
  assert.equal(response.body.data.portfolio.templateId, "minimal");
  assert.equal(response.body.data.portfolio.ownerId, undefined);
  assert.equal(response.body.data.portfolio.content.media[0].signature, undefined);
  assert.equal(response.body.data.portfolio.content.media[0].uploadId, undefined);
  assert.equal(response.body.data.portfolio.content.media[0].contentHash, undefined);
  assert.equal(response.body.data.portfolio.content.media[0].secureUrl, "https://res.cloudinary.com/cloud/image/upload/asset");
});

test("public retrieval returns not found for drafts and unknown slugs", async (context) => {
  context.mock.method(Portfolio, "findOne", () => ({ select: () => ({ lean: async () => null }) }));
  await assert.rejects(
    portfolioController.publicGet({ params: { slug: "not-published" } }, responseCapture()),
    { status: 404, code: "PORTFOLIO_NOT_FOUND" },
  );
});
