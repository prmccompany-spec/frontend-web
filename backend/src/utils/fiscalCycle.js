export const ANNUAL_CATEGORY_ID = 1;
export const OVERDUE_CATEGORY_NAME = 'Overdue';

export function isFineCategory(category) {
  return Boolean(
    category && String(category.name || '').trim().toLowerCase() === OVERDUE_CATEGORY_NAME.toLowerCase()
  );
}

/**
 * Derive the Apr 1 – Mar 31 annual membership fiscal cycle for a given date.
 * @param {string|Date|null|undefined} dateInput - YYYY-MM-DD string or Date; defaults to today.
 */
export function getFiscalCycle(dateInput) {
  let year;
  let month;

  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
    const parts = dateInput.trim().split('-').map(Number);
    year = parts[0];
    month = parts[1];
  } else {
    const dt = dateInput ? new Date(dateInput) : new Date();
    const valid = Number.isNaN(dt.getTime()) ? new Date() : dt;
    year = valid.getFullYear();
    month = valid.getMonth() + 1;
  }

  const startYear = month >= 4 ? year : year - 1;
  const endYear = startYear + 1;

  return {
    startYear,
    endYear,
    startDate: `${startYear}-04-01`,
    endDate: `${endYear}-03-31`,
    label: `${startYear}–${endYear}`,
  };
}
