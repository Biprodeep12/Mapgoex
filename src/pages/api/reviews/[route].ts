import type { NextApiRequest, NextApiResponse } from "next";
import { connectToDatabase } from "@/utils/mongodb";
import ReviewRoute from "@/models/reviewRoute";
import BusRouteInfoModel from "@/models/busRouteInfo";
import { verifyUser } from "@/lib/serverAuth";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { route } = req.query;
  if (typeof route !== "string" || !/^[\w-]{1,20}$/.test(route)) {
    return res.status(400).json({ error: "Invalid route" });
  }

  try {
    if (req.method === "GET") {
      await connectToDatabase();
      const doc = await ReviewRoute.findOne({ routeName: route }).lean<{ reviews?: unknown[] }>();
      return res.status(200).json([...(doc?.reviews ?? [])].reverse());
    }

    if (req.method === "POST") {
      const user = await verifyUser(req);
      if (!user) return res.status(401).json({ error: "Please sign in to leave a review." });

      const rating = Number(req.body?.rating);
      const comment = typeof req.body?.comment === "string" ? req.body.comment.trim().slice(0, 500) : "";
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        return res.status(400).json({ error: "Choose a rating from 1 to 5 stars." });
      }
      if (!comment) return res.status(400).json({ error: "Write a few words about your trip." });

      await connectToDatabase();
      if (!(await BusRouteInfoModel.exists({ Route: route }))) {
        return res.status(404).json({ error: "That route no longer exists." });
      }

      // Name and photo come from the verified account, not from the request.
      const review = { userImage: user.photo, userName: user.name, time: new Date().toISOString(), rating, comment };
      await ReviewRoute.updateOne({ routeName: route }, { $push: { reviews: review } }, { upsert: true });
      return res.status(201).json(review);
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (error) {
    console.error("Review request failed:", error);
    return res.status(500).json({ error: "Could not load reviews right now." });
  }
}
