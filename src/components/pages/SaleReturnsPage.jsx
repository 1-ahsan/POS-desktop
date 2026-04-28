import React, { useState, useEffect } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import Button from '../common/Button';
import Input from '../common/Input';
import Select from '../common/Select';
import Card from '../common/Card';
import Table from '../common/Table';
import Modal from '../common/Modal';
import ReceiptModal from '../common/ReceiptModal';
import Loading from '../common/Loading';
import { formatCurrency, formatDate } from '../../utils/formatters';

export default function SaleReturnsPage() {
  const [returns, setReturns] = useState([]);
  const [sales, setSales] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [selectedSale, setSelectedSale] = useState(null);
  const [saleItems, setSaleItems] = useState([]);
  const [formData, setFormData] = useState({
    saleId: '',
    customerId: '',
    returnDate: new Date().toISOString().split('T')[0],
    productId: '',
    quantity: '',
    unitPrice: '',
    reason: ''
  });
  const [errors, setErrors] = useState({});
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [receiptContent, setReceiptContent] = useState('');
  const [receiptHtmlContent, setReceiptHtmlContent] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      
      // Load smaller datasets first
      const [customersData, productsData] = await Promise.all([
        window.electronAPI.customersGetAll(),
        window.electronAPI.productsGetAll()
      ]);
      setCustomers(customersData);
      setProducts(productsData);
      
      // Load larger datasets separately
      const [returnsData, salesData] = await Promise.all([
        window.electronAPI.saleReturnsGetAll(),
        window.electronAPI.salesGetAll()
      ]);
      setReturns(Array.isArray(returnsData) ? returnsData : []);
      setSales(Array.isArray(salesData) ? salesData : []);
      
    } catch (error) {
      console.error('Failed to load data:', error);
      setReturns([]);
      setSales([]);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setSelectedSale(null);
    setSaleItems([]);
    setFormData({
      saleId: '',
      customerId: '',
      returnDate: new Date().toISOString().split('T')[0],
      productId: '',
      quantity: '',
      unitPrice: '',
      reason: ''
    });
    setErrors({});
    setShowModal(true);
  };

  const handleSaleChange = async (saleId) => {
    const sale = sales.find(s => s.id === saleId);
    if (sale) {
      try {
        const saleWithItems = await window.electronAPI.salesGetWithItems(saleId);
        setSelectedSale(saleWithItems);
        setSaleItems(saleWithItems.items);
        setFormData({
          ...formData,
          saleId,
          customerId: sale.customerId,
          productId: '',
          quantity: '',
          unitPrice: ''
        });
      } catch (error) {
        alert('Failed to load sale details');
      }
    }
  };

  const handleProductChange = (productId) => {
    const item = saleItems.find(i => i.productId === productId);
    if (item) {
      setFormData({
        ...formData,
        productId,
        unitPrice: item.unitPrice
      });
    }
  };

  const handleDelete = async (returnItem) => {
    if (!confirm(`Delete return "${returnItem.referenceNumber}"? This will deduct stock.`)) return;
    
    try {
      await window.electronAPI.saleReturnsDelete(returnItem.id);
      loadData();
    } catch (error) {
      alert('Failed to delete return: ' + error.message);
    }
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.saleId) newErrors.sale = 'Sale is required';
    if (!formData.productId) newErrors.product = 'Product is required';
    if (!formData.quantity || formData.quantity <= 0) newErrors.quantity = 'Valid quantity is required';
    
    const item = saleItems.find(i => i.productId === formData.productId);
    if (item && parseFloat(formData.quantity) > item.quantity) {
      newErrors.quantity = `Cannot return more than sold quantity (${item.quantity})`;
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (actionType) => {
    if (!validateForm()) return;

    setSaving(true);
    try {
      // Format data to match backend schema
      const returnData = {
        saleId: formData.saleId,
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

      const result = await window.electronAPI.saleReturnsCreate(returnData);
      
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
      const product = products.find(p => p.id === formData.productId);
      const receiptData = {
        type: 'saleReturn',
        referenceNumber: returnData.referenceNumber,
        saleReference: selectedSale.referenceNumber,
        date: formData.returnDate,
        customerName: selectedSale.customerName,
        customerPhone: selectedSale.customerPhone,
        items: [{
          productName: product?.name || 'Unknown',
          quantity: formData.quantity,
          unitPrice: formData.unitPrice,
          total: parseFloat(formData.quantity) * parseFloat(formData.unitPrice)
        }],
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
    r.referenceNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    r.customerName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    r.saleReference?.toLowerCase().includes(searchTerm.toLowerCase())
  ) : [];

  const saleOptions = Array.isArray(sales) ? sales.map(sale => ({
    value: sale.id,
    label: `${sale.referenceNumber} - ${sale.customerName} (${formatDate(sale.saleDate)})`
  })) : [];

  const saleItemOptions = Array.isArray(saleItems) ? saleItems.map(item => ({
    value: item.productId,
    label: `${item.productName} (Sold: ${item.quantity} ${item.productUnit})`
  })) : [];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-[#2c2c2e]">Sale Returns</h1>
          <p className="text-gray-600 mt-1">Process returned items from sales</p>
        </div>
        <Button onClick={handleAdd} icon={Plus}>
          New Return
        </Button>
      </div>

      <Card>
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <Input
              type="text"
              placeholder="Search returns..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        <Table
          columns={[
            { key: 'referenceNumber', label: 'Reference' },
            { key: 'returnDate', label: 'Date' },
            { key: 'saleReference', label: 'Sale' },
            { key: 'customerName', label: 'Customer' },
            { key: 'items', label: 'Items' },
            { key: 'returnReason', label: 'Reason' },
            { key: 'totalReturnAmount', label: 'Amount' },
            { key: 'refundStatus', label: 'Status' },
            { key: 'actions', label: 'Actions' }
          ]}
          data={filteredReturns}
          renderCell={(returnItem, column) => {
            switch (column) {
              case 'returnDate':
                return formatDate(returnItem.returnDate);
              case 'items':
                const items = returnItem.items ? JSON.parse(returnItem.items) : [];
                const itemCount = items.length;
                const firstItem = items[0];
                const firstProduct = firstItem ? products.find(p => p.id === firstItem.productId) : null;
                return itemCount === 1 
                  ? `${firstProduct?.name || 'Unknown'} (${firstItem.quantity})`
                  : `${itemCount} items`;
              case 'totalReturnAmount':
                return formatCurrency(returnItem.totalReturnAmount || 0);
              case 'refundStatus':
                const badges = {
                  'Refunded': 'bg-gray-100 text-gray-800 dark:bg-[#27272a] dark:text-[#a1a1aa]',
                  'Pending': 'bg-gray-100 text-gray-800 dark:bg-[#27272a] dark:text-[#a1a1aa]'
                };
                return (
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${badges[returnItem.refundStatus] || 'bg-gray-100 text-[#3a3a3c]'}`}>
                    {returnItem.refundStatus}
                  </span>
                );
              case 'actions':
                return (
                  <button
                    onClick={() => handleDelete(returnItem)}
                    className="p-1 hover:bg-gray-100 dark:hover:bg-[#27272a] text-[#636366] dark:text-[#a1a1aa] rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                );
              default:
                return returnItem[column];
            }
          }}
        />
      </Card>

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title="New Sale Return"
        size="lg"
      >
        <form onSubmit={(e) => { e.preventDefault(); }} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Sale *
              </label>
              <Select
                value={formData.saleId}
                onChange={(e) => handleSaleChange(e.target.value)}
                options={[{ value: '', label: 'Select sale' }, ...saleOptions]}
                error={errors.sale}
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

          {selectedSale && (
            <>
              <div className="p-4 bg-[#f0f0f1] dark:bg-[#27272a] rounded-lg border border-gray-200 dark:border-[#d4d4d6] dark:border-[#3f3f46]">
                <h4 className="text-sm font-semibold text-[#48484a] dark:text-[#48484a] dark:text-[#fafafa] mb-2">Sale Information</h4>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-[#636366] dark:text-[#a1a1aa]">Customer:</span>
                    <span className="ml-2 font-medium text-[#3a3a3c] dark:text-gray-100">{selectedSale.customerName}</span>
                  </div>
                  <div>
                    <span className="text-[#636366] dark:text-[#a1a1aa]">Date:</span>
                    <span className="ml-2 font-medium text-[#3a3a3c] dark:text-gray-100">{formatDate(selectedSale.saleDate)}</span>
                  </div>
                  <div>
                    <span className="text-[#636366] dark:text-[#a1a1aa]">Total:</span>
                    <span className="ml-2 font-medium text-[#3a3a3c] dark:text-gray-100">{formatCurrency(selectedSale.totalAmount)}</span>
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
                    options={[{ value: '', label: 'Select product' }, ...saleItemOptions]}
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
              disabled={!selectedSale || saving}
            >
              {saving ? 'Creating...' : 'Create'}
            </Button>
            <Button 
              type="button" 
              onClick={() => handleSubmit('createAndPrint')} 
              disabled={!selectedSale || saving}
            >
              {saving ? 'Creating...' : 'Create & Print'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Receipt Modal */}
      <ReceiptModal
        isOpen={showReceiptModal}
        onClose={() => setShowReceiptModal(false)}
        content={receiptContent}
        htmlContent={receiptHtmlContent}
      />
    </div>
  );
}
