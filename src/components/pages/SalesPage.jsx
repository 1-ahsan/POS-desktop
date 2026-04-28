import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Calendar, Printer, Trash2, ScanBarcode, CheckCircle, XCircle, AlertTriangle } from 'lucide-react';
import Button from '../common/Button';
import Input from '../common/Input';
import Select from '../common/Select';
import Card from '../common/Card';
import Modal from '../common/Modal';
import ReceiptModal from '../common/ReceiptModal';
import { formatCurrency } from '../../utils/formatters';
import { useApp } from '../../contexts/AppContext';
import { dataCache } from '../../utils/dataCache';

export default function SalesPage() {
  const { walkInCustomer, settings } = useApp();
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [isWalkIn, setIsWalkIn] = useState(true);
  const [showDueDateModal, setShowDueDateModal] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [receiptContent, setReceiptContent] = useState('');
  const [receiptHtmlContent, setReceiptHtmlContent] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [scanToast, setScanToast] = useState(null);
  const lastKeyTime = useRef(0);
  const scanBuffer = useRef('');
  const toastTimeout = useRef(null);
  
  const scannerEnabled = settings?.scannerEnabled === 1 || settings?.scannerEnabled === true;

  const showToast = useCallback((type, title, subtitle = '') => {
    if (toastTimeout.current) clearTimeout(toastTimeout.current);
    setScanToast({ type, title, subtitle });
    toastTimeout.current = setTimeout(() => setScanToast(null), 2000);
  }, []);
  
  const [formData, setFormData] = useState({
    customerId: '',
    items: [],
    discount: 0,
    discountType: 'amount',
    tax: 0,
    taxType: 'percentage',
    notes: ''
  });
  const [newItem, setNewItem] = useState({
    productId: '',
    quantity: ''
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (walkInCustomer && isWalkIn) {
      setFormData(prev => ({ ...prev, customerId: walkInCustomer.id }));
    }
  }, [walkInCustomer, isWalkIn]);

  const loadData = async () => {
    try {
      const [customersData, productsData] = await Promise.all([
        window.electronAPI.customersGetAll(),
        window.electronAPI.productsGetAll()
      ]);
      
      setCustomers(Array.isArray(customersData) ? customersData : []);
      setProducts(Array.isArray(productsData) ? productsData : []);
      
      if (walkInCustomer) {
        setFormData(prev => ({ ...prev, customerId: walkInCustomer.id }));
      }
    } catch (error) {
      console.error('Failed to load data:', error);
    }
  };

  const handleCustomerTypeChange = (walkIn) => {
    setIsWalkIn(walkIn);
    if (walkIn) {
      setFormData({ ...formData, customerId: walkInCustomer?.id || '' });
    } else {
      setFormData({ ...formData, customerId: '' });
    }
  };

  const processBarcode = useCallback((barcode) => {
    const cleanBarcode = barcode.trim().toUpperCase();
    if (!cleanBarcode || cleanBarcode.length < 2) return;
    if (cleanBarcode.length > 50) return;
    
    const product = products.find(p => p.sku?.toUpperCase() === cleanBarcode);
    
    if (!product) {
      showToast('error', 'Product not found', cleanBarcode);
      return;
    }
    
    const sellingPrice = product.salePrice || product.sellingPrice;
    if (!sellingPrice || sellingPrice <= 0) {
      showToast('error', 'No price set', product.name);
      return;
    }
    
    setFormData(prev => {
      const existingItemIndex = prev.items.findIndex(item => item.productId === product.id);
      
      if (existingItemIndex >= 0) {
        const currentQty = prev.items[existingItemIndex].quantity;
        if (product.stock <= currentQty) {
          showToast('warning', 'Insufficient stock', `${product.name} (${product.stock} left)`);
          return prev;
        }
        const updatedItems = [...prev.items];
        updatedItems[existingItemIndex].quantity = currentQty + 1;
        showToast('success', product.name, `Qty: ${currentQty + 1}`);
        return { ...prev, items: updatedItems };
      } else {
        if (product.stock < 1) {
          showToast('warning', 'Out of stock', product.name);
          return prev;
        }
        showToast('success', product.name, 'Added');
        return {
          ...prev,
          items: [...prev.items, {
            productId: product.id,
            productName: product.name,
            quantity: 1,
            unitPrice: parseFloat(sellingPrice),
            stock: product.stock
          }]
        };
      }
    });
  }, [products, showToast]);

  useEffect(() => {
    if (!scannerEnabled) return;
    
    let scanTimeout = null;
    
    const handleKeyDown = (e) => {
      const activeElement = document.activeElement;
      const isInputFocused = activeElement && (
        activeElement.tagName === 'INPUT' || 
        activeElement.tagName === 'TEXTAREA' || 
        activeElement.tagName === 'SELECT'
      );
      
      if (isInputFocused) return;
      
      const now = Date.now();
      const timeDiff = now - lastKeyTime.current;
      lastKeyTime.current = now;
      
      if (timeDiff > 100) {
        scanBuffer.current = '';
      }
      
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        if (scanTimeout) clearTimeout(scanTimeout);
        if (scanBuffer.current.length >= 3) {
          processBarcode(scanBuffer.current);
        }
        scanBuffer.current = '';
        return;
      }
      
      if (/^[a-zA-Z0-9\-_]$/.test(e.key)) {
        scanBuffer.current += e.key;
        
        if (scanTimeout) clearTimeout(scanTimeout);
        scanTimeout = setTimeout(() => {
          scanBuffer.current = '';
        }, 200);
      }
    };
    
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      if (scanTimeout) clearTimeout(scanTimeout);
    };
  }, [scannerEnabled, processBarcode]);

  const addItem = () => {
    if (!newItem.productId || !newItem.quantity || newItem.quantity <= 0) {
      alert('Please select product and enter valid quantity');
      return;
    }

    const product = products.find(p => p.id === newItem.productId);
    if (!product) {
      alert('Product not found');
      return;
    }

    const sellingPrice = product.salePrice || product.sellingPrice;
    if (!sellingPrice || sellingPrice <= 0) {
      alert('Product does not have a valid selling price. Please update the product first.');
      return;
    }

    if (product.stock < newItem.quantity) {
      alert(`Insufficient stock. Available: ${product.stock}`);
      return;
    }

    const existingItemIndex = formData.items.findIndex(item => item.productId === newItem.productId);
    
    if (existingItemIndex >= 0) {
      const updatedItems = [...formData.items];
      updatedItems[existingItemIndex].quantity = parseFloat(updatedItems[existingItemIndex].quantity) + parseFloat(newItem.quantity);
      setFormData({ ...formData, items: updatedItems });
    } else {
      setFormData({
        ...formData,
        items: [...formData.items, {
          productId: newItem.productId,
          productName: product.name,
          quantity: parseFloat(newItem.quantity),
          unitPrice: parseFloat(sellingPrice),
          stock: product.stock
        }]
      });
    }

    setNewItem({ productId: '', quantity: '' });
  };

  const removeItem = (index) => {
    const updatedItems = formData.items.filter((_, i) => i !== index);
    setFormData({ ...formData, items: updatedItems });
  };

  const calculateTotals = () => {
    const subtotal = formData.items.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);
    const discountAmount = formData.discountType === 'percentage' 
      ? (subtotal * formData.discount / 100)
      : formData.discount;
    const amountAfterDiscount = subtotal - discountAmount;
    const taxAmount = formData.taxType === 'percentage' 
      ? (amountAfterDiscount * formData.tax / 100)
      : formData.tax;
    const total = amountAfterDiscount + taxAmount;

    return { subtotal, discountAmount, taxAmount, total };
  };

  const validateForm = () => {
    const newErrors = {};
    
    if (!formData.customerId) {
      newErrors.customerId = 'Customer is required';
    }
    if (formData.items.length === 0) {
      newErrors.items = 'At least one item is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async (actionType) => {
    if (!validateForm()) return;

    if (actionType === 'due' && isWalkIn) {
      alert('Walk-In customers cannot have dues');
      return;
    }

    if (actionType === 'due') {
      setShowDueDateModal(true);
      return;
    }

    await processSale(actionType);
  };

  const processSale = async (actionType, selectedDueDate = null) => {
    setSaving(true);
    try {
      const saleData = {
        ...formData,
        actionType,
        dueDate: selectedDueDate
      };

      const savedSale = await window.electronAPI.salesCreate(saleData);
      
      dataCache.invalidateAll();
      
      setFormData({
        customerId: isWalkIn ? walkInCustomer?.id || '' : '',
        items: [],
        discount: 0,
        discountType: 'amount',
        tax: 0,
        taxType: 'percentage',
        notes: ''
      });
      setNewItem({ productId: '', quantity: '' });
      setShowDueDateModal(false);
      
      alert('Sale saved successfully!');

      if (actionType === 'saveAndPrint' || actionType === 'due') {
        const saleWithItems = await window.electronAPI.salesGetWithItems(savedSale.id);
        await handlePrintReceipt(saleWithItems, actionType === 'due');
      }
      
      loadData();
    } catch (error) {
      alert('Failed to save sale: ' + error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDueDateSubmit = () => {
    if (!dueDate) {
      alert('Please select due date');
      return;
    }
    processSale('due', dueDate);
  };

  const handlePrintReceipt = async (sale, isDue = false) => {
    try {
      const receiptData = {
        type: isDue ? 'due' : 'sale',
        referenceNumber: sale.referenceNumber,
        date: sale.saleDate,
        dueDate: isDue ? dueDate : null,
        customerName: sale.customerName,
        customerPhone: sale.customerPhone,
        items: sale.items,
        subtotal: sale.subtotal,
        discount: sale.discountAmount,
        tax: sale.taxAmount,
        total: sale.totalAmount,
        paid: sale.paidAmount,
        due: sale.dueAmount
      };

      const result = await window.electronAPI.printReceipt(receiptData);
      
      if (result.success) {
        setReceiptContent(result.content);
        setReceiptHtmlContent(result.htmlContent || '');
        setShowReceiptModal(true);
      }
    } catch (error) {
      alert('Failed to print receipt: ' + error.message);
    }
  };

  const customerOptions = customers.filter(c => c.type !== 'WalkIn').map(customer => ({
    value: customer.id,
    label: `${customer.name} (${customer.phone || 'N/A'})`
  }));

  const productOptions = products.map(product => ({
    value: product.id,
    label: `${product.name} - ${formatCurrency(product.salePrice || product.sellingPrice || 0)} (Stock: ${product.stock})`
  }));

  const totals = calculateTotals();

  return (
    <div className="max-w-6xl mx-auto space-y-6 relative">
      {scanToast && (
        <div className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2 rounded-lg shadow-lg transition-all ${
          scanToast.type === 'success' ? 'bg-emerald-500' :
          scanToast.type === 'warning' ? 'bg-amber-500' : 'bg-red-500'
        } text-white`}>
          {scanToast.type === 'success' && <CheckCircle className="w-5 h-5" />}
          {scanToast.type === 'warning' && <AlertTriangle className="w-5 h-5" />}
          {scanToast.type === 'error' && <XCircle className="w-5 h-5" />}
          <span className="font-medium">{scanToast.title}</span>
          {scanToast.subtitle && <span className="opacity-80">• {scanToast.subtitle}</span>}
        </div>
      )}
      
      <div>
        <h1 className="text-2xl font-bold text-[#3a3a3c] dark:text-white">New Sale</h1>
        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Create a new sale transaction</p>
      </div>

      <Card>
        <div className="space-y-6">
          <div className="flex gap-3">
            <Button
              variant={isWalkIn ? 'primary' : 'secondary'}
              onClick={() => handleCustomerTypeChange(true)}
              className="flex-1"
            >
              Walk-In
            </Button>
            <Button
              variant={!isWalkIn ? 'primary' : 'secondary'}
              onClick={() => handleCustomerTypeChange(false)}
              className="flex-1"
            >
              Customer
            </Button>
          </div>

          {!isWalkIn && (
            <Select
              label="Customer"
              value={formData.customerId}
              onChange={(e) => setFormData({ ...formData, customerId: e.target.value })}
              options={[{ value: '', label: 'Select Customer' }, ...customerOptions]}
              error={errors.customerId}
              required
            />
          )}

          <div className="border-t border-[#e8e8ea] dark:border-[#1f1f23] pt-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-[#fafafa]">Add Items</h3>
              {scannerEnabled && (
                <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-full">
                  <ScanBarcode className="w-4 h-4 text-emerald-600 dark:text-emerald-400 animate-pulse" />
                  <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300">Scanner Ready</span>
                </div>
              )}
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <div className="md:col-span-2">
                <Select
                  label="Product"
                  value={newItem.productId}
                  onChange={(e) => setNewItem({ ...newItem, productId: e.target.value })}
                  options={[{ value: '', label: 'Select Product' }, ...productOptions]}
                />
              </div>
              <div className="flex gap-2">
                <Input
                  type="number"
                  label="Quantity"
                  value={newItem.quantity}
                  onChange={(e) => setNewItem({ ...newItem, quantity: e.target.value })}
                  min="1"
                  integerOnly={true}
                  className="flex-1"
                />
                <div className="flex items-end">
                  <Button onClick={addItem}>Add</Button>
                </div>
              </div>
            </div>

            {formData.items.length > 0 && (
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead className="bg-[#f7f7f8] dark:bg-[#18181b]">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 dark:text-gray-300">Product</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-700 dark:text-gray-300">Qty</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-700 dark:text-gray-300">Price</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-700 dark:text-gray-300">Total</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-700 dark:text-gray-300">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1f1f23]">
                    {formData.items.map((item, index) => (
                      <tr key={index}>
                        <td className="px-4 py-3 text-sm">{item.productName}</td>
                        <td className="px-4 py-3 text-sm text-right">{item.quantity}</td>
                        <td className="px-4 py-3 text-sm text-right">{formatCurrency(item.unitPrice)}</td>
                        <td className="px-4 py-3 text-sm text-right">{formatCurrency(item.quantity * item.unitPrice)}</td>
                        <td className="px-4 py-3 text-right">
                          <Button variant="danger" size="sm" onClick={() => removeItem(index)}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {errors.items && <p className="text-[#636366] dark:text-[#a1a1aa] text-sm mt-2">{errors.items}</p>}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-[#e8e8ea] dark:border-[#1f1f23] pt-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Discount
              </label>
              <div className="flex gap-2">
                <Input
                  type="number"
                  value={formData.discount}
                  onChange={(e) => setFormData({ ...formData, discount: parseInt(e.target.value) || 0 })}
                  min="0"
                  integerOnly={true}
                  className="flex-1"
                />
                <Select
                  value={formData.discountType}
                  onChange={(e) => setFormData({ ...formData, discountType: e.target.value })}
                  options={[
                    { value: 'amount', label: 'Amount' },
                    { value: 'percentage', label: '%' }
                  ]}
                  className="w-32"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Tax
              </label>
              <div className="flex gap-2">
                <Input
                  type="number"
                  value={formData.tax}
                  onChange={(e) => setFormData({ ...formData, tax: parseInt(e.target.value) || 0 })}
                  min="0"
                  integerOnly={true}
                  className="flex-1"
                />
                <Select
                  value={formData.taxType}
                  onChange={(e) => setFormData({ ...formData, taxType: e.target.value })}
                  options={[
                    { value: 'percentage', label: '%' },
                    { value: 'amount', label: 'Amount' }
                  ]}
                  className="w-32"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-[#e8e8ea] dark:border-[#1f1f23] pt-6 space-y-2">
            <div className="flex justify-between text-sm">
              <span>Subtotal:</span>
              <span className="font-semibold">{formatCurrency(totals.subtotal)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Discount:</span>
              <span className="font-semibold text-[#636366] dark:text-[#a1a1aa]">-{formatCurrency(totals.discountAmount)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Tax:</span>
              <span className="font-semibold">+{formatCurrency(totals.taxAmount)}</span>
            </div>
            <div className="flex justify-between text-lg font-bold border-t border-[#e8e8ea] dark:border-[#1f1f23] pt-2">
              <span>Total:</span>
              <span>{formatCurrency(totals.total)}</span>
            </div>
          </div>

          <Input
            label="Notes"
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            placeholder="Optional notes"
          />

          <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-[#e8e8ea] dark:border-[#1f1f23]">
            {!isWalkIn && (
              <Button
                onClick={() => handleSave('due')}
                variant="secondary"
                icon={Calendar}
                disabled={saving}
                className="flex-1"
              >
                Due
              </Button>
            )}
            <Button
              onClick={() => handleSave('save')}
              disabled={saving}
              className="flex-1"
            >
              Save
            </Button>
            <Button
              onClick={() => handleSave('saveAndPrint')}
              icon={Printer}
              disabled={saving}
              className="flex-1"
            >
              Save & Print
            </Button>
          </div>
        </div>
      </Card>

      <Modal
        isOpen={showDueDateModal}
        onClose={() => setShowDueDateModal(false)}
        title="Select Due Date"
      >
        <div className="space-y-4">
          <Input
            type="date"
            label="Due Date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            min={new Date().toISOString().split('T')[0]}
            required
          />
          <div className="flex gap-3">
            <Button onClick={() => setShowDueDateModal(false)} variant="secondary" className="flex-1">
              Cancel
            </Button>
            <Button onClick={handleDueDateSubmit} disabled={saving} className="flex-1">
              Create Due
            </Button>
          </div>
        </div>
      </Modal>

      {showReceiptModal && (
        <ReceiptModal
          isOpen={showReceiptModal}
          onClose={() => setShowReceiptModal(false)}
          content={receiptContent}
          htmlContent={receiptHtmlContent}
        />
      )}
    </div>
  );
}
