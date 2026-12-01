import { z } from "zod";
import { positiveInt } from "../../utils/schemas.js";

export const createBookingSchema = z.object({
  event_id: positiveInt("Event id"),
  tickets_booked: positiveInt("Tickets booked"),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
