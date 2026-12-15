CREATE TABLE audit_events (
    id            uuid        PRIMARY KEY,
    workspace_id  uuid        NOT NULL REFERENCES workspaces(id) ON DELETE RESTRICT,
    app_id        uuid        NULL,
    actor_user_id uuid        NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    action        text        NOT NULL,
    subject_id    uuid        NULL,
    created_at    timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX idx_audit_events_ws_app_time
    ON audit_events (workspace_id, app_id, created_at DESC);

CREATE OR REPLACE FUNCTION prevent_audit_events_modification()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'audit_events is immutable: UPDATE, DELETE and TRUNCATE are not permitted';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_audit_events_no_update
    BEFORE UPDATE ON audit_events
    FOR EACH ROW
    EXECUTE FUNCTION prevent_audit_events_modification();

CREATE TRIGGER trg_audit_events_no_delete
    BEFORE DELETE ON audit_events
    FOR EACH ROW
    EXECUTE FUNCTION prevent_audit_events_modification();

CREATE TRIGGER trg_audit_events_no_truncate
    BEFORE TRUNCATE ON audit_events
    FOR EACH STATEMENT
    EXECUTE FUNCTION prevent_audit_events_modification();

ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;
