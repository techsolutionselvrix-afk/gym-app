-- Gym geographic location, captured from the owner's device.
-- Stored as plain lat/lng so no PostGIS extension is needed; we only ever
-- show a pin and a maps link, never run spatial queries.

alter table gyms add column if not exists latitude  double precision;
alter table gyms add column if not exists longitude double precision;
alter table gyms add column if not exists location_updated_at timestamptz;

-- Reject impossible coordinates rather than storing junk.
do $$ begin
  alter table gyms add constraint gyms_latitude_range
    check (latitude is null or (latitude between -90 and 90));
exception when duplicate_object then null; end $$;

do $$ begin
  alter table gyms add constraint gyms_longitude_range
    check (longitude is null or (longitude between -180 and 180));
exception when duplicate_object then null; end $$;
