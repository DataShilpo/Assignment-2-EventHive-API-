import { z } from "zod";
import { dateField, positiveInt, priceField, requiredString } from "../../utils/schemas.js";

export const createEventSchema = z.object({
  title: requiredString("Title", 255),
  description: requiredString("Description", 10_000),
  category: requiredString("Category", 100),
  date: dateField,
  location: requiredString("Location", 255),
  total_seats: positiveInt("Total seats"),
  price: priceField,
});

export const updateEventSchema = z
  .object({
    title: requiredString("Title", 255),
    description: requiredString("Description", 10_000),
    category: requiredString("Category", 100),
    date: dateField,
    location: requiredString("Location", 255),
    total_seats: positiveInt("Total seats"),
    price: priceField,
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, {
    message: "At least one field must be provided",
  });

export const listEventsQuerySchema = z.object({
  search: z.string({ error: "Search must be a string" }).trim().optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
