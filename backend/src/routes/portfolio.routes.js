import { Router } from "express";
import { portfolioController, TEMPLATE_IDS } from "../controllers/portfolio.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";

export const portfolioRoutes = Router();
portfolioRoutes.get("/templates", (_request, response) => response.json({ data: { templates: TEMPLATE_IDS.map((id) => ({ id })) } }));
portfolioRoutes.get("/public/:slug", portfolioController.publicGet);
portfolioRoutes.use(requireAuth);
portfolioRoutes.get("/", portfolioController.list);
portfolioRoutes.post("/", portfolioController.create);
portfolioRoutes.post("/upload-signature", portfolioController.uploadSignature);
portfolioRoutes.get("/:id", portfolioController.get);
portfolioRoutes.patch("/:id", portfolioController.update);
portfolioRoutes.delete("/:id", portfolioController.remove);
portfolioRoutes.patch("/:id/publish", portfolioController.togglePublish);
