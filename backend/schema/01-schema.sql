--
-- PostgreSQL database dump
--


-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: uuid-ossp; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA public;


--
-- Name: EXTENSION "uuid-ossp"; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION "uuid-ossp" IS 'generate universally unique identifiers (UUIDs)';


--
-- Name: documents_status_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.documents_status_enum AS ENUM (
    'not_started',
    'in_progress',
    'collected',
    'uploaded',
    'verifying',
    'passed',
    'warning',
    'failed'
);


--
-- Name: payments_status_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.payments_status_enum AS ENUM (
    'pending',
    'success',
    'failed',
    'refunded'
);


--
-- Name: users_plan_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.users_plan_enum AS ENUM (
    'free',
    'starter',
    'pro',
    'premium'
);


--
-- Name: users_provider_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.users_provider_enum AS ENUM (
    'local',
    'google'
);


--
-- Name: users_role_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.users_role_enum AS ENUM (
    'student',
    'admin',
    'consultant'
);


--
-- Name: visa_applications_status_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.visa_applications_status_enum AS ENUM (
    'draft',
    'in_progress',
    'submitted',
    'approved',
    'rejected'
);


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_logs (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "userId" uuid,
    action character varying(100) NOT NULL,
    "resourceType" character varying(100),
    "resourceId" character varying(100),
    "ipAddress" character varying(45),
    "userAgent" text,
    details jsonb,
    "createdAt" timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: auth_account_controls; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.auth_account_controls (
    user_id uuid NOT NULL,
    consents jsonb,
    deletion_requested_at timestamp with time zone,
    marketing_consent boolean DEFAULT false NOT NULL
);


--
-- Name: auth_challenges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.auth_challenges (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    purpose character varying(30) NOT NULL,
    target character varying(255) NOT NULL,
    digest character varying(64) NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    consumed_at timestamp with time zone
);


--
-- Name: auth_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.auth_events (
    id uuid NOT NULL,
    user_id uuid,
    actor_id uuid,
    action character varying(80) NOT NULL,
    detail jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: auth_invitations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.auth_invitations (
    id uuid NOT NULL,
    email character varying(255) NOT NULL,
    token_hash character varying(64) NOT NULL,
    invited_by uuid NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    consumed_at timestamp with time zone
);


--
-- Name: auth_mail_jobs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.auth_mail_jobs (
    id uuid NOT NULL,
    user_id uuid,
    payload text,
    expires_at timestamp with time zone NOT NULL,
    available_at timestamp with time zone DEFAULT now() NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    leased_until timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    sent_at timestamp with time zone,
    challenge_id uuid,
    document_request_id uuid,
    document_request_token_hash character(64)
);


--
-- Name: auth_rate_windows; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.auth_rate_windows (
    key character varying(150) NOT NULL,
    count integer NOT NULL,
    reset_at timestamp with time zone NOT NULL
);


--
-- Name: auth_schema_migrations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.auth_schema_migrations (
    name text NOT NULL,
    applied_at timestamp with time zone DEFAULT now()
);


--
-- Name: auth_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.auth_sessions (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    token_hash character varying(64) NOT NULL,
    previous_hash character varying(64),
    rotated_at timestamp with time zone,
    remember_me boolean DEFAULT false NOT NULL,
    device character varying(200) DEFAULT 'Unknown browser'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    last_activity_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    idle_expires_at timestamp with time zone NOT NULL,
    revoked_at timestamp with time zone,
    revoke_reason character varying(80)
);


--
-- Name: consultant_assignment_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.consultant_assignment_events (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "studentId" uuid NOT NULL,
    "previousConsultantId" uuid,
    "consultantId" uuid,
    "actorId" uuid NOT NULL,
    revision integer NOT NULL,
    reason character varying(1500) NOT NULL,
    "createdAt" timestamp with time zone DEFAULT clock_timestamp() NOT NULL
);


--
-- Name: country_financial_snapshots; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.country_financial_snapshots (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "userId" uuid NOT NULL,
    inputs jsonb NOT NULL,
    result jsonb NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: discovery_campuses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.discovery_campuses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    university_id uuid NOT NULL,
    name character varying(200) NOT NULL,
    city character varying(150) NOT NULL,
    region character varying(150)
);


--
-- Name: discovery_configuration; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.discovery_configuration (
    id integer NOT NULL,
    revision integer DEFAULT 1 NOT NULL,
    weights jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT discovery_configuration_id_check CHECK ((id = 1))
);


--
-- Name: discovery_imports; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.discovery_imports (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    actor_id uuid,
    format character varying(10) NOT NULL,
    record_count integer NOT NULL,
    digest character(64) NOT NULL,
    programme_ids jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT discovery_imports_format_check CHECK (((format)::text = ANY ((ARRAY['json'::character varying, 'csv'::character varying, 'repository'::character varying])::text[]))),
    CONSTRAINT discovery_imports_record_count_check CHECK (((record_count >= 1) AND (record_count <= 1000)))
);


--
-- Name: discovery_maintenance_configuration; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.discovery_maintenance_configuration (
    id integer NOT NULL,
    enabled boolean DEFAULT false NOT NULL,
    last_dispatch_at timestamp with time zone,
    CONSTRAINT discovery_maintenance_configuration_id_check CHECK ((id = 1))
);


--
-- Name: discovery_preferences; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.discovery_preferences (
    user_id uuid NOT NULL,
    revision integer DEFAULT 1 NOT NULL,
    preferences jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: discovery_programmes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.discovery_programmes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug character varying(160) NOT NULL,
    campus_id uuid NOT NULL,
    title character varying(200) NOT NULL,
    level character varying(30) NOT NULL,
    subject character varying(150) NOT NULL,
    state character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    revision integer DEFAULT 1 NOT NULL,
    facts jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    search_vector tsvector GENERATED ALWAYS AS (to_tsvector('simple'::regconfig, (((title)::text || ' '::text) || (subject)::text))) STORED,
    CONSTRAINT discovery_programmes_state_check CHECK (((state)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'archived'::character varying])::text[])))
);


--
-- Name: discovery_revisions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.discovery_revisions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    programme_id uuid NOT NULL,
    revision integer NOT NULL,
    facts jsonb NOT NULL,
    state character varying(20) NOT NULL,
    actor_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: discovery_runs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.discovery_runs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    fingerprint character varying(64) NOT NULL,
    preferences jsonb NOT NULL,
    results jsonb NOT NULL,
    summary jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: discovery_shortlists; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.discovery_shortlists (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    programme_id uuid NOT NULL,
    saved_revision integer NOT NULL,
    notes character varying(2000) DEFAULT ''::character varying NOT NULL,
    priority integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT discovery_shortlists_priority_check CHECK (((priority >= 0) AND (priority <= 50)))
);


--
-- Name: discovery_source_jobs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.discovery_source_jobs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    source_id uuid NOT NULL,
    state character varying(20) DEFAULT 'queued'::character varying NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    claim_token uuid,
    lease_until timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    finished_at timestamp with time zone,
    error_code character varying(60),
    CONSTRAINT discovery_source_jobs_state_check CHECK (((state)::text = ANY ((ARRAY['queued'::character varying, 'running'::character varying, 'succeeded'::character varying, 'blocked'::character varying, 'failed'::character varying])::text[])))
);


--
-- Name: discovery_source_programmes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.discovery_source_programmes (
    source_id uuid NOT NULL,
    programme_id uuid NOT NULL
);


--
-- Name: discovery_source_reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.discovery_source_reviews (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    source_id uuid NOT NULL,
    job_id uuid,
    kind character varying(40) NOT NULL,
    evidence jsonb NOT NULL,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    reviewed_by uuid,
    reviewed_at timestamp with time zone,
    review_note character varying(1000),
    CONSTRAINT discovery_source_reviews_status_check CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'acknowledged'::character varying])::text[])))
);


--
-- Name: discovery_sources; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.discovery_sources (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    url text NOT NULL,
    approved boolean DEFAULT false NOT NULL,
    approval_note character varying(1000),
    approved_by uuid,
    interval_hours integer DEFAULT 168 NOT NULL,
    last_checked timestamp with time zone,
    next_due timestamp with time zone DEFAULT now() NOT NULL,
    last_digest character(64),
    last_sections jsonb,
    last_status character varying(30),
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT discovery_sources_interval_hours_check CHECK (((interval_hours >= 24) AND (interval_hours <= 720)))
);


--
-- Name: discovery_universities; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.discovery_universities (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug character varying(120) NOT NULL,
    name character varying(200) NOT NULL,
    country character(2) NOT NULL,
    website text NOT NULL,
    institution_type character varying(40),
    recognition jsonb,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT discovery_universities_country_check CHECK ((country = ANY (ARRAY['CA'::bpchar, 'IE'::bpchar, 'AE'::bpchar, 'AU'::bpchar, 'GB'::bpchar])))
);


--
-- Name: document_checklist_preferences; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.document_checklist_preferences (
    owner_id uuid NOT NULL,
    document_type character varying(100) NOT NULL,
    disposition character varying(20) NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT document_checklist_preferences_disposition_check CHECK (((disposition)::text = ANY ((ARRAY['unavailable'::character varying, 'not_applicable'::character varying, 'applicable'::character varying])::text[])))
);


--
-- Name: document_checklist_rules; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.document_checklist_rules (
    id uuid NOT NULL,
    code character varying(100) NOT NULL,
    document_type character varying(100) NOT NULL,
    country_code character varying(2),
    qualification character varying(100),
    funding_source character varying(100),
    requirement character varying(20) NOT NULL,
    official boolean DEFAULT false NOT NULL,
    source_url text,
    effective_date date,
    reviewed_at timestamp with time zone,
    reviewed_by uuid,
    rule_version character varying(50) NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    CONSTRAINT document_checklist_rules_check CHECK (((NOT official) OR ((source_url IS NOT NULL) AND (country_code IS NOT NULL) AND (source_url ~ '^https://'::text) AND (effective_date IS NOT NULL) AND (reviewed_at IS NOT NULL) AND (reviewed_by IS NOT NULL)))),
    CONSTRAINT document_checklist_rules_country_code_check CHECK (((country_code)::text = ANY ((ARRAY['CA'::character varying, 'IE'::character varying, 'AE'::character varying, 'AU'::character varying, 'GB'::character varying])::text[]))),
    CONSTRAINT document_checklist_rules_requirement_check CHECK (((requirement)::text = ANY ((ARRAY['required'::character varying, 'recommended'::character varying, 'optional'::character varying, 'conditional'::character varying])::text[])))
);


--
-- Name: document_extraction_ai_suggestions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.document_extraction_ai_suggestions (
    id uuid NOT NULL,
    result_id uuid NOT NULL,
    owner_id uuid NOT NULL,
    version_id uuid NOT NULL,
    reservation_id uuid NOT NULL,
    payload bytea NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: document_extraction_jobs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.document_extraction_jobs (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "documentId" uuid NOT NULL,
    "userId" uuid NOT NULL,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    "nextAttemptAt" timestamp with time zone DEFAULT now() NOT NULL,
    "lockedAt" timestamp with time zone,
    "claimToken" uuid,
    "errorCode" character varying(40),
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "versionId" uuid,
    pipeline text DEFAULT 'legacy-v1'::text NOT NULL,
    stage text DEFAULT 'QUEUED'::text NOT NULL,
    progress_page integer DEFAULT 0 NOT NULL,
    total_pages integer,
    cancel_requested boolean DEFAULT false NOT NULL,
    completed_at timestamp with time zone,
    usage_settled boolean DEFAULT false NOT NULL,
    language_hint text DEFAULT 'auto'::text NOT NULL
);


--
-- Name: document_extraction_results; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.document_extraction_results (
    id uuid NOT NULL,
    document_id uuid NOT NULL,
    version_id uuid NOT NULL,
    owner_id uuid NOT NULL,
    job_id uuid NOT NULL,
    schema_version text NOT NULL,
    payload bytea NOT NULL,
    review_revision integer DEFAULT 0 NOT NULL,
    review_status text DEFAULT 'AWAITING_REVIEW'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT document_extraction_results_payload_check CHECK ((octet_length(payload) <= 3000000)),
    CONSTRAINT document_extraction_results_review_revision_check CHECK ((review_revision >= 0)),
    CONSTRAINT document_extraction_results_review_status_check CHECK ((review_status = ANY (ARRAY['AWAITING_REVIEW'::text, 'DRAFT'::text, 'STUDENT_CONFIRMED'::text, 'REQUESTED'::text, 'HUMAN_REVIEWED'::text, 'CORRECTION_REQUIRED'::text]))),
    CONSTRAINT document_extraction_results_schema_version_check CHECK ((schema_version = 'ocr-v2'::text))
);


--
-- Name: document_extraction_reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.document_extraction_reviews (
    id uuid NOT NULL,
    result_id uuid NOT NULL,
    actor_id uuid NOT NULL,
    revision integer NOT NULL,
    action text NOT NULL,
    payload bytea NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT document_extraction_reviews_payload_check CHECK ((octet_length(payload) <= 200000)),
    CONSTRAINT document_extraction_reviews_revision_check CHECK ((revision > 0))
);


--
-- Name: document_file_versions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.document_file_versions (
    id uuid NOT NULL,
    document_id uuid NOT NULL,
    owner_id uuid NOT NULL,
    version_number integer NOT NULL,
    upload_id uuid NOT NULL,
    storage_key character varying(255) NOT NULL,
    storage_provider character varying(20) DEFAULT 'local'::character varying NOT NULL,
    original_name character varying(255) NOT NULL,
    mime character varying(100) NOT NULL,
    bytes bigint NOT NULL,
    sha256 character varying(64),
    key_id character varying(32),
    state character varying(20) DEFAULT 'QUARANTINED'::character varying NOT NULL,
    review_snapshot jsonb,
    scan_result character varying(40),
    page_count integer,
    error_code character varying(50),
    processing_status character varying(20) DEFAULT 'NOT_REQUESTED'::character varying NOT NULL,
    review_status character varying(20) DEFAULT 'NOT_REVIEWED'::character varying NOT NULL,
    association_kind character varying(20),
    association_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    scanned_at timestamp with time zone,
    deleted_at timestamp with time zone,
    purge_after timestamp with time zone,
    purged_at timestamp with time zone,
    processing_attempts integer DEFAULT 0 NOT NULL,
    processing_engine character varying(100),
    processing_engine_version character varying(100),
    processing_error_code character varying(50),
    CONSTRAINT document_file_versions_association_kind_check CHECK (((association_kind)::text = ANY ((ARRAY['education'::character varying, 'language'::character varying, 'experience'::character varying])::text[]))),
    CONSTRAINT document_file_versions_bytes_check CHECK ((bytes > 0)),
    CONSTRAINT document_file_versions_sha256_check CHECK (((sha256)::text ~ '^[a-f0-9]{64}$'::text)),
    CONSTRAINT document_file_versions_state_check CHECK (((state)::text = ANY ((ARRAY['QUARANTINED'::character varying, 'SCANNING'::character varying, 'READY'::character varying, 'REJECTED'::character varying, 'SCAN_FAILED'::character varying, 'DELETED'::character varying])::text[]))),
    CONSTRAINT document_file_versions_version_number_check CHECK ((version_number > 0))
);


--
-- Name: document_legacy_ocr_archives; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.document_legacy_ocr_archives (
    document_id uuid NOT NULL,
    owner_id uuid NOT NULL,
    payload bytea NOT NULL,
    source_hash text NOT NULL,
    state text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    restored_at timestamp with time zone,
    CONSTRAINT document_legacy_ocr_archives_state_check CHECK ((state = ANY (ARRAY['ENCRYPTED'::text, 'RESTORED'::text])))
);


--
-- Name: document_profile_reconciliations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.document_profile_reconciliations (
    id uuid NOT NULL,
    owner_id uuid NOT NULL,
    result_id uuid NOT NULL,
    section text NOT NULL,
    record_id uuid NOT NULL,
    field_key text NOT NULL,
    profile_revision integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: document_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.document_requests (
    id uuid NOT NULL,
    owner_id uuid NOT NULL,
    document_type character varying(100) NOT NULL,
    payload bytea NOT NULL,
    required_condition text NOT NULL,
    origin text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    document_id uuid,
    upload_id uuid NOT NULL,
    token_hash character(64),
    expires_at timestamp with time zone,
    consumed_at timestamp with time zone,
    next_reminder_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    evidence_expired boolean DEFAULT false NOT NULL,
    CONSTRAINT document_requests_origin_check CHECK ((origin = ANY (ARRAY['student'::text, 'staff'::text, 'rule'::text]))),
    CONSTRAINT document_requests_required_condition_check CHECK ((required_condition = ANY (ARRAY['clean'::text, 'confirmed'::text]))),
    CONSTRAINT document_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'fulfilled'::text, 'cancelled'::text])))
);


--
-- Name: document_review_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.document_review_events (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "documentId" uuid NOT NULL,
    "ownerId" uuid NOT NULL,
    "actorId" uuid NOT NULL,
    "actorName" character varying(201) NOT NULL,
    "actorRole" character varying(30) NOT NULL,
    action character varying(40) NOT NULL,
    reason text,
    revision integer NOT NULL,
    snapshot jsonb NOT NULL,
    "createdAt" timestamp with time zone DEFAULT clock_timestamp() NOT NULL
);


--
-- Name: document_security_jobs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.document_security_jobs (
    id uuid NOT NULL,
    version_id uuid NOT NULL,
    owner_id uuid NOT NULL,
    kind character varying(10) NOT NULL,
    status character varying(15) DEFAULT 'pending'::character varying NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    available_at timestamp with time zone DEFAULT now() NOT NULL,
    lease_until timestamp with time zone,
    claim_id uuid,
    error_code character varying(50),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT document_security_jobs_kind_check CHECK (((kind)::text = ANY ((ARRAY['scan'::character varying, 'purge'::character varying])::text[]))),
    CONSTRAINT document_security_jobs_status_check CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'processing'::character varying, 'done'::character varying, 'failed'::character varying])::text[])))
);


--
-- Name: document_usage_entitlements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.document_usage_entitlements (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "userId" uuid NOT NULL,
    period character varying(80) NOT NULL,
    "policyVersion" character varying(80) NOT NULL,
    limits jsonb NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: document_usage_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.document_usage_events (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "userId" uuid NOT NULL,
    period character varying(80) NOT NULL,
    metric character varying(30) NOT NULL,
    reference character varying(150) NOT NULL,
    delta integer NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: document_usage_policies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.document_usage_policies (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    version character varying(80) NOT NULL,
    plan character varying(20) NOT NULL,
    limits jsonb NOT NULL,
    "approvedBy" uuid NOT NULL,
    "policyUrl" character varying(500) NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: document_workflow_context; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.document_workflow_context (
    owner_id uuid NOT NULL,
    programme_id uuid,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.documents (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "applicationId" uuid,
    "userId" uuid NOT NULL,
    "documentType" character varying(100) NOT NULL,
    title character varying(255) NOT NULL,
    description text,
    "s3Key" character varying(255),
    "originalFileName" character varying(255),
    "fileSize" integer,
    "mimeType" character varying(100),
    status public.documents_status_enum DEFAULT 'uploaded'::public.documents_status_enum NOT NULL,
    "expiryDate" date,
    "verificationReport" jsonb,
    "verifiedAt" timestamp with time zone,
    "createdAt" timestamp without time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp without time zone DEFAULT now() NOT NULL,
    "fileUrl" character varying(500),
    "reviewRevision" integer DEFAULT 0 NOT NULL,
    "deletedAt" timestamp with time zone,
    "currentVersionId" uuid,
    "pendingVersionId" uuid,
    "fileRevision" integer DEFAULT 0 NOT NULL
);


--
-- Name: eligibility_assessments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.eligibility_assessments (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "userId" uuid NOT NULL,
    country character varying(2) NOT NULL,
    "ruleSetId" uuid,
    "ruleSnapshot" jsonb,
    "profileSnapshot" jsonb NOT NULL,
    result jsonb NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: eligibility_rule_sets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.eligibility_rule_sets (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "scopeKey" character varying(64) NOT NULL,
    version integer NOT NULL,
    country character varying(2) NOT NULL,
    institution character varying(200) NOT NULL,
    programme character varying(200) NOT NULL,
    "intakeDate" date NOT NULL,
    state character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    criteria jsonb NOT NULL,
    sources jsonb NOT NULL,
    "verifiedOn" date NOT NULL,
    "validUntil" date NOT NULL,
    "createdBy" uuid NOT NULL,
    "publishedBy" uuid,
    "publishedAt" timestamp with time zone,
    "retiredBy" uuid,
    "retiredAt" timestamp with time zone,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: email_notification_attempts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.email_notification_attempts (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "outboxId" uuid NOT NULL,
    attempt integer NOT NULL,
    outcome character varying(20) NOT NULL,
    "errorCode" character varying(50),
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: email_notification_outbox; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.email_notification_outbox (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "userId" uuid NOT NULL,
    "dedupeKey" character varying(200) NOT NULL,
    type character varying(30) NOT NULL,
    title character varying(150) NOT NULL,
    body character varying(500) NOT NULL,
    href character varying(200) NOT NULL,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    "nextAttemptAt" timestamp with time zone DEFAULT now() NOT NULL,
    "lockedAt" timestamp with time zone,
    "claimToken" uuid,
    "lastErrorCode" character varying(50),
    "acceptedAt" timestamp with time zone,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: expert_callback_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.expert_callback_requests (
    id uuid NOT NULL,
    owner_id uuid NOT NULL,
    payload bytea NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    revision integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT expert_callback_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'contacted'::text, 'resolved'::text])))
);


--
-- Name: financial_assessments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.financial_assessments (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "userId" uuid NOT NULL,
    "applicationId" uuid,
    "targetCountry" character varying(50) NOT NULL,
    "tuitionFeeInr" numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    "monthlyLivingCostInr" numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    "nhsSurchargeInr" numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    "requiredTotalInr" numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    "studentPersonalSavingsInr" numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    "parentsSavingsInr" numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    "educationLoanInr" numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    "scholarshipInr" numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    "totalAvailableInr" numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    verdict character varying(20) DEFAULT 'Sufficient'::character varying NOT NULL,
    "shortfallAmountInr" numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    "createdAt" timestamp without time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: financial_readiness_snapshots; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.financial_readiness_snapshots (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "userId" uuid NOT NULL,
    inputs jsonb NOT NULL,
    result jsonb NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: in_app_notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.in_app_notifications (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "userId" uuid NOT NULL,
    "dedupeKey" character varying(200) NOT NULL,
    type character varying(30) NOT NULL,
    title character varying(150) NOT NULL,
    body character varying(500) NOT NULL,
    href character varying(200) NOT NULL,
    "readAt" timestamp with time zone,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: interview_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.interview_sessions (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "userId" uuid NOT NULL,
    country character varying(2) NOT NULL,
    mode character varying(16) NOT NULL,
    status character varying(16) DEFAULT 'active'::character varying NOT NULL,
    revision integer DEFAULT 0 NOT NULL,
    "profileSnapshot" jsonb NOT NULL,
    turns jsonb NOT NULL,
    "currentQuestion" jsonb,
    report jsonb,
    "consentedAt" timestamp with time zone,
    "questionVersion" character varying(50) NOT NULL,
    "pendingToken" uuid,
    "pendingAt" timestamp with time zone,
    "turnAttempts" integer DEFAULT 0 NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: knowledge_consents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.knowledge_consents (
    document_id uuid NOT NULL,
    owner_id uuid NOT NULL,
    generation uuid NOT NULL,
    allowed boolean DEFAULT false NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: knowledge_indexes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.knowledge_indexes (
    id uuid NOT NULL,
    owner_id uuid NOT NULL,
    document_id uuid NOT NULL,
    version_id uuid NOT NULL,
    result_id uuid NOT NULL,
    review_revision integer NOT NULL,
    generation uuid NOT NULL,
    model text NOT NULL,
    payload bytea NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: knowledge_jobs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.knowledge_jobs (
    id uuid NOT NULL,
    document_id uuid NOT NULL,
    owner_id uuid NOT NULL,
    version_id uuid NOT NULL,
    result_id uuid NOT NULL,
    review_revision integer NOT NULL,
    generation uuid NOT NULL,
    model text NOT NULL,
    state text NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    lease_until timestamp with time zone,
    claim uuid,
    available_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    error_code text,
    CONSTRAINT knowledge_jobs_state_check CHECK ((state = ANY (ARRAY['queued'::text, 'processing'::text, 'ready'::text, 'failed'::text, 'cancelled'::text])))
);


--
-- Name: lead_notes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lead_notes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    lead_id uuid NOT NULL,
    author_id uuid NOT NULL,
    note character varying(2000) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: leads; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.leads (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(120) NOT NULL,
    phone character varying(20) NOT NULL,
    email character varying(200),
    country character(2),
    intake character varying(60),
    message character varying(1000),
    source character varying(20) NOT NULL,
    status character varying(20) DEFAULT 'new'::character varying NOT NULL,
    mentor_id uuid,
    consent_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT leads_country_check CHECK ((country = ANY (ARRAY['CA'::bpchar, 'IE'::bpchar, 'AE'::bpchar, 'AU'::bpchar, 'GB'::bpchar]))),
    CONSTRAINT leads_source_check CHECK (((source)::text = ANY ((ARRAY['website'::character varying, 'referral'::character varying, 'social'::character varying, 'partner'::character varying, 'seminar'::character varying])::text[]))),
    CONSTRAINT leads_status_check CHECK (((status)::text = ANY ((ARRAY['new'::character varying, 'contacted'::character varying, 'serious'::character varying, 'closed'::character varying])::text[])))
);


--
-- Name: ocr_ai_consents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ocr_ai_consents (
    reference text NOT NULL,
    owner_id uuid NOT NULL,
    document_id uuid NOT NULL,
    version_id uuid NOT NULL,
    provider text NOT NULL,
    policy_version text NOT NULL,
    accepted_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    revoked_at timestamp with time zone,
    CONSTRAINT ocr_ai_consents_provider_check CHECK ((provider = ANY (ARRAY['openai'::text, 'gemini'::text])))
);


--
-- Name: ocr_ai_reconciliations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ocr_ai_reconciliations (
    id uuid NOT NULL,
    usage_id uuid NOT NULL,
    actor_id uuid NOT NULL,
    receipt_sha256 text NOT NULL,
    actual_amount numeric(16,8) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ocr_ai_reconciliations_actual_amount_check CHECK ((actual_amount >= (0)::numeric))
);


--
-- Name: ocr_ai_usage; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ocr_ai_usage (
    id uuid NOT NULL,
    owner_id uuid NOT NULL,
    request_key text NOT NULL,
    provider text NOT NULL,
    model text NOT NULL,
    currency text NOT NULL,
    reserved_amount numeric(16,8) NOT NULL,
    actual_amount numeric(16,8),
    status text NOT NULL,
    consent_reference text NOT NULL,
    pricing_version text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    completed_at timestamp with time zone,
    input_tokens integer,
    output_tokens integer,
    model_version text,
    approval_reference text DEFAULT ''::text NOT NULL,
    CONSTRAINT ocr_ai_usage_actual_amount_check CHECK ((actual_amount >= (0)::numeric)),
    CONSTRAINT ocr_ai_usage_currency_check CHECK ((currency = 'USD'::text)),
    CONSTRAINT ocr_ai_usage_provider_check CHECK ((provider = ANY (ARRAY['openai'::text, 'gemini'::text]))),
    CONSTRAINT ocr_ai_usage_reserved_amount_check CHECK ((reserved_amount > (0)::numeric)),
    CONSTRAINT ocr_ai_usage_status_check CHECK ((status = ANY (ARRAY['RESERVED'::text, 'SUCCEEDED'::text, 'FAILED'::text, 'UNCERTAIN'::text])))
);


--
-- Name: partner_universities; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.partner_universities (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(200) NOT NULL,
    country character(2) NOT NULL,
    active boolean DEFAULT true NOT NULL,
    created_by uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT partner_universities_country_check CHECK ((country = ANY (ARRAY['CA'::bpchar, 'IE'::bpchar, 'AE'::bpchar, 'AU'::bpchar, 'GB'::bpchar])))
);


--
-- Name: payments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payments (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "userId" uuid NOT NULL,
    plan character varying(50) NOT NULL,
    amount numeric(10,2) NOT NULL,
    currency character varying(10) DEFAULT 'INR'::character varying NOT NULL,
    status public.payments_status_enum DEFAULT 'pending'::public.payments_status_enum NOT NULL,
    "razorpayOrderId" character varying(100),
    "razorpayPaymentId" character varying(100),
    "stripeSessionId" character varying(100),
    "invoiceNumber" character varying(100),
    cgst numeric(8,2) DEFAULT '0'::numeric NOT NULL,
    sgst numeric(8,2) DEFAULT '0'::numeric NOT NULL,
    igst numeric(8,2) DEFAULT '0'::numeric NOT NULL,
    "createdAt" timestamp without time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: private_file_access_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.private_file_access_events (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "documentId" uuid NOT NULL,
    "actorId" uuid NOT NULL,
    action character varying(30) NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: programme_application_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.programme_application_events (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "applicationId" uuid NOT NULL,
    "actorId" uuid NOT NULL,
    revision integer NOT NULL,
    type character varying(30) NOT NULL,
    reason character varying(1500) NOT NULL,
    payload jsonb NOT NULL,
    "createdAt" timestamp with time zone DEFAULT clock_timestamp() NOT NULL
);


--
-- Name: programme_application_tasks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.programme_application_tasks (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "applicationId" uuid NOT NULL,
    title character varying(200) NOT NULL,
    kind character varying(20) NOT NULL,
    "dueDate" date,
    completed boolean DEFAULT false NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: programme_applications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.programme_applications (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "userId" uuid NOT NULL,
    "scopeKey" character varying(64) NOT NULL,
    "sourceRuleId" uuid NOT NULL,
    programme jsonb NOT NULL,
    status character varying(40) DEFAULT 'preparing'::character varying NOT NULL,
    revision integer DEFAULT 1 NOT NULL,
    offer jsonb,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: programme_shortlists; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.programme_shortlists (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "userId" uuid NOT NULL,
    "scopeKey" character varying(64) NOT NULL,
    "savedRuleId" uuid NOT NULL,
    "savedRule" jsonb NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: razorpay_checkouts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.razorpay_checkouts (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "userId" uuid NOT NULL,
    "requestKey" uuid NOT NULL,
    plan character varying(20) NOT NULL,
    "amountPaise" integer NOT NULL,
    "orderId" character varying(100) NOT NULL,
    "paymentId" character varying(100),
    status character varying(30) DEFAULT 'created'::character varying NOT NULL,
    "appliedAt" timestamp with time zone,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "policyVersion" character varying(80)
);


--
-- Name: scholarship_listings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.scholarship_listings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(200) NOT NULL,
    provider character varying(200) NOT NULL,
    country character(2) NOT NULL,
    official_url character varying(500) NOT NULL,
    summary character varying(1000) NOT NULL,
    deadline date,
    checked_on date NOT NULL,
    published boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT scholarship_listings_country_check CHECK ((country = ANY (ARRAY['CA'::bpchar, 'IE'::bpchar, 'AE'::bpchar, 'AU'::bpchar, 'GB'::bpchar])))
);


--
-- Name: scholarships; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.scholarships (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    name character varying(255) NOT NULL,
    "awardingBody" character varying(255) NOT NULL,
    "targetCountry" character varying(50) NOT NULL,
    "awardAmountInr" numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    "coverageType" character varying(50) DEFAULT 'Partial'::character varying NOT NULL,
    "eligibilityCriteria" text,
    "eligibilityTags" jsonb,
    deadline date,
    "officialUrl" character varying(500),
    "createdAt" timestamp without time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: service_partners; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.service_partners (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    service character varying(20) NOT NULL,
    name character varying(200) NOT NULL,
    active boolean DEFAULT true NOT NULL
);


--
-- Name: service_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.service_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    service character varying(20) NOT NULL,
    details character varying(1000) DEFAULT ''::character varying NOT NULL,
    status character varying(20) DEFAULT 'requested'::character varying NOT NULL,
    partner_id uuid,
    consent_text character varying(600) NOT NULL,
    consent_at timestamp with time zone DEFAULT now() NOT NULL,
    staff_note character varying(1000),
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT service_requests_status_check CHECK (((status)::text = ANY ((ARRAY['requested'::character varying, 'shared'::character varying, 'done'::character varying, 'closed'::character varying, 'withdrawn'::character varying])::text[])))
);


--
-- Name: sop_records; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sop_records (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "userId" uuid NOT NULL,
    "applicationId" uuid,
    title character varying(150) DEFAULT 'Statement of Purpose'::character varying NOT NULL,
    "targetCountry" character varying(50) DEFAULT 'UK'::character varying NOT NULL,
    content text NOT NULL,
    "versionNumber" integer DEFAULT 1 NOT NULL,
    "overallScore" integer DEFAULT 0 NOT NULL,
    "academicIntentScore" integer DEFAULT 0 NOT NULL,
    "financialClarityScore" integer DEFAULT 0 NOT NULL,
    "returnIntentScore" integer DEFAULT 0 NOT NULL,
    "careerPlanScore" integer DEFAULT 0 NOT NULL,
    "readinessScore" integer DEFAULT 0 NOT NULL,
    "inlineFeedback" jsonb,
    "createdAt" timestamp without time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: stakeholder_workflow_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.stakeholder_workflow_events (
    id uuid NOT NULL,
    owner_id uuid NOT NULL,
    actor_id uuid,
    resource_id uuid NOT NULL,
    action character varying(100) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: student_consultant_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_consultant_assignments (
    "studentId" uuid NOT NULL,
    "consultantId" uuid,
    revision integer NOT NULL,
    "assignedBy" uuid NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL
);


--
-- Name: student_profile_destinations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_profile_destinations (
    id uuid NOT NULL,
    "userId" uuid NOT NULL,
    "position" smallint NOT NULL,
    "primaryCountry" character varying(255),
    "destinationCity" character varying(255),
    "alternativeCountry" character varying(255),
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    "alternativeCountries" text[],
    CONSTRAINT "student_profile_destinations_alternativeCountries_check" CHECK ((("alternativeCountries" <@ ARRAY['Canada'::text, 'Ireland'::text, 'UAE'::text, 'Australia'::text, 'United Kingdom'::text]) AND (cardinality("alternativeCountries") <= 5))),
    CONSTRAINT "student_profile_destinations_alternativeCountry_check" CHECK ((("alternativeCountry")::text = ANY ((ARRAY['Canada'::character varying, 'Ireland'::character varying, 'UAE'::character varying, 'Australia'::character varying, 'United Kingdom'::character varying])::text[]))),
    CONSTRAINT student_profile_destinations_position_check CHECK ((("position" >= 0) AND ("position" <= 49))),
    CONSTRAINT "student_profile_destinations_primaryCountry_check" CHECK ((("primaryCountry")::text = ANY ((ARRAY['Canada'::character varying, 'Ireland'::character varying, 'UAE'::character varying, 'Australia'::character varying, 'United Kingdom'::character varying, 'Undecided'::character varying])::text[])))
);


--
-- Name: student_profile_education; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_profile_education (
    id uuid NOT NULL,
    "userId" uuid NOT NULL,
    "position" smallint NOT NULL,
    qualification character varying(255),
    institution character varying(255),
    "awardingBody" character varying(255),
    country character varying(255),
    programme character varying(255),
    specialization character varying(255),
    "startDate" date,
    "endDate" date,
    status character varying(255),
    "gradingSystem" character varying(255),
    score numeric(18,6),
    "maximumScore" numeric(18,6),
    grade character varying(255),
    backlogs numeric(16,2),
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT student_profile_education_backlogs_check CHECK (((backlogs >= (0)::numeric) AND (backlogs <= (100)::numeric))),
    CONSTRAINT "student_profile_education_gradingSystem_check" CHECK ((("gradingSystem")::text = ANY ((ARRAY['Percentage'::character varying, 'CGPA'::character varying, 'GPA'::character varying, 'Letter'::character varying, 'Other'::character varying, 'Results pending'::character varying])::text[]))),
    CONSTRAINT "student_profile_education_maximumScore_check" CHECK ((("maximumScore" >= (0)::numeric) AND ("maximumScore" <= ('9999999999'::bigint)::numeric))),
    CONSTRAINT student_profile_education_position_check CHECK ((("position" >= 0) AND ("position" <= 49))),
    CONSTRAINT student_profile_education_qualification_check CHECK (((qualification)::text = ANY ((ARRAY['Secondary'::character varying, 'Higher secondary'::character varying, 'Diploma'::character varying, 'Bachelor'::character varying, 'Master'::character varying, 'Doctorate'::character varying, 'Other'::character varying])::text[]))),
    CONSTRAINT student_profile_education_score_check CHECK (((score >= (0)::numeric) AND (score <= ('9999999999'::bigint)::numeric))),
    CONSTRAINT student_profile_education_status_check CHECK (((status)::text = ANY ((ARRAY['Completed'::character varying, 'Studying'::character varying, 'Incomplete'::character varying])::text[])))
);


--
-- Name: student_profile_experience; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_profile_experience (
    id uuid NOT NULL,
    "userId" uuid NOT NULL,
    "position" smallint NOT NULL,
    type character varying(255),
    organization character varying(255),
    "jobTitle" character varying(255),
    location character varying(255),
    "startDate" date,
    "endDate" date,
    current boolean,
    responsibilities text,
    skills character varying(255),
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT student_profile_experience_position_check CHECK ((("position" >= 0) AND ("position" <= 49))),
    CONSTRAINT student_profile_experience_type_check CHECK (((type)::text = ANY ((ARRAY['Fresher'::character varying, 'Full-time'::character varying, 'Part-time'::character varying, 'Internship'::character varying, 'Self-employed'::character varying, 'Other'::character varying, 'Study gap'::character varying, 'Employment gap'::character varying])::text[])))
);


--
-- Name: student_profile_finances; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_profile_finances (
    id uuid NOT NULL,
    "userId" uuid NOT NULL,
    "position" smallint NOT NULL,
    currency character varying(255),
    "tuitionBudget" numeric(16,2),
    "livingBudget" numeric(16,2),
    "overallBudget" numeric(16,2),
    "fundingSource" character varying(255),
    "sponsorRelationship" character varying(255),
    readiness character varying(255),
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT student_profile_finances_currency_check CHECK (((currency)::text = ANY ((ARRAY['INR'::character varying, 'CAD'::character varying, 'EUR'::character varying, 'AED'::character varying, 'AUD'::character varying, 'GBP'::character varying, 'USD'::character varying])::text[]))),
    CONSTRAINT "student_profile_finances_fundingSource_check" CHECK ((("fundingSource")::text = ANY ((ARRAY['Self-funded'::character varying, 'Family-sponsored'::character varying, 'Education loan'::character varying, 'Scholarship'::character varying, 'Combination'::character varying, 'Undecided'::character varying])::text[]))),
    CONSTRAINT "student_profile_finances_livingBudget_check" CHECK ((("livingBudget" >= (0)::numeric) AND ("livingBudget" <= ('9999999999'::bigint)::numeric))),
    CONSTRAINT "student_profile_finances_overallBudget_check" CHECK ((("overallBudget" >= (0)::numeric) AND ("overallBudget" <= ('9999999999'::bigint)::numeric))),
    CONSTRAINT student_profile_finances_position_check CHECK ((("position" >= 0) AND ("position" <= 49))),
    CONSTRAINT student_profile_finances_readiness_check CHECK (((readiness)::text = ANY ((ARRAY['Exploring'::character varying, 'Planned'::character varying, 'Available'::character varying, 'Undecided'::character varying])::text[]))),
    CONSTRAINT "student_profile_finances_tuitionBudget_check" CHECK ((("tuitionBudget" >= (0)::numeric) AND ("tuitionBudget" <= ('9999999999'::bigint)::numeric)))
);


--
-- Name: student_profile_immigration; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_profile_immigration (
    id uuid NOT NULL,
    "userId" uuid NOT NULL,
    "position" smallint NOT NULL,
    type character varying(255),
    country character varying(255),
    "eventDate" date,
    details text,
    reviewed boolean,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT student_profile_immigration_position_check CHECK ((("position" >= 0) AND ("position" <= 49))),
    CONSTRAINT student_profile_immigration_type_check CHECK (((type)::text = ANY ((ARRAY['No prior history'::character varying, 'Travel'::character varying, 'Visa granted'::character varying, 'Visa refused'::character varying, 'Other'::character varying])::text[])))
);


--
-- Name: student_profile_language; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_profile_language (
    id uuid NOT NULL,
    "userId" uuid NOT NULL,
    "position" smallint NOT NULL,
    "testType" character varying(255),
    status character varying(255),
    "testDate" date,
    "expectedDate" date,
    overall numeric(16,2),
    reading numeric(16,2),
    writing numeric(16,2),
    listening numeric(16,2),
    speaking numeric(16,2),
    evidence text,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT student_profile_language_listening_check CHECK (((listening >= (0)::numeric) AND (listening <= (160)::numeric))),
    CONSTRAINT student_profile_language_overall_check CHECK (((overall >= (0)::numeric) AND (overall <= (160)::numeric))),
    CONSTRAINT student_profile_language_position_check CHECK ((("position" >= 0) AND ("position" <= 49))),
    CONSTRAINT student_profile_language_reading_check CHECK (((reading >= (0)::numeric) AND (reading <= (160)::numeric))),
    CONSTRAINT student_profile_language_speaking_check CHECK (((speaking >= (0)::numeric) AND (speaking <= (160)::numeric))),
    CONSTRAINT student_profile_language_status_check CHECK (((status)::text = ANY ((ARRAY['Completed'::character varying, 'Planned'::character varying, 'Not taken'::character varying, 'Exemption'::character varying])::text[]))),
    CONSTRAINT "student_profile_language_testType_check" CHECK ((("testType")::text = ANY ((ARRAY['IELTS'::character varying, 'PTE'::character varying, 'TOEFL'::character varying, 'Duolingo'::character varying, 'Other'::character varying, 'Not taken'::character varying, 'Exemption'::character varying])::text[]))),
    CONSTRAINT student_profile_language_writing_check CHECK (((writing >= (0)::numeric) AND (writing <= (160)::numeric)))
);


--
-- Name: student_profile_personal; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_profile_personal (
    id uuid NOT NULL,
    "userId" uuid NOT NULL,
    "position" smallint NOT NULL,
    "middleName" character varying(255),
    "preferredName" character varying(255),
    "dateOfBirth" date,
    nationality character varying(255),
    "residenceCountry" character varying(255),
    "stateProvince" character varying(255),
    city character varying(255),
    "postalCode" character varying(255),
    address character varying(255),
    "contactMethod" character varying(255),
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "student_profile_personal_contactMethod_check" CHECK ((("contactMethod")::text = ANY ((ARRAY['Email'::character varying, 'Phone'::character varying])::text[]))),
    CONSTRAINT student_profile_personal_position_check CHECK ((("position" >= 0) AND ("position" <= 49)))
);


--
-- Name: student_profile_preferences; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_profile_preferences (
    id uuid NOT NULL,
    "userId" uuid NOT NULL,
    "position" smallint NOT NULL,
    "qualificationLevel" character varying(255),
    "fieldOfStudy" character varying(255),
    course character varying(255),
    specialization character varying(255),
    intake character varying(255),
    "studyYear" numeric(16,2),
    cities character varying(255),
    universities character varying(255),
    flexible boolean,
    "careerObjectives" text,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT student_profile_preferences_position_check CHECK ((("position" >= 0) AND ("position" <= 49))),
    CONSTRAINT "student_profile_preferences_qualificationLevel_check" CHECK ((("qualificationLevel")::text = ANY ((ARRAY['Diploma'::character varying, 'Bachelor'::character varying, 'Master'::character varying, 'Doctorate'::character varying, 'Other'::character varying, 'Undecided'::character varying])::text[]))),
    CONSTRAINT "student_profile_preferences_studyYear_check" CHECK ((("studyYear" >= (0)::numeric) AND ("studyYear" <= (2100)::numeric)))
);


--
-- Name: student_profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_profiles (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "userId" uuid NOT NULL,
    "degreeName" character varying(150),
    major character varying(150),
    "institutionName" character varying(255),
    "graduationYear" integer,
    "gpaOrPercentage" numeric(5,2),
    "gradingScale" character varying(50) DEFAULT '10_point'::character varying NOT NULL,
    "englishTestType" character varying(50),
    "englishScore" numeric(4,1),
    "englishSectionScores" jsonb,
    "testDate" date,
    "testExpiryDate" date,
    "annualBudgetInr" numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    "sourceOfFunds" character varying(50) DEFAULT ''::character varying NOT NULL,
    "careerGoals" text,
    "workExperience" jsonb,
    "hasPriorRefusal" boolean DEFAULT false NOT NULL,
    "priorRefusalDetails" text,
    "travelHistoryCount" integer DEFAULT 0 NOT NULL,
    "hasAcademicGap" boolean DEFAULT false NOT NULL,
    "academicGapMonths" integer DEFAULT 0 NOT NULL,
    "targetCountry" character varying(50) DEFAULT ''::character varying NOT NULL,
    "profileCompletionPercentage" integer DEFAULT 0 NOT NULL,
    "createdAt" timestamp without time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp without time zone DEFAULT now() NOT NULL,
    "avatarUrl" character varying(500),
    "targetUniversity" character varying(255),
    "targetCourse" character varying(255),
    "courseStartDate" date,
    "courseEndDate" date,
    "onboardingStep" integer DEFAULT 1 NOT NULL,
    "historyReviewed" boolean DEFAULT false NOT NULL,
    "onboardingCompletedAt" timestamp with time zone,
    "portfolioRevision" integer DEFAULT 0 NOT NULL,
    "portfolioStep" integer DEFAULT 1 NOT NULL,
    "portfolioCompletedAt" timestamp with time zone,
    "portfolioSummary" jsonb
);


--
-- Name: study_route_selections; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.study_route_selections (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    revision integer NOT NULL,
    route character varying(10) NOT NULL,
    partner_university_id uuid,
    service_fee_inr integer NOT NULL,
    visa_fee_inr integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT study_route_selections_check CHECK ((((route)::text = 'partner'::text) = (partner_university_id IS NOT NULL))),
    CONSTRAINT study_route_selections_route_check CHECK (((route)::text = ANY ((ARRAY['partner'::character varying, 'own'::character varying])::text[])))
);


--
-- Name: universities; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.universities (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    name character varying(255) NOT NULL,
    country character varying(50) NOT NULL,
    "qsRanking" integer DEFAULT 999 NOT NULL,
    "annualTuitionFeeInr" numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    "estimatedLivingCostInr" numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    "visaSponsorshipStatus" character varying(100) DEFAULT 'Authorised'::character varying NOT NULL,
    "roiScore" numeric(3,1) DEFAULT '8'::numeric NOT NULL,
    highlights jsonb,
    "createdAt" timestamp without time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "firstName" character varying(100) NOT NULL,
    "lastName" character varying(100) NOT NULL,
    email character varying(255) NOT NULL,
    "passwordHash" character varying,
    phone character varying(20),
    role public.users_role_enum DEFAULT 'student'::public.users_role_enum NOT NULL,
    provider public.users_provider_enum DEFAULT 'local'::public.users_provider_enum NOT NULL,
    "googleId" character varying,
    "avatarUrl" character varying,
    "isEmailVerified" boolean DEFAULT false NOT NULL,
    "isPhoneVerified" boolean DEFAULT false NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    plan public.users_plan_enum DEFAULT 'free'::public.users_plan_enum NOT NULL,
    "refreshTokenHash" character varying,
    "targetCountry" character varying(5),
    "createdAt" timestamp without time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp without time zone DEFAULT now() NOT NULL,
    "emailOtp" character varying(10),
    "emailOtpExpiry" timestamp with time zone,
    "passwordResetToken" character varying,
    "passwordResetExpiry" timestamp with time zone,
    "notificationPreferences" jsonb DEFAULT '{"email": true, "inApp": true, "whatsapp": false}'::jsonb NOT NULL,
    timezone character varying(100) DEFAULT 'Asia/Kolkata'::character varying NOT NULL,
    "planStartedAt" timestamp with time zone,
    "planExpiresAt" timestamp with time zone
);


--
-- Name: visa_applications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.visa_applications (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "userId" uuid NOT NULL,
    "targetCountry" character varying(50) NOT NULL,
    "visaType" character varying(100) NOT NULL,
    "targetUniversity" character varying(255),
    "targetCourse" character varying(255),
    "courseStartDate" date,
    "courseEndDate" date,
    status public.visa_applications_status_enum DEFAULT 'draft'::public.visa_applications_status_enum NOT NULL,
    "documentReadinessPercentage" integer DEFAULT 0 NOT NULL,
    "riskScore" character varying(20) DEFAULT 'Low'::character varying NOT NULL,
    "createdAt" timestamp without time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: visa_deadlines; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.visa_deadlines (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    "userId" uuid NOT NULL,
    "applicationId" uuid,
    title character varying(255) NOT NULL,
    category character varying(100) NOT NULL,
    "deadlineDate" date NOT NULL,
    "isCompleted" boolean DEFAULT false NOT NULL,
    "officialPortalUrl" character varying(500),
    "remindersSent" jsonb,
    "createdAt" timestamp without time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: visa_preparation_cases; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.visa_preparation_cases (
    id uuid NOT NULL,
    owner_id uuid NOT NULL,
    revision integer DEFAULT 1 NOT NULL,
    payload bytea NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: visa_preparation_reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.visa_preparation_reviews (
    id uuid NOT NULL,
    snapshot_id uuid NOT NULL,
    owner_id uuid NOT NULL,
    actor_id uuid NOT NULL,
    payload bytea NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: visa_preparation_snapshots; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.visa_preparation_snapshots (
    id uuid NOT NULL,
    case_id uuid NOT NULL,
    owner_id uuid NOT NULL,
    draft_revision integer NOT NULL,
    rule_id uuid,
    fingerprint character(64) NOT NULL,
    payload bytea NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: visa_rule_bundles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.visa_rule_bundles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    country character(2) NOT NULL,
    revision integer NOT NULL,
    state character varying(12) DEFAULT 'draft'::character varying NOT NULL,
    definition jsonb NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    published_by uuid,
    published_at timestamp with time zone,
    CONSTRAINT visa_rule_bundles_country_check CHECK ((country = ANY (ARRAY['CA'::bpchar, 'IE'::bpchar, 'AE'::bpchar, 'AU'::bpchar, 'GB'::bpchar]))),
    CONSTRAINT visa_rule_bundles_revision_check CHECK ((revision > 0)),
    CONSTRAINT visa_rule_bundles_state_check CHECK (((state)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'archived'::character varying])::text[])))
);


--
-- Name: visa_rule_source_reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.visa_rule_source_reviews (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    rule_id uuid NOT NULL,
    actor_id uuid,
    note character varying(1500) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: writing_documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.writing_documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    kind character varying(3) NOT NULL,
    title character varying(200) NOT NULL,
    content text DEFAULT ''::text NOT NULL,
    recommender character varying(200),
    recommender_approved boolean DEFAULT false NOT NULL,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    revision integer DEFAULT 1 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT writing_documents_kind_check CHECK (((kind)::text = ANY ((ARRAY['sop'::character varying, 'lor'::character varying, 'cv'::character varying])::text[]))),
    CONSTRAINT writing_documents_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'submitted'::character varying, 'changes_requested'::character varying, 'approved'::character varying])::text[])))
);


--
-- Name: writing_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.writing_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    document_id uuid NOT NULL,
    actor_id uuid NOT NULL,
    action character varying(20) NOT NULL,
    content text NOT NULL,
    comment character varying(2000),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT writing_events_action_check CHECK (((action)::text = ANY ((ARRAY['submitted'::character varying, 'changes_requested'::character varying, 'approved'::character varying, 'reopened'::character varying])::text[])))
);


--
-- Name: financial_readiness_snapshots PK_076de044028b11910386002726f; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.financial_readiness_snapshots
    ADD CONSTRAINT "PK_076de044028b11910386002726f" PRIMARY KEY (id);


--
-- Name: document_review_events PK_07f2610b75ac2b2f1b89c0c3791; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_review_events
    ADD CONSTRAINT "PK_07f2610b75ac2b2f1b89c0c3791" PRIMARY KEY (id);


--
-- Name: payments PK_197ab7af18c93fbb0c9b28b4a59; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT "PK_197ab7af18c93fbb0c9b28b4a59" PRIMARY KEY (id);


--
-- Name: student_consultant_assignments PK_19914f4f3e8b12283b52992fc44; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_consultant_assignments
    ADD CONSTRAINT "PK_19914f4f3e8b12283b52992fc44" PRIMARY KEY ("studentId");


--
-- Name: audit_logs PK_1bb179d048bbc581caa3b013439; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT "PK_1bb179d048bbc581caa3b013439" PRIMARY KEY (id);


--
-- Name: eligibility_rule_sets PK_23df3f81262e7c68a36b2f3dae2; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.eligibility_rule_sets
    ADD CONSTRAINT "PK_23df3f81262e7c68a36b2f3dae2" PRIMARY KEY (id);


--
-- Name: scholarships PK_2a0dde777a7801b91882e4e69e9; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.scholarships
    ADD CONSTRAINT "PK_2a0dde777a7801b91882e4e69e9" PRIMARY KEY (id);


--
-- Name: programme_application_events PK_45931efd1fcee51be0908e888e5; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.programme_application_events
    ADD CONSTRAINT "PK_45931efd1fcee51be0908e888e5" PRIMARY KEY (id);


--
-- Name: document_usage_entitlements PK_4a1eedf437d1d946aa350c79eb4; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_usage_entitlements
    ADD CONSTRAINT "PK_4a1eedf437d1d946aa350c79eb4" PRIMARY KEY (id);


--
-- Name: eligibility_assessments PK_4ae975dcba1133e53d27f1ed025; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.eligibility_assessments
    ADD CONSTRAINT "PK_4ae975dcba1133e53d27f1ed025" PRIMARY KEY (id);


--
-- Name: visa_deadlines PK_5b75a73ee902e3e11f441abcf38; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visa_deadlines
    ADD CONSTRAINT "PK_5b75a73ee902e3e11f441abcf38" PRIMARY KEY (id);


--
-- Name: student_profiles PK_5ed0a32eeaddfe812fb326177d0; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profiles
    ADD CONSTRAINT "PK_5ed0a32eeaddfe812fb326177d0" PRIMARY KEY (id);


--
-- Name: programme_shortlists PK_60e393236cf832c6b1219b80606; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.programme_shortlists
    ADD CONSTRAINT "PK_60e393236cf832c6b1219b80606" PRIMARY KEY (id);


--
-- Name: sop_records PK_6109084a5e0991a9a1647831022; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sop_records
    ADD CONSTRAINT "PK_6109084a5e0991a9a1647831022" PRIMARY KEY (id);


--
-- Name: interview_sessions PK_8289f4ee665d0b5e283345db49a; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_sessions
    ADD CONSTRAINT "PK_8289f4ee665d0b5e283345db49a" PRIMARY KEY (id);


--
-- Name: private_file_access_events PK_82fbe89b22ed97070248e50200c; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.private_file_access_events
    ADD CONSTRAINT "PK_82fbe89b22ed97070248e50200c" PRIMARY KEY (id);


--
-- Name: document_extraction_jobs PK_88499b11c22637c50fc14a8eb07; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_extraction_jobs
    ADD CONSTRAINT "PK_88499b11c22637c50fc14a8eb07" PRIMARY KEY (id);


--
-- Name: consultant_assignment_events PK_8c4eb794830c83701e4b9a540e9; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consultant_assignment_events
    ADD CONSTRAINT "PK_8c4eb794830c83701e4b9a540e9" PRIMARY KEY (id);


--
-- Name: universities PK_8da52f2cee6b407559fdbabf59e; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.universities
    ADD CONSTRAINT "PK_8da52f2cee6b407559fdbabf59e" PRIMARY KEY (id);


--
-- Name: programme_application_tasks PK_95ad1df9408b8189f06928e908a; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.programme_application_tasks
    ADD CONSTRAINT "PK_95ad1df9408b8189f06928e908a" PRIMARY KEY (id);


--
-- Name: email_notification_outbox PK_a2259e8f681aa68f065843b5337; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_notification_outbox
    ADD CONSTRAINT "PK_a2259e8f681aa68f065843b5337" PRIMARY KEY (id);


--
-- Name: users PK_a3ffb1c0c8416b9fc6f907b7433; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY (id);


--
-- Name: documents PK_ac51aa5181ee2036f5ca482857c; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.documents
    ADD CONSTRAINT "PK_ac51aa5181ee2036f5ca482857c" PRIMARY KEY (id);


--
-- Name: programme_applications PK_af7c7e419ea3e2f31879103021c; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.programme_applications
    ADD CONSTRAINT "PK_af7c7e419ea3e2f31879103021c" PRIMARY KEY (id);


--
-- Name: razorpay_checkouts PK_b7a70549b298698acc56ff5b69a; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.razorpay_checkouts
    ADD CONSTRAINT "PK_b7a70549b298698acc56ff5b69a" PRIMARY KEY (id);


--
-- Name: country_financial_snapshots PK_bdb7ce5c8fccad55deef26f54ec; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.country_financial_snapshots
    ADD CONSTRAINT "PK_bdb7ce5c8fccad55deef26f54ec" PRIMARY KEY (id);


--
-- Name: visa_applications PK_c081cdf63364968cf88954864ea; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visa_applications
    ADD CONSTRAINT "PK_c081cdf63364968cf88954864ea" PRIMARY KEY (id);


--
-- Name: document_usage_policies PK_cd7038813128e47c30dc728f811; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_usage_policies
    ADD CONSTRAINT "PK_cd7038813128e47c30dc728f811" PRIMARY KEY (id);


--
-- Name: document_usage_events PK_d33084f2f171898ddef35e7fdcb; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_usage_events
    ADD CONSTRAINT "PK_d33084f2f171898ddef35e7fdcb" PRIMARY KEY (id);


--
-- Name: email_notification_attempts PK_ea8c8174d8c0eb045f32b803706; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_notification_attempts
    ADD CONSTRAINT "PK_ea8c8174d8c0eb045f32b803706" PRIMARY KEY (id);


--
-- Name: financial_assessments PK_f6deafaa2bc35a904eea4cb0b5d; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.financial_assessments
    ADD CONSTRAINT "PK_f6deafaa2bc35a904eea4cb0b5d" PRIMARY KEY (id);


--
-- Name: in_app_notifications PK_f871e2a23724692bbb5b3b75c98; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.in_app_notifications
    ADD CONSTRAINT "PK_f871e2a23724692bbb5b3b75c98" PRIMARY KEY (id);


--
-- Name: student_profiles REL_064d129936a1e821d637ee8c88; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profiles
    ADD CONSTRAINT "REL_064d129936a1e821d637ee8c88" UNIQUE ("userId");


--
-- Name: users UQ_97672ac88f789774dd47f7c8be3; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE (email);


--
-- Name: users UQ_f382af58ab36057334fb262efd5; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT "UQ_f382af58ab36057334fb262efd5" UNIQUE ("googleId");


--
-- Name: auth_account_controls auth_account_controls_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_account_controls
    ADD CONSTRAINT auth_account_controls_pkey PRIMARY KEY (user_id);


--
-- Name: auth_challenges auth_challenges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_challenges
    ADD CONSTRAINT auth_challenges_pkey PRIMARY KEY (id);


--
-- Name: auth_events auth_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_events
    ADD CONSTRAINT auth_events_pkey PRIMARY KEY (id);


--
-- Name: auth_invitations auth_invitations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_invitations
    ADD CONSTRAINT auth_invitations_pkey PRIMARY KEY (id);


--
-- Name: auth_invitations auth_invitations_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_invitations
    ADD CONSTRAINT auth_invitations_token_hash_key UNIQUE (token_hash);


--
-- Name: auth_mail_jobs auth_mail_jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_mail_jobs
    ADD CONSTRAINT auth_mail_jobs_pkey PRIMARY KEY (id);


--
-- Name: auth_rate_windows auth_rate_windows_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_rate_windows
    ADD CONSTRAINT auth_rate_windows_pkey PRIMARY KEY (key);


--
-- Name: auth_schema_migrations auth_schema_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_schema_migrations
    ADD CONSTRAINT auth_schema_migrations_pkey PRIMARY KEY (name);


--
-- Name: auth_sessions auth_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_sessions
    ADD CONSTRAINT auth_sessions_pkey PRIMARY KEY (id);


--
-- Name: discovery_campuses discovery_campuses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_campuses
    ADD CONSTRAINT discovery_campuses_pkey PRIMARY KEY (id);


--
-- Name: discovery_campuses discovery_campuses_university_id_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_campuses
    ADD CONSTRAINT discovery_campuses_university_id_name_key UNIQUE (university_id, name);


--
-- Name: discovery_configuration discovery_configuration_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_configuration
    ADD CONSTRAINT discovery_configuration_pkey PRIMARY KEY (id);


--
-- Name: discovery_imports discovery_imports_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_imports
    ADD CONSTRAINT discovery_imports_pkey PRIMARY KEY (id);


--
-- Name: discovery_maintenance_configuration discovery_maintenance_configuration_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_maintenance_configuration
    ADD CONSTRAINT discovery_maintenance_configuration_pkey PRIMARY KEY (id);


--
-- Name: discovery_preferences discovery_preferences_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_preferences
    ADD CONSTRAINT discovery_preferences_pkey PRIMARY KEY (user_id);


--
-- Name: discovery_programmes discovery_programmes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_programmes
    ADD CONSTRAINT discovery_programmes_pkey PRIMARY KEY (id);


--
-- Name: discovery_programmes discovery_programmes_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_programmes
    ADD CONSTRAINT discovery_programmes_slug_key UNIQUE (slug);


--
-- Name: discovery_revisions discovery_revisions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_revisions
    ADD CONSTRAINT discovery_revisions_pkey PRIMARY KEY (id);


--
-- Name: discovery_revisions discovery_revisions_programme_id_revision_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_revisions
    ADD CONSTRAINT discovery_revisions_programme_id_revision_key UNIQUE (programme_id, revision);


--
-- Name: discovery_runs discovery_runs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_runs
    ADD CONSTRAINT discovery_runs_pkey PRIMARY KEY (id);


--
-- Name: discovery_shortlists discovery_shortlists_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_shortlists
    ADD CONSTRAINT discovery_shortlists_pkey PRIMARY KEY (id);


--
-- Name: discovery_shortlists discovery_shortlists_user_id_programme_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_shortlists
    ADD CONSTRAINT discovery_shortlists_user_id_programme_id_key UNIQUE (user_id, programme_id);


--
-- Name: discovery_source_jobs discovery_source_jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_source_jobs
    ADD CONSTRAINT discovery_source_jobs_pkey PRIMARY KEY (id);


--
-- Name: discovery_source_programmes discovery_source_programmes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_source_programmes
    ADD CONSTRAINT discovery_source_programmes_pkey PRIMARY KEY (source_id, programme_id);


--
-- Name: discovery_source_reviews discovery_source_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_source_reviews
    ADD CONSTRAINT discovery_source_reviews_pkey PRIMARY KEY (id);


--
-- Name: discovery_sources discovery_sources_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_sources
    ADD CONSTRAINT discovery_sources_pkey PRIMARY KEY (id);


--
-- Name: discovery_sources discovery_sources_url_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_sources
    ADD CONSTRAINT discovery_sources_url_key UNIQUE (url);


--
-- Name: discovery_universities discovery_universities_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_universities
    ADD CONSTRAINT discovery_universities_pkey PRIMARY KEY (id);


--
-- Name: discovery_universities discovery_universities_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_universities
    ADD CONSTRAINT discovery_universities_slug_key UNIQUE (slug);


--
-- Name: document_checklist_preferences document_checklist_preferences_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_checklist_preferences
    ADD CONSTRAINT document_checklist_preferences_pkey PRIMARY KEY (owner_id, document_type);


--
-- Name: document_checklist_rules document_checklist_rules_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_checklist_rules
    ADD CONSTRAINT document_checklist_rules_code_key UNIQUE (code);


--
-- Name: document_checklist_rules document_checklist_rules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_checklist_rules
    ADD CONSTRAINT document_checklist_rules_pkey PRIMARY KEY (id);


--
-- Name: document_extraction_ai_suggestions document_extraction_ai_suggestions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_extraction_ai_suggestions
    ADD CONSTRAINT document_extraction_ai_suggestions_pkey PRIMARY KEY (id);


--
-- Name: document_extraction_ai_suggestions document_extraction_ai_suggestions_reservation_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_extraction_ai_suggestions
    ADD CONSTRAINT document_extraction_ai_suggestions_reservation_id_key UNIQUE (reservation_id);


--
-- Name: document_extraction_results document_extraction_results_job_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_extraction_results
    ADD CONSTRAINT document_extraction_results_job_id_key UNIQUE (job_id);


--
-- Name: document_extraction_results document_extraction_results_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_extraction_results
    ADD CONSTRAINT document_extraction_results_pkey PRIMARY KEY (id);


--
-- Name: document_extraction_reviews document_extraction_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_extraction_reviews
    ADD CONSTRAINT document_extraction_reviews_pkey PRIMARY KEY (id);


--
-- Name: document_extraction_reviews document_extraction_reviews_result_id_revision_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_extraction_reviews
    ADD CONSTRAINT document_extraction_reviews_result_id_revision_key UNIQUE (result_id, revision);


--
-- Name: document_file_versions document_file_versions_document_id_version_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_file_versions
    ADD CONSTRAINT document_file_versions_document_id_version_number_key UNIQUE (document_id, version_number);


--
-- Name: document_file_versions document_file_versions_owner_id_upload_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_file_versions
    ADD CONSTRAINT document_file_versions_owner_id_upload_id_key UNIQUE (owner_id, upload_id);


--
-- Name: document_file_versions document_file_versions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_file_versions
    ADD CONSTRAINT document_file_versions_pkey PRIMARY KEY (id);


--
-- Name: document_file_versions document_file_versions_storage_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_file_versions
    ADD CONSTRAINT document_file_versions_storage_key_key UNIQUE (storage_key);


--
-- Name: document_legacy_ocr_archives document_legacy_ocr_archives_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_legacy_ocr_archives
    ADD CONSTRAINT document_legacy_ocr_archives_pkey PRIMARY KEY (document_id);


--
-- Name: document_profile_reconciliations document_profile_reconciliations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_profile_reconciliations
    ADD CONSTRAINT document_profile_reconciliations_pkey PRIMARY KEY (id);


--
-- Name: document_requests document_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_requests
    ADD CONSTRAINT document_requests_pkey PRIMARY KEY (id);


--
-- Name: document_security_jobs document_security_jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_security_jobs
    ADD CONSTRAINT document_security_jobs_pkey PRIMARY KEY (id);


--
-- Name: document_workflow_context document_workflow_context_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_workflow_context
    ADD CONSTRAINT document_workflow_context_pkey PRIMARY KEY (owner_id);


--
-- Name: expert_callback_requests expert_callback_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.expert_callback_requests
    ADD CONSTRAINT expert_callback_requests_pkey PRIMARY KEY (id);


--
-- Name: knowledge_consents knowledge_consents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_consents
    ADD CONSTRAINT knowledge_consents_pkey PRIMARY KEY (document_id);


--
-- Name: knowledge_indexes knowledge_indexes_document_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_indexes
    ADD CONSTRAINT knowledge_indexes_document_id_key UNIQUE (document_id);


--
-- Name: knowledge_indexes knowledge_indexes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_indexes
    ADD CONSTRAINT knowledge_indexes_pkey PRIMARY KEY (id);


--
-- Name: knowledge_jobs knowledge_jobs_document_id_result_id_review_revision_genera_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_jobs
    ADD CONSTRAINT knowledge_jobs_document_id_result_id_review_revision_genera_key UNIQUE (document_id, result_id, review_revision, generation, model);


--
-- Name: knowledge_jobs knowledge_jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_jobs
    ADD CONSTRAINT knowledge_jobs_pkey PRIMARY KEY (id);


--
-- Name: lead_notes lead_notes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lead_notes
    ADD CONSTRAINT lead_notes_pkey PRIMARY KEY (id);


--
-- Name: leads leads_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leads
    ADD CONSTRAINT leads_pkey PRIMARY KEY (id);


--
-- Name: ocr_ai_consents ocr_ai_consents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ocr_ai_consents
    ADD CONSTRAINT ocr_ai_consents_pkey PRIMARY KEY (reference);


--
-- Name: ocr_ai_reconciliations ocr_ai_reconciliations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ocr_ai_reconciliations
    ADD CONSTRAINT ocr_ai_reconciliations_pkey PRIMARY KEY (id);


--
-- Name: ocr_ai_reconciliations ocr_ai_reconciliations_usage_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ocr_ai_reconciliations
    ADD CONSTRAINT ocr_ai_reconciliations_usage_id_key UNIQUE (usage_id);


--
-- Name: ocr_ai_usage ocr_ai_usage_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ocr_ai_usage
    ADD CONSTRAINT ocr_ai_usage_pkey PRIMARY KEY (id);


--
-- Name: ocr_ai_usage ocr_ai_usage_request_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ocr_ai_usage
    ADD CONSTRAINT ocr_ai_usage_request_key_key UNIQUE (request_key);


--
-- Name: partner_universities partner_universities_country_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.partner_universities
    ADD CONSTRAINT partner_universities_country_name_key UNIQUE (country, name);


--
-- Name: partner_universities partner_universities_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.partner_universities
    ADD CONSTRAINT partner_universities_pkey PRIMARY KEY (id);


--
-- Name: scholarship_listings scholarship_listings_official_url_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.scholarship_listings
    ADD CONSTRAINT scholarship_listings_official_url_key UNIQUE (official_url);


--
-- Name: scholarship_listings scholarship_listings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.scholarship_listings
    ADD CONSTRAINT scholarship_listings_pkey PRIMARY KEY (id);


--
-- Name: service_partners service_partners_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_partners
    ADD CONSTRAINT service_partners_pkey PRIMARY KEY (id);


--
-- Name: service_partners service_partners_service_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_partners
    ADD CONSTRAINT service_partners_service_name_key UNIQUE (service, name);


--
-- Name: service_requests service_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_requests
    ADD CONSTRAINT service_requests_pkey PRIMARY KEY (id);


--
-- Name: stakeholder_workflow_events stakeholder_workflow_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stakeholder_workflow_events
    ADD CONSTRAINT stakeholder_workflow_events_pkey PRIMARY KEY (id);


--
-- Name: student_profile_destinations student_profile_destinations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_destinations
    ADD CONSTRAINT student_profile_destinations_pkey PRIMARY KEY (id);


--
-- Name: student_profile_destinations student_profile_destinations_userId_position_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_destinations
    ADD CONSTRAINT "student_profile_destinations_userId_position_key" UNIQUE ("userId", "position");


--
-- Name: student_profile_education student_profile_education_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_education
    ADD CONSTRAINT student_profile_education_pkey PRIMARY KEY (id);


--
-- Name: student_profile_education student_profile_education_userId_position_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_education
    ADD CONSTRAINT "student_profile_education_userId_position_key" UNIQUE ("userId", "position");


--
-- Name: student_profile_experience student_profile_experience_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_experience
    ADD CONSTRAINT student_profile_experience_pkey PRIMARY KEY (id);


--
-- Name: student_profile_experience student_profile_experience_userId_position_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_experience
    ADD CONSTRAINT "student_profile_experience_userId_position_key" UNIQUE ("userId", "position");


--
-- Name: student_profile_finances student_profile_finances_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_finances
    ADD CONSTRAINT student_profile_finances_pkey PRIMARY KEY (id);


--
-- Name: student_profile_finances student_profile_finances_userId_position_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_finances
    ADD CONSTRAINT "student_profile_finances_userId_position_key" UNIQUE ("userId", "position");


--
-- Name: student_profile_immigration student_profile_immigration_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_immigration
    ADD CONSTRAINT student_profile_immigration_pkey PRIMARY KEY (id);


--
-- Name: student_profile_immigration student_profile_immigration_userId_position_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_immigration
    ADD CONSTRAINT "student_profile_immigration_userId_position_key" UNIQUE ("userId", "position");


--
-- Name: student_profile_language student_profile_language_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_language
    ADD CONSTRAINT student_profile_language_pkey PRIMARY KEY (id);


--
-- Name: student_profile_language student_profile_language_userId_position_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_language
    ADD CONSTRAINT "student_profile_language_userId_position_key" UNIQUE ("userId", "position");


--
-- Name: student_profile_personal student_profile_personal_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_personal
    ADD CONSTRAINT student_profile_personal_pkey PRIMARY KEY (id);


--
-- Name: student_profile_personal student_profile_personal_userId_position_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_personal
    ADD CONSTRAINT "student_profile_personal_userId_position_key" UNIQUE ("userId", "position");


--
-- Name: student_profile_preferences student_profile_preferences_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_preferences
    ADD CONSTRAINT student_profile_preferences_pkey PRIMARY KEY (id);


--
-- Name: student_profile_preferences student_profile_preferences_userId_position_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_preferences
    ADD CONSTRAINT "student_profile_preferences_userId_position_key" UNIQUE ("userId", "position");


--
-- Name: study_route_selections study_route_selections_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_route_selections
    ADD CONSTRAINT study_route_selections_pkey PRIMARY KEY (id);


--
-- Name: study_route_selections study_route_selections_student_id_revision_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_route_selections
    ADD CONSTRAINT study_route_selections_student_id_revision_key UNIQUE (student_id, revision);


--
-- Name: visa_preparation_cases visa_preparation_cases_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visa_preparation_cases
    ADD CONSTRAINT visa_preparation_cases_pkey PRIMARY KEY (id);


--
-- Name: visa_preparation_reviews visa_preparation_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visa_preparation_reviews
    ADD CONSTRAINT visa_preparation_reviews_pkey PRIMARY KEY (id);


--
-- Name: visa_preparation_snapshots visa_preparation_snapshots_case_id_fingerprint_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visa_preparation_snapshots
    ADD CONSTRAINT visa_preparation_snapshots_case_id_fingerprint_key UNIQUE (case_id, fingerprint);


--
-- Name: visa_preparation_snapshots visa_preparation_snapshots_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visa_preparation_snapshots
    ADD CONSTRAINT visa_preparation_snapshots_pkey PRIMARY KEY (id);


--
-- Name: visa_rule_bundles visa_rule_bundles_country_revision_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visa_rule_bundles
    ADD CONSTRAINT visa_rule_bundles_country_revision_key UNIQUE (country, revision);


--
-- Name: visa_rule_bundles visa_rule_bundles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visa_rule_bundles
    ADD CONSTRAINT visa_rule_bundles_pkey PRIMARY KEY (id);


--
-- Name: visa_rule_source_reviews visa_rule_source_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visa_rule_source_reviews
    ADD CONSTRAINT visa_rule_source_reviews_pkey PRIMARY KEY (id);


--
-- Name: writing_documents writing_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.writing_documents
    ADD CONSTRAINT writing_documents_pkey PRIMARY KEY (id);


--
-- Name: writing_events writing_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.writing_events
    ADD CONSTRAINT writing_events_pkey PRIMARY KEY (id);


--
-- Name: IDX_04a68bf10f44177839303d166d; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_04a68bf10f44177839303d166d" ON public.sop_records USING btree ("userId");


--
-- Name: IDX_064d129936a1e821d637ee8c88; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_064d129936a1e821d637ee8c88" ON public.student_profiles USING btree ("userId");


--
-- Name: IDX_0d65ce2454954e71c67ea424c4; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "IDX_0d65ce2454954e71c67ea424c4" ON public.payments USING btree ("razorpayOrderId");


--
-- Name: IDX_2481caaf73c03f649fcf2c6061; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_2481caaf73c03f649fcf2c6061" ON public.sop_records USING btree ("applicationId");


--
-- Name: IDX_25b08a78732a663bb35872eaa7; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_25b08a78732a663bb35872eaa7" ON public.universities USING btree (name);


--
-- Name: IDX_2799cebf2dd591c08549707979; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_2799cebf2dd591c08549707979" ON public.financial_assessments USING btree ("userId");


--
-- Name: IDX_4cc3eb59674f29876daf51609c; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_4cc3eb59674f29876daf51609c" ON public.interview_sessions USING btree ("userId", "createdAt");


--
-- Name: IDX_4e968afdb90d0237ec665f00e3; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_4e968afdb90d0237ec665f00e3" ON public.financial_assessments USING btree ("userId", "applicationId");


--
-- Name: IDX_54897706b608d7596f136643e4; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_54897706b608d7596f136643e4" ON public.scholarships USING btree (name);


--
-- Name: IDX_5e9210b4560e083026af787ec3; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_5e9210b4560e083026af787ec3" ON public.payments USING btree ("userId", status);


--
-- Name: IDX_6394cf50c74a3680d0ff7e8731; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_6394cf50c74a3680d0ff7e8731" ON public.visa_deadlines USING btree ("userId", "deadlineDate");


--
-- Name: IDX_6a3bf8a4fad3d4b61a60e479ea; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_6a3bf8a4fad3d4b61a60e479ea" ON public.scholarships USING btree ("targetCountry", deadline);


--
-- Name: IDX_7231c7e8b89c1e6158bf3b7569; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_7231c7e8b89c1e6158bf3b7569" ON public.universities USING btree (country, "qsRanking");


--
-- Name: IDX_76df854d7add6c13f509187fbe; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "IDX_76df854d7add6c13f509187fbe" ON public.document_usage_policies USING btree (version);


--
-- Name: IDX_7c9e424702e0fa60b0914b650a; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_7c9e424702e0fa60b0914b650a" ON public.financial_readiness_snapshots USING btree ("userId", "createdAt");


--
-- Name: IDX_7e4d061fcb89777a731581c28e; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_7e4d061fcb89777a731581c28e" ON public.visa_applications USING btree ("userId");


--
-- Name: IDX_97672ac88f789774dd47f7c8be; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "IDX_97672ac88f789774dd47f7c8be" ON public.users USING btree (email);


--
-- Name: IDX_99e589da8f9e9326ee0d01a028; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_99e589da8f9e9326ee0d01a028" ON public.audit_logs USING btree ("userId", "createdAt");


--
-- Name: IDX_9f2e32e3e9940a539d8843e782; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_9f2e32e3e9940a539d8843e782" ON public.document_extraction_jobs USING btree (status, "nextAttemptAt");


--
-- Name: IDX_a46d9e1edf44fe362a14bd5344; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_a46d9e1edf44fe362a14bd5344" ON public.documents USING btree ("applicationId");


--
-- Name: IDX_abf152356e77b2a8e432d425c4; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_abf152356e77b2a8e432d425c4" ON public.visa_applications USING btree ("userId", "targetCountry", status);


--
-- Name: IDX_c71ab25fe96514e380d0ac487c; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "IDX_c71ab25fe96514e380d0ac487c" ON public.razorpay_checkouts USING btree ("orderId");


--
-- Name: IDX_cf597d54c06522dfd386633323; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "IDX_cf597d54c06522dfd386633323" ON public.document_usage_events USING btree ("userId", period, metric, reference);


--
-- Name: IDX_cfa83f61e4d27a87fcae1e025a; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_cfa83f61e4d27a87fcae1e025a" ON public.audit_logs USING btree ("userId");


--
-- Name: IDX_d250857bfb753950a64f0ab3d9; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_d250857bfb753950a64f0ab3d9" ON public.visa_deadlines USING btree ("userId");


--
-- Name: IDX_d35cb3c13a18e1ea1705b2817b; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_d35cb3c13a18e1ea1705b2817b" ON public.payments USING btree ("userId");


--
-- Name: IDX_d49257a488bd628b08cfc35a26; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_d49257a488bd628b08cfc35a26" ON public.country_financial_snapshots USING btree ("userId", "createdAt");


--
-- Name: IDX_e300b5c2e3fefa9d6f8a3f2597; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_e300b5c2e3fefa9d6f8a3f2597" ON public.documents USING btree ("userId");


--
-- Name: IDX_e97e02be3277521f6633980bff; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_e97e02be3277521f6633980bff" ON public.private_file_access_events USING btree ("documentId", "createdAt");


--
-- Name: IDX_e9fa4f15c7175b8dce1e8dac11; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_e9fa4f15c7175b8dce1e8dac11" ON public.sop_records USING btree ("userId", "applicationId");


--
-- Name: IDX_eb41c56aa171e71dc8725bbb38; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "IDX_eb41c56aa171e71dc8725bbb38" ON public.document_usage_entitlements USING btree ("userId", period);


--
-- Name: IDX_f45ebdd1f6c0f8ddd5a3e373be; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "IDX_f45ebdd1f6c0f8ddd5a3e373be" ON public.razorpay_checkouts USING btree ("paymentId");


--
-- Name: auth_challenges_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX auth_challenges_user_idx ON public.auth_challenges USING btree (user_id, purpose, created_at DESC);


--
-- Name: auth_events_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX auth_events_user_idx ON public.auth_events USING btree (user_id, created_at DESC);


--
-- Name: auth_mail_jobs_pending_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX auth_mail_jobs_pending_idx ON public.auth_mail_jobs USING btree (status, available_at) WHERE ((status)::text = 'pending'::text);


--
-- Name: auth_sessions_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX auth_sessions_user_idx ON public.auth_sessions USING btree (user_id, expires_at);


--
-- Name: callback_owner_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX callback_owner_created ON public.expert_callback_requests USING btree (owner_id, created_at DESC);


--
-- Name: callback_pending; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX callback_pending ON public.expert_callback_requests USING btree (status, created_at);


--
-- Name: consultant_assignment_event_revision; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX consultant_assignment_event_revision ON public.consultant_assignment_events USING btree ("studentId", revision);


--
-- Name: discovery_campus_university; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX discovery_campus_university ON public.discovery_campuses USING btree (university_id, id);


--
-- Name: discovery_imports_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX discovery_imports_created ON public.discovery_imports USING btree (created_at DESC, id);


--
-- Name: discovery_programme_filter; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX discovery_programme_filter ON public.discovery_programmes USING btree (state, level, subject, id);


--
-- Name: discovery_programme_search; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX discovery_programme_search ON public.discovery_programmes USING gin (search_vector);


--
-- Name: discovery_runs_owner; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX discovery_runs_owner ON public.discovery_runs USING btree (user_id, created_at DESC);


--
-- Name: discovery_source_active; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX discovery_source_active ON public.discovery_source_jobs USING btree (source_id) WHERE ((state)::text = ANY ((ARRAY['queued'::character varying, 'running'::character varying])::text[]));


--
-- Name: discovery_source_pending; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX discovery_source_pending ON public.discovery_source_reviews USING btree (status, created_at DESC);


--
-- Name: discovery_source_queue; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX discovery_source_queue ON public.discovery_source_jobs USING btree (state, created_at);


--
-- Name: discovery_university_country; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX discovery_university_country ON public.discovery_universities USING btree (country, id);


--
-- Name: document_request_due; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX document_request_due ON public.document_requests USING btree (next_reminder_at) WHERE (status = 'pending'::text);


--
-- Name: document_request_scope; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX document_request_scope ON public.document_requests USING btree (owner_id, document_type) WHERE (status <> 'cancelled'::text);


--
-- Name: document_request_token; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX document_request_token ON public.document_requests USING btree (token_hash) WHERE (token_hash IS NOT NULL);


--
-- Name: document_review_event_document_time; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX document_review_event_document_time ON public.document_review_events USING btree ("documentId", "createdAt");


--
-- Name: document_review_event_revision; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX document_review_event_revision ON public.document_review_events USING btree ("documentId", revision);


--
-- Name: document_review_queue_stage_updated; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX document_review_queue_stage_updated ON public.documents USING btree ((("verificationReport" ->> 'stage'::text)), "updatedAt", id) WHERE ("deletedAt" IS NULL);


--
-- Name: eligibility_assessment_owner_time; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX eligibility_assessment_owner_time ON public.eligibility_assessments USING btree ("userId", "createdAt");


--
-- Name: eligibility_rule_active_scope; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX eligibility_rule_active_scope ON public.eligibility_rule_sets USING btree ("scopeKey") WHERE ((state)::text = 'published'::text);


--
-- Name: eligibility_rule_scope_version; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX eligibility_rule_scope_version ON public.eligibility_rule_sets USING btree ("scopeKey", version);


--
-- Name: email_notification_attempt_number; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX email_notification_attempt_number ON public.email_notification_attempts USING btree ("outboxId", attempt);


--
-- Name: email_notification_dedupe; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX email_notification_dedupe ON public.email_notification_outbox USING btree ("userId", "dedupeKey");


--
-- Name: email_notification_due; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX email_notification_due ON public.email_notification_outbox USING btree (status, "nextAttemptAt");


--
-- Name: in_app_notification_dedupe; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX in_app_notification_dedupe ON public.in_app_notifications USING btree ("userId", "dedupeKey");


--
-- Name: in_app_notification_owner_time; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX in_app_notification_owner_time ON public.in_app_notifications USING btree ("userId", "createdAt");


--
-- Name: knowledge_indexes_owner; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX knowledge_indexes_owner ON public.knowledge_indexes USING btree (owner_id, document_id);


--
-- Name: knowledge_jobs_pending; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX knowledge_jobs_pending ON public.knowledge_jobs USING btree (state, available_at);


--
-- Name: leads_recent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX leads_recent ON public.leads USING btree (status, created_at DESC);


--
-- Name: ocr_ai_suggestions_result; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ocr_ai_suggestions_result ON public.document_extraction_ai_suggestions USING btree (result_id, created_at DESC);


--
-- Name: ocr_ai_usage_approval; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ocr_ai_usage_approval ON public.ocr_ai_usage USING btree (pricing_version, created_at);


--
-- Name: ocr_ai_usage_approval_reference; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ocr_ai_usage_approval_reference ON public.ocr_ai_usage USING btree (approval_reference, created_at);


--
-- Name: ocr_ai_usage_period; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ocr_ai_usage_period ON public.ocr_ai_usage USING btree (created_at, owner_id);


--
-- Name: ocr_auto_dispatch_ready; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ocr_auto_dispatch_ready ON public.document_file_versions USING btree (created_at, id) INCLUDE (document_id, owner_id) WHERE (((processing_status)::text = 'AUTO_REQUESTED'::text) AND ((state)::text = 'READY'::text) AND ((scan_result)::text = 'clean'::text) AND (deleted_at IS NULL) AND (purged_at IS NULL));


--
-- Name: ocr_jobs_owner_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ocr_jobs_owner_created ON public.document_extraction_jobs USING btree ("userId", "createdAt" DESC, id DESC);


--
-- Name: ocr_results_owner_version; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ocr_results_owner_version ON public.document_extraction_results USING btree (owner_id, document_id, version_id, created_at DESC);


--
-- Name: ocr_terminal_usage_pending; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ocr_terminal_usage_pending ON public.document_extraction_jobs USING btree ("userId", id) WHERE ((pipeline = 'ocr-v2'::text) AND (usage_settled = false) AND ((status)::text = ANY ((ARRAY['succeeded'::character varying, 'failed'::character varying, 'cancelled'::character varying])::text[])));


--
-- Name: profile_destinations_one_per_user; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX profile_destinations_one_per_user ON public.student_profile_destinations USING btree ("userId");


--
-- Name: profile_finances_one_per_user; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX profile_finances_one_per_user ON public.student_profile_finances USING btree ("userId");


--
-- Name: profile_personal_one_per_user; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX profile_personal_one_per_user ON public.student_profile_personal USING btree ("userId");


--
-- Name: profile_preferences_one_per_user; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX profile_preferences_one_per_user ON public.student_profile_preferences USING btree ("userId");


--
-- Name: programme_application_event_revision; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX programme_application_event_revision ON public.programme_application_events USING btree ("applicationId", revision);


--
-- Name: programme_application_owner_scope; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX programme_application_owner_scope ON public.programme_applications USING btree ("userId", "scopeKey");


--
-- Name: programme_application_tasks_owner; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX programme_application_tasks_owner ON public.programme_application_tasks USING btree ("applicationId");


--
-- Name: programme_shortlist_owner_scope; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX programme_shortlist_owner_scope ON public.programme_shortlists USING btree ("userId", "scopeKey");


--
-- Name: razorpay_checkout_request; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX razorpay_checkout_request ON public.razorpay_checkouts USING btree ("userId", "requestKey");


--
-- Name: service_request_open; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX service_request_open ON public.service_requests USING btree (student_id, service) WHERE ((status)::text = ANY ((ARRAY['requested'::character varying, 'shared'::character varying])::text[]));


--
-- Name: student_consultant_lookup; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX student_consultant_lookup ON public.student_consultant_assignments USING btree ("consultantId", "updatedAt");


--
-- Name: vault_documents_owner_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX vault_documents_owner_type ON public.documents USING btree ("userId", "documentType") WHERE ("deletedAt" IS NULL);


--
-- Name: vault_documents_owner_updated; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX vault_documents_owner_updated ON public.documents USING btree ("userId", "updatedAt" DESC, id DESC) WHERE ("deletedAt" IS NULL);


--
-- Name: vault_jobs_active; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX vault_jobs_active ON public.document_security_jobs USING btree (version_id, kind) WHERE ((status)::text = ANY ((ARRAY['pending'::character varying, 'processing'::character varying])::text[]));


--
-- Name: vault_jobs_pending; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX vault_jobs_pending ON public.document_security_jobs USING btree (available_at, created_at) WHERE ((status)::text = 'pending'::text);


--
-- Name: vault_versions_cleanup; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX vault_versions_cleanup ON public.document_file_versions USING btree (purge_after) WHERE (((state)::text = 'DELETED'::text) AND (purged_at IS NULL));


--
-- Name: vault_versions_document; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX vault_versions_document ON public.document_file_versions USING btree (document_id, version_number DESC);


--
-- Name: vault_versions_owner_stored; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX vault_versions_owner_stored ON public.document_file_versions USING btree (owner_id) INCLUDE (bytes) WHERE (purged_at IS NULL);


--
-- Name: visa_cases_owner; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX visa_cases_owner ON public.visa_preparation_cases USING btree (owner_id, updated_at DESC, id);


--
-- Name: visa_reviews_snapshot; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX visa_reviews_snapshot ON public.visa_preparation_reviews USING btree (snapshot_id, created_at, id);


--
-- Name: visa_rule_selection; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX visa_rule_selection ON public.visa_rule_bundles USING btree (country, state, revision DESC);


--
-- Name: visa_snapshots_owner; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX visa_snapshots_owner ON public.visa_preparation_snapshots USING btree (owner_id, created_at DESC, id);


--
-- Name: workflow_event_owner; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX workflow_event_owner ON public.stakeholder_workflow_events USING btree (owner_id, created_at DESC);


--
-- Name: writing_by_student; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX writing_by_student ON public.writing_documents USING btree (student_id, updated_at DESC);


--
-- Name: sop_records FK_04a68bf10f44177839303d166d8; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sop_records
    ADD CONSTRAINT "FK_04a68bf10f44177839303d166d8" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: programme_applications FK_061f26de16c7bc88ea88eba0a37; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.programme_applications
    ADD CONSTRAINT "FK_061f26de16c7bc88ea88eba0a37" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: student_profiles FK_064d129936a1e821d637ee8c88e; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profiles
    ADD CONSTRAINT "FK_064d129936a1e821d637ee8c88e" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: email_notification_outbox FK_0c16a1954d435754e0e4b39c819; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_notification_outbox
    ADD CONSTRAINT "FK_0c16a1954d435754e0e4b39c819" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: document_usage_events FK_1139a40d0b99be62493c04a80c8; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_usage_events
    ADD CONSTRAINT "FK_1139a40d0b99be62493c04a80c8" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: student_consultant_assignments FK_19914f4f3e8b12283b52992fc44; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_consultant_assignments
    ADD CONSTRAINT "FK_19914f4f3e8b12283b52992fc44" FOREIGN KEY ("studentId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: sop_records FK_2481caaf73c03f649fcf2c60615; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sop_records
    ADD CONSTRAINT "FK_2481caaf73c03f649fcf2c60615" FOREIGN KEY ("applicationId") REFERENCES public.visa_applications(id) ON DELETE CASCADE;


--
-- Name: financial_assessments FK_2799cebf2dd591c085497079796; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.financial_assessments
    ADD CONSTRAINT "FK_2799cebf2dd591c085497079796" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: email_notification_attempts FK_2f3999a03a585e8bd6ef4cf0b1b; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_notification_attempts
    ADD CONSTRAINT "FK_2f3999a03a585e8bd6ef4cf0b1b" FOREIGN KEY ("outboxId") REFERENCES public.email_notification_outbox(id) ON DELETE CASCADE;


--
-- Name: student_consultant_assignments FK_354027183cd5f443e097adb2896; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_consultant_assignments
    ADD CONSTRAINT "FK_354027183cd5f443e097adb2896" FOREIGN KEY ("consultantId") REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: programme_application_events FK_4f1b235df5f8de0df3b9a9a1018; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.programme_application_events
    ADD CONSTRAINT "FK_4f1b235df5f8de0df3b9a9a1018" FOREIGN KEY ("applicationId") REFERENCES public.programme_applications(id) ON DELETE CASCADE;


--
-- Name: programme_application_tasks FK_588d6c8fce96d04849d7b6cc5ee; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.programme_application_tasks
    ADD CONSTRAINT "FK_588d6c8fce96d04849d7b6cc5ee" FOREIGN KEY ("applicationId") REFERENCES public.programme_applications(id) ON DELETE CASCADE;


--
-- Name: razorpay_checkouts FK_64a3f418b07c16f10d8367ea873; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.razorpay_checkouts
    ADD CONSTRAINT "FK_64a3f418b07c16f10d8367ea873" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: visa_applications FK_7e4d061fcb89777a731581c28e3; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visa_applications
    ADD CONSTRAINT "FK_7e4d061fcb89777a731581c28e3" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: financial_readiness_snapshots FK_86db1349a0cbb083c18503af88c; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.financial_readiness_snapshots
    ADD CONSTRAINT "FK_86db1349a0cbb083c18503af88c" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: country_financial_snapshots FK_8a1dcf684cb25b6be4a81863290; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.country_financial_snapshots
    ADD CONSTRAINT "FK_8a1dcf684cb25b6be4a81863290" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: document_extraction_jobs FK_8b026066ad4bff7b62abb7501f8; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_extraction_jobs
    ADD CONSTRAINT "FK_8b026066ad4bff7b62abb7501f8" FOREIGN KEY ("documentId") REFERENCES public.documents(id) ON DELETE CASCADE;


--
-- Name: interview_sessions FK_983f98d1377ff1879132a17e8d9; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_sessions
    ADD CONSTRAINT "FK_983f98d1377ff1879132a17e8d9" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: document_usage_entitlements FK_9e8aaf6b9079614870fbab974b9; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_usage_entitlements
    ADD CONSTRAINT "FK_9e8aaf6b9079614870fbab974b9" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: documents FK_a46d9e1edf44fe362a14bd5344d; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.documents
    ADD CONSTRAINT "FK_a46d9e1edf44fe362a14bd5344d" FOREIGN KEY ("applicationId") REFERENCES public.visa_applications(id) ON DELETE CASCADE;


--
-- Name: document_extraction_jobs FK_b3cfbf2b041a06dbc0b5c69eea0; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_extraction_jobs
    ADD CONSTRAINT "FK_b3cfbf2b041a06dbc0b5c69eea0" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: programme_shortlists FK_c790f9711a0ba085837e89c19af; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.programme_shortlists
    ADD CONSTRAINT "FK_c790f9711a0ba085837e89c19af" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: consultant_assignment_events FK_d07f8592aa0b75c92f0ede7e856; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consultant_assignment_events
    ADD CONSTRAINT "FK_d07f8592aa0b75c92f0ede7e856" FOREIGN KEY ("studentId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: visa_deadlines FK_d250857bfb753950a64f0ab3d9e; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visa_deadlines
    ADD CONSTRAINT "FK_d250857bfb753950a64f0ab3d9e" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: payments FK_d35cb3c13a18e1ea1705b2817b1; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT "FK_d35cb3c13a18e1ea1705b2817b1" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: document_review_events FK_df39387435fa8aba4680e28fb10; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_review_events
    ADD CONSTRAINT "FK_df39387435fa8aba4680e28fb10" FOREIGN KEY ("ownerId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: in_app_notifications FK_e18528b5d7c65d78772bb2d5092; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.in_app_notifications
    ADD CONSTRAINT "FK_e18528b5d7c65d78772bb2d5092" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: documents FK_e300b5c2e3fefa9d6f8a3f25975; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.documents
    ADD CONSTRAINT "FK_e300b5c2e3fefa9d6f8a3f25975" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: eligibility_assessments FK_f31e18a540560684ccb791a70a1; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.eligibility_assessments
    ADD CONSTRAINT "FK_f31e18a540560684ccb791a70a1" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: visa_deadlines FK_f8c97a8f82ba5688bda882f2391; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visa_deadlines
    ADD CONSTRAINT "FK_f8c97a8f82ba5688bda882f2391" FOREIGN KEY ("applicationId") REFERENCES public.visa_applications(id) ON DELETE CASCADE;


--
-- Name: financial_assessments FK_fcc50bd8a1aaf87271b520d8b19; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.financial_assessments
    ADD CONSTRAINT "FK_fcc50bd8a1aaf87271b520d8b19" FOREIGN KEY ("applicationId") REFERENCES public.visa_applications(id) ON DELETE CASCADE;


--
-- Name: auth_account_controls auth_account_controls_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_account_controls
    ADD CONSTRAINT auth_account_controls_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: auth_challenges auth_challenges_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_challenges
    ADD CONSTRAINT auth_challenges_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: auth_events auth_events_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_events
    ADD CONSTRAINT auth_events_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.users(id);


--
-- Name: auth_events auth_events_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_events
    ADD CONSTRAINT auth_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: auth_invitations auth_invitations_invited_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_invitations
    ADD CONSTRAINT auth_invitations_invited_by_fkey FOREIGN KEY (invited_by) REFERENCES public.users(id);


--
-- Name: auth_mail_jobs auth_mail_jobs_challenge_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_mail_jobs
    ADD CONSTRAINT auth_mail_jobs_challenge_id_fkey FOREIGN KEY (challenge_id) REFERENCES public.auth_challenges(id);


--
-- Name: auth_mail_jobs auth_mail_jobs_document_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_mail_jobs
    ADD CONSTRAINT auth_mail_jobs_document_request_id_fkey FOREIGN KEY (document_request_id) REFERENCES public.document_requests(id);


--
-- Name: auth_mail_jobs auth_mail_jobs_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_mail_jobs
    ADD CONSTRAINT auth_mail_jobs_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: auth_sessions auth_sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_sessions
    ADD CONSTRAINT auth_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: discovery_campuses discovery_campuses_university_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_campuses
    ADD CONSTRAINT discovery_campuses_university_id_fkey FOREIGN KEY (university_id) REFERENCES public.discovery_universities(id);


--
-- Name: discovery_imports discovery_imports_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_imports
    ADD CONSTRAINT discovery_imports_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: discovery_preferences discovery_preferences_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_preferences
    ADD CONSTRAINT discovery_preferences_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: discovery_programmes discovery_programmes_campus_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_programmes
    ADD CONSTRAINT discovery_programmes_campus_id_fkey FOREIGN KEY (campus_id) REFERENCES public.discovery_campuses(id);


--
-- Name: discovery_revisions discovery_revisions_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_revisions
    ADD CONSTRAINT discovery_revisions_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.users(id);


--
-- Name: discovery_revisions discovery_revisions_programme_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_revisions
    ADD CONSTRAINT discovery_revisions_programme_id_fkey FOREIGN KEY (programme_id) REFERENCES public.discovery_programmes(id);


--
-- Name: discovery_runs discovery_runs_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_runs
    ADD CONSTRAINT discovery_runs_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: discovery_shortlists discovery_shortlists_programme_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_shortlists
    ADD CONSTRAINT discovery_shortlists_programme_id_fkey FOREIGN KEY (programme_id) REFERENCES public.discovery_programmes(id);


--
-- Name: discovery_shortlists discovery_shortlists_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_shortlists
    ADD CONSTRAINT discovery_shortlists_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: discovery_source_jobs discovery_source_jobs_source_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_source_jobs
    ADD CONSTRAINT discovery_source_jobs_source_id_fkey FOREIGN KEY (source_id) REFERENCES public.discovery_sources(id);


--
-- Name: discovery_source_programmes discovery_source_programmes_programme_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_source_programmes
    ADD CONSTRAINT discovery_source_programmes_programme_id_fkey FOREIGN KEY (programme_id) REFERENCES public.discovery_programmes(id);


--
-- Name: discovery_source_programmes discovery_source_programmes_source_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_source_programmes
    ADD CONSTRAINT discovery_source_programmes_source_id_fkey FOREIGN KEY (source_id) REFERENCES public.discovery_sources(id);


--
-- Name: discovery_source_reviews discovery_source_reviews_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_source_reviews
    ADD CONSTRAINT discovery_source_reviews_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.discovery_source_jobs(id);


--
-- Name: discovery_source_reviews discovery_source_reviews_reviewed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_source_reviews
    ADD CONSTRAINT discovery_source_reviews_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES public.users(id);


--
-- Name: discovery_source_reviews discovery_source_reviews_source_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_source_reviews
    ADD CONSTRAINT discovery_source_reviews_source_id_fkey FOREIGN KEY (source_id) REFERENCES public.discovery_sources(id);


--
-- Name: discovery_sources discovery_sources_approved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discovery_sources
    ADD CONSTRAINT discovery_sources_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES public.users(id);


--
-- Name: document_checklist_preferences document_checklist_preferences_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_checklist_preferences
    ADD CONSTRAINT document_checklist_preferences_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id);


--
-- Name: document_checklist_rules document_checklist_rules_reviewed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_checklist_rules
    ADD CONSTRAINT document_checklist_rules_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES public.users(id);


--
-- Name: document_extraction_ai_suggestions document_extraction_ai_suggestions_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_extraction_ai_suggestions
    ADD CONSTRAINT document_extraction_ai_suggestions_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id);


--
-- Name: document_extraction_ai_suggestions document_extraction_ai_suggestions_reservation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_extraction_ai_suggestions
    ADD CONSTRAINT document_extraction_ai_suggestions_reservation_id_fkey FOREIGN KEY (reservation_id) REFERENCES public.ocr_ai_usage(id);


--
-- Name: document_extraction_ai_suggestions document_extraction_ai_suggestions_result_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_extraction_ai_suggestions
    ADD CONSTRAINT document_extraction_ai_suggestions_result_id_fkey FOREIGN KEY (result_id) REFERENCES public.document_extraction_results(id);


--
-- Name: document_extraction_ai_suggestions document_extraction_ai_suggestions_version_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_extraction_ai_suggestions
    ADD CONSTRAINT document_extraction_ai_suggestions_version_id_fkey FOREIGN KEY (version_id) REFERENCES public.document_file_versions(id);


--
-- Name: document_extraction_results document_extraction_results_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_extraction_results
    ADD CONSTRAINT document_extraction_results_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.documents(id);


--
-- Name: document_extraction_results document_extraction_results_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_extraction_results
    ADD CONSTRAINT document_extraction_results_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.document_extraction_jobs(id);


--
-- Name: document_extraction_results document_extraction_results_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_extraction_results
    ADD CONSTRAINT document_extraction_results_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id);


--
-- Name: document_extraction_results document_extraction_results_version_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_extraction_results
    ADD CONSTRAINT document_extraction_results_version_id_fkey FOREIGN KEY (version_id) REFERENCES public.document_file_versions(id);


--
-- Name: document_extraction_reviews document_extraction_reviews_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_extraction_reviews
    ADD CONSTRAINT document_extraction_reviews_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.users(id);


--
-- Name: document_extraction_reviews document_extraction_reviews_result_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_extraction_reviews
    ADD CONSTRAINT document_extraction_reviews_result_id_fkey FOREIGN KEY (result_id) REFERENCES public.document_extraction_results(id);


--
-- Name: document_file_versions document_file_versions_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_file_versions
    ADD CONSTRAINT document_file_versions_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.documents(id);


--
-- Name: document_file_versions document_file_versions_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_file_versions
    ADD CONSTRAINT document_file_versions_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id);


--
-- Name: document_legacy_ocr_archives document_legacy_ocr_archives_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_legacy_ocr_archives
    ADD CONSTRAINT document_legacy_ocr_archives_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.documents(id);


--
-- Name: document_legacy_ocr_archives document_legacy_ocr_archives_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_legacy_ocr_archives
    ADD CONSTRAINT document_legacy_ocr_archives_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id);


--
-- Name: document_profile_reconciliations document_profile_reconciliations_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_profile_reconciliations
    ADD CONSTRAINT document_profile_reconciliations_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id);


--
-- Name: document_profile_reconciliations document_profile_reconciliations_result_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_profile_reconciliations
    ADD CONSTRAINT document_profile_reconciliations_result_id_fkey FOREIGN KEY (result_id) REFERENCES public.document_extraction_results(id);


--
-- Name: document_requests document_requests_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_requests
    ADD CONSTRAINT document_requests_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.documents(id);


--
-- Name: document_requests document_requests_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_requests
    ADD CONSTRAINT document_requests_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id);


--
-- Name: document_security_jobs document_security_jobs_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_security_jobs
    ADD CONSTRAINT document_security_jobs_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id);


--
-- Name: document_security_jobs document_security_jobs_version_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_security_jobs
    ADD CONSTRAINT document_security_jobs_version_id_fkey FOREIGN KEY (version_id) REFERENCES public.document_file_versions(id);


--
-- Name: document_workflow_context document_workflow_context_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_workflow_context
    ADD CONSTRAINT document_workflow_context_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id);


--
-- Name: document_workflow_context document_workflow_context_programme_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_workflow_context
    ADD CONSTRAINT document_workflow_context_programme_id_fkey FOREIGN KEY (programme_id) REFERENCES public.discovery_programmes(id);


--
-- Name: expert_callback_requests expert_callback_requests_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.expert_callback_requests
    ADD CONSTRAINT expert_callback_requests_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id);


--
-- Name: knowledge_consents knowledge_consents_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_consents
    ADD CONSTRAINT knowledge_consents_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.documents(id);


--
-- Name: knowledge_consents knowledge_consents_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_consents
    ADD CONSTRAINT knowledge_consents_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id);


--
-- Name: knowledge_indexes knowledge_indexes_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_indexes
    ADD CONSTRAINT knowledge_indexes_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.documents(id);


--
-- Name: knowledge_indexes knowledge_indexes_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_indexes
    ADD CONSTRAINT knowledge_indexes_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id);


--
-- Name: knowledge_jobs knowledge_jobs_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_jobs
    ADD CONSTRAINT knowledge_jobs_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.documents(id);


--
-- Name: knowledge_jobs knowledge_jobs_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_jobs
    ADD CONSTRAINT knowledge_jobs_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id);


--
-- Name: lead_notes lead_notes_author_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lead_notes
    ADD CONSTRAINT lead_notes_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.users(id);


--
-- Name: lead_notes lead_notes_lead_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lead_notes
    ADD CONSTRAINT lead_notes_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES public.leads(id) ON DELETE CASCADE;


--
-- Name: leads leads_mentor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leads
    ADD CONSTRAINT leads_mentor_id_fkey FOREIGN KEY (mentor_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: ocr_ai_consents ocr_ai_consents_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ocr_ai_consents
    ADD CONSTRAINT ocr_ai_consents_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.documents(id);


--
-- Name: ocr_ai_consents ocr_ai_consents_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ocr_ai_consents
    ADD CONSTRAINT ocr_ai_consents_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id);


--
-- Name: ocr_ai_consents ocr_ai_consents_version_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ocr_ai_consents
    ADD CONSTRAINT ocr_ai_consents_version_id_fkey FOREIGN KEY (version_id) REFERENCES public.document_file_versions(id);


--
-- Name: ocr_ai_reconciliations ocr_ai_reconciliations_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ocr_ai_reconciliations
    ADD CONSTRAINT ocr_ai_reconciliations_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.users(id);


--
-- Name: ocr_ai_reconciliations ocr_ai_reconciliations_usage_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ocr_ai_reconciliations
    ADD CONSTRAINT ocr_ai_reconciliations_usage_id_fkey FOREIGN KEY (usage_id) REFERENCES public.ocr_ai_usage(id);


--
-- Name: ocr_ai_usage ocr_ai_usage_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ocr_ai_usage
    ADD CONSTRAINT ocr_ai_usage_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id);


--
-- Name: partner_universities partner_universities_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.partner_universities
    ADD CONSTRAINT partner_universities_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- Name: service_requests service_requests_partner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_requests
    ADD CONSTRAINT service_requests_partner_id_fkey FOREIGN KEY (partner_id) REFERENCES public.service_partners(id);


--
-- Name: service_requests service_requests_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_requests
    ADD CONSTRAINT service_requests_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: stakeholder_workflow_events stakeholder_workflow_events_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stakeholder_workflow_events
    ADD CONSTRAINT stakeholder_workflow_events_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.users(id);


--
-- Name: stakeholder_workflow_events stakeholder_workflow_events_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stakeholder_workflow_events
    ADD CONSTRAINT stakeholder_workflow_events_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id);


--
-- Name: student_profile_destinations student_profile_destinations_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_destinations
    ADD CONSTRAINT "student_profile_destinations_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: student_profile_education student_profile_education_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_education
    ADD CONSTRAINT "student_profile_education_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: student_profile_experience student_profile_experience_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_experience
    ADD CONSTRAINT "student_profile_experience_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: student_profile_finances student_profile_finances_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_finances
    ADD CONSTRAINT "student_profile_finances_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: student_profile_immigration student_profile_immigration_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_immigration
    ADD CONSTRAINT "student_profile_immigration_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: student_profile_language student_profile_language_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_language
    ADD CONSTRAINT "student_profile_language_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: student_profile_personal student_profile_personal_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_personal
    ADD CONSTRAINT "student_profile_personal_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: student_profile_preferences student_profile_preferences_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_preferences
    ADD CONSTRAINT "student_profile_preferences_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: study_route_selections study_route_selections_partner_university_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_route_selections
    ADD CONSTRAINT study_route_selections_partner_university_id_fkey FOREIGN KEY (partner_university_id) REFERENCES public.partner_universities(id);


--
-- Name: study_route_selections study_route_selections_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_route_selections
    ADD CONSTRAINT study_route_selections_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: visa_preparation_cases visa_preparation_cases_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visa_preparation_cases
    ADD CONSTRAINT visa_preparation_cases_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id);


--
-- Name: visa_preparation_reviews visa_preparation_reviews_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visa_preparation_reviews
    ADD CONSTRAINT visa_preparation_reviews_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.users(id);


--
-- Name: visa_preparation_reviews visa_preparation_reviews_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visa_preparation_reviews
    ADD CONSTRAINT visa_preparation_reviews_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id);


--
-- Name: visa_preparation_reviews visa_preparation_reviews_snapshot_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visa_preparation_reviews
    ADD CONSTRAINT visa_preparation_reviews_snapshot_id_fkey FOREIGN KEY (snapshot_id) REFERENCES public.visa_preparation_snapshots(id);


--
-- Name: visa_preparation_snapshots visa_preparation_snapshots_case_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visa_preparation_snapshots
    ADD CONSTRAINT visa_preparation_snapshots_case_id_fkey FOREIGN KEY (case_id) REFERENCES public.visa_preparation_cases(id);


--
-- Name: visa_preparation_snapshots visa_preparation_snapshots_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visa_preparation_snapshots
    ADD CONSTRAINT visa_preparation_snapshots_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id);


--
-- Name: visa_preparation_snapshots visa_preparation_snapshots_rule_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visa_preparation_snapshots
    ADD CONSTRAINT visa_preparation_snapshots_rule_id_fkey FOREIGN KEY (rule_id) REFERENCES public.visa_rule_bundles(id);


--
-- Name: visa_rule_bundles visa_rule_bundles_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visa_rule_bundles
    ADD CONSTRAINT visa_rule_bundles_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- Name: visa_rule_bundles visa_rule_bundles_published_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visa_rule_bundles
    ADD CONSTRAINT visa_rule_bundles_published_by_fkey FOREIGN KEY (published_by) REFERENCES public.users(id);


--
-- Name: visa_rule_source_reviews visa_rule_source_reviews_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visa_rule_source_reviews
    ADD CONSTRAINT visa_rule_source_reviews_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.users(id);


--
-- Name: visa_rule_source_reviews visa_rule_source_reviews_rule_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visa_rule_source_reviews
    ADD CONSTRAINT visa_rule_source_reviews_rule_id_fkey FOREIGN KEY (rule_id) REFERENCES public.visa_rule_bundles(id);


--
-- Name: writing_documents writing_documents_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.writing_documents
    ADD CONSTRAINT writing_documents_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: writing_events writing_events_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.writing_events
    ADD CONSTRAINT writing_events_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.users(id);


--
-- Name: writing_events writing_events_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.writing_events
    ADD CONSTRAINT writing_events_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.writing_documents(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--


