import {
  getAllCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deactivateCategory,
  createPayment,
  insertPaymentTx,
  insertPaymentItemsTx,
  updatePayment,
  updatePaymentTx,
  replacePaymentItemsTx,
  getPaymentById,
  getAllPayments,
  getPaymentSummary,
} from '../models/paymentModel.js';
import { getMemberById } from '../models/memberModel.js';
import { getStaffUserById } from '../models/staffUserModel.js';
import { getPendingPaymentById, markPendingPaymentPaidTx } from '../models/pendingPaymentModel.js';
import { query, withTransaction } from '../config/database.js';
import { ANNUAL_CATEGORY_ID, getFiscalCycle, isFineCategory } from '../utils/fiscalCycle.js';

export const fetchAllCategories = async () => {
  return await getAllCategories();
};

export const addCategory = async (data) => {
  if (!data.name || !data.name.trim()) {
    const err = new Error('Category name is required');
    err.statusCode = 400;
    throw err;
  }
  return await createCategory(data);
};

export const recordPayment = async (data) => {
  const {
    member_id,
    items,
    category_id,
    amount,
    payment_date,
    collected_by,
    collected_by_type = 'member',
    payment_type = 'cash',
    notes,
  } = data;

  const rawItems = Array.isArray(items) && items.length > 0
    ? items
    : [{ category_id, amount }];

  if (!member_id || !payment_date || !collected_by) {
    const err = new Error('member_id, payment_date and collected_by are required');
    err.statusCode = 400;
    throw err;
  }

  if (!['cash', 'qr'].includes(payment_type)) {
    const err = new Error('payment_type must be cash or qr');
    err.statusCode = 400;
    throw err;
  }
  if (!['member', 'staff'].includes(collected_by_type)) {
    const err = new Error('collected_by_type must be member or staff');
    err.statusCode = 400;
    throw err;
  }

  const normalizedItems = rawItems.map((it) => ({
    category_id: Number(it.category_id),
    amount: Number(it.amount),
  }));

  for (const it of normalizedItems) {
    if (!it.category_id || Number.isNaN(it.category_id)) {
      const err = new Error('Each payment row requires a valid category_id');
      err.statusCode = 400;
      throw err;
    }
    if (!it.amount || Number.isNaN(it.amount) || it.amount <= 0) {
      const err = new Error('Each payment row amount must be greater than zero');
      err.statusCode = 400;
      throw err;
    }
  }

  const annualCount = normalizedItems.filter((it) => it.category_id === ANNUAL_CATEGORY_ID).length;
  if (annualCount > 1) {
    const err = new Error('Annual Membership Fee can only be included once per payment.');
    err.statusCode = 400;
    throw err;
  }

  const uniqueCatIds = [...new Set(normalizedItems.map((it) => it.category_id))];
  const [member, collector, ...cats] = await Promise.all([
    getMemberById(member_id),
    collected_by_type === 'staff' ? getStaffUserById(collected_by) : getMemberById(collected_by),
    ...uniqueCatIds.map((cid) => getCategoryById(cid)),
  ]);

  if (!member) {
    const err = new Error('Member not found');
    err.statusCode = 404;
    throw err;
  }
  if (cats.some((c) => !c)) {
    const err = new Error('One or more payment categories were not found');
    err.statusCode = 404;
    throw err;
  }
  if (!collector || (collected_by_type === 'staff' && !collector.is_active)) {
    const err = new Error(`Collector (collected_by) ${collected_by_type} not found or inactive`);
    err.statusCode = 404;
    throw err;
  }

  if (annualCount === 1) {
    const cycle = getFiscalCycle(payment_date);
    const dup = await query(
      `SELECT p.id
       FROM payments p
       LEFT JOIN payment_items pi ON pi.payment_id = p.id
       LEFT JOIN pending_payments pp ON pp.id = p.pending_payment_id
       WHERE p.member_id = ?
         AND (pi.category_id = ? OR (pi.id IS NULL AND p.category_id = ?))
         AND (
           (p.pending_payment_id IS NULL AND p.payment_date BETWEEN ? AND ?)
           OR (p.pending_payment_id IS NOT NULL AND pp.due_date BETWEEN ? AND ?)
         )
       LIMIT 1`,
      [member_id, ANNUAL_CATEGORY_ID, ANNUAL_CATEGORY_ID, cycle.startDate, cycle.endDate, cycle.startDate, cycle.endDate]
    );
    if (dup.length > 0) {
      const err = new Error(`Member has already paid Annual Membership Fee for the ${cycle.label} cycle.`);
      err.statusCode = 409;
      throw err;
    }

    const openDue = await query(
      `SELECT id, title FROM pending_payments
       WHERE member_id = ? AND category_id = ? AND status = 'pending'
         AND due_date BETWEEN ? AND ?
       LIMIT 1`,
      [member_id, ANNUAL_CATEGORY_ID, cycle.startDate, cycle.endDate]
    );
    if (openDue.length > 0) {
      const err = new Error(
        `Member has a pending due ("${openDue[0].title}") for the ${cycle.label} cycle. Please clear that due instead of recording a separate payment.`
      );
      err.statusCode = 409;
      throw err;
    }
  }

  const total = Math.round(normalizedItems.reduce((sum, it) => sum + Number(it.amount), 0) * 100) / 100;
  const created = await withTransaction(async (connection) => {
    const payment = await insertPaymentTx(connection, {
      member_id,
      category_id: normalizedItems[0].category_id,
      amount: total,
      payment_date,
      collected_by,
      collected_by_type,
      payment_type,
      notes: notes || null,
    });
    await insertPaymentItemsTx(connection, payment.id, normalizedItems);
    return payment;
  });

  return {
    id: created.id,
    payment_ref: created.payment_ref,
    total,
    items: normalizedItems,
  };
};

export const fetchPayments = async (filters) => {
  return await getAllPayments(filters);
};

export const fetchPaymentById = async (id) => {
  const payment = await getPaymentById(id);
  if (!payment) {
    const err = new Error('Payment not found');
    err.statusCode = 404;
    throw err;
  }
  return payment;
};

export const modifyPayment = async (id, { items, category_id, amount, payment_date, payment_type, notes }) => {
  const existing = await getPaymentById(id);
  if (!existing) {
    const err = new Error('Payment not found');
    err.statusCode = 404;
    throw err;
  }

  if (existing.pending_payment_id) {
    const err = new Error('Payments used to clear dues cannot be edited');
    err.statusCode = 400;
    throw err;
  }

  const rawItems = Array.isArray(items) && items.length > 0
    ? items
    : [{ category_id, amount }];

  if (!payment_date) {
    const err = new Error('payment_date is required');
    err.statusCode = 400;
    throw err;
  }
  if (!['cash', 'qr'].includes(payment_type)) {
    const err = new Error('payment_type must be cash or qr');
    err.statusCode = 400;
    throw err;
  }

  const normalizedItems = rawItems.map((it) => ({
    category_id: Number(it.category_id),
    amount: Number(it.amount),
  }));

  for (const it of normalizedItems) {
    if (!it.category_id || Number.isNaN(it.category_id)) {
      const err = new Error('Each payment row requires a valid category_id');
      err.statusCode = 400;
      throw err;
    }
    if (!Number.isFinite(it.amount) || it.amount <= 0) {
      const err = new Error('Each payment row amount must be greater than zero');
      err.statusCode = 400;
      throw err;
    }
  }

  const annualCount = normalizedItems.filter((it) => it.category_id === ANNUAL_CATEGORY_ID).length;
  if (annualCount > 1) {
    const err = new Error('Annual Membership Fee can only be included once per payment.');
    err.statusCode = 400;
    throw err;
  }

  const uniqueCatIds = [...new Set(normalizedItems.map((it) => it.category_id))];
  const cats = await Promise.all(uniqueCatIds.map((cid) => getCategoryById(cid)));
  if (cats.some((c) => !c)) {
    const err = new Error('One or more payment categories were not found');
    err.statusCode = 404;
    throw err;
  }

  if (annualCount === 1) {
    const cycle = getFiscalCycle(payment_date);
    const dup = await query(
      `SELECT p.id
       FROM payments p
       LEFT JOIN payment_items pi ON pi.payment_id = p.id
       LEFT JOIN pending_payments pp ON pp.id = p.pending_payment_id
       WHERE p.member_id = ? AND p.id <> ?
         AND (pi.category_id = ? OR (pi.id IS NULL AND p.category_id = ?))
         AND (
           (p.pending_payment_id IS NULL AND p.payment_date BETWEEN ? AND ?)
           OR (p.pending_payment_id IS NOT NULL AND pp.due_date BETWEEN ? AND ?)
         )
       LIMIT 1`,
      [existing.member_id, id, ANNUAL_CATEGORY_ID, ANNUAL_CATEGORY_ID, cycle.startDate, cycle.endDate, cycle.startDate, cycle.endDate]
    );
    if (dup.length > 0) {
      const err = new Error(`Member already has an Annual Membership Fee payment for the ${cycle.label} cycle.`);
      err.statusCode = 409;
      throw err;
    }

    const openDue = await query(
      `SELECT id, title FROM pending_payments
       WHERE member_id = ? AND category_id = ? AND status = 'pending'
         AND due_date BETWEEN ? AND ?
       LIMIT 1`,
      [existing.member_id, ANNUAL_CATEGORY_ID, cycle.startDate, cycle.endDate]
    );
    if (openDue.length > 0) {
      const err = new Error(
        `Member has a pending due ("${openDue[0].title}") for the ${cycle.label} cycle. Clear that due instead.`
      );
      err.statusCode = 409;
      throw err;
    }
  }

  const total = Math.round(normalizedItems.reduce((sum, it) => sum + Number(it.amount), 0) * 100) / 100;
  return await withTransaction(async (connection) => {
    await updatePaymentTx(connection, id, {
      category_id: normalizedItems[0].category_id,
      amount: total,
      payment_date,
      payment_type,
      notes: notes?.trim() || null,
    });
    await replacePaymentItemsTx(connection, id, normalizedItems);
    return { id, amount: total, items: normalizedItems };
  });
};

export const modifyCategory = async (id, data) => {
  if (Number(id) === ANNUAL_CATEGORY_ID) {
    const err = new Error('Annual Membership Fee (ID 1) is system-locked and cannot be edited.');
    err.statusCode = 403;
    throw err;
  }
  if (!data.name || !data.name.trim()) {
    const err = new Error('Category name is required');
    err.statusCode = 400;
    throw err;
  }
  const existing = await getCategoryById(id);
  if (!existing) {
    const err = new Error('Category not found');
    err.statusCode = 404;
    throw err;
  }
  if (isFineCategory(existing)) {
    const err = new Error('Overdue is system-locked and cannot be edited.');
    err.statusCode = 403;
    throw err;
  }
  return await updateCategory(id, data);
};

export const removeCategory = async (id) => {
  if (Number(id) === ANNUAL_CATEGORY_ID) {
    const err = new Error('Annual Membership Fee (ID 1) is system-locked and cannot be deleted.');
    err.statusCode = 403;
    throw err;
  }
  const existing = await getCategoryById(id);
  if (!existing) {
    const err = new Error('Category not found');
    err.statusCode = 404;
    throw err;
  }
  if (isFineCategory(existing)) {
    const err = new Error('Overdue is system-locked and cannot be deleted.');
    err.statusCode = 403;
    throw err;
  }
  return await deactivateCategory(id);
};

export const fetchSummary = async () => {
  return await getPaymentSummary();
};

// Clears one or more dues for a member in a single atomic operation. Each
// due becomes its own `payments` row (using the due's own category/amount,
// never client-supplied — dues are full-settle only) and is marked paid.
// Serves both "clear this one due" (1 id) and "Collect All Due" (all ids).
export const collectDues = async ({ member_id, pending_payment_ids, collected_by, collected_by_type = 'member', payment_date, payment_type = 'cash', notes = null }) => {
  if (!member_id) {
    const err = new Error('member_id is required');
    err.statusCode = 400;
    throw err;
  }
  if (!Array.isArray(pending_payment_ids) || pending_payment_ids.length === 0) {
    const err = new Error('pending_payment_ids must be a non-empty array');
    err.statusCode = 400;
    throw err;
  }
  if (!payment_date || !collected_by) {
    const err = new Error('payment_date and collected_by are required');
    err.statusCode = 400;
    throw err;
  }
  if (!['cash', 'qr'].includes(payment_type)) {
    const err = new Error('payment_type must be cash or qr');
    err.statusCode = 400;
    throw err;
  }
  if (!['member', 'staff'].includes(collected_by_type)) {
    const err = new Error('collected_by_type must be member or staff');
    err.statusCode = 400;
    throw err;
  }

  const [member, collector] = await Promise.all([
    getMemberById(member_id),
    collected_by_type === 'staff' ? getStaffUserById(collected_by) : getMemberById(collected_by),
  ]);
  if (!member) {
    const err = new Error('Member not found');
    err.statusCode = 404;
    throw err;
  }
  if (!collector || (collected_by_type === 'staff' && !collector.is_active)) {
    const err = new Error(`Collector (collected_by) ${collected_by_type} not found or inactive`);
    err.statusCode = 404;
    throw err;
  }

  const dues = await Promise.all(pending_payment_ids.map((id) => getPendingPaymentById(id)));
  dues.forEach((due, i) => {
    if (!due) {
      const err = new Error(`Pending payment ${pending_payment_ids[i]} not found`);
      err.statusCode = 404;
      throw err;
    }
    if (Number(due.member_id) !== Number(member_id)) {
      const err = new Error(`Pending payment ${due.id} does not belong to this member`);
      err.statusCode = 400;
      throw err;
    }
    if (due.status !== 'pending') {
      const err = new Error(`Pending payment ${due.id} is already ${due.status}`);
      err.statusCode = 400;
      throw err;
    }
  });

  const payments = await withTransaction(async (connection) => {
    const created = [];
    for (const due of dues) {
      const payment = await insertPaymentTx(connection, {
        member_id,
        category_id: due.category_id,
        amount: due.amount,
        payment_date,
        collected_by,
        collected_by_type,
        payment_type,
        notes,
        pending_payment_id: due.id,
      });
      await insertPaymentItemsTx(connection, payment.id, [
        { category_id: due.category_id, amount: due.amount },
      ]);
      await markPendingPaymentPaidTx(connection, due.id);
      created.push({ id: payment.id, payment_ref: payment.payment_ref, amount: due.amount });
    }
    return created;
  });

  const total = payments.reduce((sum, p) => sum + Number(p.amount), 0);
  return { payments, total };
};
