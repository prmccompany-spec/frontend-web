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

export const addBulkPendingPayments = async (data) => {
  const rawIds = Array.isArray(data.member_ids) ? data.member_ids : [];
  const memberIds = [...new Set(rawIds.map(Number).filter((n) => Number.isInteger(n) && n > 0))];
  if (memberIds.length === 0) fail('member_ids must be a non-empty array of valid member IDs', 400);
  if (!data.category_id) fail('category_id is required', 400);
  if (!data.title || !String(data.title).trim()) fail('title is required', 400);
  if (data.amount === undefined || data.amount === null || Number.isNaN(Number(data.amount)) || Number(data.amount) <= 0) {
    fail('amount must be a positive number', 400);
  }

  const category = await getCategoryById(data.category_id);
  if (!category) fail('Payment category not found', 404);

  const placeholders = memberIds.map(() => '?').join(', ');
  const foundRows = await query(`SELECT id FROM members WHERE id IN (${placeholders})`, memberIds);
  if (foundRows.length !== memberIds.length) {
    fail('One or more selected members were not found', 404);
  }

  const count = await createBulkPendingPayments({
    member_ids: memberIds,
    category_id: Number(data.category_id),
    title: String(data.title).trim(),
    amount: Number(data.amount),
    due_date: data.due_date || null,
    notes: data.notes ? String(data.notes).trim() : null,
  });

  return { count, amount: Number(data.amount) };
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
