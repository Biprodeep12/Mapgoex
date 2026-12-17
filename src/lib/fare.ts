// Fare rule shared by the booking UI and the tickets API (the API is the source of truth).
export const FARE = { base: 10, stopsPerBlock: 3, perBlock: 2, maxTickets: 10 } as const;

export function farePerTicket(stopsApart: number): number {
  if (stopsApart <= 0) return 0;
  const blocks = Math.ceil(stopsApart / FARE.stopsPerBlock);
  return FARE.base + (blocks - 1) * FARE.perBlock;
}

export const TICKET_VALID_MS = 24 * 60 * 60 * 1000;
