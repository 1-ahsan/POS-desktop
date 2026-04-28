
let currentCurrencyCode = 'PKR';
let currentCurrencySymbol = 'Rs';
let currentCurrencyLocale = 'en-PK';

function formatCurrency(amount, currencyCode, currencyLocale) {
  const numAmount = parseFloat(amount) || 0;
  const code = currencyCode || currentCurrencyCode;
  const locale = currencyLocale || currentCurrencyLocale;
  
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(numAmount);
  } catch (error) {
    return `${currentCurrencySymbol} ${numAmount.toLocaleString()}`;
  }
}

function formatDate(date) {
  if (!date) return '';
  return new Date(date).toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

/**
 * Receipt Service for Thermal Printer
 * Generates receipt content formatted for thermal printers (58mm/80mm)
 */

function generateReceiptContent(receiptData) {
  const { 
    type = 'sale', 
    referenceNumber,
    date,
    customerName,
    customerPhone,
    supplierName,
    supplierPhone,
    items,
    subtotal,
    discount,
    discountAmount,
    tax,
    taxAmount,
    total, 
    totalAmount,
    paid, 
    paidAmount,
    due, 
    dueAmount,
    paymentMethod,
    notes,
    businessInfo = {
      name: 'Business Name',
      address: 'Business Address',
      phone: 'Phone Number',
      email: ''
    },
    currencyCode = 'PKR',
    currencySymbol = 'Rs',
    currencyLocale = 'en-PK'
  } = receiptData;


  currentCurrencyCode = currencyCode;
  currentCurrencySymbol = currencySymbol;
  currentCurrencyLocale = currencyLocale;


  const finalTotal = total || totalAmount || 0;
  const finalPaid = paid || paidAmount || 0;
  const finalDue = due || dueAmount || 0;
  const finalDiscount = discountAmount || discount || 0;
  const finalTax = taxAmount || tax || 0;

  const isSale = type === 'sale' || type === 'due' || type === 'saleReturn';
  const isPurchase = type === 'purchase' || type === 'purchaseDue' || type === 'purchaseReturn';
  const isReturn = type === 'saleReturn' || type === 'purchaseReturn';
  const isDue = type === 'due' || type === 'purchaseDue';
  
  const customerOrSupplier = customerName || supplierName || 'N/A';
  const phoneNumber = customerPhone || supplierPhone;

  let receiptTitle = 'RECEIPT';
  if (type === 'sale') receiptTitle = 'SALES RECEIPT';
  else if (type === 'purchase') receiptTitle = 'PURCHASE RECEIPT';
  else if (type === 'due') receiptTitle = 'SALE DUE RECEIPT';
  else if (type === 'purchaseDue') receiptTitle = 'PURCHASE DUE RECEIPT';
  else if (type === 'saleReturn') receiptTitle = 'SALE RETURN RECEIPT';
  else if (type === 'purchaseReturn') receiptTitle = 'PURCHASE RETURN RECEIPT';


  let receipt = '';
  
  // Header - Compact spacing
  receipt += centerText(businessInfo.name, 32) + '\n';
  receipt += centerText(businessInfo.address, 32) + '\n';
  receipt += centerText(`Tel: ${businessInfo.phone}`, 32) + '\n';
  if (businessInfo.email) {
    receipt += centerText(businessInfo.email, 32) + '\n';
  }
  receipt += repeatChar('=', 32) + '\n';
  
  // Transaction info - Reduced spacing
  receipt += centerText(receiptTitle, 32) + '\n';
  receipt += repeatChar('=', 32) + '\n';
  receipt += `Ref: ${referenceNumber}\n`;
  receipt += `Date: ${formatDate(date)}\n`;
  receipt += `${isSale ? 'Customer' : 'Supplier'}: ${customerOrSupplier}\n`;
  if (phoneNumber && phoneNumber !== 'N/A') {
    receipt += `Phone: ${phoneNumber}\n`;
  }
  if (isDue && receiptData.dueDate) {
    receipt += `Due Date: ${formatDate(receiptData.dueDate)}\n`;
  }
  if (isReturn && receiptData.reason) {
    receipt += `Reason: ${receiptData.reason}\n`;
  }
  
  // Items header - Single border line
  receipt += repeatChar('-', 32) + '\n';
  receipt += padEnd('Item', 16) + padStart('Qty', 6) + padStart('Amount', 10) + '\n';
  receipt += repeatChar('-', 32) + '\n';
  
  const itemsList = items || (receiptData.productName ? [{
    productName: receiptData.productName,
    quantity: receiptData.quantity,
    unitPrice: receiptData.unitPrice
  }] : []);
  
  itemsList.forEach(item => {
    const itemName = truncate(item.productName || item.name || 'Item', 16);
    const qty = (item.quantity || 0).toString();
    const itemTotal = formatCurrency(item.totalPrice || ((item.quantity || 0) * (item.unitPrice || 0)));
    
    receipt += padEnd(itemName, 16) + padStart(qty, 6) + padStart(itemTotal, 10) + '\n';
  });
  
  // Totals - Minimal borders
  receipt += repeatChar('-', 32) + '\n';
  receipt += padEnd('Subtotal:', 22) + padStart(formatCurrency(subtotal), 10) + '\n';
  
  if (finalDiscount > 0) {
    receipt += padEnd(`Discount:`, 22) + 
               padStart('-' + formatCurrency(finalDiscount), 10) + '\n';
  }
  
  if (finalTax > 0) {
    receipt += padEnd(`Tax:`, 22) + 
               padStart(formatCurrency(finalTax), 10) + '\n';
  }
  
  receipt += repeatChar('=', 32) + '\n';
  receipt += padEnd('TOTAL:', 22) + padStart(formatCurrency(finalTotal), 10) + '\n';
  
  // Payment info - No extra borders
  if (finalPaid > 0) {
    receipt += padEnd('Paid:', 22) + padStart(formatCurrency(finalPaid), 10) + '\n';
  }
  
  if (finalDue > 0) {
    receipt += padEnd('Due:', 22) + padStart(formatCurrency(finalDue), 10) + '\n';
  }
  
  if (paymentMethod) {
    receipt += `Payment: ${capitalize(paymentMethod)}\n`;
  }
  
  // Notes
  if (notes) {
    receipt += '\n';
    receipt += 'Notes:\n';
    receipt += wordWrap(notes, 32) + '\n';
  }
  
  // Footer - Compact spacing
  receipt += repeatChar('-', 32) + '\n';
  receipt += centerText('Thank You!', 32) + '\n';
  receipt += centerText('Please Visit Again', 32) + '\n';
  receipt += centerText(`${new Date().toLocaleString()}`, 32) + '\n';
  receipt += '\n\n';
  
  return receipt;
}

function generateHtmlReceipt(receiptData) {
  const { 
    type = 'sale', 
    referenceNumber,
    date,
    customerName,
    customerPhone,
    supplierName,
    supplierPhone,
    items,
    subtotal,
    discount,
    discountAmount,
    tax,
    taxAmount,
    total, 
    totalAmount,
    paid, 
    paidAmount,
    due, 
    dueAmount,
    notes,
    businessInfo = {
      name: 'Business Name',
      address: 'Business Address',
      phone: 'Phone Number',
      email: '',
      logo: ''
    },
    currencyCode = 'PKR',
    currencySymbol = 'Rs',
    currencyLocale = 'en-PK'
  } = receiptData;

  currentCurrencyCode = currencyCode;
  currentCurrencySymbol = currencySymbol;
  currentCurrencyLocale = currencyLocale;

  const finalTotal = total || totalAmount || 0;
  const finalPaid = paid || paidAmount || 0;
  const finalDue = due || dueAmount || 0;
  const finalDiscount = discountAmount || discount || 0;
  const finalTax = taxAmount || tax || 0;

  const isSale = type === 'sale' || type === 'due' || type === 'saleReturn';
  const isDue = type === 'due' || type === 'purchaseDue';
  const isReturn = type === 'saleReturn' || type === 'purchaseReturn';
  
  const customerOrSupplier = customerName || supplierName || 'N/A';
  const phoneNumber = customerPhone || supplierPhone;

  let receiptTitle = 'RECEIPT';
  if (type === 'sale') receiptTitle = 'SALES RECEIPT';
  else if (type === 'purchase') receiptTitle = 'PURCHASE RECEIPT';
  else if (type === 'due') receiptTitle = 'SALE DUE RECEIPT';
  else if (type === 'purchaseDue') receiptTitle = 'PURCHASE DUE RECEIPT';
  else if (type === 'saleReturn') receiptTitle = 'SALE RETURN RECEIPT';
  else if (type === 'purchaseReturn') receiptTitle = 'PURCHASE RETURN RECEIPT';

  const itemsList = items || (receiptData.productName ? [{
    productName: receiptData.productName,
    quantity: receiptData.quantity,
    unitPrice: receiptData.unitPrice
  }] : []);

  // Optimized Thermal Receipt - Minimal spacing, no unnecessary borders, centered content
  let html = `
    <div style="font-family: 'Courier New', monospace; font-size: 12px; line-height: 1.2; width: 100%; max-width: 300px; margin: 0 auto; padding: 8px;">
      
      <div style="text-align: center; margin-bottom: 6px;">
        <div style="font-weight: bold; font-size: 14px; margin-bottom: 2px;">${businessInfo.name}</div>
        <div style="margin-bottom: 1px;">${businessInfo.address}</div>
        <div style="margin-bottom: 1px;">Tel: ${businessInfo.phone}</div>
        ${businessInfo.email ? `<div>${businessInfo.email}</div>` : ''}
      </div>
      
      <div style="border-top: 1px solid #000; margin: 6px 0 4px 0;"></div>
      <div style="text-align: center; font-weight: bold; margin: 4px 0;">${receiptTitle}</div>
      <div style="border-top: 1px solid #000; margin: 4px 0 6px 0;"></div>
      
      <div style="margin-bottom: 6px; line-height: 1.1;">
        <div>Ref: ${referenceNumber}</div>
        <div>Date: ${formatDate(date)}</div>
        <div>${isSale ? 'Customer' : 'Supplier'}: ${customerOrSupplier}</div>
        ${phoneNumber && phoneNumber !== 'N/A' ? `<div>Phone: ${phoneNumber}</div>` : ''}
        ${isDue && receiptData.dueDate ? `<div>Due Date: ${formatDate(receiptData.dueDate)}</div>` : ''}
        ${isReturn && receiptData.reason ? `<div>Reason: ${receiptData.reason}</div>` : ''}
      </div>
      
      <div style="display: flex; font-weight: bold; margin: 4px 0 2px 0; padding: 2px 0; border-top: 1px dashed #000; border-bottom: 1px dashed #000;">
        <span style="flex: 2;">Item</span>
        <span style="flex: 1; text-align: right;">Qty</span>
        <span style="flex: 1; text-align: right;">Amount</span>
      </div>
      
      ${itemsList.map(item => `
        <div style="display: flex; margin: 1px 0;">
          <span style="flex: 2;">${item.productName || item.name || 'Item'}</span>
          <span style="flex: 1; text-align: right;">${item.quantity || 0}</span>
          <span style="flex: 1; text-align: right;">${formatCurrency(item.totalPrice || ((item.quantity || 0) * (item.unitPrice || 0)))}</span>
        </div>
      `).join('')}
      
      <div style="margin: 4px 0;">
        <div style="display: flex; justify-content: space-between; margin: 2px 0;">
          <span>Subtotal:</span>
          <span>${formatCurrency(subtotal || 0)}</span>
        </div>
        ${finalDiscount > 0 ? `
          <div style="display: flex; justify-content: space-between; margin: 2px 0;">
            <span>Discount:</span>
            <span>-${formatCurrency(finalDiscount)}</span>
          </div>
        ` : ''}
        ${finalTax > 0 ? `
          <div style="display: flex; justify-content: space-between; margin: 2px 0;">
            <span>Tax:</span>
            <span>${formatCurrency(finalTax)}</span>
          </div>
        ` : ''}
      </div>
      
      <div style="display: flex; justify-content: space-between; font-weight: bold; font-size: 14px; margin: 4px 0; padding: 3px 0; border-top: 1px solid #000;">
        <span>TOTAL:</span>
        <span>${formatCurrency(finalTotal)}</span>
      </div>
      
      ${finalPaid > 0 ? `
        <div style="display: flex; justify-content: space-between; margin: 2px 0;">
          <span>Paid:</span>
          <span>${formatCurrency(finalPaid)}</span>
        </div>
      ` : ''}
      ${finalDue > 0 ? `
        <div style="display: flex; justify-content: space-between; font-weight: bold; margin: 2px 0;">
          <span>Due:</span>
          <span>${formatCurrency(finalDue)}</span>
        </div>
      ` : ''}
      
      ${notes ? `
        <div style="margin-top: 6px; border-top: 1px dashed #000; padding-top: 4px;">
          <div>Notes: ${notes}</div>
        </div>
      ` : ''}
      
      <div style="text-align: center; margin-top: 8px; border-top: 1px dashed #000; padding-top: 6px;">
        <div style="font-weight: bold; margin-bottom: 2px;">Thank You!</div>
        <div style="margin-bottom: 4px;">Please Visit Again</div>
        <div style="font-size: 10px; color: #666;">${new Date().toLocaleString()}</div>
      </div>
    </div>
  `;

  return html;
}

function printReceipt(receiptData) {
  return new Promise((resolve, reject) => {
    try {
      const textContent = generateReceiptContent(receiptData);
      const htmlContent = generateHtmlReceipt(receiptData);
      
      resolve({
        success: true,
        content: textContent,
        htmlContent: htmlContent,
        message: 'Receipt generated successfully'
      });
      
    } catch (error) {
      reject({
        success: false,
        error: error.message
      });
    }
  });
}


function centerText(text, width) {
  if (text.length >= width) return text.substring(0, width);
  const padding = Math.floor((width - text.length) / 2);
  return ' '.repeat(padding) + text;
}

function padEnd(text, width) {
  if (text.length >= width) return text.substring(0, width);
  return text + ' '.repeat(width - text.length);
}

function padStart(text, width) {
  if (text.length >= width) return text.substring(0, width);
  return ' '.repeat(width - text.length) + text;
}

function repeatChar(char, count) {
  return char.repeat(count);
}

function truncate(text, maxLength) {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength - 3) + '...';
}

function wordWrap(text, width) {
  const words = text.split(' ');
  let lines = [];
  let currentLine = '';
  
  words.forEach(word => {
    if ((currentLine + word).length <= width) {
      currentLine += (currentLine ? ' ' : '') + word;
    } else {
      if (currentLine) lines.push(currentLine);
      currentLine = word;
    }
  });
  
  if (currentLine) lines.push(currentLine);
  return lines.join('\n');
}

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1).replace(/_/g, ' ');
}

module.exports = {
  printReceipt,
  generateReceiptContent
};
