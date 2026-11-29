import mongoose from "mongoose";
import { Portfolio } from "../models/Portfolio.model.js";
import { PortfolioView } from "../models/PortfolioView.model.js";

export const analyticsController = {
  async summary(request, response) {
    const parsed = Number(request.query.days ?? 30);
    const days = [1, 7, 30, 90].includes(parsed) ? parsed : 30;
    const since = new Date(Date.now() - days * 86400000);
    const ownerId = request.authUser.id;
    const [views, unique, portfolios, daily] = await Promise.all([
      PortfolioView.countDocuments({ ownerId, viewedAt: { $gte: since } }),
      PortfolioView.distinct("visitorId", { ownerId, viewedAt: { $gte: since } }),
      Portfolio.aggregate([{ $match: { ownerId: new mongoose.Types.ObjectId(ownerId) } }, { $lookup: { from: "portfolioviews", localField: "_id", foreignField: "portfolioId", as: "events" } }, { $project: { title: 1, views: { $size: { $filter: { input: "$events", as: "event", cond: { $gte: ["$$event.viewedAt", since] } } } } } }, { $sort: { views: -1 } }, { $limit: 10 }]),
      PortfolioView.aggregate([{ $match: { ownerId: new mongoose.Types.ObjectId(ownerId), viewedAt: { $gte: since } } }, { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$viewedAt" } }, views: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    ]);
    const daysData = Array.from({ length: days }, (_, i) => { const date = new Date(Date.now() - (days - i - 1) * 86400000).toISOString().slice(0, 10); return { date, views: daily.find((item) => item._id === date)?.views ?? 0 }; });
    response.json({ data: { views, visitors: unique.length, portfolios: portfolios.map(({ title, views: count }) => ({ title, views: count })), days: daysData } });
  },
};
