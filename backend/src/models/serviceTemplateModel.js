import { query } from '../config/database.js';

export const getAllTemplates = async () => {
  return await query(
    'SELECT id, name, slug, description, html_template, fields_schema, is_active FROM service_templates WHERE is_active = 1 ORDER BY id ASC'
  );
};

export const getTemplateById = async (id) => {
  const rows = await query(
    'SELECT * FROM service_templates WHERE id = ? AND is_active = 1',
    [id]
  );
  return rows[0] || null;
};
