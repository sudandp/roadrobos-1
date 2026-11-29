-- Stores the uploaded local address proof (electricity bill, rental agreement, etc.) for each rider.
ALTER TABLE public.rider_information
    ADD COLUMN IF NOT EXISTS local_address_proof          TEXT,
    ADD COLUMN IF NOT EXISTS local_address_proof_doc_url  TEXT;
