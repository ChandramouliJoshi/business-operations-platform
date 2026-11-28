-- Nexora additive JWT invalidation support.
-- Existing users keep their sessions at version 0 until their password changes.

ALTER TABLE "users"
ADD COLUMN "token_version" INTEGER NOT NULL DEFAULT 0;
