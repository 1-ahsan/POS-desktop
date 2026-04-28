import { v4 as uuidv4 } from 'uuid';

export function generateUUID() {
  return uuidv4();
}

export function generateReferenceNumber(prefix) {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  return `${prefix}-${timestamp}-${random}`;
}

export function generateCustomerRef(count) {
  return `CUST-${String(count + 1).padStart(5, '0')}`;
}

export function generateSupplierRef(count) {
  return `SUPP-${String(count + 1).padStart(5, '0')}`;
}

export function generateProductRef(count) {
  return `PROD-${String(count + 1).padStart(5, '0')}`;
}

export function generateSKU(categoryPrefix, count) {
  return `${categoryPrefix}-${String(count + 1).padStart(4, '0')}`;
}

export function generateSaleRef(count) {
  return `SALE-${String(count + 1).padStart(6, '0')}`;
}

export function generatePurchaseRef(count) {
  return `PURCH-${String(count + 1).padStart(6, '0')}`;
}

export function generateDueRef(type, count) {
  const prefix = type === 'Sale' ? 'SDUE' : 'PDUE';
  return `${prefix}-${String(count + 1).padStart(6, '0')}`;
}

export function generatePaymentRef(count) {
  return `PAY-${String(count + 1).padStart(6, '0')}`;
}

export function generateReturnRef(type, count) {
  const prefix = type === 'Sale' ? 'SRET' : 'PRET';
  return `${prefix}-${String(count + 1).padStart(6, '0')}`;
}

export function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

export function truncate(str, maxLength = 50) {
  if (!str) return '';
  return str.length > maxLength ? str.substring(0, maxLength) + '...' : str;
}
