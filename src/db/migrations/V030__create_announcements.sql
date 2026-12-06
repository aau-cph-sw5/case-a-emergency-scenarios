-- Global chat (MET-A-032): one-way announcements from the operators of a line group
-- to all its stewards. Not tied to an activation, so it works outside a
-- scenario and its history stays when a scenario ends.
CREATE TABLE announcements (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    client_message_id UUID NOT NULL UNIQUE,
    line_group TEXT NOT NULL CHECK (line_group IN ('M1_M2', 'M3_M4')),
    sender_id INTEGER NOT NULL REFERENCES users(id),

    text TEXT NOT NULL CHECK (char_length(text) BETWEEN 1 AND 1000 AND text ~ '[^[:space:]]'),

    written_at TIMESTAMPTZ NOT NULL,
    received_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX announcements_line_group_id ON announcements (line_group, id);

-- The application may append/read announcements but must not edit or delete them.
REVOKE UPDATE, DELETE, TRUNCATE ON announcements FROM metro_app;
