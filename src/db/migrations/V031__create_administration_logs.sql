CREATE TABLE administration_logs (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    action TEXT NOT NULL CHECK (action IN (
        'ACCOUNT_CREATED', 'ACCOUNT_UPDATED', 'SCENARIO_CREATED', 'SCENARIO_UPDATED'
    )),
    actor_user_id INTEGER NOT NULL REFERENCES users(id),
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    target_id TEXT NOT NULL CHECK (char_length(target_id) > 0)
);

REVOKE UPDATE, DELETE, TRUNCATE ON administration_logs FROM metro_app;
