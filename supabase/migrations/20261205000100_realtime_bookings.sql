-- Instant "booking received" alerts in the admin console.
-- The console listens for INSERTs on public.bookings over Supabase Realtime
-- (it also polls every 20 s as a fallback). Realtime only sends rows of tables
-- in the supabase_realtime publication, and RLS still decides who receives
-- them, so only staff who can already read bookings get the events.

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
       AND NOT EXISTS (
           SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'bookings'
       ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.bookings;
    END IF;
END $$;
