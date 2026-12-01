import { pool, type Queryable } from "../../config/db.js";
import type { BookingRow, UserBooking } from "./booking.types.js";

/**
 * total_price is computed inside PostgreSQL (NUMERIC math) so we never
 * do floating-point money arithmetic in JavaScript.
 */
export const createBooking = async (
  data: { eventId: number; attendeeId: number; ticketsBooked: number },
  db: Queryable = pool,
): Promise<BookingRow> => {
  const result = await db.query<BookingRow>(
    `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price)
     SELECT $1::int, $2::int, $3::int, price * $3::int
     FROM events WHERE id = $1::int
     RETURNING *`,
    [data.eventId, data.attendeeId, data.ticketsBooked],
  );
  return result.rows[0] as BookingRow;
};

export const decrementAvailableSeats = async (eventId: number, tickets: number, db: Queryable = pool): Promise<void> => {
  await db.query("UPDATE events SET available_seats = available_seats - $1 WHERE id = $2", [tickets, eventId]);
};

export const incrementAvailableSeats = async (eventId: number, tickets: number, db: Queryable = pool): Promise<void> => {
  await db.query("UPDATE events SET available_seats = available_seats + $1 WHERE id = $2", [tickets, eventId]);
};

export const findBookingsByAttendee = async (attendeeId: number, db: Queryable = pool): Promise<UserBooking[]> => {
  const result = await db.query<{
    id: number;
    tickets_booked: number;
    total_price: string;
    status: UserBooking["status"];
    created_at: Date;
    event_id: number;
    event_title: string;
    event_date: Date;
    event_location: string;
  }>(
    `SELECT b.id, b.tickets_booked, b.total_price, b.status, b.created_at,
            e.id AS event_id, e.title AS event_title, e.date AS event_date, e.location AS event_location
     FROM bookings b
     JOIN events e ON e.id = b.event_id
     WHERE b.attendee_id = $1
     ORDER BY b.created_at DESC, b.id DESC`,
    [attendeeId],
  );

  return result.rows.map((row) => ({
    id: row.id,
    event: { id: row.event_id, title: row.event_title, date: row.event_date, location: row.event_location },
    tickets_booked: row.tickets_booked,
    total_price: row.total_price,
    status: row.status,
    created_at: row.created_at,
  }));
};

export const findBookingById = async (id: number, db: Queryable = pool): Promise<BookingRow | null> => {
  const result = await db.query<BookingRow>("SELECT * FROM bookings WHERE id = $1", [id]);
  return result.rows[0] ?? null;
};

export const findBookingByIdForUpdate = async (id: number, db: Queryable): Promise<BookingRow | null> => {
  const result = await db.query<BookingRow>("SELECT * FROM bookings WHERE id = $1 FOR UPDATE", [id]);
  return result.rows[0] ?? null;
};

export const markBookingCancelled = async (id: number, db: Queryable = pool): Promise<BookingRow> => {
  const result = await db.query<BookingRow>(
    "UPDATE bookings SET status = 'cancelled' WHERE id = $1 RETURNING *",
    [id],
  );
  return result.rows[0] as BookingRow;
};
