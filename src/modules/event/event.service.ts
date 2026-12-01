import { withTransaction } from "../../config/db.js";
import type { AuthUser } from "../../types/express.js";
import { AppError } from "../../utils/AppError.js";
import * as eventRepository from "./event.repository.js";
import { updateEventSchema, type CreateEventInput } from "./event.schema.js";
import type { EventRow, EventWithOrganizer } from "./event.types.js";

export const createEvent = (user: AuthUser, input: CreateEventInput): Promise<EventRow> =>
  // organizer_id always comes from the verified token, never from the request body
  eventRepository.createEvent(user.id, input);

export const getAllEvents = (search?: string): Promise<EventRow[]> =>
  eventRepository.findAllEvents(search || undefined);

export const getEventById = async (id: number): Promise<EventWithOrganizer> => {
  const event = await eventRepository.findEventWithOrganizer(id);
  if (!event) {
    throw new AppError(404, "Event not found");
  }
  return event;
};

export const updateEvent = (user: AuthUser, id: number, body: unknown): Promise<EventRow> =>
  withTransaction(async (client) => {
    // Lock the event row so seat changes can't race with bookings
    const event = await eventRepository.findEventByIdForUpdate(id, client);
    if (!event) {
      throw new AppError(404, "Event not found");
    }
    // Permission check comes AFTER the 404 check: only the organizer who created the event may edit it
    if (user.role !== "organizer" || event.organizer_id !== user.id) {
      throw new AppError(403, "You can only update your own events");
    }

    // Body is validated last; a ZodError becomes a 400 "Validation Error" in the error middleware
    const input = updateEventSchema.parse(body ?? {});

    let availableSeats: number | undefined;
    if (input.total_seats !== undefined) {
      const sold = await eventRepository.countConfirmedTickets(id, client);
      availableSeats = input.total_seats - sold;
      if (availableSeats < 0) {
        throw new AppError(400, "Total seats cannot be lower than the number of tickets already sold");
      }
    }

    return eventRepository.updateEvent(id, input, availableSeats, client);
  });

export const deleteEvent = (user: AuthUser, id: number): Promise<void> =>
  withTransaction(async (client) => {
    const event = await eventRepository.findEventByIdForUpdate(id, client);
    if (!event) {
      throw new AppError(404, "Event not found");
    }
    if (user.role !== "organizer" || event.organizer_id !== user.id) {
      throw new AppError(403, "You can only delete your own events");
    }

    const confirmed = await eventRepository.countConfirmedBookings(id, client);
    if (confirmed > 0) {
      throw new AppError(400, "Cannot delete an event that has confirmed bookings");
    }

    // Remaining cancelled bookings are removed by ON DELETE CASCADE
    await eventRepository.deleteEvent(id, client);
  });
