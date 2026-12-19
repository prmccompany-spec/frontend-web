import {
  getPendingPaymentById,
  getPendingPaymentsByMember,
  getAllPendingPayments,
  createPendingPayment,
  createBulkPendingPayments,
  updatePendingPayment,
  deletePendingPayment,
  waivePendingPayment,
} from '../models/pendingPaymentModel.js';
import { query } from '../config/database.js';
import { getMemberById } from '../models/memberModel.js';
import { getCategoryById } from '../models/paymentModel.js';
import { ANNUAL_CATEGORY_ID, getFiscalCycle, isFineCategory } from '../utils/fiscalCycle.js';

const fail = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

export const addPendingPayment = async (data) => {
  if (!data.member_id) fail('member_id is required', 400);
  if (!data.category_id) fail('category_id is required', 400);
  if (!data.title) fail('title is required', 400);
  if (data.amount === undefined || data.amount === null || Number.isNaN(Number(data.amount)) || Number(data.amount) <= 0) {
    fail('amount must be a positive number', 400);
  }

  const member = await getMemberById(data.member_id);
  if (!member) fail('Member not found', 404);

  const category = await getCategoryById(data.category_id);
  if (!category) fail('Payment category not found', 404);

  const isAnnual = Number(data.category_id) === ANNUAL_CATEGORY_ID;
  const isFine = isFineCategory(category);

  if (isAnnual || isFine) {
    const cycle = getFiscalCycle(data.due_date);
    const paidRows = await query(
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
      [data.member_id, ANNUAL_CATEGORY_ID, ANNUAL_CATEGORY_ID, cycle.startDate, cycle.endDate, cycle.startDate, cycle.endDate]
    );
    if (paidRows.length > 0) {
      fail(
        isFine
          ? `Member has already paid Annual Membership Fee for the ${cycle.label} cycle. Overdue cannot be assigned.`
          : `Member has already paid Annual Membership Fee for the ${cycle.label} cycle.`,
        409
      );
    }

    const dueRows = await query(
      `SELECT id, status FROM pending_payments
       WHERE member_id = ? AND category_id = ?
         AND (due_date BETWEEN ? AND ? OR title = ?)
       LIMIT 1`,
      [data.member_id, Number(data.category_id), cycle.startDate, cycle.endDate, String(data.title).trim()]
    );
    if (dueRows.length > 0) {
      fail(
        isFine
          ? `Member already has an Overdue due (${dueRows[0].status}) for the ${cycle.label} cycle.`
          : `Member already has an Annual Membership Fee due (${dueRows[0].status}) for the ${cycle.label} cycle.`,
        409
      );
    }
  }

  return await createPendingPayment({
    member_id: data.member_id,
    category_id: data.category_id,
    title: data.title,
    amount: Number(data.amount),
    due_date: data.due_date || null,
    notes: data.notes || null,
  });
};

export const fetchPendingPaymentsForMember = async (memberId, status = null) => {
  return await getPendingPaymentsByMember(memberId, status);
};

export const fetchAllPendingPayments = async () => {
  return await getAllPendingPayments();
};

export const modifyPendingPayment = async (id, updates) => {
  const existing = await getPendingPaymentById(id);
  if (!existing) fail('Pending payment not found', 404);

  if (updates.amount !== undefined && (Number.isNaN(Number(updates.amount)) || Number(updates.amount) <= 0)) {
    fail('amount must be a positive number', 400);
  }
  if (updates.category_id !== undefined) {
    const category = await getCategoryById(updates.category_id);
    if (!category) fail('Payment category not found', 404);
  }

  const result = await updatePendingPayment(id, updates);
  if (!result) fail('No valid fields provided for update', 400);
  return result;
};

export const removePendingPayment = async (id) => {
  const existing = await getPendingPaymentById(id);
  if (!existing) fail('Pending payment not found', 404);
  if (existing.status === 'paid') fail('A paid due cannot be deleted', 400);
  if (existing.status === 'waived') fail('A waived due cannot be deleted', 400);
  return await deletePendingPayment(id);
};

const computeBulkDueEligibility = async ({ member_ids, category_id, title, due_date }) => {
  const rawIds = Array.isArray(member_ids) ? member_ids : [];
  const memberIds = [...new Set(rawIds.map(Number).filter((n) => Number.isInteger(n) && n > 0))];
  if (memberIds.length === 0) fail('member_ids must be a non-empty array of valid member IDs', 400);
  if (!category_id) fail('category_id is required', 400);
  if (!title || !String(title).trim()) fail('title is required', 400);

  const category = await getCategoryById(category_id);
  if (!category) fail('Payment category not found', 404);

  const placeholders = memberIds.map(() => '?').join(', ');
  const foundRows = await query(`SELECT id FROM members WHERE id IN (${placeholders})`, memberIds);
  if (foundRows.length !== memberIds.length) {
    fail('One or more selected members were not found', 404);
  }

  let eligibleIds = memberIds;
  let skippedPaid = 0;
  let skippedExistingDue = 0;
  let cycleLabel = null;
  const isAnnual = Number(category_id) === ANNUAL_CATEGORY_ID;
  const isFine = isFineCategory(category);

  if (isAnnual || isFine) {
    const cycle = getFiscalCycle(due_date);
    cycleLabel = cycle.label;

    const paidRows = await query(
      `SELECT DISTINCT p.member_id
       FROM payments p
       LEFT JOIN payment_items pi ON pi.payment_id = p.id
       LEFT JOIN pending_payments pp ON pp.id = p.pending_payment_id
       WHERE p.member_id IN (${placeholders})
         AND (pi.category_id = ? OR (pi.id IS NULL AND p.category_id = ?))
         AND (
           (p.pending_payment_id IS NULL AND p.payment_date BETWEEN ? AND ?)
           OR (p.pending_payment_id IS NOT NULL AND pp.due_date BETWEEN ? AND ?)
         )`,
      [...memberIds, ANNUAL_CATEGORY_ID, ANNUAL_CATEGORY_ID, cycle.startDate, cycle.endDate, cycle.startDate, cycle.endDate]
    );
    const paidSet = new Set(paidRows.map((r) => Number(r.member_id)));

    const dueRows = await query(
      `SELECT DISTINCT member_id FROM pending_payments
       WHERE member_id IN (${placeholders}) AND category_id = ?
         AND (due_date BETWEEN ? AND ? OR title = ?)`,
      [...memberIds, Number(category_id), cycle.startDate, cycle.endDate, String(title).trim()]
    );
    const dueSet = new Set(dueRows.map((r) => Number(r.member_id)));

    eligibleIds = memberIds.filter((id) => {
      if (paidSet.has(id)) {
        skippedPaid += 1;
        return false;
      }
      if (dueSet.has(id)) {
        skippedExistingDue += 1;
        return false;
      }
      return true;
    });
  }

  return {
    selectedCount: memberIds.length,
    eligibleIds,
    eligibleCount: eligibleIds.length,
    skippedPaid,
    skippedExistingDue,
    cycleLabel,
    isFineCategory: isFine,
  };
};

export const previewBulkPendingPayments = async (data) => {
  const { selectedCount, eligibleCount, skippedPaid, skippedExistingDue, cycleLabel, isFineCategory: isFine } =
    await computeBulkDueEligibility(data);
  return { selectedCount, eligibleCount, skippedPaid, skippedExistingDue, cycleLabel, isFineCategory: isFine };
};

export const addBulkPendingPayments = async (data) => {
  if (data.amount === undefined || data.amount === null || Number.isNaN(Number(data.amount)) || Number(data.amount) <= 0) {
    fail('amount must be a positive number', 400);
  }

  const { eligibleIds, skippedPaid, skippedExistingDue, cycleLabel, isFineCategory: isFine } =
    await computeBulkDueEligibility(data);

  if (eligibleIds.length === 0) {
    return {
      count: 0,
      amount: Number(data.amount),
      skippedPaid,
      skippedExistingDue,
      cycleLabel,
      isFineCategory: isFine,
    };
  }

  const count = await createBulkPendingPayments({
    member_ids: eligibleIds,
    category_id: Number(data.category_id),
    title: String(data.title).trim(),
    amount: Number(data.amount),
    due_date: data.due_date || null,
    notes: data.notes ? String(data.notes).trim() : null,
  });

  return {
    count,
    amount: Number(data.amount),
    skippedPaid,
    skippedExistingDue,
    cycleLabel,
    isFineCategory: isFine,
  };
};

export const waivePendingPaymentRecord = async (id, notes) => {
  const existing = await getPendingPaymentById(id);
  if (!existing) fail('Pending payment not found', 404);
  if (existing.status === 'paid') fail('A paid due cannot be waived', 400);
  if (existing.status === 'waived') fail('This due is already waived', 400);

  const trimmedNotes = typeof notes === 'string' ? notes.trim() : '';
  if (!trimmedNotes) fail('Waiver reason / notes is required', 400);

  await waivePendingPayment(id, trimmedNotes);
  return { id, status: 'waived', notes: trimmedNotes };
};
