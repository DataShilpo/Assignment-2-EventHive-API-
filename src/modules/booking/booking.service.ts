import { withTransaction } from "../../config/db.js";
import type { AuthUser } from "../../types/express.js";
import { AppError } from "../../utils/AppError.js";
import { findEventByIdForUpdate } from "../event/event.repository.js";
import * as bookingRepository from "./booking.repository.js";
import type { CreateBookingInput } from "./booking.schema.js";
import type { BookingRow, UserBooking } from "./booking.types.js";

const hasPassed = (date: Date): boolean => date.getTime() <= Date.now();

export const createBooking = (user: AuthUser, input: CreateBookingInput): Promise<BookingRow> =>
  withTransaction(async (client) => {
    // 1. Find the event (row is locked, so two buyers can't grab the same last seat)
    const event = await findEventByIdForUpdate(input.event_id, client);
    if (!event) {
      throw new AppError(404, "Event not found");
    }

    // 2. Organizers cannot book their own events
    if (event.organizer_id === user.id) {
      throw new AppError(403, "Organizers cannot book tickets for their own events");
    }

    // 3. Event must not have started yet
    if (hasPassed(event.date)) {
      throw new AppError(400, "Cannot book tickets for an event that has already passed");
    }

    // 4. Enough seats?
    if (event.available_seats < input.tickets_booked) {
      throw new AppError(400, "Insufficient available seats for this event");
    }

    // 5 + 6. Insert booking (price calculated in SQL) and decrement seats
    const booking = await bookingRepository.createBooking(
      { eventId: event.id, attendeeId: user.id, ticketsBooked: input.tickets_booked },
      client,
    );
    await bookingRepository.decrementAvailableSeats(event.id, input.tickets_booked, client);

    return booking;
  });

export const getUserBookings = (user: AuthUser): Promise<UserBooking[]> =>
  bookingRepository.findBookingsByAttendee(user.id);

export const cancelBooking = (user: AuthUser, bookingId: number): Promise<BookingRow> =>
  withTransaction(async (client) => {
    // 1. Exists? Owned by the caller?
    const initial = await bookingRepository.findBookingById(bookingId, client);
    if (!initial) {
      throw new AppError(404, "Booking not found");
    }
    if (initial.attendee_id !== user.id) {
      throw new AppError(403, "You can only cancel your own bookings");
    }

    // Lock the event first (same order as createBooking/updateEvent), then re-read the booking
    const event = await findEventByIdForUpdate(initial.event_id, client);
    const booking = event ? await bookingRepository.findBookingByIdForUpdate(bookingId, client) : null;
    if (!event || !booking) {
      throw new AppError(404, "Booking not found");
    }

    // 2. Already cancelled?
    if (booking.status === "cancelled") {
      throw new AppError(409, "Booking is already cancelled");
    }

    // 3. Event already started?
    if (hasPassed(event.date)) {
      throw new AppError(400, "Cannot cancel a booking after the event has started");
    }

    // 4. Cancel + give the seats back
    const cancelled = await bookingRepository.markBookingCancelled(bookingId, client);
    await bookingRepository.incrementAvailableSeats(event.id, booking.tickets_booked, client);

    return cancelled;
  });
