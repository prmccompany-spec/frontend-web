import { useState, useEffect, useCallback, useMemo } from 'react';
import { getAuditLogs } from '../../services/auditLogService';
import { exportTableToPdf } from '../../utils/pdfExport';
import ExportPdfButton from '../../components/ExportPdfButton/ExportPdfButton';
import './LoginTracker.css';
import './ActivityTracker.css';

const fmtDateTime = (d) =>
  d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

const today = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const ACTION_COLOR = {
  CREATE: 'at-badge--create',
  BULK_CREATE: 'at-badge--create',
  COLLECT: 'at-badge--create',
  UPDATE: 'at-badge--update',
  RETURN: 'at-badge--update',
  WAIVE: 'at-badge--warn',
  DELETE: 'at-badge--delete',
};

function StatCard({ label, value, color }) {
  return (
    <div className="lt-stat-card">
      <div className="lt-stat-value" style={color ? { color } : undefined}>{value}</div>
      <div className="lt-stat-label">{label}</div>
    </div>
  );
}

function ActivityTracker() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detailLog, setDetailLog] = useState(null);

  const [filters, setFilters] = useState({
    action: '',
    module: '',
    search: '',
    from: '',
    to: today(),
  });

  const load = useCallback(() => {
    setLoading(true);
    const params = { limit: 500 };
    if (filters.action) params.action = filters.action;
    if (filters.module) params.module = filters.module;
    if (filters.from) params.from = `${filters.from} 00:00:00`;
    if (filters.to) params.to = `${filters.to} 23:59:59`;

    getAuditLogs(params)
      .then((res) => setLogs(res.data?.data ?? []))
      .catch(() => setLogs([]))
      .finally(() => setLoading(false));
  }, [filters.action, filters.module, filters.from, filters.to]);

  useEffect(() => { load(); }, [load]);

  const modules = useMemo(() => {
    const set = new Set(logs.map((l) => l.module).filter(Boolean));
    return [...set].sort();
  }, [logs]);

  const filtered = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((l) => {
      const hay = `${l.resolved_actor_name ?? l.actor_name ?? ''} ${l.member_code ?? ''} ${l.actor_type ?? ''} ${l.action ?? ''} ${l.module ?? ''} ${l.summary ?? ''} ${l.path ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [logs, filters.search]);

  const createdCount = filtered.filter((l) => ['CREATE', 'BULK_CREATE', 'COLLECT'].includes(l.action)).length;
  const updatedCount = filtered.filter((l) => ['UPDATE', 'RETURN', 'WAIVE'].includes(l.action)).length;
  const deletedCount = filtered.filter((l) => l.action === 'DELETE').length;
  const hasFilters = !!(filters.action || filters.module || filters.search || filters.from);

  const handleExport = () => exportTableToPdf({
    title: 'Activity Tracker',
    subtitle: `Showing ${filtered.length} recorded admin mutations`,
    summary: [
      { label: 'Total Actions', value: filtered.length },
      { label: 'Created', value: createdCount },
      { label: 'Updated', value: updatedCount },
      { label: 'Deleted', value: deletedCount },
    ],
    columns: [
      { header: 'Date & Time', key: 'date' },
      { header: 'User', key: 'actor' },
      { header: 'Type', key: 'actorType' },
      { header: 'Action', key: 'action' },
      { header: 'Module', key: 'module' },
      { header: 'Summary', key: 'summary' },
      { header: 'IP', key: 'ip' },
    ],
    rows: filtered.map((l) => ({
      date: fmtDateTime(l.created_at),
      actor: l.resolved_actor_name || l.actor_name || `User #${l.actor_id || '?'}`,
      actorType: l.actor_type,
      action: l.action,
      module: l.module,
      summary: l.summary || l.path,
      ip: l.ip_address || '—',
    })),
    filename: 'activity-tracker',
  });

  const parsedPayload = (raw) => {
    if (!raw) return null;
    if (typeof raw === 'object') return raw;
    try { return JSON.parse(raw); } catch { return raw; }
  };

  return (
    <div className="admin-content lt-page">
      <div className="admin-page-header">
        <h1 className="admin-page-title">Activity Tracker</h1>
        <p className="admin-page-subtitle">Audit log of all create, update, delete, and settlement actions performed across the platform</p>
      </div>

      <div className="lt-stats-row">
        <StatCard label="Total Actions" value={filtered.length} />
        <StatCard label="Created / Collected" value={createdCount} color="#059669" />
        <StatCard label="Updated / Settled" value={updatedCount} color="#2563eb" />
        <StatCard label="Deleted" value={deletedCount} color="#dc2626" />
      </div>

      <div className="lt-filters">
        <input
          className="lt-input lt-input--grow"
          placeholder="Search user, module, summary, or path…"
          value={filters.search}
          onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
        />
        <select
          className="lt-input"
          value={filters.action}
          onChange={(e) => setFilters((f) => ({ ...f, action: e.target.value }))}
        >
          <option value="">All Actions</option>
          <option value="CREATE">CREATE</option>
          <option value="BULK_CREATE">BULK_CREATE</option>
          <option value="COLLECT">COLLECT</option>
          <option value="UPDATE">UPDATE</option>
          <option value="WAIVE">WAIVE</option>
          <option value="RETURN">RETURN</option>
          <option value="DELETE">DELETE</option>
        </select>
        <select
          className="lt-input"
          value={filters.module}
          onChange={(e) => setFilters((f) => ({ ...f, module: e.target.value }))}
        >
          <option value="">All Modules</option>
          {modules.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
        <input
          type="date"
          className="lt-input"
          value={filters.from}
          onChange={(e) => setFilters((f) => ({ ...f, from: e.target.value }))}
        />
        <input
          type="date"
          className="lt-input"
          value={filters.to}
          onChange={(e) => setFilters((f) => ({ ...f, to: e.target.value }))}
        />
        {hasFilters && (
          <button
            type="button"
            className="lt-clear"
            onClick={() => setFilters({ action: '', module: '', search: '', from: '', to: today() })}
          >
            Clear
          </button>
        )}
        <ExportPdfButton onClick={handleExport} disabled={filtered.length === 0} />
      </div>

      {loading ? (
        <div className="lt-loading">Loading activity logs…</div>
      ) : filtered.length === 0 ? (
        <div className="lt-empty">No activity logs found for the selected filters.</div>
      ) : (
        <div className="lt-table-wrap">
          <table className="lt-table">
            <thead>
              <tr>
                <th>Date &amp; Time</th>
                <th>User</th>
                <th>Action</th>
                <th>Module</th>
                <th>Summary</th>
                <th>IP Address</th>
                <th>Payload</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((l) => (
                <tr key={l.id}>
                  <td className="lt-td-meta">{fmtDateTime(l.created_at)}</td>
                  <td>
                    <div className="lt-member-name">
                      {l.resolved_actor_name || l.actor_name || `User #${l.actor_id || '—'}`}
                    </div>
                    <div className="lt-member-code">
                      {l.actor_type}{l.member_code ? ` · ${l.member_code}` : ''}
                    </div>
                  </td>
                  <td>
                    <span className={`at-badge ${ACTION_COLOR[l.action] || 'at-badge--update'}`}>
                      {l.action}
                    </span>
                  </td>
                  <td><span className="at-module">{l.module}</span></td>
                  <td>
                    <div className="at-summary">{l.summary || '—'}</div>
                    <div className="lt-member-code">{l.method} {l.path}</div>
                  </td>
                  <td className="lt-td-meta">{l.ip_address || '—'}</td>
                  <td>
                    {l.payload_json ? (
                      <button type="button" className="at-view-btn" onClick={() => setDetailLog(l)}>
                        View
                      </button>
                    ) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {detailLog && (
        <div className="at-modal-overlay" onClick={() => setDetailLog(null)}>
          <div className="at-modal" onClick={(e) => e.stopPropagation()}>
            <div className="at-modal-head">
              <div>
                <h3>{detailLog.summary || detailLog.action}</h3>
                <p>{fmtDateTime(detailLog.created_at)} · {detailLog.method} {detailLog.path}</p>
              </div>
              <button type="button" className="at-modal-close" onClick={() => setDetailLog(null)}>×</button>
            </div>
            <pre className="at-modal-pre">
              {JSON.stringify(parsedPayload(detailLog.payload_json), null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

export default ActivityTracker;
