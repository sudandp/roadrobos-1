-- Show "Booked" to every visitor as soon as a bike's last unit is taken.
-- Bookings change bikes.booked_count / availability via triggers; the public
-- site already listens for bikes (and pickup_locations) changes over Realtime,
-- but those tables were never in the supabase_realtime publication, so no
-- events were sent. Both tables are publicly readable (RLS "Read Bikes" etc.),
-- so broadcasting their rows exposes nothing new.

DO $$
DECLARE
    t TEXT;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        RETURN;
    END IF;
    FOREACH t IN ARRAY ARRAY['bikes', 'pickup_locations'] LOOP
        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
             WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t
        ) THEN
            EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
        END IF;
    END LOOP;
END $$;
