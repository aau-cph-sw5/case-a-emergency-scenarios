-- Metro's M1/M2 operating plans give the seconds between trains per pattern.
-- Nullable: M3/M4 plans, the network's normal patterns and scenarios made in
-- the admin editor have none. The seed loader requires it for M1/M2.
ALTER TABLE operating_patterns
    ADD COLUMN headway_seconds INT CHECK (headway_seconds > 0);
