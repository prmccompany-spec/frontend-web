import { useState, useEffect, useCallback, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { getCategories, createPayment, collectDues, getPayments, getPaymentById } from '../../../services/paymentService';
import { getMembers, getPendingPayments } from '../../../services/memberService';
import { matchesIdOrText, sortByMemberId } from '../../../utils/memberSearch';
import { ANNUAL_CATEGORY_ID, getFiscalCycle } from '../../../utils/fiscalCycle';
import { showToast } from '../../../components/Toast/toastBus';
import { useAuth } from '../../../context/AuthContext';
import ReceiptModal from '../../../components/ReceiptModal/ReceiptModal';
import PaymentConfirmModal from '../../../components/PaymentConfirmModal/PaymentConfirmModal';
import './PaymentEntry.css';

// Local calendar date, not UTC — toISOString() converts to UTC first, so
// for IST (UTC+5:30) it still shows "yesterday" for the first 5.5 hours
// after local midnight.
const today = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const fmt = (val) =>
  Number(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const makeEmptyItem = () => ({
  id: Date.now() + Math.random(),
  category_id: '',
  amount: '',
});

const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

function PaymentEntry() {
  const { user } = useAuth();
  const location = useLocation();
  const prefillRef = useRef(location.state || null);
  const pendingDueIdRef = useRef(location.state?.dueId || null);
  const [categories, setCategories] = useState([]);
  const [members, setMembers] = useState([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [form, setForm] = useState({
    member_id: '',
    memberDisplay: '',
    items: [makeEmptyItem()],
    payment_date: today(),
    payment_type: 'cash',
    notes: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [receiptPayment, setReceiptPayment] = useState(null);
  const [confirmConfig, setConfirmConfig] = useState(null);
  const [orphanGuard, setOrphanGuard] = useState(null);

  // ── Selected member's dues + payment history panel ──
  const [memberDues, setMemberDues] = useState([]);
  const [memberHistory, setMemberHistory] = useState([]);
  const [panelLoading, setPanelLoading] = useState(false);
  const [selectedDueIds, setSelectedDueIds] = useState([]);
  const [collecting, setCollecting] = useState(false);
  const [collectError, setCollectError] = useState('');

  useEffect(() => {
    getCategories().then(setCategories).catch(() => {});
    getMembers()
      .then((res) => {
        const list = res.data?.data ?? [];
        setMembers(list);
        const prefillMemberId = prefillRef.current?.memberId;
        if (prefillMemberId) {
          const m = list.find((item) => Number(item.id) === Number(prefillMemberId));
          if (m) {
            setForm((f) => ({
              ...f,
              member_id: m.id,
              memberDisplay: `${m.name} (${m.member_id})`,
            }));
          }
          prefillRef.current = null;
        }
      })
      .catch(() => {});
  }, []);

  const collectorLabel = user?.account_type === 'staff'
    ? `${user.name} (Staff)`
    : user?.name ? `${user.name} (${user.member_id})` : '';
  const collectorType = user?.account_type === 'staff' ? 'staff' : 'member';

  const loadMemberPanel = useCallback((memberId) => {
    if (!memberId) {
      setMemberDues([]);
      setMemberHistory([]);
      return;
    }
    setPanelLoading(true);
    Promise.all([
      getPendingPayments(memberId, 'pending'),
      getPayments({ member_id: memberId }),
    ])
      .then(([duesRes, historyRes]) => {
        const duesList = duesRes.data.data ?? [];
        setMemberDues(duesList);
        setMemberHistory(historyRes.data ?? []);
        if (pendingDueIdRef.current) {
          const targetId = Number(pendingDueIdRef.current);
          if (duesList.some((d) => Number(d.id) === targetId)) {
            setSelectedDueIds([targetId]);
          }
          pendingDueIdRef.current = null;
        }
      })
      .catch(() => {
        setMemberDues([]);
        setMemberHistory([]);
      })
      .finally(() => setPanelLoading(false));
  }, []);

  useEffect(() => {
    loadMemberPanel(form.member_id);
    setSelectedDueIds([]);
    setCollectError('');
  }, [form.member_id, loadMemberPanel]);

  const toggleDue = (id) =>
    setSelectedDueIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  const dueTotal = (ids) =>
    memberDues.filter((d) => ids.includes(d.id)).reduce((s, d) => s + Number(d.amount), 0);

  const handleCollectDues = (ids) => {
    setCollectError('');
    if (!form.member_id) return setCollectError('Select a member first.');
    if (!user?.id) return setCollectError('Sign in again to identify who collected the payment.');
    if (ids.length === 0) return;

    const selectedDues = memberDues.filter((d) => ids.includes(d.id));
    const total = dueTotal(ids);
    const dueTitles = selectedDues.map((d) => d.title).join(', ');

    setConfirmConfig({
      title: 'Confirm Clear Due',
      subtitle: 'Verify the due details before recording collection.',
      confirmLabel: 'Confirm & Clear Due',
      successTitle: 'Due Cleared!',
      successSubtitle: `${ids.length} due${ids.length !== 1 ? 's' : ''} cleared (₹${fmt(total)}).`,
      details: [
        { label: 'Member', value: form.memberDisplay || 'Selected Member' },
        { label: 'Dues', value: `${ids.length} item${ids.length !== 1 ? 's' : ''}${dueTitles ? ` (${dueTitles})` : ''}` },
        { label: 'Payment Mode', value: form.payment_type === 'qr' ? 'QR Code' : 'Cash' },
        { label: 'Payment Date', value: fmtDate(form.payment_date) },
        { label: 'Total Amount', value: `₹${fmt(total)}`, highlight: true },
      ],
      onConfirm: async () => {
        setCollecting(true);
        try {
          const res = await collectDues({
            member_id: form.member_id,
            pending_payment_ids: ids,
            collected_by: user.id,
            collected_by_type: collectorType,
            payment_date: form.payment_date,
            payment_type: form.payment_type,
            notes: form.notes || null,
          });
          showToast(`Cleared ${ids.length} due${ids.length !== 1 ? 's' : ''} successfully.`, 'success');
          setSelectedDueIds([]);
          loadMemberPanel(form.member_id);
          if (res?.payments?.length > 0) {
            try {
              const firstPayment = await getPaymentById(res.payments[0].id);
              return firstPayment || null;
            } catch (receiptErr) {
              console.error('Failed to load receipt:', receiptErr);
            }
          }
          return null;
        } catch (err) {
          const msg = err.response?.data?.message || 'Failed to clear due(s).';
          setCollectError(msg);
          showToast(msg, 'error');
          throw err;
        } finally {
          setCollecting(false);
        }
      },
      onAfterSuccess: (firstPayment) => {
        if (firstPayment) setReceiptPayment(firstPayment);
      },
    });
  };

  const filteredMembers = sortByMemberId(
    members.filter((m) => matchesIdOrText(m.member_id, [m.name], memberSearch))
  ).slice(0, 8);

  const selectMember = (m, field) => {
    if (field === 'member_id') {
      setForm((f) => ({ ...f, member_id: m.id, memberDisplay: `${m.name} (${m.member_id})` }));
      setMemberSearch('');
    }
    setShowSuggestions(false);
  };

  const addItemRow = () => {
    setForm((f) => ({ ...f, items: [...f.items, makeEmptyItem()] }));
  };

  const removeItemRow = (rowId) => {
    setForm((f) => ({
      ...f,
      items: f.items.length > 1 ? f.items.filter((it) => it.id !== rowId) : f.items,
    }));
  };

  const handleItemCategoryChange = (rowId, catId) => {
    const cat = categories.find((c) => String(c.id) === String(catId));
    setForm((f) => ({
      ...f,
      items: f.items.map((it) =>
        it.id === rowId
          ? {
              ...it,
              category_id: catId,
              amount: cat?.default_amount ? String(cat.default_amount) : it.amount,
            }
          : it
      ),
    }));
  };

  const handleItemAmountChange = (rowId, value) => {
    setForm((f) => ({
      ...f,
      items: f.items.map((it) => (it.id === rowId ? { ...it, amount: value } : it)),
    }));
  };

  const totalPaymentAmount = form.items.reduce((s, it) => s + (Number(it.amount) || 0), 0);

  const openRecordConfirm = (snapshot) => {
    const totalAmt = snapshot.items.reduce((s, it) => s + Number(it.amount), 0);
    const itemsDetailRows = snapshot.items.map((it, idx) => ({
      label: snapshot.items.length > 1 ? `Item ${idx + 1}: ${it.category_name}` : 'Category',
      value: `₹${fmt(it.amount)}`,
    }));

    setConfirmConfig({
      title: 'Confirm Record Payment',
      subtitle: 'Verify the payment details before saving.',
      confirmLabel: 'Confirm Payment',
      successTitle: 'Payment Recorded!',
      successSubtitle: `₹${fmt(totalAmt)} recorded for ${snapshot.memberDisplay || 'member'}.`,
      details: [
        { label: 'Member', value: snapshot.memberDisplay || 'Selected Member' },
        ...itemsDetailRows,
        { label: 'Payment Mode', value: snapshot.payment_type === 'qr' ? 'QR Code' : 'Cash' },
        { label: 'Payment Date', value: fmtDate(snapshot.payment_date) },
        ...(snapshot.notes ? [{ label: 'Notes', value: snapshot.notes }] : []),
        { label: 'Total Amount', value: `₹${fmt(totalAmt)}`, highlight: true },
      ],
      onConfirm: async () => {
        setSubmitting(true);
        try {
          const res = await createPayment({
            member_id: snapshot.member_id,
            items: snapshot.items.map((it) => ({
              category_id: Number(it.category_id),
              amount: Number(it.amount),
            })),
            payment_date: snapshot.payment_date,
            payment_type: snapshot.payment_type,
            collected_by: user.id,
            collected_by_type: collectorType,
            notes: snapshot.notes || null,
          });
          setResult(res);
          showToast('Payment recorded successfully.', 'success');
          let fullPayment = null;
          try {
            if (res?.id) {
              fullPayment = await getPaymentById(res.id);
            }
          } catch (receiptErr) {
            console.error('Failed to load receipt:', receiptErr);
          }
          setForm({
            member_id: '',
            memberDisplay: '',
            items: [makeEmptyItem()],
            payment_date: today(),
            payment_type: 'cash',
            notes: '',
          });
          return fullPayment;
        } catch (err) {
          const msg = err.response?.data?.message || 'Failed to record payment.';
          setError(msg);
          showToast(msg, 'error');
          throw err;
        } finally {
          setSubmitting(false);
        }
      },
      onAfterSuccess: (fullPayment) => {
        if (fullPayment) setReceiptPayment(fullPayment);
      },
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    setResult(null);

    if (!form.member_id) return setError('Please select a member.');
    if (!user?.id) return setError('Sign in again to identify who collected the payment.');
    if (!form.items.length) return setError('Add at least one payment category.');

    for (let i = 0; i < form.items.length; i++) {
      const it = form.items[i];
      if (!it.category_id) return setError(`Please select a payment category for row #${i + 1}.`);
      if (!it.amount || Number(it.amount) <= 0) return setError(`Enter a valid amount for row #${i + 1}.`);
    }

    if (annualRowCount > 1) {
      return setError('Annual Membership Fee can only be selected once per payment.');
    }

    const itemsWithNames = form.items.map((it) => ({
      ...it,
      category_name: categories.find((c) => String(c.id) === String(it.category_id))?.name || 'Selected Category',
    }));
    const snapshot = { ...form, items: itemsWithNames };

    if (alreadyPaidInCycle) {
      return setError(
        `This member has already paid Annual Membership Fee for the ${selectedCycle.label} cycle (${alreadyPaidInCycle.payment_ref}).`
      );
    }
    if (pendingDueInCycle) {
      return setError(
        `This member has a pending due ("${pendingDueInCycle.title}") for the ${selectedCycle.label} cycle. Please clear that due instead.`
      );
    }

    const selectedCatIds = new Set(itemsWithNames.map((it) => Number(it.category_id)));
    const matchingDues = memberDues.filter((d) => selectedCatIds.has(Number(d.category_id)));
    if (matchingDues.length > 0) {
      const catNames = [...new Set(
        matchingDues.map((d) => categories.find((c) => Number(c.id) === Number(d.category_id))?.name || 'Selected Category')
      )].join(', ');
      setOrphanGuard({
        snapshot,
        catName: catNames,
        matchingDues,
      });
      return;
    }

    openRecordConfirm(snapshot);
  };

  const annualRowCount = form.items.filter((it) => Number(it.category_id) === ANNUAL_CATEGORY_ID).length;
  const selectedCycle = annualRowCount > 0
    ? getFiscalCycle(form.payment_date)
    : null;

  const alreadyPaidInCycle = selectedCycle && form.member_id
    ? memberHistory.find((p) => {
        const hasAnnual = Array.isArray(p.payment_items) && p.payment_items.length > 0
          ? p.payment_items.some((it) => Number(it.category_id) === ANNUAL_CATEGORY_ID)
          : Number(p.category_id) === ANNUAL_CATEGORY_ID;
        if (!hasAnnual) return false;
        const cycleDate = p.pending_payment_id && p.due_date ? p.due_date : p.payment_date;
        return getFiscalCycle(cycleDate).label === selectedCycle.label;
      })
    : null;

  const pendingDueInCycle = selectedCycle && form.member_id
    ? memberDues.find((d) => {
        if (Number(d.category_id) !== ANNUAL_CATEGORY_ID) return false;
        return d.due_date && getFiscalCycle(d.due_date).label === selectedCycle.label;
      })
    : null;

  return (
    <div className="admin-content">
      <div className="admin-page-header">
        <h1 className="admin-page-title">Record Payment</h1>
        <p className="admin-page-subtitle">Select a member, collector, and payment mode to clear dues or record a payment</p>
      </div>

      {result && (
        <div className="pe-success pe-success--top">
          <div className="pe-success-text">
            Payment recorded successfully! Reference: <strong>{result.payment_ref}</strong>
          </div>
          <div className="pe-success-actions">
            <button
              type="button"
              className="pe-success-receipt-btn"
              onClick={async () => {
                try {
                  const full = await getPaymentById(result.id);
                  if (full) setReceiptPayment(full);
                } catch {
                  showToast('Could not load receipt.', 'error');
                }
              }}
            >
              View Receipt
            </button>
            <button className="pe-success-close" onClick={() => setResult(null)}>×</button>
          </div>
        </div>
      )}

      {/* Common Top Horizontal Bar: Member, Collected By, Payment Type */}
      <div className="pe-card pe-top-bar">
        <div className="pe-top-grid">
          {/* Member */}
          <div className="pe-field">
            <label className="pe-label">Member *</label>
            {form.memberDisplay ? (
              <div className="pe-selected-pill">
                {form.memberDisplay}
                <button
                  type="button"
                  className="pe-pill-clear"
                  onClick={() => setForm((f) => ({ ...f, member_id: '', memberDisplay: '' }))}
                >
                  ×
                </button>
              </div>
            ) : (
              <div className="pe-search-wrap">
                <input
                  className="pe-input"
                  placeholder="Search by name or member ID…"
                  value={memberSearch}
                  onChange={(e) => { setMemberSearch(e.target.value); setShowSuggestions(true); }}
                  onFocus={() => setShowSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                  autoComplete="off"
                />
                {showSuggestions && memberSearch && filteredMembers.length > 0 && (
                  <ul className="pe-suggestions">
                    {filteredMembers.map((m) => (
                      <li key={m.id} onMouseDown={() => selectMember(m, 'member_id')}>
                        <span className="pe-sug-name">{m.name}</span>
                        <span className="pe-sug-id">{m.member_id}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Collected By */}
          <div className="pe-field">
            <label className="pe-label">Collected By *</label>
            <input className="pe-input" value={collectorLabel} readOnly />
          </div>

          {/* Payment Type */}
          <div className="pe-field">
            <label className="pe-label">Payment Type *</label>
            <div className="pe-type-toggle">
              <button
                type="button"
                className={`pe-type-btn${form.payment_type === 'cash' ? ' pe-type-btn--active' : ''}`}
                onClick={() => setForm((f) => ({ ...f, payment_type: 'cash' }))}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                  strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="6" width="20" height="12" rx="2" />
                  <circle cx="12" cy="12" r="2" />
                  <path d="M6 12h.01M18 12h.01" />
                </svg>
                Cash
              </button>
              <button
                type="button"
                className={`pe-type-btn${form.payment_type === 'qr' ? ' pe-type-btn--active' : ''}`}
                onClick={() => setForm((f) => ({ ...f, payment_type: 'qr' }))}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                  strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
                  <rect x="3" y="14" width="7" height="7" />
                  <rect x="14" y="14" width="3" height="3" />
                  <line x1="19" y1="14" x2="19" y2="14" strokeWidth="3" strokeLinecap="round" />
                  <line x1="19" y1="19" x2="19" y2="19" strokeWidth="3" strokeLinecap="round" />
                </svg>
                QR Code
              </button>
            </div>
          </div>
        </div>
      </div>

      {!form.member_id ? (
        <div className="pe-card pe-select-prompt">
          <p className="pe-select-prompt-text">
            Choose a member above to clear pending dues or record a new payment.
          </p>
        </div>
      ) : (
      <div className="pe-layout">
      <div className="pe-card">
        <h3 className="pe-panel-title">Record New Payment</h3>
        {error && <div className="pe-error">{error}</div>}

        <form className="pe-form" onSubmit={handleSubmit}>
          <div className="pe-items-header">
            <span className="pe-label">Payment Categories &amp; Amounts *</span>
            <button type="button" className="pe-add-row-btn" onClick={addItemRow}>
              + Add Category
            </button>
          </div>

          <div className="pe-items-list">
            {form.items.map((item, idx) => (
              <div className="pe-item-row" key={item.id}>
                <div className="pe-field">
                  {idx === 0 && <label className="pe-label">Payment Category *</label>}
                  <select
                    className="pe-input"
                    value={item.category_id}
                    onChange={(e) => handleItemCategoryChange(item.id, e.target.value)}
                  >
                    <option value="">Select category…</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div className="pe-field">
                  {idx === 0 && <label className="pe-label">Amount (₹) *</label>}
                  <input
                    type="number"
                    className="pe-input"
                    min="1"
                    step="0.01"
                    placeholder="0.00"
                    value={item.amount}
                    onChange={(e) => handleItemAmountChange(item.id, e.target.value)}
                  />
                </div>

                {form.items.length > 1 && (
                  <button
                    type="button"
                    className={`pe-remove-row-btn ${idx === 0 ? 'pe-remove-row-btn--offset' : ''}`}
                    onClick={() => removeItemRow(item.id)}
                    title="Remove row"
                    aria-label="Remove category row"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>

          {form.items.length > 1 && (
            <div className="pe-items-total">
              <span>Total Amount ({form.items.length} categories)</span>
              <strong>₹{fmt(totalPaymentAmount)}</strong>
            </div>
          )}

          {/* Date */}
          <div className="pe-row">
            <div className="pe-field">
              <label className="pe-label">Payment Date *</label>
              <input
                type="date"
                className="pe-input"
                value={form.payment_date}
                onChange={(e) => setForm((f) => ({ ...f, payment_date: e.target.value }))}
              />
            </div>
            {selectedCycle && (
              <div className="pe-field">
                <label className="pe-label">Annual Cycle</label>
                <div className={`pe-cycle-pill ${alreadyPaidInCycle || pendingDueInCycle ? 'pe-cycle-pill--paid' : ''}`}>
                  <span>Cycle {selectedCycle.label}</span>
                  <span className="pe-cycle-dates">
                    ({fmtDate(selectedCycle.startDate)} – {fmtDate(selectedCycle.endDate)})
                  </span>
                </div>
              </div>
            )}
          </div>

          {alreadyPaidInCycle && (
            <div className="pe-cycle-warn">
              Already paid for <strong>{selectedCycle.label}</strong> (Ref: <strong>{alreadyPaidInCycle.payment_ref}</strong>). Duplicate annual payments for the same cycle are blocked.
            </div>
          )}

          {!alreadyPaidInCycle && pendingDueInCycle && (
            <div className="pe-cycle-warn pe-cycle-warn--due">
              <div>
                Pending due exists for <strong>{selectedCycle.label}</strong> (<strong>{pendingDueInCycle.title}</strong> — ₹{fmt(pendingDueInCycle.amount)}). Clear that due first instead of recording a separate payment.
              </div>
              <button
                type="button"
                className="pe-cycle-clear-btn"
                onClick={() => handleCollectDues([pendingDueInCycle.id])}
                disabled={collecting}
              >
                Clear This Due Now
              </button>
            </div>
          )}

          {/* Notes */}
          <div className="pe-field">
            <label className="pe-label">Notes</label>
            <textarea
              className="pe-input pe-textarea"
              placeholder="Optional remarks…"
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              rows={3}
            />
          </div>

          <button
            type="submit"
            className="pe-submit"
            disabled={submitting || Boolean(alreadyPaidInCycle) || Boolean(pendingDueInCycle) || annualRowCount > 1}
          >
            {submitting ? 'Recording…' : form.items.length > 1 ? `Record Payment (₹${fmt(totalPaymentAmount)})` : 'Record Payment'}
          </button>
        </form>
      </div>

      <div className="pe-card pe-panel">
          <h3 className="pe-panel-title">{form.memberDisplay || 'Member'}</h3>

          {panelLoading ? (
            <div className="pe-panel-loading">Loading…</div>
          ) : (
            <>
              <div className="pe-panel-section">
                <div className="pe-panel-section-head">
                  <span>Pending Dues</span>
                  {memberDues.length > 0 && (
                    <span className="pe-panel-total">Total: ₹{fmt(memberDues.reduce((s, d) => s + Number(d.amount), 0))}</span>
                  )}
                </div>

                {collectError && <div className="pe-error">{collectError}</div>}

                {memberDues.length === 0 ? (
                  <p className="pe-panel-empty">No pending dues. Fully settled!</p>
                ) : (
                  <>
                    <ul className="pe-due-list">
                      {memberDues.map((d) => (
                        <li key={d.id} className="pe-due-item">
                          <label className="pe-due-check">
                            <input
                              type="checkbox"
                              checked={selectedDueIds.includes(d.id)}
                              onChange={() => toggleDue(d.id)}
                            />
                          </label>
                          <div className="pe-due-info">
                            <span className="pe-due-title">{d.title}</span>
                            <span className="pe-due-meta">
                              {d.category_name}{d.due_date && ` · due ${fmtDate(d.due_date)}`}
                            </span>
                          </div>
                          <div className="pe-due-actions">
                            <span className="pe-due-amount">₹{fmt(d.amount)}</span>
                            <button
                              type="button"
                              className="pe-due-clear"
                              disabled={collecting}
                              onClick={() => handleCollectDues([d.id])}
                            >
                              Clear
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>

                    <div className="pe-panel-footer">
                      <button
                        type="button"
                        className="pe-due-clear-selected"
                        disabled={collecting || selectedDueIds.length === 0}
                        onClick={() => handleCollectDues(selectedDueIds)}
                      >
                        {collecting ? 'Clearing…' : `Clear Selected (₹${fmt(dueTotal(selectedDueIds))})`}
                      </button>
                      <button
                        type="button"
                        className="pe-collect-all"
                        disabled={collecting}
                        onClick={() => handleCollectDues(memberDues.map((d) => d.id))}
                      >
                        {collecting ? 'Collecting…' : `Collect All Due (₹${fmt(memberDues.reduce((s, d) => s + Number(d.amount), 0))})`}
                      </button>
                    </div>
                  </>
                )}
              </div>

              <div className="pe-panel-section">
                <div className="pe-panel-section-head"><span>Payment History</span></div>
                {memberHistory.length === 0 ? (
                  <p className="pe-panel-empty">No payments recorded yet.</p>
                ) : (
                  <ul className="pe-history-list">
                    {memberHistory.map((p) => (
                      <li key={p.id} className="pe-history-item">
                        <div className="pe-due-info">
                          <span className="pe-due-title">{p.category_name}</span>
                          <span className="pe-due-meta">
                            {fmtDate(p.payment_date)} · {p.payment_type === 'qr' ? 'QR' : 'Cash'} · {p.payment_ref}
                          </span>
                        </div>
                        <span className="pe-due-amount">₹{fmt(p.amount)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>
      </div>
      )}
      {receiptPayment && (
        <ReceiptModal
          payment={receiptPayment}
          onClose={() => setReceiptPayment(null)}
        />
      )}
      {orphanGuard && (
        <div className="pe-guard-overlay" onClick={() => setOrphanGuard(null)}>
          <div className="pe-guard-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pe-guard-header">
              <h2 className="pe-guard-title">Open Pending Due Found</h2>
              <button type="button" className="pe-guard-close" onClick={() => setOrphanGuard(null)} aria-label="Close">×</button>
            </div>
            <div className="pe-guard-body">
              <p className="pe-guard-text">
                This member already has <strong>{orphanGuard.matchingDues.length}</strong> pending due{orphanGuard.matchingDues.length !== 1 ? 's' : ''} under <strong>{orphanGuard.catName}</strong>. Recording a separate payment will leave {orphanGuard.matchingDues.length !== 1 ? 'those dues' : 'that due'} marked as <strong>Pending</strong>.
              </p>
              <ul className="pe-guard-list">
                {orphanGuard.matchingDues.map((d) => (
                  <li key={d.id}>
                    <span>{d.title}</span>
                    <span>₹{fmt(d.amount)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="pe-guard-footer">
              <button
                type="button"
                className="pe-guard-btn pe-guard-btn--ghost"
                onClick={() => setOrphanGuard(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="pe-guard-btn pe-guard-btn--secondary"
                onClick={() => {
                  const { snapshot } = orphanGuard;
                  setOrphanGuard(null);
                  openRecordConfirm(snapshot);
                }}
              >
                Record Separate Anyway
              </button>
              <button
                type="button"
                className="pe-guard-btn pe-guard-btn--primary"
                onClick={() => {
                  const ids = orphanGuard.matchingDues.map((d) => d.id);
                  setSelectedDueIds(ids);
                  setOrphanGuard(null);
                  handleCollectDues(ids);
                }}
              >
                Clear Pending Due{orphanGuard.matchingDues.length !== 1 ? 's' : ''} Instead
              </button>
            </div>
          </div>
        </div>
      )}
      <PaymentConfirmModal
        isOpen={Boolean(confirmConfig)}
        title={confirmConfig?.title}
        subtitle={confirmConfig?.subtitle}
        confirmLabel={confirmConfig?.confirmLabel}
        successTitle={confirmConfig?.successTitle}
        successSubtitle={confirmConfig?.successSubtitle}
        details={confirmConfig?.details || []}
        onConfirm={confirmConfig?.onConfirm}
        onAfterSuccess={confirmConfig?.onAfterSuccess}
        onClose={() => setConfirmConfig(null)}
      />
    </div>
  );
}

export default PaymentEntry;
