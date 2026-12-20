ALTER TABLE scenarios ADD COLUMN deleted_at TIMESTAMPTZ;
GRANT UPDATE (deleted_at) ON scenarios TO metro_app;
