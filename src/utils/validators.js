export function validateEmail(email) {
  if (!email) return true;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

export function validatePhone(phone) {
  if (!phone) return true;
  const phoneRegex = /^[+]?[0-9]{10,15}$/;
  return phoneRegex.test(phone.replace(/[\s-()]/g, ''));
}

export function validateRequired(value) {
  return value !== null && value !== undefined && value !== '';
}

export function validateNumber(value, min = null, max = null) {
  const num = Number(value);
  if (isNaN(num)) return false;
  if (min !== null && num < min) return false;
  if (max !== null && num > max) return false;
  return true;
}

export function validatePositiveNumber(value) {
  return validateNumber(value, 0.01);
}

export function validateInteger(value) {
  return Number.isInteger(Number(value));
}
