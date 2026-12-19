import { asyncHandler } from '../middleware/errorHandler.js';
import { getAuditLogs } from '../models/auditLogModel.js';

export const listAuditLogs = asyncHandler(async (req, res) => {
  const { module, action, actor_type, from, to, limit } = req.query;
  const logs = await getAuditLogs({ module, action, actor_type, from, to, limit });
  res.json({ success: true, count: logs.length, data: logs });
});
