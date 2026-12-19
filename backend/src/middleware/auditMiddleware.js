import { insertAuditLog } from '../models/auditLogModel.js';

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const SKIP_PREFIXES = ['/api/auth/login', '/api/auth/logout', '/api/audit-logs', '/api/login-history'];
const SENSITIVE_KEYS = new Set(['password', 'new_password', 'current_password', 'password_hash', 'token', 'refreshToken', 'otp']);

const sanitizePayload = (obj, depth = 0) => {
  if (obj === null || obj === undefined) return null;
  if (depth > 5) return '[truncated]';
  if (Array.isArray(obj)) {
    return obj.slice(0, 50).map((v) => sanitizePayload(v, depth + 1));
  }
  if (typeof obj === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      if (SENSITIVE_KEYS.has(k)) {
        out[k] = '[redacted]';
      } else if (typeof v === 'string' && v.length > 300) {
        out[k] = `${v.slice(0, 300)}…`;
      } else {
        out[k] = sanitizePayload(v, depth + 1);
      }
    }
    return out;
  }
  return obj;
};

const deriveAction = (method, path) => {
  if (path.includes('/waive')) return 'WAIVE';
  if (path.includes('/return')) return 'RETURN';
  if (path.includes('/collect-dues')) return 'COLLECT';
  if (path.includes('/bulk')) return 'BULK_CREATE';
  if (method === 'POST') return 'CREATE';
  if (method === 'PUT' || method === 'PATCH') return 'UPDATE';
  if (method === 'DELETE') return 'DELETE';
  return method;
};

const deriveModuleAndId = (originalUrl) => {
  const clean = String(originalUrl || '').split('?')[0];
  const parts = clean.replace(/^\/api\/?/, '').split('/').filter(Boolean);
  const module = parts[0] || 'system';
  const idPart = parts.find((p) => /^\d+$/.test(p)) || null;
  return { module, entityId: idPart, cleanPath: clean };
};

/**
 * Logs successful authenticated mutations (POST/PUT/PATCH/DELETE) asynchronously
 * so TiDB Free Tier storage and RUs are never spent on read-only GET requests.
 */
export const auditMiddleware = (req, res, next) => {
  if (!MUTATION_METHODS.has(req.method)) return next();
  const url = req.originalUrl || '';
  if (!url.startsWith('/api/') || SKIP_PREFIXES.some((p) => url.startsWith(p))) {
    return next();
  }

  res.on('finish', () => {
    if (res.statusCode < 200 || res.statusCode >= 300) return;
    if (!req.user) return;

    const { module, entityId, cleanPath } = deriveModuleAndId(url);
    const action = deriveAction(req.method, cleanPath);
    const ip = req.ip || req.headers['x-forwarded-for'] || null;
    const sanitized = req.body && Object.keys(req.body).length > 0 ? sanitizePayload(req.body) : null;
    const summary = `${action} ${module}${entityId ? ` #${entityId}` : ''}`;

    void insertAuditLog({
      actor_id: req.user.id || null,
      actor_type: req.user.account_type || 'unknown',
      actor_name: req.user.name || null,
      action,
      module,
      entity_id: entityId,
      method: req.method,
      path: cleanPath,
      status_code: res.statusCode,
      summary,
      payload_json: sanitized,
      ip_address: ip,
    });
  });

  next();
};
