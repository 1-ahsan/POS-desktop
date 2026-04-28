import React, { useState, useEffect } from 'react';
import { Calendar, Printer, Trash2 } from 'lucide-react';
import Button from '../common/Button';
import Input from '../common/Input';
import Select from '../common/Select';
import Card from '../common/Card';
import Modal from '../common/Modal';
import ReceiptModal from '../common/ReceiptModal';
import { formatCurrency } from '../../utils/formatters';
import { dataCache } from '../../utils/dataCache';

export default function PurchasesPage() {
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [showDueDateModal, setShowDueDateModal] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [receiptContent, setReceiptContent] = useState('');
  const [receiptHtmlContent, setReceiptHtmlContent] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [formData, setFormData] = useState({
    supplierId: '',
    items: [],
    discount: 0,
    discountType: 'amount',
    tax: 0,
    taxType: 'percentage',
    notes: ''
  });
  const [newItem, setNewItem] = useState({
    productId: '',
    quantity: '',
    unitPrice: ''
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [suppliersData, productsData] = await Promise.all([
        window.electronAPI.suppliersGetAll(),
        window.electronAPI.productsGetAll()
      ]);
      setSuppliers(Array.isArray(suppliersData) ? suppliersData : []);
      setProducts(Array.isArray(productsData) ? productsData : []);
    } catch (error) {
      console.error('Failed to load data:', error);
    }
  };

  const addItem = () => {
    if (!newItem.productId || !newItem.quantity || newItem.quantity <= 0 || !newItem.unitPrice || newItem.unitPrice <= 0) {
      alert('Please select product and enter valid quantity and price');
      return;
    }

    const product = products.find(p => p.id === newItem.productId);
    if (!product) {
      alert('Product not found');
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
          unitPrice: parseFloat(newItem.unitPrice)
        }]
      });
    }

    setNewItem({ productId: '', quantity: '', unitPrice: '' });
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
    
    if (!formData.supplierId) {
      newErrors.supplierId = 'Supplier is required';
    }
    if (formData.items.length === 0) {
      newErrors.items = 'At least one item is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async (actionType) => {
    if (!validateForm()) return;

    if (actionType === 'due') {
      setShowDueDateModal(true);
      return;
    }

    await processPurchase(actionType);
  };

  const processPurchase = async (actionType, selectedDueDate = null) => {
    setSaving(true);
    try {
      const purchaseData = {
        ...formData,
        actionType,
        dueDate: selectedDueDate
      };

      const savedPurchase = await window.electronAPI.purchasesCreate(purchaseData);
      
      dataCache.invalidateAll();
      
      setFormData({
        supplierId: '',
        items: [],
        discount: 0,
        discountType: 'amount',
        tax: 0,
        taxType: 'percentage',
        notes: ''
      });
      setNewItem({ productId: '', quantity: '', unitPrice: '' });
      setShowDueDateModal(false);
      
      alert('Purchase saved successfully!');

      if (actionType === 'saveAndPrint' || actionType === 'due') {
        const purchaseWithItems = await window.electronAPI.purchasesGetWithItems(savedPurchase.id);
        await handlePrintReceipt(purchaseWithItems, actionType === 'due');
      }
      
      loadData();
    } catch (error) {
      alert('Failed to save purchase: ' + error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDueDateSubmit = () => {
    if (!dueDate) {
      alert('Please select due date');
      return;
    }
    processPurchase('due', dueDate);
  };

  const handlePrintReceipt = async (purchase, isDue = false) => {
    try {
      const receiptData = {
        type: isDue ? 'purchaseDue' : 'purchase',
        referenceNumber: purchase.referenceNumber,
        date: purchase.purchaseDate,
        dueDate: isDue ? dueDate : null,
        supplierName: purchase.supplierName,
        supplierPhone: purchase.supplierPhone,
        items: purchase.items,
        subtotal: purchase.subtotal,
        discount: purchase.discountAmount,
        tax: purchase.taxAmount,
        total: purchase.totalAmount,
        paid: purchase.paidAmount,
        due: purchase.dueAmount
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

  const supplierOptions = suppliers.map(supplier => ({
    value: supplier.id,
    label: `${supplier.name} (${supplier.phone || 'N/A'})`
  }));

  const productOptions = products.map(product => ({
    value: product.id,
    label: `${product.name} - ${product.sku}`
  }));

  const totals = calculateTotals();

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#3a3a3c] dark:text-white">New Purchase</h1>
        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Create a new purchase transaction</p>
      </div>

      <Card>
        <div className="space-y-6">
          <Select
            label="Supplier"
            value={formData.supplierId}
            onChange={(e) => setFormData({ ...formData, supplierId: e.target.value })}
            options={[{ value: '', label: 'Select Supplier' }, ...supplierOptions]}
            error={errors.supplierId}
            required
          />

          <div className="border-t border-transparent dark:border-[#e8e8ea] dark:border-[#1f1f23] pt-6">
            <h3 className="font-semibold mb-4 text-[#48484a] dark:text-[#fafafa]">Add Items</h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
              <div className="md:col-span-2">
                <Select
                  label="Product"
                  value={newItem.productId}
                  onChange={(e) => setNewItem({ ...newItem, productId: e.target.value })}
                  options={[{ value: '', label: 'Select Product' }, ...productOptions]}
                />
              </div>
              <Input
                type="number"
                label="Quantity"
                value={newItem.quantity}
                onChange={(e) => setNewItem({ ...newItem, quantity: e.target.value })}
                min="1"
                integerOnly={true}
              />
              <div className="flex gap-2">
                <Input
                  type="number"
                  label="Unit Price"
                  value={newItem.unitPrice}
                  onChange={(e) => setNewItem({ ...newItem, unitPrice: e.target.value })}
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
                  <tbody className="divide-y divide-transparent dark:divide-[#1f1f23]">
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-transparent dark:border-[#e8e8ea] dark:border-[#1f1f23] pt-6">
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

          <div className="border-t border-transparent dark:border-[#e8e8ea] dark:border-[#1f1f23] pt-6 space-y-2">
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
            <div className="flex justify-between text-lg font-bold border-t border-transparent dark:border-[#e8e8ea] dark:border-[#1f1f23] pt-2">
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

          <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-transparent dark:border-[#e8e8ea] dark:border-[#1f1f23]">
            <Button
              onClick={() => handleSave('due')}
              variant="secondary"
              icon={Calendar}
              disabled={saving}
              className="flex-1"
            >
              Due
            </Button>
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
