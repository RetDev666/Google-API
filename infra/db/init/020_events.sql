CREATE TABLE IF NOT EXISTS events (
    id SERIAL PRIMARY KEY,
    device_id INTEGER REFERENCES devices(id),
    ts TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    event_type VARCHAR(64) NOT NULL,
    meta JSONB
);
CREATE INDEX IF NOT EXISTS idx_events_device_ts ON events(device_id, ts);


