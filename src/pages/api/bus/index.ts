import type { NextApiRequest, NextApiResponse } from "next";
import { connectToDatabase } from "@/utils/mongodb";
import BusRouteInfoModel from "@/models/busRouteInfo";
import { BusData } from "@/types/bus";

export default async function handler(req: NextApiRequest, res: NextApiResponse<BusData[] | { error: string }>) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  try {
    await connectToDatabase();
    const routes = await BusRouteInfoModel.find({}, { _id: 0, __v: 0, "busStops._id": 0 }).sort({ Route: 1 }).lean();
    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=3600");
    return res.status(200).json(routes as BusData[]);
  } catch (error) {
    console.error("Could not load routes:", error);
    return res.status(500).json({ error: "Could not load bus routes." });
  }
}
