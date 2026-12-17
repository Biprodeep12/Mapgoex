import type { NextApiRequest, NextApiResponse } from "next";
import { connectToDatabase } from "@/utils/mongodb";
import BusRouteInfoModel from "@/models/busRouteInfo";
import { BusData } from "@/types/bus";

export default async function handler(req: NextApiRequest, res: NextApiResponse<BusData | { error: string }>) {
  const { route } = req.query;
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (typeof route !== "string" || !/^[\w-]{1,20}$/.test(route)) {
    return res.status(400).json({ error: "Invalid route" });
  }
  try {
    await connectToDatabase();
    const busInfo = await BusRouteInfoModel.findOne({ Route: route.toUpperCase() }, { _id: 0, __v: 0, "busStops._id": 0 }).lean();
    if (!busInfo) return res.status(404).json({ error: "Route not found" });
    return res.status(200).json(busInfo as BusData);
  } catch (error) {
    console.error("Could not load route:", error);
    return res.status(500).json({ error: "Could not load this route." });
  }
}
