-- ============================================================================
-- RAZORPAY SETTLEMENT RECONCILIATION TABLE
-- ============================================================================
-- This table stores settlement reconciliation data fetched from Razorpay API
-- to provide admins with a cached view of settlement transactions

CREATE TABLE IF NOT EXISTS public.settlement_recons (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  settlement_id TEXT UNIQUE NOT NULL,
  recon_date DATE NOT NULL,
  credit BIGINT DEFAULT 0,
  debit BIGINT DEFAULT 0,
  fees BIGINT DEFAULT 0,
  tax BIGINT DEFAULT 0,
  utr TEXT,
  status TEXT,
  raw_data JSONB,
  fetched_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index on recon_date for efficient date-based queries
CREATE INDEX IF NOT EXISTS idx_settlement_recons_date ON public.settlement_recons(recon_date DESC);

-- Create index on settlement_id for quick lookups
CREATE INDEX IF NOT EXISTS idx_settlement_recons_settlement_id ON public.settlement_recons(settlement_id);

-- Enable Row Level Security
ALTER TABLE public.settlement_recons ENABLE ROW LEVEL SECURITY;

-- Policy: Only admins can view settlement data
CREATE POLICY "Admins can view settlements" ON public.settlement_recons
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.admin_users 
      WHERE user_id = auth.uid()
    )
  );

-- Policy: Only admins can insert settlement data (via Edge Function)
CREATE POLICY "Admins can insert settlements" ON public.settlement_recons
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.admin_users 
      WHERE user_id = auth.uid()
    )
  );

-- Policy: Only admins can update settlement data
CREATE POLICY "Admins can update settlements" ON public.settlement_recons
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.admin_users 
      WHERE user_id = auth.uid()
    )
  );

-- Add comment to table
COMMENT ON TABLE public.settlement_recons IS 'Stores cached Razorpay settlement reconciliation data for admin dashboard';
