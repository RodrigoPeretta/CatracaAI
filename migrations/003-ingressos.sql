CREATE TABLE tickets (
  id              text PRIMARY KEY,
  event_id        text NOT NULL REFERENCES events (id),
  buyer_user_id   text REFERENCES users (id),
  buyer_email     text NOT NULL,
  code            text NOT NULL UNIQUE,
  status          text NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'confirmed', 'declined', 'cancelled', 'refunded')),
  paid_cents      integer NOT NULL,
  checked_in_at   timestamptz,
  gateway_outcome text NOT NULL CHECK (gateway_outcome IN ('confirmed', 'declined')),
  gateway_due_at  timestamptz NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX tickets_event ON tickets (event_id, status);
CREATE INDEX tickets_buyer ON tickets (buyer_user_id);
CREATE INDEX tickets_due ON tickets (gateway_due_at) WHERE status = 'pending';
