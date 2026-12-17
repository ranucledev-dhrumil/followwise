ALTER TABLE parties
    ADD COLUMN portal_user_id uuid NULL REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX idx_parties_portal_user
    ON parties (portal_user_id)
    WHERE portal_user_id IS NOT NULL;

CREATE TABLE portal_invites (
    id          uuid        PRIMARY KEY,
    workspace_id uuid       NOT NULL REFERENCES workspaces(id) ON DELETE RESTRICT,
    app_id      uuid        NOT NULL REFERENCES apps(id) ON DELETE RESTRICT,
    party_id    uuid        NOT NULL,
    email       text        NOT NULL,
    token_hash  char(64)    NOT NULL UNIQUE,
    invited_by  uuid        NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    expires_at  timestamptz NOT NULL,
    accepted_at timestamptz NULL,
    revoked_at  timestamptz NULL,
    created_at  timestamptz NOT NULL DEFAULT clock_timestamp(),

    CONSTRAINT fk_portal_invites_party FOREIGN KEY (party_id, workspace_id, app_id)
        REFERENCES parties(id, workspace_id, app_id) ON DELETE RESTRICT
);

CREATE INDEX idx_portal_invites_ws_app_party
    ON portal_invites (workspace_id, app_id, party_id, created_at DESC);

ALTER TABLE public.portal_invites ENABLE ROW LEVEL SECURITY;
