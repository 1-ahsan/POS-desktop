import { getCurrencyByCode } from './currencies';

// Get currency settings from localStorage or use default
function getCurrencySettings() {
  try {
    const settings = localStorage.getItem('appSettings');
    if (settings) {
      const parsed = JSON.parse(settings);
      return {
        code: parsed.currencyCode || 'INR',
        locale: parsed.currencyLocale || 'en-IN'
      };
    }
  } catch (e) {
    console.error('Error reading currency settings:', e);
  }
  return { code: 'INR', locale: 'en-IN' };
}

export function formatCurrency(amount) {
  const { code, locale } = getCurrencySettings();
  
  try {
    // Format with 2 decimal places for calculations
    const formatted = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
    
    // Remove .00 from display if amount is whole number
    if (amount % 1 === 0) {
      return formatted.replace(/[.,]00$/, '');
    }
    return formatted;
  } catch (e) {
    // Fallback if locale/currency combination is invalid
    const currency = getCurrencyByCode(code);
    const formatted = `${currency.symbol}${amount.toFixed(2)}`;
    if (amount % 1 === 0) {
      return formatted.replace(/[.,]00$/, '');
    }
    return formatted;
  }
}

export function formatDate(date) {
  if (!date) return '';
  return new Date(date).toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

export function formatDateTime(date) {
  if (!date) return '';
  return new Date(date).toLocaleString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function formatNumber(number) {
  return new Intl.NumberFormat('en-IN').format(number);
}

export function formatPercentage(value) {
  return `${value.toFixed(2)}%`;
}
