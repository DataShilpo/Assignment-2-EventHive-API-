-- EventHive database schema (idempotent: safe to run multiple times)

-- Keeps updated_at fresh on EVERY update (event update, booking cancel, seat changes)
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TABLE IF NOT EXISTS users (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(100) NOT NULL CHECK (char_length(trim(name)) > 0),
  email       VARCHAR(255) NOT NULL UNIQUE,
  password    VARCHAR(255) NOT NULL,
  role        VARCHAR(20)  NOT NULL DEFAULT 'attendee'
              CHECK (role IN ('attendee', 'organizer')),
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS events (
  id               SERIAL PRIMARY KEY,
  title            VARCHAR(255)  NOT NULL CHECK (char_length(trim(title)) > 0),
  description      TEXT          NOT NULL CHECK (char_length(trim(description)) > 0),
  category         VARCHAR(100)  NOT NULL CHECK (char_length(trim(category)) > 0),
  date             TIMESTAMPTZ   NOT NULL,
  location         VARCHAR(255)  NOT NULL CHECK (char_length(trim(location)) > 0),
  total_seats      INTEGER       NOT NULL CHECK (total_seats > 0),
  available_seats  INTEGER       NOT NULL CHECK (available_seats >= 0),
  price            NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  organizer_id     INTEGER       NOT NULL REFERENCES users(id),
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  CONSTRAINT events_available_lte_total CHECK (available_seats <= total_seats)
);

CREATE TABLE IF NOT EXISTS bookings (
  id              SERIAL PRIMARY KEY,
  event_id        INTEGER       NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  attendee_id     INTEGER       NOT NULL REFERENCES users(id),
  tickets_booked  INTEGER       NOT NULL CHECK (tickets_booked > 0),
  total_price     NUMERIC(12,2) NOT NULL CHECK (total_price >= 0),
  status          VARCHAR(20)   NOT NULL DEFAULT 'confirmed'
                  CHECK (status IN ('confirmed', 'cancelled')),
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_events_created_at   ON events (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_organizer    ON events (organizer_id);
CREATE INDEX IF NOT EXISTS idx_bookings_attendee   ON bookings (attendee_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_event      ON bookings (event_id, status);

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_events_updated_at ON events;
CREATE TRIGGER trg_events_updated_at BEFORE UPDATE ON events
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_bookings_updated_at ON bookings;
CREATE TRIGGER trg_bookings_updated_at BEFORE UPDATE ON bookings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
