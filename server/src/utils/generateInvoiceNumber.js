import crypto from 'crypto';

const formatDatePart = (date = new Date()) => {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  return `${yyyy}${mm}${dd}`;
};

export const generateInvoiceNumber = (prefix = 'SD') => {
  const cleanPrefix = String(prefix || 'SD')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '') || 'SD';
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${cleanPrefix}-INV-${formatDatePart()}-${randomPart}`;
};

export const generatePaymentNumber = () => {
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `PAY-${formatDatePart()}-${randomPart}`;
};
