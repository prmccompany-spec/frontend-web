use prmcf_db;

CREATE TABLE user_types (
  id INT AUTO_INCREMENT PRIMARY KEY,
  type_name VARCHAR(50) UNIQUE
);

INSERT INTO user_types (type_name) VALUES
('admin'),
('member'),
('committee'),
('president');

CREATE TABLE members (
 id INT AUTO_INCREMENT PRIMARY KEY,

  member_id VARCHAR(20) UNIQUE,

  user_type_id INT,

  gotra VARCHAR(100),
  family_name VARCHAR(100),
  name VARCHAR(100),
  father_name VARCHAR(100),

  phone VARCHAR(15),
  whatsapp VARCHAR(15),

  blood_group VARCHAR(5),
  dob DATE,
  occupation VARCHAR(100),

  out_of_rajapalayam BOOLEAN DEFAULT FALSE,

  address_id INT,
  outside_address_id INT,
  address_proof_id INT,

  is_active BOOLEAN DEFAULT TRUE,

  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE addresses (
  id INT AUTO_INCREMENT PRIMARY KEY,

  member_id INT,

  type ENUM('local', 'outside'),

  door_no VARCHAR(50),
  area VARCHAR(100),
  city VARCHAR(100),
  pincode VARCHAR(10),
  state VARCHAR(100),

  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE address_proofs (
  id INT AUTO_INCREMENT PRIMARY KEY,

  member_id INT,

  file_url VARCHAR(255),

  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE members ADD COLUMN member_table_id TEXT NULL DEFAULT NULL AFTER member_id;

ALTER TABLE members ADD COLUMN qr_code VARCHAR(255) NULL AFTER member_table_id;

-- ============================================================
-- PAYMENT FEATURE
-- ============================================================

CREATE TABLE payment_categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description VARCHAR(255),
  default_amount DECIMAL(10, 2) DEFAULT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO payment_categories (name, description, default_amount) VALUES
('Annual Membership Fee', 'Yearly membership fee for all members', 500.00),
('Event Fee', 'Fee collected for specific events', NULL),
('Donation', 'Voluntary donation by member', NULL),
('Other', 'Other miscellaneous payments', NULL);

CREATE TABLE payments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  payment_ref VARCHAR(30) UNIQUE NOT NULL,
  member_id INT NOT NULL,
  category_id INT NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  payment_date DATE NOT NULL,
  collected_by INT NOT NULL,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

ALTER TABLE `members` ADD `photo` TEXT NULL AFTER `qr_code`;


CREATE TABLE events (
      id               INT AUTO_INCREMENT PRIMARY KEY,
      title            VARCHAR(500)  NOT NULL,
      status           ENUM('upcoming','ongoing','completed') NOT NULL DEFAULT 'upcoming',
      date             DATE          NOT NULL,
      start_time       VARCHAR(20)   NULL,
      end_time         VARCHAR(20)   NULL,
      location         VARCHAR(500)  NULL,
      attendees        VARCHAR(50)   NULL,
      short_description TEXT         NULL,
      full_description  TEXT         NULL,
      highlights       JSON          NULL,
      organizer        VARCHAR(300)  NULL,
      contact_person   VARCHAR(300)  NULL,
      phone            VARCHAR(30)   NULL,
      is_live          TINYINT(1)    NOT NULL DEFAULT 0,
      video_link       VARCHAR(1000) NULL,
      image            VARCHAR(500)  NULL,
      is_active        TINYINT(1)    NOT NULL DEFAULT 1,
      created_at       DATETIME      NOT NULL
    );

ALTER TABLE members ADD COLUMN email VARCHAR(150) NULL;
ALTER TABLE members ADD COLUMN aadhar_number VARCHAR(12) NULL;
ALTER TABLE members ADD COLUMN engagement_date DATE NULL;
ALTER TABLE members ADD COLUMN marriage_date DATE NULL;
ALTER TABLE members ADD COLUMN marital_status ENUM('Married', 'Bachelor') NULL AFTER occupation;

ALTER TABLE payments ADD COLUMN payment_type ENUM('cash', 'qr') NOT NULL DEFAULT 'cash';

-- ============================================================
-- AUTH FEATURE
-- ============================================================

CREATE TABLE otp_sessions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  phone VARCHAR(15) NOT NULL,
  otp VARCHAR(10) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  is_used TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE route_permissions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  route_key VARCHAR(100) NOT NULL UNIQUE,
  route_label VARCHAR(200) NOT NULL,
  description VARCHAR(300),
  require_login TINYINT(1) DEFAULT 0,
  allowed_type_ids JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

INSERT INTO route_permissions (route_key, route_label, description, require_login, allowed_type_ids) VALUES
('admin', 'Admin Panel', 'Full admin panel access — requires admin user type', 1, '[1]'),
('donate', 'Donate Page', 'Donation page — any logged-in member can access', 1, '[]'),
('dashboard', 'Member Dashboard', 'Member dashboard — any logged-in user', 1, '[]');

-- ============================================================
-- OFFLINE FORM WORKFLOW FEATURE
-- ============================================================
-- Adapted from docs/PRMCF_Offline_Workflow_Design.md to this project's
-- conventions:
--   * INT AUTO_INCREMENT (not BIGINT) to match the rest of the schema.
--   * No FOREIGN KEY constraints, matching every other table in this
--     schema (members, payments, events, etc. all reference each other
--     via plain INT columns with no FK enforcement) — only PRIMARY KEY
--     and UNIQUE are used.
--   * services has BOTH is_active (soft delete) and is_published
--     (member-facing visibility toggle) instead of a single flag, so
--     "Delete Service" and "Publish/Unpublish Service" stay independent.
--   * workflow_steps.user_type_id is a plain INT referencing
--     user_types.id instead of a free-text role column, reusing the
--     existing RBAC (admin/member/committee/president) instead of
--     hardcoding role names.
--   * request_workflow_history has no role column — it's derived via
--     workflow_step_id -> user_type_id when needed.
--   * The filled offline form itself is stored as a request_documents
--     row with service_document_id = NULL and document_type =
--     'OFFLINE_FORM', so no separate column/table is needed for it.

CREATE TABLE services (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  slug VARCHAR(200) UNIQUE NOT NULL,
  description TEXT,
  offline_form_path VARCHAR(500),
  offline_form_name VARCHAR(255),
  is_active BOOLEAN DEFAULT TRUE,
  is_published BOOLEAN DEFAULT FALSE,
  created_by INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE service_documents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  service_id INT NOT NULL,
  document_name VARCHAR(200) NOT NULL,
  mandatory BOOLEAN DEFAULT TRUE,
  allowed_extensions VARCHAR(100) DEFAULT 'pdf,jpg,jpeg,png',
  max_file_size_mb INT DEFAULT 5,
  display_order INT DEFAULT 1
);

CREATE TABLE workflow_steps (
  id INT AUTO_INCREMENT PRIMARY KEY,
  service_id INT NOT NULL,
  step_no INT NOT NULL,
  user_type_id INT NOT NULL,
  step_label VARCHAR(100),
  can_reject BOOLEAN DEFAULT TRUE,
  is_final BOOLEAN DEFAULT FALSE,
  UNIQUE KEY uniq_service_step (service_id, step_no)
);

CREATE TABLE service_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  request_no VARCHAR(30) UNIQUE,
  service_id INT NOT NULL,
  member_id INT NOT NULL,
  status ENUM('SUBMITTED','IN_PROGRESS','APPROVED','REJECTED','COMPLETED') DEFAULT 'SUBMITTED',
  current_step INT DEFAULT 1,
  remarks TEXT,
  submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP NULL
);

CREATE TABLE request_documents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  request_id INT NOT NULL,
  service_document_id INT NULL,
  document_type VARCHAR(200),
  file_path VARCHAR(500) NOT NULL,
  original_name VARCHAR(255),
  uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE request_workflow_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  request_id INT NOT NULL,
  workflow_step_id INT NOT NULL,
  action_by INT,
  status VARCHAR(50),
  remarks TEXT,
  action_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO route_permissions (route_key, route_label, description, require_login, allowed_type_ids) VALUES
('services', 'Offline Services', 'Browse services, submit requests, track status and approvals', 1, '[]');

-- ============================================================
-- PAYMENT ⇄ DUE SYNC ENHANCEMENT
-- ============================================================
-- No FOREIGN KEY / PRIMARY KEY constraints added, matching this table's
-- own existing convention (payments/pending_payments columns like
-- member_id, category_id, collected_by are plain INTs with app-level
-- existence checks only, not DB-enforced FKs).

-- Every due now belongs to a payment category (so due-creation UI reuses
-- the same category list + default_amount as Record Payment). Backfill
-- existing rows to "Other" (id 4 in the seed data) before tightening to
-- NOT NULL.
ALTER TABLE pending_payments ADD COLUMN category_id INT NULL AFTER member_id;
UPDATE pending_payments SET category_id = 4 WHERE category_id IS NULL;
ALTER TABLE pending_payments MODIFY COLUMN category_id INT NOT NULL;

-- Links a payment back to the due it cleared. NULL = a standalone/ad-hoc
-- payment not tied to any due (e.g. "collect new money").
ALTER TABLE payments ADD COLUMN pending_payment_id INT NULL AFTER member_id;

-- ============================================================
-- ATTENDANCE FEATURE
-- ============================================================
-- Standard id AUTO_INCREMENT PRIMARY KEY (same as every other table —
-- required for insertId). No FOREIGN KEY constraints, matching this
-- schema's existing convention. Multiple rows per member per day are
-- expected (one row per check-in/check-out session).

CREATE TABLE attendance (
  id INT AUTO_INCREMENT PRIMARY KEY,
  member_id INT NOT NULL,
  attendance_date DATE NOT NULL,
  check_in_time DATETIME NOT NULL,
  check_out_time DATETIME NULL,
  marked_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ============================================================
-- MEMBER STATUS FEATURE
-- ============================================================
-- Same shape/convention as user_types (id + unique name, admin-managed via
-- Settings). No FOREIGN KEY on members.status_id, matching this schema's
-- existing convention.

CREATE TABLE member_status (
  id INT AUTO_INCREMENT PRIMARY KEY,
  status_name VARCHAR(50) NOT NULL UNIQUE
);

INSERT INTO member_status (status_name) VALUES
('Active'),
('Inactive'),
('Deceased');

ALTER TABLE members ADD COLUMN status_id INT NULL AFTER is_active;

-- Backfill existing members from their current is_active flag.
UPDATE members m
JOIN member_status s ON s.status_name = 'Active'
SET m.status_id = s.id
WHERE m.is_active = 1;

UPDATE members m
JOIN member_status s ON s.status_name = 'Inactive'
SET m.status_id = s.id
WHERE m.is_active = 0;

-- ============================================================
-- PASSWORD-BASED LOGIN (replaces OTP)
-- ============================================================
-- Hashing can't be done in raw SQL — after running this ALTER (or after any
-- data migration that drops passwords), backfill existing members by
-- running once from backend/:
--   node scripts/backfillMemberPasswords.js
-- (defaults every member without a password to their member_id, zero-padded
-- to 6 digits, hashed — e.g. member_id 88 -> 000088). New members get the
-- same default automatically going forward (see memberModel.createMember).

ALTER TABLE members ADD COLUMN password VARCHAR(255) NULL AFTER phone;

-- ============================================================
-- EXPENSE BOOK FEATURE
-- ============================================================
-- Mirrors payment_categories/payments: no FOREIGN KEY constraints;
-- category_id and created_by are plain INT columns with app-level
-- existence checks only, matching this schema's existing convention.
-- created_by/created_at are captured server-side from the authenticated
-- admin's session (not client-supplied), so there is no separate
-- "recorded by" input on the form — created_at doubles as both the
-- entry timestamp and the expense date.

CREATE TABLE expense_categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description VARCHAR(255),
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO expense_categories (name, description) VALUES
('Stationery', 'Office and printing supplies'),
('Maintenance', 'Building and equipment upkeep'),
('Event Expense', 'Costs incurred for organizing events'),
('Utilities', 'Electricity, water, and other utility bills'),
('Other', 'Other miscellaneous expenses');

CREATE TABLE expenses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  category_id INT NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  reason VARCHAR(500) NOT NULL,
  created_by INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ============================================================
-- BRANCH FEATURE
-- ============================================================
-- The legacy members_source table has a free-text `branch` VARCHAR column.
-- This normalizes it into its own table. No FOREIGN KEY constraint on
-- members.branch_id, matching this schema's existing convention (plain INT
-- columns with app-level checks only, e.g. members.status_id).
--
-- After running these two statements, backfill branches + members.branch_id
-- from members_source by running once from backend/:
--   node scripts/createBranchesFromSource.js          (dry run, no writes)
--   node scripts/createBranchesFromSource.js --apply   (writes the data)

CREATE TABLE branches (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

ALTER TABLE members ADD COLUMN branch_id INT NULL AFTER status_id;

-- ============================================================
-- GOTRA FEATURE
-- ============================================================
-- Gotra becomes a managed lookup (like branches/member_status), and each
-- branch now belongs to exactly one gotra — selecting a gotra on the member
-- form filters the branch dropdown to that gotra's branches. No FOREIGN KEY
-- constraints, matching this schema's existing convention. members.gotra
-- (free text) was never actually populated (0 rows), so there's no legacy
-- data to migrate — gotras/branch associations are entered fresh via
-- Settings.

CREATE TABLE gotras (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

ALTER TABLE branches ADD COLUMN gotra_id INT NULL AFTER name;

ALTER TABLE members ADD COLUMN gotra_id INT NULL AFTER branch_id;

-- Superseded by gotra_id above — drop the old free-text column (0 rows had
-- it set, so nothing is lost).
ALTER TABLE members DROP COLUMN gotra;

-- ============================================================
-- SESSIONS FEATURE (auth hardening)
-- ============================================================
-- Access tokens are short-lived JWTs (JWT_ACCESS_EXPIRE, default 1h),
-- verified by signature only — no DB lookup per request. Refresh tokens are
-- long-lived random opaque strings; only their SHA-256 hash is stored here
-- (never the raw token), so a DB leak alone can't be replayed. This is what
-- makes logout and "revoke on password change" actually work — a stateless
-- JWT alone can't be revoked before it expires. No FOREIGN KEY constraint,
-- matching this schema's existing convention.

CREATE TABLE sessions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  member_id INT NOT NULL,
  refresh_token_hash CHAR(64) NOT NULL UNIQUE,
  user_agent VARCHAR(255) NULL,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  last_used_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_sessions_member (member_id)
);

-- ============================================================
-- RENTAL FEATURE ENHANCEMENTS
-- ============================================================
-- 1. Rentals can now go to a non-member — renter_name is used whenever
--    member_id is NULL (exactly one of the two is required, enforced in
--    rentalService.js, not the DB — matching this schema's convention of
--    no CHECK constraints).
-- 2. Rate tiers become day/month/year (was day/hour). day_rate is now
--    required on every product — it's the floor: no rental, regardless of
--    tier, is ever billed below one day's rate.
-- 3. Payment splits into an optional advance collected at booking
--    (advance_amount / advance_payment_type) and a balance settled when
--    the item is returned (settlement_payment_type), instead of one
--    lump payment_type at booking.
--
-- The 50 rentals currently in the table are dummy test data (seeded via
-- backend/scripts/seedDummyData.js), not real records, so this clears them
-- rather than trying to migrate day/hour rentals into a day/month/year
-- shape. No FOREIGN KEY constraints, matching this schema's convention.

TRUNCATE TABLE rentals;

ALTER TABLE rental_products CHANGE COLUMN per_day_rate day_rate DECIMAL(10,2) NOT NULL;
ALTER TABLE rental_products DROP COLUMN per_hour_rate;
ALTER TABLE rental_products ADD COLUMN month_rate DECIMAL(10,2) NULL AFTER day_rate;
ALTER TABLE rental_products ADD COLUMN year_rate DECIMAL(10,2) NULL AFTER month_rate;

ALTER TABLE rentals MODIFY COLUMN member_id INT NULL;
ALTER TABLE rentals ADD COLUMN renter_name VARCHAR(200) NULL AFTER member_id;
ALTER TABLE rentals MODIFY COLUMN rate_type ENUM('day','month','year') NOT NULL;
ALTER TABLE rentals ADD COLUMN advance_amount DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER amount;
ALTER TABLE rentals CHANGE COLUMN payment_type advance_payment_type ENUM('cash','qr') NULL AFTER advance_amount;
ALTER TABLE rentals ADD COLUMN settlement_payment_type ENUM('cash','qr') NULL AFTER advance_payment_type;

-- ============================================================
-- LOGIN TRACKER FEATURE
-- ============================================================
-- A dedicated audit log of every login attempt — separate from `sessions`
-- (which only tracks active/revocable refresh tokens for already-successful
-- logins, and gets a new row on every hourly token refresh, not just on
-- login). This table gets exactly one row per actual login attempt,
-- success or failure, which is what a login tracker/security page needs.
-- member_id is NULL when the phone didn't match any member at all (still
-- worth recording — e.g. repeated attempts against a nonexistent number).
-- No FOREIGN KEY constraint, matching this schema's convention.

CREATE TABLE login_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  member_id INT NULL,
  phone VARCHAR(20) NULL,
  status ENUM('success','failed') NOT NULL,
  failure_reason VARCHAR(255) NULL,
  ip_address VARCHAR(45) NULL,
  user_agent VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_login_history_member (member_id)
);

-- ============================================================
-- RENTAL REFERENCE ID
-- ============================================================
-- payments already gets a unique, human-shareable payment_ref
-- (PAY-YYYYMMDD-NNNN) on every row for future lookup/reconciliation.
-- rentals was the one other income source with no equivalent — a rental's
-- advance (at booking) and balance (at return) are both collected against
-- the same row, so one rental_ref per rental (not per collection event) is
-- the right granularity, generated at booking time the same way
-- payment_ref is (see backend/src/models/rentalModel.js generateRentalRef).
-- NULL/UNIQUE so existing rows aren't broken; a one-off script backfills
-- rental_ref for any pre-existing rows.

ALTER TABLE rentals ADD COLUMN rental_ref VARCHAR(30) UNIQUE NULL AFTER id;

-- ============================================================
-- USER GUIDE FEATURE
-- ============================================================
-- Member-portal route /user-guide needs the same gate as /dashboard,
-- /services and /member-search (any logged-in member, no role
-- restriction) — otherwise canAccess() defaults an unlisted route_key to
-- publicly allowed (see AuthContext.jsx canAccess). The admin-side guide
-- lives at /admin/user-guide, nested inside the existing 'admin'
-- ProtectedRoute like every other admin sub-page, so it needs no row here.

INSERT INTO route_permissions (route_key, route_label, description, require_login, allowed_type_ids) VALUES
('user-guide', 'Member User Guide', 'Member portal help/user guide page — any logged-in member can access', 1, '[]');

-- ============================================================
-- PUBLIC REVIEWS / FEEDBACK FEATURE
-- ============================================================
-- Anyone visiting the home page can leave a review — name, a 1-5 star
-- rating, and a message — with no login required, so there's no
-- member_id to attach (matches the request: "there is no member_id fetch
-- for this"). Submissions start 'pending' and only ever appear on the
-- public home page once an admin approves them via the new admin/reviews
-- page. reviewed_by records which admin (members.id) actioned it, purely
-- for an audit trail — no FOREIGN KEY constraint, matching this schema's
-- convention throughout.

CREATE TABLE reviews (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  rating TINYINT NOT NULL,
  message TEXT NOT NULL,
  status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  reviewed_by INT NULL,
  reviewed_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

OCT 2026 changes -- Gowtham

ALTER TABLE members ADD COLUMN marital_status ENUM('Married', 'Bachelor') NULL AFTER occupation;

-- ============================================================
-- OUTSIDER STAFF ACCOUNTS
-- ============================================================
-- Staff are not member records. They use the shared admin user type, while
-- their identity and password remain in this separate table. All profile
-- fields are nullable; required values and role assignment are validated
-- by the API. Password values must be bcrypt hashes written by the backend.

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NULL,
  user_type_id INT NULL,
  phone VARCHAR(20) NULL,
  password VARCHAR(255) NULL,
  father_name VARCHAR(255) NULL,
  address TEXT NULL,
  aadhar_card VARCHAR(20) NULL,
  dob DATE NULL,
  is_active TINYINT(1) NULL DEFAULT 1,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Collector IDs may refer to members or staff. Existing collector IDs refer
-- to members, so the default preserves the meaning of all existing records.
ALTER TABLE payments
  ADD COLUMN collected_by_type ENUM('member', 'staff') NOT NULL DEFAULT 'member' AFTER collected_by;
ALTER TABLE rentals
  ADD COLUMN collected_by_type ENUM('member', 'staff') NOT NULL DEFAULT 'member' AFTER collected_by;

-- Existing member sessions retain member_id. Staff sessions use user_id and
-- account_type='staff'; account_type='member' is written for legacy rows.
ALTER TABLE sessions MODIFY COLUMN member_id INT NULL;
ALTER TABLE sessions ADD COLUMN user_id INT NULL AFTER member_id;
ALTER TABLE sessions ADD COLUMN account_type VARCHAR(20) NULL AFTER user_id;
UPDATE sessions SET account_type = 'member' WHERE account_type IS NULL;

-- Retain the identity behind login attempts separately from member IDs.
ALTER TABLE login_history ADD COLUMN user_id INT NULL AFTER member_id;
ALTER TABLE login_history ADD COLUMN account_type VARCHAR(20) NULL AFTER user_id;
UPDATE login_history SET account_type = 'member' WHERE member_id IS NOT NULL AND account_type IS NULL;
UPDATE login_history lh
JOIN users u ON u.phone = lh.phone
SET lh.user_id = u.id, lh.account_type = 'staff'
WHERE lh.member_id IS NULL AND lh.account_type IS NULL;
UPDATE login_history SET account_type = 'unknown' WHERE account_type IS NULL;

-- ============================================================
-- RENTAL & INVENTORY MANAGEMENT SYSTEM (DROP & RECREATE)
-- ============================================================
-- Clean standalone schema for rental products, multi-product rental bookings,
-- and child line items.
-- Drops existing rental tables if they exist and creates fresh schema.

DROP TABLE IF EXISTS rental_items;
DROP TABLE IF EXISTS rentals;
DROP TABLE IF EXISTS rental_products;

-- 1. Rental Products / Inventory Fleet
CREATE TABLE rental_products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT NULL,
  total_quantity INT NOT NULL DEFAULT 1,
  day_rate DECIMAL(10,2) NOT NULL,
  month_rate DECIMAL(10,2) NULL,
  year_rate DECIMAL(10,2) NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 2. Rental Booking Headers (Parent Transaction)
CREATE TABLE rentals (
  id INT AUTO_INCREMENT PRIMARY KEY,
  rental_ref VARCHAR(30) UNIQUE NOT NULL,
  product_id INT NULL,
  quantity INT NOT NULL DEFAULT 1,
  member_id INT NULL,
  renter_name VARCHAR(200) NULL,
  rate_type ENUM('day','month','year') NULL,
  rate_amount DECIMAL(10,2) NULL,
  start_date DATETIME NOT NULL,
  end_date DATETIME NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  advance_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  advance_payment_type ENUM('cash','qr') NULL,
  settlement_payment_type ENUM('cash','qr') NULL,
  status ENUM('active','returned','cancelled') NOT NULL DEFAULT 'active',
  collected_by INT NULL,
  collected_by_type ENUM('member','staff') NOT NULL DEFAULT 'member',
  returned_at DATETIME NULL,
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_rentals_member (member_id),
  KEY idx_rentals_ref (rental_ref)
);

-- 3. Rental Items (Child Line Items for Multi-Product Bookings)
CREATE TABLE rental_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  rental_id INT NOT NULL,
  product_id INT NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  rate_type ENUM('day','month','year') NOT NULL DEFAULT 'day',
  rate_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_rental_items_rental (rental_id),
  KEY idx_rental_items_product (product_id)
);

-- 4. Seed Initial Rental Inventory
INSERT INTO rental_products (name, description, total_quantity, day_rate, month_rate, year_rate, is_active) VALUES
('Plastic Chairs (Armless)', 'Sturdy plastic banquet chairs for events and functions', 100, 10.00, 200.00, 1500.00, 1),
('Banquet Tables (6 ft)', 'Folding rectangular tables suitable for dining and stage setup', 20, 50.00, 900.00, 6000.00, 1),
('Shamiana Tent (20x20 ft)', 'Weather-resistant canopy tent for outdoor gatherings', 5, 500.00, 8000.00, 50000.00, 1),
('PA Sound System & Mic', 'Amplifier, speakers, and wireless microphones', 2, 800.00, 12000.00, 80000.00, 1),
('Diesel Generator (5 kVA)', 'Backup power generator with distribution cables', 2, 1200.00, 18000.00, 120000.00, 1);

-- ============================================================
-- SERVICES: HTML TEMPLATE SUPPORT ENHANCEMENT
-- ============================================================
-- Extends Offline Services so each service can either use an uploaded
-- static PDF ('offline_pdf', existing behavior) OR an interactive HTML
-- template ('html_template', e.g. Marriage Engagement Consent Form).
-- No FOREIGN KEY constraints added, matching the rest of this schema.

CREATE TABLE service_templates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  slug VARCHAR(200) UNIQUE NOT NULL,
  description TEXT NULL,
  html_template LONGTEXT NOT NULL,
  fields_schema LONGTEXT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  created_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

ALTER TABLE services
  ADD COLUMN form_mode ENUM('offline_pdf','html_template') NOT NULL DEFAULT 'offline_pdf' AFTER description,
  ADD COLUMN template_id INT NULL AFTER offline_form_name;

ALTER TABLE service_requests
  ADD COLUMN form_data LONGTEXT NULL AFTER remarks;

-- Seed Marriage Engagement Consent Form HTML template
-- (திருமண நிச்சய தாம்பூல ஒப்புதல் படிவம்)
INSERT INTO service_templates (name, slug, description, html_template, fields_schema, is_active)
VALUES (
  'Marriage Engagement Consent Form (திருமண நிச்சய தாம்பூல ஒப்புதல் படிவம்)',
  'marriage-engagement-consent',
  'Digital interactive form for திருமண நிச்சய தாம்பூல ஒப்புதல் படிவம் with print-ready Tamil output.',
  '<div class="mec-form">
  <div class="mec-header">
    <div class="mec-invoc">உ<br/>ஸ்ரீ ராமஜெயம்</div>
    <h1 class="mec-org">இராஜபாளையம் ரவிகுல க்ஷத்திரிய ராஜுக்கள் மகாசபை</h1>
    <div class="mec-title-box">திருமண நிச்சய தாம்பூல ஒப்புதல் படிவம்</div>
  </div>

  <div class="mec-party">
    <div class="mec-row"><span>இராஜபாளையம்</span><span class="mec-val mec-grow">{{p1_kottai}}</span><span>கோட்டையைச் சேர்ந்த</span></div>
    <div class="mec-row"><span>கதவு எண்</span><span class="mec-val mec-sm">{{p1_door_no}}</span><span>தெரு</span><span class="mec-val mec-grow">{{p1_street}}</span><span>வசிக்கும்</span></div>
    <div class="mec-row"><span>திரு.</span><span class="mec-val mec-grow">{{p1_mr}}</span><span>அவர்களின்</span></div>
    <div class="mec-row"><span>திருமதி.</span><span class="mec-val mec-grow">{{p1_mrs}}</span><span>அவர்களின்</span></div>
    <div class="mec-row"><span class="mec-val mec-lbl">{{p1_relation}}</span><span class="mec-val mec-grow">{{p1_child_name}}</span><span>வயது</span><span class="mec-val mec-sm">{{p1_age}}</span></div>
    <div class="mec-row"><span>கல்வி</span><span class="mec-val mec-grow">{{p1_education}}</span><span>தொழில்</span><span class="mec-val mec-grow">{{p1_occupation}}</span></div>
  </div>

  <div class="mec-party">
    <div class="mec-row"><span>நானும் மேற்படி இராஜபாளையம்</span><span class="mec-val mec-grow">{{p2_kottai}}</span><span>கோட்டையைச் சேர்ந்த</span></div>
    <div class="mec-row"><span>கதவு எண்</span><span class="mec-val mec-sm">{{p2_door_no}}</span><span>தெரு</span><span class="mec-val mec-grow">{{p2_street}}</span><span>வசிக்கும்</span></div>
    <div class="mec-row"><span>திரு.</span><span class="mec-val mec-grow">{{p2_mr}}</span><span>அவர்களின்</span></div>
    <div class="mec-row"><span>திருமதி.</span><span class="mec-val mec-grow">{{p2_mrs}}</span><span>அவர்களின்</span></div>
    <div class="mec-row"><span class="mec-val mec-lbl">{{p2_relation}}</span><span class="mec-val mec-grow">{{p2_child_name}}</span><span>வயது</span><span class="mec-val mec-sm">{{p2_age}}</span></div>
    <div class="mec-row"><span>கல்வி</span><span class="mec-val mec-grow">{{p2_education}}</span><span>தொழில்</span><span class="mec-val mec-grow">{{p2_occupation}}</span></div>
  </div>

  <p class="mec-decl">
    ஆகிய நானும், எங்கள் இருவர் பற்றிய அனைத்து விபரங்களையும் தெளிவாக தெரிந்த பின்னர் பெரியோர்களால் நிச்சயிக்கப்பட்ட இத்திருமண நிச்சய தாம்பூலத்தைச் சமர்ப்பிக்க ஒப்புக் கொள்கிறோம். இத்திருமண நிச்சய தாம்பூல ஒப்புதல் உறுதியானது, இறுதியானது என கையொப்பம் இடுகிறோம்.
  </p>

  <div class="mec-schedule">
    <div>நிச்சய தாம்பூல நாள் : <span class="mec-val mec-mid">{{engagement_date}}</span></div>
    <div>நேரம் : <span class="mec-val mec-mid">{{engagement_time}}</span></div>
  </div>

  <div class="mec-photos">
    <div class="mec-photo-box">மணமகன்<br/>போட்டோ</div>
    <div class="mec-photo-box">மணமகள்<br/>போட்டோ</div>
  </div>

  <div class="mec-sigs">
    <div class="mec-sig-col">
      <div class="mec-sig-title">மணமகன் கையெழுத்து</div>
      <div>1. தகப்பனார் / கார்டியன் ______________________</div>
      <div>2. தாயார் ______________________</div>
      <div class="mec-sig-right">கோட்டை தாயாதியார்</div>
      <div class="mec-witness">
        <div>1. கையெழுத்து ______________________</div>
        <div>பெயர் ______________________</div>
        <div>விலாசம் ______________________</div>
        <div class="mec-sig-right">கோட்டை சாவடி கமிட்டி மெம்பர்</div>
      </div>
      <div class="mec-witness">
        <div>2. கையெழுத்து ______________________</div>
        <div>பெயர் ______________________</div>
        <div>விலாசம் ______________________</div>
      </div>
    </div>

    <div class="mec-sig-col">
      <div class="mec-sig-title">மணமகள் கையெழுத்து</div>
      <div>1. தகப்பனார் / கார்டியன் ______________________</div>
      <div>2. தாயார் ______________________</div>
      <div class="mec-sig-right">கோட்டை தாயாதியார்</div>
      <div class="mec-witness">
        <div>1. கையெழுத்து ______________________</div>
        <div>பெயர் ______________________</div>
        <div>விலாசம் ______________________</div>
        <div class="mec-sig-right">கோட்டை சாவடி கமிட்டி மெம்பர்</div>
      </div>
      <div class="mec-witness">
        <div>2. கையெழுத்து ______________________</div>
        <div>பெயர் ______________________</div>
        <div>விலாசம் ______________________</div>
      </div>
      <div class="mec-sig-right mec-pres">கோட்டைத் தலைவர்</div>
    </div>
  </div>
</div>',
  '[{"section":"First Party Details (முதல் தரப்பினர்)","fields":[{"key":"p1_kottai","label":"Kottai (கோட்டை)","type":"text","required":true,"placeholder":"e.g. மேலக்கோட்டை"},{"key":"p1_door_no","label":"Door No (கதவு எண்)","type":"text","required":true,"placeholder":"e.g. 12/A"},{"key":"p1_street","label":"Street (தெரு)","type":"text","required":true,"placeholder":"Street name"},{"key":"p1_mr","label":"Father / Mr. (திரு.)","type":"text","required":true},{"key":"p1_mrs","label":"Mother / Mrs. (திருமதி.)","type":"text","required":true},{"key":"p1_relation","label":"Relation (குமாரர் / குமாரத்தி)","type":"select","options":["குமாரர்","குமாரத்தி"],"required":true},{"key":"p1_child_name","label":"Groom / Bride Name (பெயர்)","type":"text","required":true},{"key":"p1_age","label":"Age (வயது)","type":"number","required":true},{"key":"p1_education","label":"Education (கல்வி)","type":"text","required":true},{"key":"p1_occupation","label":"Occupation (தொழில்)","type":"text","required":true}]},{"section":"Second Party Details (இரண்டாம் தரப்பினர்)","fields":[{"key":"p2_kottai","label":"Kottai (கோட்டை)","type":"text","required":true,"placeholder":"e.g. கீழக்கோட்டை"},{"key":"p2_door_no","label":"Door No (கதவு எண்)","type":"text","required":true,"placeholder":"e.g. 45"},{"key":"p2_street","label":"Street (தெரு)","type":"text","required":true,"placeholder":"Street name"},{"key":"p2_mr","label":"Father / Mr. (திரு.)","type":"text","required":true},{"key":"p2_mrs","label":"Mother / Mrs. (திருமதி.)","type":"text","required":true},{"key":"p2_relation","label":"Relation (குமாரர் / குமாரத்தி)","type":"select","options":["குமாரத்தி","குமாரர்"],"required":true},{"key":"p2_child_name","label":"Bride / Groom Name (பெயர்)","type":"text","required":true},{"key":"p2_age","label":"Age (வயது)","type":"number","required":true},{"key":"p2_education","label":"Education (கல்வி)","type":"text","required":true},{"key":"p2_occupation","label":"Occupation (தொழில்)","type":"text","required":true}]},{"section":"Engagement Schedule (நிச்சய தாம்பூல விவரம்)","fields":[{"key":"engagement_date","label":"Engagement Date (நிச்சய தாம்பூல நாள்)","type":"date","required":true},{"key":"engagement_time","label":"Engagement Time (நேரம்)","type":"text","required":true,"placeholder":"e.g. 10:30 AM"}]}]',
  1
)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  description = VALUES(description),
  html_template = VALUES(html_template),
  fields_schema = VALUES(fields_schema),
  is_active = 1;

-- ============================================================
-- EXPENSE REF ID ENHANCEMENT
-- ============================================================
-- Adds a unique human-readable reference ID (EXP-YYYYMMDD-XXXX)
-- to every expense record, matching payments and rentals.
ALTER TABLE expenses ADD COLUMN expense_ref VARCHAR(30) NULL AFTER id;
UPDATE expenses
  SET expense_ref = CONCAT('EXP-', DATE_FORMAT(created_at, '%Y%m%d'), '-', LPAD(id, 4, '0'))
  WHERE expense_ref IS NULL;
ALTER TABLE expenses MODIFY COLUMN expense_ref VARCHAR(30) NOT NULL;
ALTER TABLE expenses ADD UNIQUE INDEX uniq_expense_ref (expense_ref);

-- ============================================================
-- PENDING PAYMENTS WAIVER STATUS
-- ============================================================
-- Allows pending dues to be waived with mandatory notes.
ALTER TABLE pending_payments
  MODIFY COLUMN status ENUM('pending', 'paid', 'waived') NOT NULL DEFAULT 'pending';

-- ============================================================
-- RENTAL PRODUCTS OPTIONAL DAY RATE
-- ============================================================
-- Allows day_rate to be optional when creating/editing rental products.
ALTER TABLE rental_products
  MODIFY COLUMN day_rate DECIMAL(10,2) NULL;

-- ============================================================
-- RENTAL QUANTITY DECIMAL SUPPORT (2 DECIMAL PLACES)
-- ============================================================
-- Allows decimal quantities (e.g. 1.25) for rental product inventory
-- counts and recorded rental quantities/line items.
ALTER TABLE rental_products
  MODIFY COLUMN total_quantity DECIMAL(10,2) NOT NULL DEFAULT 1.00;
ALTER TABLE rentals
  MODIFY COLUMN quantity DECIMAL(10,2) NOT NULL DEFAULT 1.00;
ALTER TABLE rental_items
  MODIFY COLUMN quantity DECIMAL(10,2) NOT NULL DEFAULT 1.00;

-- ============================================================
-- OVERDUE CATEGORY
-- ============================================================
-- Adds the Overdue category used for assigning overdue charges
-- to members who have not paid the Annual Membership Fee for a
-- selected financial year (Apr 1 – Mar 31, due date locked to Mar 31).
INSERT INTO payment_categories (id, name, description, default_amount, is_active)
VALUES (6, 'Overdue', 'Late / overdue fine for unpaid Annual Membership Fee', NULL, 1)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  description = VALUES(description),
  is_active = 1;

-- ============================================================
-- PAYMENT_ITEMS TABLE (MULTI-CATEGORY PAYMENTS)
-- ============================================================
-- Links multiple category + amount line items to a single payment
-- record and unique payment_ref (PAY-YYYYMMDD-XXXX).
CREATE TABLE IF NOT EXISTS payment_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  payment_id INT NOT NULL,
  category_id INT NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_payment_items_payment (payment_id),
  INDEX idx_payment_items_category (category_id),
  CONSTRAINT fk_payment_items_payment FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE CASCADE,
  CONSTRAINT fk_payment_items_category FOREIGN KEY (category_id) REFERENCES payment_categories(id)
);

-- ============================================================
-- AUDIT_LOGS TABLE (ADMIN CRUD & ACTIVITY TRACKER)
-- ============================================================
-- Tracks authenticated mutations (POST, PUT, PATCH, DELETE) for
-- the Admin Activity Tracker without logging high-volume GET reads.
-- Optional on TiDB Cloud v6.5+: add /*T![ttl] TTL = `created_at` + INTERVAL 180 DAY */
CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  actor_id INT NULL,
  actor_type ENUM('member', 'staff', 'unknown') NOT NULL DEFAULT 'unknown',
  actor_name VARCHAR(150) NULL,
  action VARCHAR(20) NOT NULL,
  module VARCHAR(60) NOT NULL,
  entity_id VARCHAR(64) NULL,
  method VARCHAR(10) NOT NULL,
  path VARCHAR(255) NOT NULL,
  status_code INT NOT NULL,
  summary VARCHAR(255) NULL,
  payload_json JSON NULL,
  ip_address VARCHAR(45) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_created (created_at),
  INDEX idx_audit_actor (actor_type, actor_id, created_at),
  INDEX idx_audit_module (module, action, created_at)
);
