import React, { useState, useEffect } from 'react';
import { Plus, Search, Trash2, RotateCcw } from 'lucide-react';
import Button from '../common/Button';
import Input from '../common/Input';
import Select from '../common/Select';
import Card from '../common/Card';
import Table from '../common/Table';
import Modal from '../common/Modal';
import ReceiptModal from '../common/ReceiptModal';
import Loading from '../common/Loading';
import { formatCurrency, formatDate } from '../../utils/formatters';

export default function PurchaseReturnsPage() {
  const [returns, setReturns] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const [purchaseItems, setPurchaseItems] = useState([]);
  const [formData, setFormData] = useState({
    purchaseId: '',
    supplierId: '',
    returnDate: new Date().toISOString().split('T')[0],
    productId: '',
    quantity: '',
    unitPrice: '',
    reason: ''
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [returnsData, purchasesData, suppliersData, productsData] = await Promise.all([
        window.electronAPI.purchaseReturnsGetAll(),
        window.electronAPI.purchasesGetAll(),
        window.electronAPI.suppliersGetAll(),
        window.electronAPI.productsGetAll()
      ]);
      setReturns(returnsData);
      setPurchases(purchasesData);
      setSuppliers(suppliersData);
      setProducts(productsData);
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setSelectedPurchase(null);
    setPurchaseItems([]);
    setFormData({
      purchaseId: '',
      supplierId: '',
      returnDate: new Date().toISOString().split('T')[0],
      productId: '',
      quantity: '',
      unitPrice: '',
      reason: ''
    });
    setErrors({});
    setShowModal(true);
  };

  const handlePurchaseChange = async (purchaseId) => {
    const purchase = purchases.find(p => p.id === purchaseId);
    if (purchase) {
      try {
        const purchaseWithItems = await window.electronAPI.purchasesGetWithItems(purchaseId);
        setSelectedPurchase(purchaseWithItems);
        setPurchaseItems(purchaseWithItems.items);
        setFormData({
          ...formData,
          purchaseId,
          supplierId: purchase.supplierId,
          productId: '',
          quantity: '',
          unitPrice: ''
        });
      } catch (error) {
        alert('Failed to load purchase details');
      }
    }
  };

  const handleProductChange = (productId) => {
    const item = purchaseItems.find(i => i.productId === productId);
    if (item) {
      setFormData({
        ...formData,
        productId,
        unitPrice: item.unitPrice
      });
    }
  };

  const handleDelete = async (returnItem) => {
    if (!confirm(`Delete return "${returnItem.referenceNumber}"? This will restore stock.`)) return;
    
    try {
      await window.electronAPI.purchaseReturnsDelete(returnItem.id);
      loadData();
    } catch (error) {
      alert('Failed to delete return');
    }
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.purchaseId) newErrors.purchase = 'Purchase is required';
    if (!formData.productId) newErrors.product = 'Product is required';
    if (!formData.quantity || formData.quantity <= 0) newErrors.quantity = 'Valid quantity is required';
    
    const item = purchaseItems.find(i => i.productId === formData.productId);
    if (item && parseFloat(formData.quantity) > item.quantity) {
      newErrors.quantity = `Cannot return more than purchased quantity (${item.quantity})`;
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [receiptContent, setReceiptContent] = useState('');
  const [receiptHtmlContent, setReceiptHtmlContent] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (actionType) => {
    if (!validateForm()) return;

    setSaving(true);
    try {
      // Format data to match backend schema
      const returnData = {
        purchaseId: formData.purchaseId,
        returnDate: formData.returnDate,
        returnReason: formData.reason || 'No reason provided',
        notes: formData.notes || null,
        items: [
          {
            productId: formData.productId,
            quantity: parseFloat(formData.quantity),
            unitPrice: parseFloat(formData.unitPrice),
            discount: 0,
            tax: 0
          }
        ]
      };

      const result = await window.electronAPI.purchaseReturnsCreate(returnData);
      
      setShowModal(false);
      loadData();
      
      if (actionType === 'createAndPrint') {
        await handlePrintReceipt(result);
      } else {
        alert('Return created successfully!');
      }
    } catch (error) {
      alert('Failed to create return: ' + error.message);
    } finally {
      setSaving(false);
    }
  };

  const handlePrintReceipt = async (returnData) => {
    try {
      const receiptData = {
        type: 'purchaseReturn',
        referenceNumber: returnData.referenceNumber,
        purchaseReference: selectedPurchase.referenceNumber,
        date: formData.returnDate,
        supplierName: selectedPurchase.supplierName,
        supplierPhone: selectedPurchase.supplierPhone,
        productName: products.find(p => p.id === formData.productId)?.name,
        quantity: formData.quantity,
        unitPrice: formData.unitPrice,
        total: parseFloat(formData.quantity) * parseFloat(formData.unitPrice),
        reason: formData.reason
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

  const filteredReturns = Array.isArray(returns) ? returns.filter(r =>
    r.referenceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
    r.supplierName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    r.purchaseReference?.toLowerCase().includes(searchTerm.toLowerCase())
  ) : [];

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-semibold">Purchase Returns</h1>
        <Button onClick={handleAdd}>
          <Plus className="w-4 h-4 mr-2" />
          New Return
        </Button>
      </div>

      <Card className="mb-6">
        <Input
          type="text"
          placeholder="Search by reference, purchase, or supplier..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          icon={Search}
        />
      </Card>

      <Card>
        <Table
          headers={['Reference', 'Date', 'Purchase', 'Supplier', 'Items', 'Reason', 'Amount', 'Actions']}
          data={filteredReturns}
          renderRow={(returnItem) => {
            const items = returnItem.items ? JSON.parse(returnItem.items) : [];
            const itemCount = items.length;
            const firstItem = items[0];
            const firstProduct = firstItem ? products.find(p => p.id === firstItem.productId) : null;
            
            return (
              <>
                <td className="px-4 py-3 text-sm font-mono text-gray-600 dark:text-gray-400">
                  {returnItem.referenceNumber}
                </td>
                <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                  {formatDate(returnItem.returnDate)}
                </td>
                <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                  {returnItem.purchaseReference}
                </td>
                <td className="px-4 py-3 text-sm font-medium">
                  {returnItem.supplierName}
                </td>
                <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                  {itemCount === 1 
                    ? `${firstProduct?.name || 'Unknown'} (${firstItem.quantity})`
                    : `${itemCount} items`
                  }
                </td>
                <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                  {returnItem.returnReason}
                </td>
                <td className="px-4 py-3 text-sm text-[#3a3a3c] dark:text-white font-medium">
                  {formatCurrency(returnItem.totalReturnAmount)}
                </td>
                <td className="px-4 py-3 text-sm">
                  <button
                    onClick={() => handleDelete(returnItem)}
                    className="p-1 hover:bg-gray-100 dark:hover:bg-[#27272a] text-[#636366] dark:text-[#a1a1aa] rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </>
            );
          }}
          emptyMessage="No returns found"
        />
      </Card>

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title="New Purchase Return"
        size="lg"
      >
        <form onSubmit={(e) => { e.preventDefault(); }} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Purchase *
              </label>
              <Select
                value={formData.purchaseId}
                onChange={(e) => handlePurchaseChange(e.target.value)}
                options={[
                  { value: '', label: 'Select purchase' },
                  ...Array.isArray(purchases) ? purchases.map(purchase => ({
                    value: purchase.id,
                    label: `${purchase.referenceNumber} - ${purchase.supplierName} (${formatDate(purchase.purchaseDate)})`
                  })) : []
                ]}
                error={errors.purchase}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Return Date *
              </label>
              <Input
                type="date"
                value={formData.returnDate}
                onChange={(e) => setFormData({ ...formData, returnDate: e.target.value })}
              />
            </div>
          </div>

          {selectedPurchase && (
            <>
              <div className="p-4 bg-[#f0f0f1] dark:bg-[#27272a] rounded-lg border border-gray-200 dark:border-[#d4d4d6] dark:border-[#3f3f46]">
                <h4 className="text-sm font-semibold text-[#48484a] dark:text-[#48484a] dark:text-[#fafafa] mb-2">Purchase Information</h4>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-[#636366] dark:text-[#a1a1aa]">Supplier:</span>
                    <span className="ml-2 font-medium text-[#3a3a3c] dark:text-gray-100">{selectedPurchase.supplierName}</span>
                  </div>
                  <div>
                    <span className="text-[#636366] dark:text-[#a1a1aa]">Date:</span>
                    <span className="ml-2 font-medium text-[#3a3a3c] dark:text-gray-100">{formatDate(selectedPurchase.purchaseDate)}</span>
                  </div>
                  <div>
                    <span className="text-[#636366] dark:text-[#a1a1aa]">Total:</span>
                    <span className="ml-2 font-medium text-[#3a3a3c] dark:text-gray-100">{formatCurrency(selectedPurchase.totalAmount)}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Product *
                  </label>
                  <Select
                    value={formData.productId}
                    onChange={(e) => handleProductChange(e.target.value)}
                    options={[
                      { value: '', label: 'Select product' },
                      ...Array.isArray(purchaseItems) ? purchaseItems.map(item => ({
                        value: item.productId,
                        label: `${item.productName} (Purchased: ${item.quantity} ${item.productUnit})`
                      })) : []
                    ]}
                    error={errors.product}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Quantity *
                  </label>
                  <Input
                    type="number"
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                    error={errors.quantity}
                    min="1"
                    integerOnly={true}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Unit Price
                </label>
                <Input
                  type="number"
                  value={formData.unitPrice}
                  disabled
                  integerOnly={true}
                  className="bg-gray-50 dark:bg-gray-700"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Reason
                </label>
                <textarea
                  rows="3"
                  value={formData.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-[#3a3a3c] dark:text-gray-100"
                  placeholder="Reason for return (optional)"
                />
              </div>

              {formData.quantity && formData.unitPrice && (
                <div className="p-4 bg-gray-50 dark:bg-gray-700 rounded-lg border border-gray-200 dark:border-gray-600">
                  <div className="flex justify-between text-lg font-bold text-[#3a3a3c] dark:text-gray-100">
                    <span>Return Amount:</span>
                    <span>{formatCurrency(formData.quantity * formData.unitPrice)}</span>
                  </div>
                </div>
              )}
            </>
          )}

          <div className="flex justify-end gap-3">
            <Button type="button" variant="secondary" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button 
              type="button" 
              onClick={() => handleSubmit('create')} 
              disabled={!selectedPurchase || saving}
            >
              {saving ? 'Creating...' : 'Create'}
            </Button>
            <Button 
              type="button" 
              onClick={() => handleSubmit('createAndPrint')} 
              disabled={!selectedPurchase || saving}
            >
              {saving ? 'Creating...' : 'Create & Print'}
            </Button>
          </div>
        </form>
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
