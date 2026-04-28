export function calculateLineTotal(quantity, unitPrice, discount, discountType, tax, taxType) {
  const baseAmount = quantity * unitPrice;
  
  let discountAmount = 0;
  if (discountType === 'percentage') {
    discountAmount = baseAmount * (discount / 100);
  } else {
    discountAmount = discount;
  }
  
  const amountAfterDiscount = baseAmount - discountAmount;
  
  let taxAmount = 0;
  if (taxType === 'percentage') {
    taxAmount = amountAfterDiscount * (tax / 100);
  } else {
    taxAmount = tax;
  }
  
  return Number((amountAfterDiscount + taxAmount).toFixed(2));
}

export function calculateTransactionTotals(items) {
  let subtotal = 0;
  let totalDiscount = 0;
  let totalTax = 0;

  items.forEach(item => {
    const baseAmount = item.quantity * item.unitPrice;
    subtotal += baseAmount;

    if (item.discountType === 'percentage') {
      totalDiscount += baseAmount * (item.discount / 100);
    } else {
      totalDiscount += item.discount || 0;
    }

    const amountAfterDiscount = baseAmount - (item.discountType === 'percentage' ? baseAmount * (item.discount / 100) : item.discount || 0);
    
    if (item.taxType === 'percentage') {
      totalTax += amountAfterDiscount * (item.tax / 100);
    } else {
      totalTax += item.tax || 0;
    }
  });

  const totalAmount = subtotal - totalDiscount + totalTax;

  return {
    subtotal: Number(subtotal.toFixed(2)),
    discountAmount: Number(totalDiscount.toFixed(2)),
    taxAmount: Number(totalTax.toFixed(2)),
    totalAmount: Number(totalAmount.toFixed(2))
  };
}

export function calculateRemainingAmount(totalAmount, paidAmount) {
  return Number((totalAmount - paidAmount).toFixed(2));
}

export function calculateProfit(salePrice, purchasePrice, quantity = 1) {
  return Number(((salePrice - purchasePrice) * quantity).toFixed(2));
}

export function calculateProfitMargin(salePrice, purchasePrice) {
  if (purchasePrice === 0) return 0;
  return Number((((salePrice - purchasePrice) / purchasePrice) * 100).toFixed(2));
}
