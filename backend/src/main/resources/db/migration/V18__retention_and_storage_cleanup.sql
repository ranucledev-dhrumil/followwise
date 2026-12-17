-- V18: Retention purge flag for reminder_events and storage_cleanup_queue

CREATE OR REPLACE FUNCTION prevent_reminder_events_modification()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'DELETE' AND (
        current_setting('app.workspace_deletion', true) = 'on'
        OR current_setting('app.retention_purge', true) = 'on'
    ) THEN
        RETURN OLD;
    END IF;
    RAISE EXCEPTION 'reminder_events is immutable: UPDATE, DELETE and TRUNCATE are not permitted';
END;
$$ LANGUAGE plpgsql;

CREATE TABLE storage_cleanup_queue (
    id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    storage_key     text        NOT NULL UNIQUE,
    attempts        int         NOT NULL DEFAULT 0,
    last_attempt_at timestamptz NULL,
    created_at      timestamptz NOT NULL DEFAULT clock_timestamp()
);

ALTER TABLE public.storage_cleanup_queue ENABLE ROW LEVEL SECURITY;
