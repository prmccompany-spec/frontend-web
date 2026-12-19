import { useState, useEffect } from 'react';
import { getCategories } from '../../../services/paymentService';
import { getMembers, createBulkPendingPayments, previewBulkPendingPayments } from '../../../services/memberService';
import { matchesIdOrText, sortByMemberId } from '../../../utils/memberSearch';
import { showToast } from '../../../components/Toast/toastBus';
import PaymentConfirmModal from '../../../components/PaymentConfirmModal/PaymentConfirmModal';
import './AssignDue.css';

// Local calendar date, not UTC — toISOString() converts to UTC first, so
// for IST (UTC+5:30) it still shows "yesterday" for the first 5.5 hours
// after local midnight.
const today = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const getAnnualCycleDefaults = () => {
  const now = new Date();
  const cycleYear = now.getMonth() + 1 >= 4 ? now.getFullYear() : now.getFullYear() - 1;
  return {
    due_year: String(cycleYear),
    title: `Annual Fee ${cycleYear}`,
    due_date: `${cycleYear + 1}-03-31`,
  };
};

const YEAR_OPTIONS = (() => {
  const maxYear = new Date().getFullYear() + 5;
  const years = [];
  for (let y = 2023; y <= maxYear; y++) years.push(y);
  return years;
})();

function AssignDue() {
  const [categories, setCategories] = useState([]);
  const [members, setMembers] = useState([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [confirmConfig, setConfirmConfig] = useState(null);

  const [form, setForm] = useState({
    category_id: '',
    due_year: String(getAnnualCycleDefaults().due_year),
    title: '',
    amount: '',
    due_date: '',
    notes: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getCategories().then(setCategories).catch(() => {});
    getMembers().then((res) => setMembers(res.data?.data ?? [])).catch(() => {});
  }, []);

  const filteredMembers = sortByMemberId(
    members.filter((m) => matchesIdOrText(m.member_id, [m.name], memberSearch))
  );

  const isFineCat = (cat) =>
    Boolean(cat && String(cat.name || '').trim().toLowerCase() === 'overdue');

  const selectedCategory = categories.find((c) => String(c.id) === String(form.category_id));
  const isAnnualCategory = Number(form.category_id) === 1;
  const isFineCategory = isFineCat(selectedCategory);
  const isCycleLockedCategory = isAnnualCategory || isFineCategory;

  const handleCategoryChange = (e) => {
    const cat = categories.find((c) => String(c.id) === e.target.value);
    const isAnnual = Number(e.target.value) === 1;
    const isFine = isFineCat(cat);
    const isLocked = isAnnual || isFine;
    const cycle = isLocked ? getAnnualCycleDefaults() : null;
    setForm((f) => ({
      ...f,
      category_id: e.target.value,
      due_year: cycle ? cycle.due_year : f.due_year,
      title: isAnnual
        ? cycle.title
        : isFine
          ? `Overdue ${cycle.due_year}`
          : (f.title || cat?.name || ''),
      due_date: isLocked ? cycle.due_date : '',
      amount: cat?.default_amount ? String(cat.default_amount) : f.amount,
    }));
  };

  const handleYearChange = (e) => {
    const yr = e.target.value;
    const yrNum = Number(yr);
    setForm((f) => ({
      ...f,
      due_year: yr,
      title: isFineCategory ? `Overdue ${yr}` : `Annual Fee ${yr}`,
      due_date: Number.isFinite(yrNum) ? `${yrNum + 1}-03-31` : '',
    }));
  };

  const toggleMember = (id) =>
    setSelectedIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  const allFilteredSelected = filteredMembers.length > 0 &&
    filteredMembers.every((m) => selectedIds.includes(m.id));

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds((ids) => ids.filter((id) => !filteredMembers.some((m) => m.id === id)));
    } else {
      setSelectedIds((ids) => [...new Set([...ids, ...filteredMembers.map((m) => m.id)])]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setResult(null);

    if (!form.category_id) return setError('Please select a payment category.');
    if (!form.title.trim()) return setError('Please enter a due title.');
    if (!form.amount || Number(form.amount) <= 0) return setError('Enter a valid amount.');
    if (selectedIds.length === 0) return setError('Select at least one member.');

    const catName = categories.find((c) => String(c.id) === String(form.category_id))?.name || 'Selected Category';
    const snapshot = { ...form, title: form.title.trim(), amountNum: Number(form.amount) };
    const targetIds = [...selectedIds];

    setSubmitting(true);
    let preview = {
      selectedCount: targetIds.length,
      eligibleCount: targetIds.length,
      skippedPaid: 0,
      skippedExistingDue: 0,
      cycleLabel: null,
    };
    try {
      const prevRes = await previewBulkPendingPayments({
        member_ids: targetIds,
        category_id: Number(snapshot.category_id),
        title: snapshot.title,
        due_date: snapshot.due_date || null,
      });
      preview = prevRes.data || preview;
    } catch (err) {
      const msg = err.response?.data?.message ?? 'Failed to check member eligibility.';
      setError(msg);
      showToast(msg, 'error');
      setSubmitting(false);
      return;
    } finally {
      setSubmitting(false);
    }

    const netTotal = snapshot.amountNum * preview.eligibleCount;

    setConfirmConfig({
      title: 'Confirm Assign Due',
      subtitle:
        preview.eligibleCount === 0
          ? 'All selected members already paid or already have a due for this cycle.'
          : 'Verify the pre-assignment breakdown before assigning.',
      confirmLabel:
        preview.eligibleCount === 0
          ? 'Nothing to Assign'
          : `Confirm & Assign (${preview.eligibleCount})`,
      confirmDisabled: preview.eligibleCount === 0,
      successTitle: 'Due Assigned!',
      successSubtitle: `Assigned ₹${snapshot.amountNum.toLocaleString('en-IN')} to ${preview.eligibleCount} member${preview.eligibleCount !== 1 ? 's' : ''}.`,
      details: [
        { label: 'Category', value: catName },
        { label: 'Due Title', value: snapshot.title },
        { label: 'Amount / Member', value: `₹${snapshot.amountNum.toLocaleString('en-IN')}` },
        ...(snapshot.due_date ? [{ label: 'Due Date', value: snapshot.due_date }] : []),
        ...(preview.cycleLabel ? [{ label: 'Annual Cycle', value: preview.cycleLabel }] : []),
        { label: 'Selected Members', value: `${preview.selectedCount}` },
        ...(preview.cycleLabel
          ? [
              {
                label: isFineCategory
                  ? `Paid Annual Fee (${preview.cycleLabel})`
                  : `Already Paid (${preview.cycleLabel})`,
                value: `${preview.skippedPaid}`,
              },
              {
                label: isFineCategory ? 'Already Have Overdue' : 'Already Have Due',
                value: `${preview.skippedExistingDue}`,
              },
            ]
          : []),
        { label: 'New Assignments', value: `${preview.eligibleCount} member${preview.eligibleCount !== 1 ? 's' : ''}` },
        { label: 'Total New Due', value: `₹${netTotal.toLocaleString('en-IN')}`, highlight: true },
      ],
      onConfirm: async () => {
        setSubmitting(true);
        try {
          const res = await createBulkPendingPayments({
            member_ids: targetIds,
            category_id: Number(snapshot.category_id),
            title: snapshot.title,
            amount: snapshot.amountNum,
            due_date: snapshot.due_date || null,
            notes: snapshot.notes || null,
          });
          const count = res.data?.count ?? 0;
          const skippedPaid = res.data?.skippedPaid ?? 0;
          const skippedExistingDue = res.data?.skippedExistingDue ?? 0;
          const cycleLabel = res.data?.cycleLabel || '';
          setResult({
            count,
            amount: snapshot.amountNum,
            skippedPaid,
            skippedExistingDue,
            cycleLabel,
          });
          const msg = res.data?.message || `Due assigned to ${count} member${count !== 1 ? 's' : ''} successfully.`;
          showToast(msg, count > 0 ? 'success' : 'info');
          setForm({
            category_id: '',
            due_year: String(getAnnualCycleDefaults().due_year),
            title: '',
            amount: '',
            due_date: '',
            notes: '',
          });
          setSelectedIds([]);
        } catch (err) {
          const msg = err.response?.data?.message ?? 'Failed to assign due.';
          setError(msg);
          showToast(msg, 'error');
          throw err;
        } finally {
          setSubmitting(false);
        }
      },
    });
  };

  return (
    <div className="admin-content">
      <div className="admin-page-header">
        <h1 className="admin-page-title">Assign Due</h1>
        <p className="admin-page-subtitle">Assign a due to one, several, or all members at once</p>
      </div>

      {result && (
        <div className={`ad-success ad-success--banner ${result.count === 0 ? 'ad-success--warn' : ''}`}>
          <div className="ad-success-text">
            <strong>
              {result.count > 0
                ? `Assigned ₹${result.amount.toLocaleString('en-IN')} due to ${result.count} member${result.count !== 1 ? 's' : ''}`
                : 'No new dues assigned'}
              {result.cycleLabel ? ` (${result.cycleLabel})` : ''}.
            </strong>
            {(result.skippedPaid > 0 || result.skippedExistingDue > 0) && (
              <span className="ad-success-skipped">
                {result.skippedPaid > 0 ? ` Skipped ${result.skippedPaid} already paid.` : ''}
                {result.skippedExistingDue > 0 ? ` Skipped ${result.skippedExistingDue} already assigned.` : ''}
              </span>
            )}
          </div>
          <button type="button" className="ad-success-close" onClick={() => setResult(null)} aria-label="Close banner">×</button>
        </div>
      )}

      <div className="ad-layout">
        <div className="ad-card">
          {error && <div className="ad-error">{error}</div>}

          <form className="ad-form" onSubmit={handleSubmit}>
            <div className="ad-row">
              <div className="ad-field">
                <label className="ad-label">Payment Category *</label>
                <select className="ad-input" value={form.category_id} onChange={handleCategoryChange}>
                  <option value="">Select category…</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="ad-field">
                <label className="ad-label">Amount (₹) *</label>
                <input
                  type="number"
                  className="ad-input"
                  min="1"
                  step="0.01"
                  placeholder="0.00"
                  value={form.amount}
                  onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                />
              </div>
            </div>

            {isCycleLockedCategory && (
              <div className="ad-field ad-field--half">
                <label className="ad-label">Fiscal Year *</label>
                <select className="ad-input" value={form.due_year} onChange={handleYearChange}>
                  {YEAR_OPTIONS.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr} (Apr {yr} – Mar {yr + 1})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="ad-field">
              <label className="ad-label">Due Title *</label>
              <input
                className={`ad-input ${isCycleLockedCategory ? 'ad-input--locked' : ''}`}
                placeholder="e.g. Annual Fee 2026"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                disabled={isCycleLockedCategory}
              />
            </div>

            <div className="ad-field ad-field--half">
              <label className="ad-label">Due Date</label>
              <input
                type="date"
                className={`ad-input ${isCycleLockedCategory ? 'ad-input--locked' : ''}`}
                min={isCycleLockedCategory ? undefined : today()}
                value={form.due_date}
                onChange={(e) => setForm((f) => ({ ...f, due_date: e.target.value }))}
                disabled={isCycleLockedCategory}
              />
            </div>

            <div className="ad-field">
              <label className="ad-label">Notes</label>
              <textarea
                className="ad-input ad-textarea"
                placeholder="Optional remarks…"
                rows={2}
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              />
            </div>

            <button type="submit" className="ad-submit" disabled={submitting}>
              {submitting ? 'Assigning…' : `Assign Due${selectedIds.length ? ` to ${selectedIds.length} Member${selectedIds.length !== 1 ? 's' : ''}` : ''}`}
            </button>
          </form>
        </div>

        <div className="ad-card ad-card--members">
          <div className="ad-members-header">
            <label className="ad-label">Members ({selectedIds.length} selected)</label>
            <button type="button" className="ad-select-all" onClick={toggleSelectAll}>
              {allFilteredSelected ? 'Clear All' : 'Select All'}
            </button>
          </div>
          <input
            className="ad-input"
            placeholder="Search by name or member ID…"
            value={memberSearch}
            onChange={(e) => setMemberSearch(e.target.value)}
          />
          <div className="ad-member-list">
            {filteredMembers.length === 0 ? (
              <p className="ad-empty">No members found.</p>
            ) : (
              filteredMembers.map((m) => (
                <label className="ad-member-row" key={m.id}>
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(m.id)}
                    onChange={() => toggleMember(m.id)}
                  />
                  <span className="ad-member-name">{m.name}</span>
                  <span className="ad-member-id">{m.member_id}</span>
                </label>
              ))
            )}
          </div>
        </div>
      </div>
      <PaymentConfirmModal
        isOpen={Boolean(confirmConfig)}
        title={confirmConfig?.title}
        subtitle={confirmConfig?.subtitle}
        confirmLabel={confirmConfig?.confirmLabel}
        confirmDisabled={Boolean(confirmConfig?.confirmDisabled)}
        successTitle={confirmConfig?.successTitle}
        successSubtitle={confirmConfig?.successSubtitle}
        details={confirmConfig?.details || []}
        onConfirm={confirmConfig?.onConfirm}
        onClose={() => setConfirmConfig(null)}
      />
    </div>
  );
}

export default AssignDue;
