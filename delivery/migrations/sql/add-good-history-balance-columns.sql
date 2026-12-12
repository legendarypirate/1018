-- Add balance snapshot columns to good_histories for audit log.
-- Safe to re-run (IF NOT EXISTS).

ALTER TABLE good_histories
  ADD COLUMN IF NOT EXISTS stock_after INTEGER DEFAULT NULL;

ALTER TABLE good_histories
  ADD COLUMN IF NOT EXISTS in_delivery_after INTEGER DEFAULT NULL;

ALTER TABLE good_histories
  ADD COLUMN IF NOT EXISTS delivered_after INTEGER DEFAULT NULL;

ALTER TABLE good_histories
  ADD COLUMN IF NOT EXISTS delivery_status INTEGER DEFAULT NULL;
