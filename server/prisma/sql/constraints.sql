-- StayDine PostgreSQL Engine-Level Integrity Constraints
-- Run after applying Prisma Migrate (`npx prisma migrate dev`) to enforce
-- concurrency invariants directly inside PostgreSQL in addition to service transactions.

-- 1. Enable btree_gist for exclusion constraints combining scalar (=) and range (&&) operators
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 2. Guarantee at most ONE OPEN dining session per restaurant table
CREATE UNIQUE INDEX IF NOT EXISTS uniq_open_dining_session_per_table
  ON dining_sessions ("tableId")
  WHERE status = 'OPEN';

-- 3. Guarantee at most ONE ACTIVE guest stay per hotel room
CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_guest_stay_per_room
  ON guest_stays ("roomId")
  WHERE status = 'ACTIVE';

-- 4. Guarantee NO overlapping active room bookings (half-open range '[)' allows
--    same-day checkout & check-in without conflict)
ALTER TABLE bookings
  DROP CONSTRAINT IF EXISTS excl_no_overlapping_room_bookings;

ALTER TABLE bookings
  ADD CONSTRAINT excl_no_overlapping_room_bookings
  EXCLUDE USING gist (
    "roomId" WITH =,
    daterange("checkInDate", "checkOutDate", '[)') WITH &&
  )
  WHERE (
    "roomId" IS NOT NULL
    AND status IN ('PENDING', 'CONFIRMED', 'CHECKED_IN')
  );
