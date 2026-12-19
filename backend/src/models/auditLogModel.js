import { query } from '../config/database.js';

/**
 * Persist a single mutation audit log entry without blocking or failing the caller.
 */
export const insertAuditLog = async ({
  actor_id = null,
  actor_type = 'unknown',
  actor_name = null,
  action,
  module,
  entity_id = null,
  method,
  path,
  status_code,
  summary = null,
  payload_json = null,
  ip_address = null,
}) => {
  try {
    await query(
      `INSERT INTO audit_logs
         (actor_id, actor_type, actor_name, action, module, entity_id, method, path, status_code, summary, payload_json, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        actor_id,
        actor_type,
        actor_name,
        action,
        module,
        entity_id ? String(entity_id).slice(0, 64) : null,
        method,
        String(path).slice(0, 255),
        status_code,
        summary ? String(summary).slice(0, 255) : null,
        payload_json ? JSON.stringify(payload_json) : null,
        ip_address ? String(ip_address).slice(0, 45) : null,
      ]
    );
  } catch (err) {
    console.error('Failed to record audit log:', err.message);
  }
};

export const getAuditLogs = async (filters = {}) => {
  const conditions = [];
  const values = [];

  if (filters.module) {
    conditions.push('al.module = ?');
    values.push(filters.module);
  }
  if (filters.action) {
    conditions.push('al.action = ?');
    values.push(filters.action);
  }
  if (filters.actor_type) {
    conditions.push('al.actor_type = ?');
    values.push(filters.actor_type);
  }
  if (filters.from) {
    conditions.push('al.created_at >= ?');
    values.push(filters.from);
  }
  if (filters.to) {
    conditions.push('al.created_at <= ?');
    values.push(filters.to);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const limit = Math.min(Math.max(Number(filters.limit) || 200, 1), 1000);

  return await query(
    `SELECT al.*,
       COALESCE(al.actor_name, m.name, u.name) AS resolved_actor_name,
       m.member_id AS member_code
     FROM audit_logs al
     LEFT JOIN members m ON al.actor_type = 'member' AND al.actor_id = m.id
     LEFT JOIN users u ON al.actor_type = 'staff' AND al.actor_id = u.id
     ${where}
     ORDER BY al.created_at DESC, al.id DESC
     LIMIT ${limit}`,
    values
  );
};
