-- Only Babusapalya and Shivajinagar currently offer pickup service.
-- All other hubs are marked unavailable so they are hidden from the
-- bike detail page's pickup-location dropdown.
UPDATE public.pickup_locations
SET status = CASE
    WHEN name IN ('Babusapalya', 'Shivajinagar') THEN 'active'
    ELSE 'unavailable'
END;
