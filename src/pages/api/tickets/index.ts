import type { NextApiRequest, NextApiResponse } from "next";
import { connectToDatabase } from "@/utils/mongodb";
import TicketModel from "@/models/ticketInfo";
import BusRouteInfoModel from "@/models/busRouteInfo";
import { verifyUser } from "@/lib/serverAuth";
import { FARE, farePerTicket } from "@/lib/fare";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const user = await verifyUser(req);
  if (!user) return res.status(401).json({ error: "Please sign in again." });

  try {
    await connectToDatabase();

    if (req.method === "GET") {
      const doc = await TicketModel.findOne({ uuid: user.uid }).lean<{ tickets?: unknown[] }>();
      return res.status(200).json([...(doc?.tickets ?? [])].reverse());
    }

    const { route, fromStopId, toStopId } = req.body ?? {};
    const count = Number(req.body?.count);
    if (typeof route !== "string" || typeof fromStopId !== "string" || typeof toStopId !== "string") {
      return res.status(400).json({ error: "Choose a route and both stops." });
    }
    if (!Number.isInteger(count) || count < 1 || count > FARE.maxTickets) {
      return res.status(400).json({ error: `You can book 1 to ${FARE.maxTickets} tickets at a time.` });
    }

    const routeDoc = await BusRouteInfoModel.findOne({ Route: route }).lean();
    if (!routeDoc) return res.status(404).json({ error: "That route no longer exists." });
    const stops = routeDoc.busStops as unknown as Array<{ stopId: string; name: string }>;
    const from = stops.findIndex((s) => s.stopId === fromStopId);
    const to = stops.findIndex((s) => s.stopId === toStopId);
    if (from < 0 || to < 0 || from === to) {
      return res.status(400).json({ error: "Pick two different stops on this route." });
    }

    // The fare is always worked out here, never taken from the browser.
    const ticket = {
      route,
      count,
      source: stops[from].name,
      destination: stops[to].name,
      payment: farePerTicket(Math.abs(to - from)) * count,
      time: new Date(),
    };
    await TicketModel.updateOne({ uuid: user.uid }, { $push: { tickets: ticket } }, { upsert: true });
    return res.status(201).json(ticket);
  } catch (error) {
    console.error("Ticket request failed:", error);
    return res.status(500).json({ error: "Something went wrong with your tickets. Please try again." });
  }
}
