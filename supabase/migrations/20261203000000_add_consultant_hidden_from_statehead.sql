-- Add hidden_from_statehead flag to consultants so Sharju can individually hide/unhide
-- consultants and their associated business from State Heads and Branch Data Entry clerks.
ALTER TABLE public.consultants
ADD COLUMN IF NOT EXISTS hidden_from_statehead boolean NOT NULL DEFAULT false;
