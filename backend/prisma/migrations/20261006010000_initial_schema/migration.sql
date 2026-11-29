-- Nexora historical initial schema.
-- Source: Git commit 5e92f4f, backend/prisma/schema.prisma.
--
-- This migration intentionally excludes:
--   * workflows.is_active and workflow_transitions.allowed_role_id
--   * users.password_changed_at and password_reset_tokens
--   * users.token_version
-- Those objects are added by the three later migrations already present in
-- this repository.
--
-- The historical Prisma schema contains CHECK-constraint warning comments for
-- six models, but the original predicates are not available in repository
-- history. No CHECK predicates are invented here.
--
-- UUID columns use gen_random_uuid(), matching the historical schema's
-- dbgenerated() definitions. This migration does not create an extension;
-- the target PostgreSQL environment must provide that function.

CREATE TABLE "users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" VARCHAR(255) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "organizations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" VARCHAR(255) NOT NULL,
    "email" VARCHAR(255),
    "phone" VARCHAR(50),
    "website" VARCHAR(255),
    "industry" VARCHAR(100),
    "size" VARCHAR(50),
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "permissions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" VARCHAR(150) NOT NULL,
    "description" TEXT,
    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "roles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "departments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    CONSTRAINT "departments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "organization_members" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "department_id" UUID,
    "manager_id" UUID,
    "status" VARCHAR(30) NOT NULL DEFAULT 'active',
    "joined_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "organization_members_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "role_permissions" (
    "role_id" UUID NOT NULL,
    "permission_id" UUID NOT NULL,
    CONSTRAINT "pk_role_permissions" PRIMARY KEY ("role_id", "permission_id")
);

CREATE TABLE "workflows" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "entity_type" VARCHAR(100) NOT NULL,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "workflows_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "workflow_states" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "workflow_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "position" INTEGER NOT NULL,
    "is_initial" BOOLEAN NOT NULL DEFAULT false,
    "is_final" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "workflow_states_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "workflow_transitions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "workflow_id" UUID NOT NULL,
    "from_state_id" UUID NOT NULL,
    "to_state_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "workflow_transitions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "projects" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "created_by" UUID NOT NULL,
    "manager_id" UUID,
    "status" VARCHAR(30) NOT NULL DEFAULT 'planned',
    "start_date" DATE,
    "deadline" DATE,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "tasks" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "project_id" UUID NOT NULL,
    "created_by" UUID NOT NULL,
    "assigned_to" UUID,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "status" VARCHAR(30) NOT NULL DEFAULT 'todo',
    "priority" VARCHAR(20) NOT NULL DEFAULT 'medium',
    "deadline" TIMESTAMP(6),
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "tasks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "workflow_id" UUID NOT NULL,
    "created_by" UUID NOT NULL,
    "current_state_id" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "data" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "requests_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "approvals" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "request_id" UUID NOT NULL,
    "approver_id" UUID NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
    "comment" TEXT,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "approvals_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "notifications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "type" VARCHAR(50) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "message" TEXT NOT NULL,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "user_id" UUID,
    "action" VARCHAR(100) NOT NULL,
    "entity_type" VARCHAR(100) NOT NULL,
    "entity_id" UUID,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "permissions_name_key" ON "permissions"("name");
CREATE UNIQUE INDEX "uq_departments_organization_name" ON "departments"("organization_id", "name");
CREATE UNIQUE INDEX "uq_members_organization_user" ON "organization_members"("organization_id", "user_id");
CREATE UNIQUE INDEX "uq_roles_organization_name" ON "roles"("organization_id", "name");
CREATE UNIQUE INDEX "uq_workflows_organization_name" ON "workflows"("organization_id", "name");
CREATE UNIQUE INDEX "uq_workflow_states_name" ON "workflow_states"("workflow_id", "name");
CREATE UNIQUE INDEX "uq_workflow_states_position" ON "workflow_states"("workflow_id", "position");
CREATE UNIQUE INDEX "uq_workflow_transition" ON "workflow_transitions"("workflow_id", "from_state_id", "to_state_id");

CREATE INDEX "idx_roles_organization_id" ON "roles"("organization_id");
CREATE INDEX "idx_departments_organization_id" ON "departments"("organization_id");
CREATE INDEX "idx_members_department_id" ON "organization_members"("department_id");
CREATE INDEX "idx_members_manager_id" ON "organization_members"("manager_id");
CREATE INDEX "idx_members_organization_id" ON "organization_members"("organization_id");
CREATE INDEX "idx_members_role_id" ON "organization_members"("role_id");
CREATE INDEX "idx_members_user_id" ON "organization_members"("user_id");
CREATE INDEX "idx_role_permissions_permission_id" ON "role_permissions"("permission_id");
CREATE INDEX "idx_workflows_created_by" ON "workflows"("created_by");
CREATE INDEX "idx_workflows_organization_id" ON "workflows"("organization_id");
CREATE INDEX "idx_workflow_states_workflow_id" ON "workflow_states"("workflow_id");
CREATE INDEX "idx_transitions_from_state" ON "workflow_transitions"("from_state_id");
CREATE INDEX "idx_transitions_to_state" ON "workflow_transitions"("to_state_id");
CREATE INDEX "idx_transitions_workflow_id" ON "workflow_transitions"("workflow_id");
CREATE INDEX "idx_projects_created_by" ON "projects"("created_by");
CREATE INDEX "idx_projects_manager_id" ON "projects"("manager_id");
CREATE INDEX "idx_projects_organization_id" ON "projects"("organization_id");
CREATE INDEX "idx_tasks_assigned_to" ON "tasks"("assigned_to");
CREATE INDEX "idx_tasks_created_by" ON "tasks"("created_by");
CREATE INDEX "idx_tasks_project_id" ON "tasks"("project_id");
CREATE INDEX "idx_tasks_status" ON "tasks"("status");
CREATE INDEX "idx_requests_created_by" ON "requests"("created_by");
CREATE INDEX "idx_requests_current_state_id" ON "requests"("current_state_id");
CREATE INDEX "idx_requests_organization_id" ON "requests"("organization_id");
CREATE INDEX "idx_requests_workflow_id" ON "requests"("workflow_id");
CREATE INDEX "idx_approvals_approver_id" ON "approvals"("approver_id");
CREATE INDEX "idx_approvals_request_id" ON "approvals"("request_id");
CREATE INDEX "idx_approvals_status" ON "approvals"("status");
CREATE INDEX "idx_notifications_user_id" ON "notifications"("user_id");
CREATE INDEX "idx_notifications_user_unread" ON "notifications"("user_id", "is_read");
CREATE INDEX "idx_audit_logs_created_at" ON "audit_logs"("created_at");
CREATE INDEX "idx_audit_logs_entity" ON "audit_logs"("entity_type", "entity_id");
CREATE INDEX "idx_audit_logs_organization_id" ON "audit_logs"("organization_id");
CREATE INDEX "idx_audit_logs_user_id" ON "audit_logs"("user_id");

ALTER TABLE "roles"
ADD CONSTRAINT "fk_roles_organization"
FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE "departments"
ADD CONSTRAINT "fk_departments_organization"
FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE "organization_members"
ADD CONSTRAINT "fk_members_department"
FOREIGN KEY ("department_id") REFERENCES "departments"("id")
ON DELETE SET NULL ON UPDATE NO ACTION;

ALTER TABLE "organization_members"
ADD CONSTRAINT "fk_members_manager"
FOREIGN KEY ("manager_id") REFERENCES "organization_members"("id")
ON DELETE SET NULL ON UPDATE NO ACTION;

ALTER TABLE "organization_members"
ADD CONSTRAINT "fk_members_organization"
FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE "organization_members"
ADD CONSTRAINT "fk_members_role"
FOREIGN KEY ("role_id") REFERENCES "roles"("id")
ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE "organization_members"
ADD CONSTRAINT "fk_members_user"
FOREIGN KEY ("user_id") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE "role_permissions"
ADD CONSTRAINT "fk_role_permissions_permission"
FOREIGN KEY ("permission_id") REFERENCES "permissions"("id")
ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "role_permissions"
ADD CONSTRAINT "fk_role_permissions_role"
FOREIGN KEY ("role_id") REFERENCES "roles"("id")
ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "workflows"
ADD CONSTRAINT "fk_workflows_created_by"
FOREIGN KEY ("created_by") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE "workflows"
ADD CONSTRAINT "fk_workflows_organization"
FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE "workflow_states"
ADD CONSTRAINT "fk_workflow_states_workflow"
FOREIGN KEY ("workflow_id") REFERENCES "workflows"("id")
ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "workflow_transitions"
ADD CONSTRAINT "fk_transitions_from_state"
FOREIGN KEY ("from_state_id") REFERENCES "workflow_states"("id")
ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE "workflow_transitions"
ADD CONSTRAINT "fk_transitions_to_state"
FOREIGN KEY ("to_state_id") REFERENCES "workflow_states"("id")
ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE "workflow_transitions"
ADD CONSTRAINT "fk_transitions_workflow"
FOREIGN KEY ("workflow_id") REFERENCES "workflows"("id")
ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "projects"
ADD CONSTRAINT "fk_projects_created_by"
FOREIGN KEY ("created_by") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE "projects"
ADD CONSTRAINT "fk_projects_manager"
FOREIGN KEY ("manager_id") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE NO ACTION;

ALTER TABLE "projects"
ADD CONSTRAINT "fk_projects_organization"
FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE "tasks"
ADD CONSTRAINT "fk_tasks_assigned_to"
FOREIGN KEY ("assigned_to") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE NO ACTION;

ALTER TABLE "tasks"
ADD CONSTRAINT "fk_tasks_created_by"
FOREIGN KEY ("created_by") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE "tasks"
ADD CONSTRAINT "fk_tasks_project"
FOREIGN KEY ("project_id") REFERENCES "projects"("id")
ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "requests"
ADD CONSTRAINT "fk_requests_created_by"
FOREIGN KEY ("created_by") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE "requests"
ADD CONSTRAINT "fk_requests_current_state"
FOREIGN KEY ("current_state_id") REFERENCES "workflow_states"("id")
ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE "requests"
ADD CONSTRAINT "fk_requests_organization"
FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE "requests"
ADD CONSTRAINT "fk_requests_workflow"
FOREIGN KEY ("workflow_id") REFERENCES "workflows"("id")
ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE "approvals"
ADD CONSTRAINT "fk_approvals_approver"
FOREIGN KEY ("approver_id") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE "approvals"
ADD CONSTRAINT "fk_approvals_request"
FOREIGN KEY ("request_id") REFERENCES "requests"("id")
ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "notifications"
ADD CONSTRAINT "fk_notifications_user"
FOREIGN KEY ("user_id") REFERENCES "users"("id")
ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "audit_logs"
ADD CONSTRAINT "fk_audit_logs_organization"
FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE "audit_logs"
ADD CONSTRAINT "fk_audit_logs_user"
FOREIGN KEY ("user_id") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE NO ACTION;
