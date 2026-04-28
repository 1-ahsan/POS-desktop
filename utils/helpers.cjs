const { v4: uuidv4 } = require('uuid');

function generateUUID() {
  return uuidv4();
}

function generateReferenceNumber(prefix) {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  return `${prefix}-${timestamp}-${random}`;
}

function generateCustomerRef(count) {
  return `CUST-${String(count + 1).padStart(5, '0')}`;
}

function generateSupplierRef(count) {
  return `SUPP-${String(count + 1).padStart(5, '0')}`;
}

function generateProductRef(count) {
  return `PROD-${String(count + 1).padStart(5, '0')}`;
}

function generateSKU(categoryPrefix, count) {
  return `${categoryPrefix}-${String(count + 1).padStart(4, '0')}`;
}

function generateSaleRef(count) {
  return `SALE-${String(count + 1).padStart(6, '0')}`;
}

function generatePurchaseRef(count) {
  return `PURCH-${String(count + 1).padStart(6, '0')}`;
}

function generateDueRef(type, count) {
  const prefix = type === 'Sale' ? 'SDUE' : 'PDUE';
  return `${prefix}-${String(count + 1).padStart(6, '0')}`;
}

function generatePaymentRef(count) {
  return `PAY-${String(count + 1).padStart(6, '0')}`;
}

function generateReturnRef(type, count) {
  const prefix = type === 'Sale' ? 'SRET' : 'PRET';
  return `${prefix}-${String(count + 1).padStart(6, '0')}`;
}

function debounce(func, wait) {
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

function truncate(str, maxLength = 50) {
  if (!str) return '';
  return str.length > maxLength ? str.substring(0, maxLength) + '...' : str;
}

module.exports = {
  generateUUID,
  generateReferenceNumber,
  generateCustomerRef,
  generateSupplierRef,
  generateProductRef,
  generateSKU,
  generateSaleRef,
  generatePurchaseRef,
  generateDueRef,
  generatePaymentRef,
  generateReturnRef,
  debounce,
  truncate
};
