import api from './api';

export const getAuditLogs = (filters = {}) => api.get('/audit-logs', { params: filters });
