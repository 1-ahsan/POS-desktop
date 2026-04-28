export const PAYMENT_STATUS = {
  PAID: 'Paid',
  DUE: 'Due',
  PARTIALLY_PAID: 'PartiallyPaid'
};

export const CUSTOMER_TYPE = {
  CUSTOMER: 'Customer',
  WALKIN: 'WalkIn'
};

export const PAYMENT_METHODS = [
  { value: 'Cash', label: 'Cash' },
  { value: 'Bank Transfer', label: 'Bank Transfer' },
  { value: 'Check', label: 'Check' },
  { value: 'Card', label: 'Card' },
  { value: 'UPI', label: 'UPI' },
  { value: 'Other', label: 'Other' }
];

export const RETURN_REASONS = [
  { value: 'Defective', label: 'Defective' },
  { value: 'Wrong Item', label: 'Wrong Item' },
  { value: 'Changed Mind', label: 'Changed Mind' },
  { value: 'Damaged', label: 'Damaged' },
  { value: 'Other', label: 'Other' }
];

export const REFUND_STATUS = {
  PENDING: 'Pending',
  REFUNDED: 'Refunded',
  CREDITED: 'Credited'
};

export const USER_ROLES = {
  ADMIN: 'admin',
  USER: 'user'
};

export const DATE_FORMAT = 'yyyy-MM-dd';
export const DATETIME_FORMAT = 'yyyy-MM-dd HH:mm:ss';

export const PAGINATION = {
  DEFAULT_PAGE_SIZE: 25,
  PAGE_SIZE_OPTIONS: [25, 50, 100]
};
