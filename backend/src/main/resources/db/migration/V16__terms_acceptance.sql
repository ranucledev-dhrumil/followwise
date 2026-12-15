ALTER TABLE users
    ADD COLUMN terms_version text NULL,
    ADD COLUMN terms_accepted_at timestamptz NULL;
