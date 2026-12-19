import {
  getAllRentalProducts,
  getRentalProductById,
  createRentalProduct,
  updateRentalProduct,
  deactivateRentalProduct,
} from '../models/rentalProductModel.js';

const fail = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

// day_rate, month_rate, and year_rate are all optional; when provided they must be positive.
const validateRates = ({ day_rate, month_rate, year_rate }) => {
  if (day_rate !== undefined && day_rate !== null && day_rate !== '' && Number(day_rate) <= 0) {
    fail('day_rate must be a positive number', 400);
  }
  if (month_rate !== undefined && month_rate !== null && month_rate !== '' && Number(month_rate) <= 0) {
    fail('month_rate must be a positive number', 400);
  }
  if (year_rate !== undefined && year_rate !== null && year_rate !== '' && Number(year_rate) <= 0) {
    fail('year_rate must be a positive number', 400);
  }
};

export const fetchRentalProducts = async ({ activeOnly = false } = {}) => {
  return await getAllRentalProducts({ activeOnly });
};

export const fetchRentalProductDetail = async (id) => {
  const product = await getRentalProductById(id);
  if (!product) fail('Rental product not found', 404);
  return product;
};

const round2 = (n) => Math.round(Number(n) * 100) / 100;

const parseQuantity = (val, fallback) => {
  if (val === undefined || val === null || val === '') return fallback;
  const num = Number(val);
  if (Number.isNaN(num) || num <= 0) fail('Total quantity must be greater than 0', 400);
  return round2(num);
};

export const addRentalProduct = async (data) => {
  if (!data.name || !data.name.trim()) fail('Product name is required', 400);
  validateRates(data);

  const totalQuantity = parseQuantity(data.total_quantity, 1);

  return await createRentalProduct({
    name: data.name.trim(),
    description: data.description || null,
    total_quantity: totalQuantity,
    day_rate: data.day_rate ? Number(data.day_rate) : null,
    month_rate: data.month_rate ? Number(data.month_rate) : null,
    year_rate: data.year_rate ? Number(data.year_rate) : null,
  });
};

export const modifyRentalProduct = async (id, data) => {
  const existing = await getRentalProductById(id);
  if (!existing) fail('Rental product not found', 404);
  if (!data.name || !data.name.trim()) fail('Product name is required', 400);
  validateRates(data);

  const totalQuantity = parseQuantity(data.total_quantity, round2(existing.total_quantity || 1));

  return await updateRentalProduct(id, {
    name: data.name.trim(),
    description: data.description || null,
    total_quantity: totalQuantity,
    day_rate: data.day_rate ? Number(data.day_rate) : null,
    month_rate: data.month_rate ? Number(data.month_rate) : null,
    year_rate: data.year_rate ? Number(data.year_rate) : null,
  });
};

export const removeRentalProduct = async (id) => {
  const existing = await getRentalProductById(id);
  if (!existing) fail('Rental product not found', 404);
  return await deactivateRentalProduct(id);
};
