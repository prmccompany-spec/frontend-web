import express from 'express';
import { listAuditLogs } from '../controllers/auditLogController.js';
import { authMiddleware } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(authMiddleware);
router.get('/', listAuditLogs);

export default router;
