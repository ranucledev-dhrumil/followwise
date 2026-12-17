-- V19: Provider-agnostic billing columns on workspaces and idempotent billing_events

ALTER TABLE workspaces
    ADD COLUMN plan_tier text NOT NULL DEFAULT 'FREE' CHECK (plan_tier IN ('FREE', 'PRO')),
    ADD COLUMN billing_status text NOT NULL DEFAULT 'NONE',
    ADD COLUMN billing_provider text NULL,
    ADD COLUMN billing_customer_id text NULL,
    ADD COLUMN billing_subscription_id text NULL,
    ADD COLUMN current_period_end timestamptz NULL;

CREATE TABLE billing_events (
    id                uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    provider          text        NOT NULL,
    external_event_id text        NOT NULL,
    workspace_id      uuid        NULL REFERENCES workspaces(id) ON DELETE SET NULL,
    event_type        text        NOT NULL,
    processed_at      timestamptz NOT NULL DEFAULT clock_timestamp(),
    CONSTRAINT uq_billing_events_provider_ext UNIQUE (provider, external_event_id)
);

ALTER TABLE public.billing_events ENABLE ROW LEVEL SECURITY;
