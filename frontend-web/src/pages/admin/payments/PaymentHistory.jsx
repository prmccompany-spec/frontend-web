import { useState, useEffect, useCallback } from 'react';
import { getPayments, getCategories, updatePayment } from '../../../services/paymentService';
import { matchesIdOrText } from '../../../utils/memberSearch';
import { exportTableToPdf } from '../../../utils/pdfExport';
import { exportTableToExcel } from '../../../utils/excelExport';
import ExportPdfButton from '../../../components/ExportPdfButton/ExportPdfButton';
import ExportExcelButton from '../../../components/ExportExcelButton/ExportExcelButton';
import ReceiptModal from '../../../components/ReceiptModal/ReceiptModal';
import PaymentConfirmModal from '../../../components/PaymentConfirmModal/PaymentConfirmModal';
import PaymentCategoriesBadge from '../../../components/PaymentCategoriesBadge/PaymentCategoriesBadge';
import { showToast } from '../../../components/Toast/toastBus';
import './PaymentHistory.css';

const fmt = (val) =>
  Number(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const makeEditRow = (categoryId = '', amount = '') => ({
  id: Date.now() + Math.random(),
  category_id: categoryId ? String(categoryId) : '',
  amount: amount !== undefined && amount !== null && amount !== '' ? String(amount) : '',
});

function PaymentModal({ categories, payment, onClose, onSaved }) {
  const initialItems = Array.isArray(payment.payment_items) && payment.payment_items.length > 0
    ? payment.payment_items.map((it) => makeEditRow(it.category_id, it.amount))
    : [makeEditRow(payment.category_id, payment.amount)];

  const [form, setForm] = useState({
    items: initialItems,
    payment_date: payment.payment_date?.slice(0, 10) ?? '',
    payment_type: payment.payment_type,
    notes: payment.notes ?? '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmConfig, setConfirmConfig] = useState(null);

  const addItemRow = () => {
    setForm((f) => ({ ...f, items: [...f.items, makeEditRow()] }));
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
              amount: cat?.default_amount && !it.amount ? String(cat.default_amount) : it.amount,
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

  const totalAmount = form.items.reduce((sum, it) => sum + (Number(it.amount) || 0), 0);

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!form.items.length) return setError('Add at least one payment category.');
    for (let i = 0; i < form.items.length; i++) {
      const it = form.items[i];
      if (!it.category_id) return setError(`Please select a payment category for row #${i + 1}.`);
      if (!it.amount || Number(it.amount) <= 0) return setError(`Enter a valid amount for row #${i + 1}.`);
    }
    if (!form.payment_date) return setError('Please select a payment date.');

    const itemsWithNames = form.items.map((it) => ({
      ...it,
      category_name: categories.find((c) => String(c.id) === String(it.category_id))?.name || 'Selected Category',
    }));
    const snapshot = { ...form, items: itemsWithNames };
    const snapTotal = itemsWithNames.reduce((sum, it) => sum + Number(it.amount), 0);
    const itemDetails = itemsWithNames.map((it, idx) => ({
      label: itemsWithNames.length > 1 ? `Item ${idx + 1}: ${it.category_name}` : 'Category',
      value: `₹${fmt(it.amount)}`,
    }));

    setConfirmConfig({
      title: 'Confirm Update Payment',
      subtitle: 'Verify the updated payment details before saving.',
      confirmLabel: 'Confirm & Save',
      successTitle: 'Payment Updated!',
      successSubtitle: `${payment.payment_ref} updated to ₹${fmt(snapTotal)}.`,
      details: [
        { label: 'Payment Ref', value: payment.payment_ref },
        { label: 'Member', value: payment.member_name },
        ...itemDetails,
        { label: 'Payment Date', value: fmtDate(snapshot.payment_date) },
        { label: 'Payment Mode', value: snapshot.payment_type === 'qr' ? 'QR Code' : 'Cash' },
        { label: 'Total Amount', value: `₹${fmt(snapTotal)}`, highlight: true },
      ],
      onConfirm: async () => {
        setSubmitting(true);
        try {
          await updatePayment(payment.id, {
            items: snapshot.items.map((it) => ({
              category_id: Number(it.category_id),
              amount: Number(it.amount),
            })),
            payment_date: snapshot.payment_date,
            payment_type: snapshot.payment_type,
            notes: snapshot.notes,
          });
          showToast('Payment updated successfully.', 'success');
        } catch (err) {
          const message = err.response?.data?.message ?? 'Failed to update payment.';
          setError(message);
          showToast(message, 'error');
          throw err;
        } finally {
          setSubmitting(false);
        }
      },
      onAfterSuccess: () => {
        onSaved();
      },
    });
  };

  return (
    <div className="ph-overlay" onClick={onClose}>
      <div className="ph-modal" onClick={(e) => e.stopPropagation()}>
        <div className="ph-modal-header">
          <div>
            <h2 className="ph-modal-title">Edit Payment</h2>
            <p className="ph-modal-subtitle">{payment.payment_ref} · {payment.member_name}</p>
          </div>
          <button type="button" className="ph-modal-close" onClick={onClose} aria-label="Close">×</button>
        </div>
        <form className="ph-modal-body" onSubmit={handleSubmit}>
          {error && <div className="ph-error">{error}</div>}
          <div className="ph-items-header">
            <label className="ph-label">Payment Categories &amp; Amounts *</label>
            <button type="button" className="ph-add-row-btn" onClick={addItemRow}>
              + Add Category
            </button>
          </div>
          <div className="ph-items-list">
            {form.items.map((item, idx) => (
              <div className="ph-item-row" key={item.id}>
                <div className="ph-field">
                  {idx === 0 && <label className="ph-label">Category *</label>}
                  <select
                    className="ph-input"
                    value={item.category_id}
                    onChange={(e) => handleItemCategoryChange(item.id, e.target.value)}
                  >
                    <option value="">Select category…</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>{category.name}</option>
                    ))}
                  </select>
                </div>
                <div className="ph-field">
                  {idx === 0 && <label className="ph-label">Amount (₹) *</label>}
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    className="ph-input"
                    placeholder="0.00"
                    value={item.amount}
                    onChange={(e) => handleItemAmountChange(item.id, e.target.value)}
                  />
                </div>
                {form.items.length > 1 && (
                  <button
                    type="button"
                    className="ph-remove-row-btn"
                    onClick={() => removeItemRow(item.id)}
                    aria-label="Remove category row"
                    title="Remove row"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
          {form.items.length > 1 && (
            <div className="ph-items-total">
              <span>Total Amount ({form.items.length} categories)</span>
              <strong>₹{fmt(totalAmount)}</strong>
            </div>
          )}
          <div className="ph-field">
            <label className="ph-label">Payment Date *</label>
            <input type="date" className="ph-input" value={form.payment_date}
              onChange={(e) => setForm((f) => ({ ...f, payment_date: e.target.value }))} />
          </div>
          <div className="ph-field">
            <label className="ph-label">Payment Type *</label>
            <select className="ph-input" value={form.payment_type}
              onChange={(e) => setForm((f) => ({ ...f, payment_type: e.target.value }))}>
              <option value="cash">Cash</option>
              <option value="qr">QR Code</option>
            </select>
          </div>
          <div className="ph-field">
            <label className="ph-label">Notes</label>
            <textarea className="ph-input ph-textarea" rows={3} placeholder="Optional remarks…"
              value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
          </div>
          <div className="ph-modal-footer">
            <button type="button" className="ph-btn ph-btn--ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="ph-btn ph-btn--primary" disabled={submitting}>
              {submitting ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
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

function PaymentHistory() {
  const [payments, setPayments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingPayment, setEditingPayment] = useState(null);
  const [receiptPayment, setReceiptPayment] = useState(null);

  const [filters, setFilters] = useState({
    category_id: '',
    date_from: '',
    date_to: '',
    search: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filters.category_id) params.category_id = filters.category_id;
      if (filters.date_from) params.date_from = filters.date_from;
      if (filters.date_to) params.date_to = filters.date_to;
      const res = await getPayments(params);
      setPayments(res.data ?? []);
    } catch {
      setPayments([]);
    } finally {
      setLoading(false);
    }
  }, [filters.category_id, filters.date_from, filters.date_to]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { getCategories().then(setCategories).catch(() => {}); }, []);

  const displayed = payments.filter((p) =>
    matchesIdOrText(p.member_code, [p.member_name, p.payment_ref], filters.search)
  );

  const total = displayed.reduce((s, p) => s + Number(p.amount), 0);

  const activeFilterParts = [];
  if (filters.category_id) activeFilterParts.push(categories.find((c) => String(c.id) === filters.category_id)?.name || 'Category');
  if (filters.date_from) activeFilterParts.push(`From ${filters.date_from}`);
  if (filters.date_to) activeFilterParts.push(`To ${filters.date_to}`);
  if (filters.search) activeFilterParts.push(`Search "${filters.search}"`);

  const handleExport = () => exportTableToPdf({
    title: 'Payment History',
    subtitle: activeFilterParts.length ? activeFilterParts.join(' · ') : 'All records',
    summary: [
      { label: 'Payments', value: displayed.length },
      { label: 'Total', value: `Rs. ${fmt(total)}` },
    ],
    columns: [
      { header: 'Ref', key: 'ref' },
      { header: 'Member', key: 'member' },
      { header: 'Category', key: 'category' },
      { header: 'Type', key: 'type' },
      { header: 'Amount', key: 'amount', align: 'right' },
      { header: 'Date', key: 'date' },
      { header: 'Collected By', key: 'collectedBy' },
      { header: 'Notes', key: 'notes' },
    ],
    rows: displayed.map((p) => ({
      ref: p.payment_ref,
      member: `${p.member_name}${p.member_code ? ` (${p.member_code})` : ''}`,
      category: p.category_name,
      type: p.payment_type === 'qr' ? 'QR' : 'Cash',
      amount: `Rs. ${fmt(p.amount)}`,
      date: fmtDate(p.payment_date),
      collectedBy: p.collected_by_name,
      notes: p.notes || '—',
    })),
    filename: 'payment-history',
  });

  const handleExportExcel = () => exportTableToExcel({
    title: 'Payment History',
    subtitle: activeFilterParts.length ? activeFilterParts.join(' · ') : 'All records',
    summary: [
      { label: 'Payments', value: displayed.length },
      { label: 'Total', value: total },
    ],
    columns: [
      { header: 'Ref', key: 'ref' },
      { header: 'Member', key: 'member' },
      { header: 'Category', key: 'category' },
      { header: 'Payment Mode', key: 'type' },
      { header: 'Amount', key: 'amount' },
      { header: 'Date', key: 'date' },
      { header: 'Collected By', key: 'collectedBy' },
      { header: 'Notes', key: 'notes' },
    ],
    rows: displayed.map((p) => ({
      ref: p.payment_ref,
      member: `${p.member_name}${p.member_code ? ` (${p.member_code})` : ''}`,
      category: p.category_name,
      type: p.payment_type === 'qr' ? 'QR' : 'Cash',
      amount: p.amount,
      date: fmtDate(p.payment_date),
      collectedBy: p.collected_by_name || '—',
      notes: p.notes || '',
    })),
    totalRow: {
      ref: 'Total',
      member: `${displayed.length} payments`,
      category: '',
      type: '',
      amount: total,
      date: '',
      collectedBy: '',
      notes: '',
    },
    filename: 'payment-history',
  });

  const handleSaved = () => {
    setEditingPayment(null);
    load();
  };

  return (
    <div className="admin-content ph-page">
      <div className="admin-page-header">
        <h1 className="admin-page-title">Payment History</h1>
        <p className="admin-page-subtitle">View and filter all recorded cash payments</p>
      </div>

      <div className="ph-filters">
        <input
          className="ph-input"
          placeholder="Search name / member ID / ref…"
          value={filters.search}
          onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
        />
        <select
          className="ph-input"
          value={filters.category_id}
          onChange={(e) => setFilters((f) => ({ ...f, category_id: e.target.value }))}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <input
          type="date"
          className="ph-input"
          value={filters.date_from}
          onChange={(e) => setFilters((f) => ({ ...f, date_from: e.target.value }))}
          title="From date"
        />
        <input
          type="date"
          className="ph-input"
          value={filters.date_to}
          onChange={(e) => setFilters((f) => ({ ...f, date_to: e.target.value }))}
          title="To date"
        />
        {(filters.category_id || filters.date_from || filters.date_to || filters.search) && (
          <button
            className="ph-clear"
            onClick={() => setFilters({ category_id: '', date_from: '', date_to: '', search: '' })}
          >
            Clear
          </button>
        )}
        <ExportPdfButton onExport={handleExport} disabled={displayed.length === 0} />
        <ExportExcelButton onExport={handleExportExcel} disabled={displayed.length === 0} />
      </div>

      {loading ? (
        <div className="ph-loading">Loading payments…</div>
      ) : displayed.length === 0 ? (
        <div className="ph-empty">No payments found.</div>
      ) : (
        <>
          <div className="ph-summary-bar">
            <span>{displayed.length} payment{displayed.length !== 1 ? 's' : ''}</span>
            <span className="ph-summary-total">Total: <strong>₹{fmt(total)}</strong></span>
          </div>

          <div className="ph-table-wrap">
            <table className="ph-table">
              <thead>
                <tr>
                  <th>Ref</th>
                  <th>Member</th>
                  <th>Category</th>
                  <th>Type</th>
                  <th>Amount</th>
                  <th>Date</th>
                  <th>Collected By</th>
                  <th>Notes</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {displayed.map((p) => (
                  <tr key={p.id}>
                    <td><span className="ph-ref">{p.payment_ref}</span></td>
                    <td>
                      <div className="ph-member-name">{p.member_name}</div>
                      <div className="ph-member-code">{p.member_code}</div>
                    </td>
                    <td>
                      <PaymentCategoriesBadge items={p.payment_items} fallback={p.category_name} />
                    </td>
                    <td>
                      <span className={`ph-type-badge ph-type-badge--${p.payment_type}`}>
                        {p.payment_type === 'qr' ? 'QR' : 'Cash'}
                      </span>
                    </td>
                    <td className="ph-amount">₹{fmt(p.amount)}</td>
                    <td>{fmtDate(p.payment_date)}</td>
                    <td>{p.collected_by_name}</td>
                    <td className="ph-notes">{p.notes || '—'}</td>
                    <td>
                      <div className="ph-actions-group">
                        <button
                          type="button"
                          className="ph-receipt-btn"
                          title="View & Print Receipt"
                          onClick={() => setReceiptPayment(p)}
                        >
                          <svg
                            viewBox="0 0 24 24"
                            width="14"
                            height="14"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1-2-1z" />
                            <line x1="8" y1="6" x2="16" y2="6" />
                            <line x1="8" y1="10" x2="16" y2="10" />
                            <line x1="8" y1="14" x2="12" y2="14" />
                          </svg>
                          Receipt
                        </button>
                        {p.pending_payment_id ? (
                          <span className="ph-locked">Due cleared</span>
                        ) : (
                          <button type="button" className="ph-row-btn" onClick={() => setEditingPayment(p)}>Edit</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {editingPayment && (
        <PaymentModal
          categories={categories}
          payment={editingPayment}
          onClose={() => setEditingPayment(null)}
          onSaved={handleSaved}
        />
      )}
      {receiptPayment && (
        <ReceiptModal
          payment={receiptPayment}
          onClose={() => setReceiptPayment(null)}
        />
      )}
    </div>
  );
}

export default PaymentHistory;
