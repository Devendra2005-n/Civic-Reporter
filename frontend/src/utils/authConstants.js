export const ADMIN_EMAILS = ['admin@civicreporter.com'];

export const isAdminEmail = (email) =>
  ADMIN_EMAILS.includes(String(email || '').trim().toLowerCase());
