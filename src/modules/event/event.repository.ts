import { pool, type Queryable } from "../../config/db.js";
import type { CreateEventInput, UpdateEventInput } from "./event.schema.js";
import type { EventRow, EventWithOrganizer } from "./event.types.js";

export const createEvent = async (
  organizerId: number,
  data: CreateEventInput,
  db: Queryable = pool,
): Promise<EventRow> => {
  const result = await db.query<EventRow>(
    `INSERT INTO events
       (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
     VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
     RETURNING *`,
    [data.title, data.description, data.category, data.date, data.location, data.total_seats, data.price, organizerId],
  );
  return result.rows[0] as EventRow;
};

const escapeLike = (value: string): string => value.replace(/[\\%_]/g, "\\$&");

export const findAllEvents = async (search?: string, db: Queryable = pool): Promise<EventRow[]> => {
  if (search) {
    const pattern = `%${escapeLike(search)}%`;
    const result = await db.query<EventRow>(
      `SELECT * FROM events
       WHERE title ILIKE $1 OR description ILIKE $1
       ORDER BY created_at DESC, id DESC`,
      [pattern],
    );
    return result.rows;
  }

  const result = await db.query<EventRow>("SELECT * FROM events ORDER BY created_at DESC, id DESC");
  return result.rows;
};

export const findEventById = async (id: number, db: Queryable = pool): Promise<EventRow | null> => {
  const result = await db.query<EventRow>("SELECT * FROM events WHERE id = $1", [id]);
  return result.rows[0] ?? null;
};

/** Same as findEventById but locks the row until the surrounding transaction ends. */
export const findEventByIdForUpdate = async (id: number, db: Queryable): Promise<EventRow | null> => {
  const result = await db.query<EventRow>("SELECT * FROM events WHERE id = $1 FOR UPDATE", [id]);
  return result.rows[0] ?? null;
};

export const findEventWithOrganizer = async (id: number, db: Queryable = pool): Promise<EventWithOrganizer | null> => {
  const result = await db.query<EventRow & { org_name: string; org_email: string }>(
    `SELECT e.*, u.name AS org_name, u.email AS org_email
     FROM events e
     JOIN users u ON u.id = e.organizer_id
     WHERE e.id = $1`,
    [id],
  );

  const row = result.rows[0];
  if (!row) return null;

  const { org_name, org_email, created_at, updated_at, ...event } = row;
  return {
    ...event,
    organizer: { id: event.organizer_id, name: org_name, email: org_email },
    created_at,
    updated_at,
  };
};

/** Sum of tickets in confirmed bookings (pg returns SUM() as a string, so we convert). */
export const countConfirmedTickets = async (eventId: number, db: Queryable = pool): Promise<number> => {
  const result = await db.query<{ sold: string }>(
    `SELECT COALESCE(SUM(tickets_booked), 0) AS sold
     FROM bookings WHERE event_id = $1 AND status = 'confirmed'`,
    [eventId],
  );
  return Number(result.rows[0]?.sold ?? 0);
};

export const countConfirmedBookings = async (eventId: number, db: Queryable = pool): Promise<number> => {
  const result = await db.query<{ total: string }>(
    "SELECT COUNT(*) AS total FROM bookings WHERE event_id = $1 AND status = 'confirmed'",
    [eventId],
  );
  return Number(result.rows[0]?.total ?? 0);
};

// Column names come from this fixed whitelist (never from user input);
// all VALUES are still parameterized.
const UPDATABLE_COLUMNS = ["title", "description", "category", "date", "location", "total_seats", "price"] as const;

export const updateEvent = async (
  id: number,
  data: UpdateEventInput,
  availableSeats: number | undefined,
  db: Queryable = pool,
): Promise<EventRow> => {
  const sets: string[] = [];
  const values: unknown[] = [];

  for (const column of UPDATABLE_COLUMNS) {
    const value = data[column];
    if (value !== undefined) {
      values.push(value);
      sets.push(`${column} = $${values.length}`);
    }
  }

  if (availableSeats !== undefined) {
    values.push(availableSeats);
    sets.push(`available_seats = $${values.length}`);
  }

  values.push(id);
  const result = await db.query<EventRow>(
    `UPDATE events SET ${sets.join(", ")} WHERE id = $${values.length} RETURNING *`,
    values,
  );
  return result.rows[0] as EventRow;
};

export const deleteEvent = async (id: number, db: Queryable = pool): Promise<void> => {
  await db.query("DELETE FROM events WHERE id = $1", [id]);
};
