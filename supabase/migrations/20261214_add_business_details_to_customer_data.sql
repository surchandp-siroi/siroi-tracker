-- Add Business Loan statutory & entity details columns to public.customer_data
-- Additive, backwards-compatible migration (all new columns nullable)

ALTER TABLE public.customer_data
  ADD COLUMN IF NOT EXISTS business_pan text,
  ADD COLUMN IF NOT EXISTS gst_number text,
  ADD COLUMN IF NOT EXISTS cin_number text,
  ADD COLUMN IF NOT EXISTS udyam_number text,
  ADD COLUMN IF NOT EXISTS business_details jsonb;

-- Partial indexes for fast lookups on business statutory identifiers
CREATE INDEX IF NOT EXISTS idx_customer_data_gst_number
  ON public.customer_data (gst_number)
  WHERE gst_number IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_customer_data_business_pan
  ON public.customer_data (business_pan)
  WHERE business_pan IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_customer_data_cin_number
  ON public.customer_data (cin_number)
  WHERE cin_number IS NOT NULL;
