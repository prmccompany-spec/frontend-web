-- ============================================================================
-- Permanently delete test members 9991, 9992, 9993, 9994, 9995 from Production
-- ============================================================================
-- SAFETY:
--   1. Take a quick backup in TiDB Cloud (Data -> Backup) before committing.
--   2. Run as-is first (ends with ROLLBACK;) to inspect the matched members and
--      linked row counts.
--   3. Once verified, change ROLLBACK; at the bottom to COMMIT; and run again.
-- ============================================================================

START TRANSACTION;

-- 1. Preview the exact members to be deleted
SELECT id, member_id, name, phone, user_type_id, status_id
FROM members
WHERE TRIM(member_id) IN ('9991', '9992', '9993', '9994', '9995')
ORDER BY member_id;

-- 2. Preview any linked records across child tables
SELECT 'payments' AS tbl, COUNT(*) AS cnt FROM payments WHERE member_id IN (SELECT id FROM members WHERE TRIM(member_id) IN ('9991', '9992', '9993', '9994', '9995'))
UNION ALL
SELECT 'pending_payments', COUNT(*) FROM pending_payments WHERE member_id IN (SELECT id FROM members WHERE TRIM(member_id) IN ('9991', '9992', '9993', '9994', '9995'))
UNION ALL
SELECT 'rentals', COUNT(*) FROM rentals WHERE member_id IN (SELECT id FROM members WHERE TRIM(member_id) IN ('9991', '9992', '9993', '9994', '9995'))
UNION ALL
SELECT 'service_requests', COUNT(*) FROM service_requests WHERE member_id IN (SELECT id FROM members WHERE TRIM(member_id) IN ('9991', '9992', '9993', '9994', '9995'))
UNION ALL
SELECT 'attendance', COUNT(*) FROM attendance WHERE member_id IN (SELECT id FROM members WHERE TRIM(member_id) IN ('9991', '9992', '9993', '9994', '9995'))
UNION ALL
SELECT 'login_history', COUNT(*) FROM login_history WHERE member_id IN (SELECT id FROM members WHERE TRIM(member_id) IN ('9991', '9992', '9993', '9994', '9995'))
UNION ALL
SELECT 'sessions', COUNT(*) FROM sessions WHERE member_id IN (SELECT id FROM members WHERE TRIM(member_id) IN ('9991', '9992', '9993', '9994', '9995'))
UNION ALL
SELECT 'addresses', COUNT(*) FROM addresses WHERE member_id IN (SELECT id FROM members WHERE TRIM(member_id) IN ('9991', '9992', '9993', '9994', '9995'))
UNION ALL
SELECT 'address_proofs', COUNT(*) FROM address_proofs WHERE member_id IN (SELECT id FROM members WHERE TRIM(member_id) IN ('9991', '9992', '9993', '9994', '9995'));

-- 3. Delete child records first (including FK on pending_payments)
DELETE FROM pending_payments
WHERE member_id IN (SELECT id FROM members WHERE TRIM(member_id) IN ('9991', '9992', '9993', '9994', '9995'));

DELETE FROM payments
WHERE member_id IN (SELECT id FROM members WHERE TRIM(member_id) IN ('9991', '9992', '9993', '9994', '9995'));

DELETE FROM rental_items
WHERE rental_id IN (SELECT id FROM rentals WHERE member_id IN (SELECT id FROM members WHERE TRIM(member_id) IN ('9991', '9992', '9993', '9994', '9995')));

DELETE FROM rentals
WHERE member_id IN (SELECT id FROM members WHERE TRIM(member_id) IN ('9991', '9992', '9993', '9994', '9995'));

DELETE FROM service_requests
WHERE member_id IN (SELECT id FROM members WHERE TRIM(member_id) IN ('9991', '9992', '9993', '9994', '9995'));

DELETE FROM attendance
WHERE member_id IN (SELECT id FROM members WHERE TRIM(member_id) IN ('9991', '9992', '9993', '9994', '9995'));

DELETE FROM login_history
WHERE member_id IN (SELECT id FROM members WHERE TRIM(member_id) IN ('9991', '9992', '9993', '9994', '9995'));

DELETE FROM sessions
WHERE member_id IN (SELECT id FROM members WHERE TRIM(member_id) IN ('9991', '9992', '9993', '9994', '9995'));

DELETE FROM address_proofs
WHERE member_id IN (SELECT id FROM members WHERE TRIM(member_id) IN ('9991', '9992', '9993', '9994', '9995'));

DELETE FROM addresses
WHERE member_id IN (SELECT id FROM members WHERE TRIM(member_id) IN ('9991', '9992', '9993', '9994', '9995'));

-- 4. Permanently delete the 5 members
DELETE FROM members
WHERE TRIM(member_id) IN ('9991', '9992', '9993', '9994', '9995');

-- 5. Verify 0 remaining
SELECT COUNT(*) AS remaining_members
FROM members
WHERE TRIM(member_id) IN ('9991', '9992', '9993', '9994', '9995');

-- Dry-run by default: change ROLLBACK; to COMMIT; when ready to permanently delete.
ROLLBACK;
