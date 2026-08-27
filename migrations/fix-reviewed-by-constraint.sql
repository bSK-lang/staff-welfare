-- Migration: Remove foreign key constraint on reviewed_by column
-- The reviewed_by column stores admin IDs from the admins table, not user IDs
-- This migration removes the incorrect foreign key constraint

-- For PostgreSQL
ALTER TABLE membership_applications 
DROP CONSTRAINT IF EXISTS membership_applications_reviewed_by_fkey;

-- Add comment to clarify the column's purpose
COMMENT ON COLUMN membership_applications.reviewed_by IS 'Admin ID from admins table who reviewed the application';
