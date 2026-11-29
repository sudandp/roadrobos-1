-- Booking functions already write these fields. Keep the encrypted document
-- reference separate from the licence number and preserve the selected city.
ALTER TABLE public.rider_information
  ADD COLUMN IF NOT EXISTS id_proof TEXT,
  ADD COLUMN IF NOT EXISTS id_number TEXT,
  ADD COLUMN IF NOT EXISTS license_document_url TEXT;

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS city TEXT;
