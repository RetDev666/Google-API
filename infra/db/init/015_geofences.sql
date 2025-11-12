CREATE TABLE IF NOT EXISTS geofences (
    id SERIAL PRIMARY KEY,
    owner_id INTEGER,
    name VARCHAR(255) NOT NULL,
    geometry GEOGRAPHY(POLYGON, 4326) NOT NULL,
    params JSONB
);
CREATE INDEX IF NOT EXISTS idx_geofences_owner ON geofences(owner_id);
CREATE INDEX IF NOT EXISTS idx_geofences_geom ON geofences USING GIST(geometry);


