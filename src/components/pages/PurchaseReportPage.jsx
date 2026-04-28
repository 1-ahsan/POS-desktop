import React, { useState, useEffect } from 'react';
import { Download, Filter, DollarSign, Eye } from 'lucide-react';
import Button from '../common/Button';
import Input from '../common/Input';
import Select from '../common/Select';
import Card from '../common/Card';
import Modal from '../common/Modal';
import { formatCurrency, formatDate } from '../../utils/formatters';

export default function PurchaseReportPage() {
  const [purchases, setPurchases] = useState([]);
  const [returns, setReturns] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [filters, setFilters] = useState({
    type: 'all',
    supplierId: '',
    startDate: '',
    endDate: ''
  });
  const [appliedFilters, setAppliedFilters] = useState({
    type: 'all',
    supplierId: '',
    startDate: '',
    endDate: ''
  });
  const [showViewModal, setShowViewModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [products, setProducts] = useState([]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [purchasesData, returnsData, suppliersData, productsData] = await Promise.all([
        window.electronAPI.purchasesGetAll(),
        window.electronAPI.purchaseReturnsGetAll(),
        window.electronAPI.suppliersGetAll(),
        window.electronAPI.productsGetAll()
      ]);
      setPurchases(Array.isArray(purchasesData) ? purchasesData : []);
      setReturns(Array.isArray(returnsData) ? returnsData : []);
      setSuppliers(Array.isArray(suppliersData) ? suppliersData : []);
      setProducts(Array.isArray(productsData) ? productsData : []);
    } catch (error) {
      console.error('Failed to load data:', error);
    }
  };

  const handleView = async (item) => {
    try {
      if (item.returnDate) {
        setSelectedItem({ ...item, isReturn: true });
      } else {
        const purchaseDetails = await window.electronAPI.purchasesGetById(item.id);
        setSelectedItem({ ...purchaseDetails, isReturn: false });
      }
      setShowViewModal(true);
    } catch (error) {
      alert('Failed to load details: ' + error.message);
    }
  };

  const handleApplyFilters = () => {
    setAppliedFilters({ ...filters });
  };

  const handleClearFilters = () => {
    const emptyFilters = {
      type: 'all',
      supplierId: '',
      startDate: '',
      endDate: ''
    };
    setFilters(emptyFilters);
    setAppliedFilters(emptyFilters);
  };

  const handleExportCSV = () => {
    const data = appliedFilters.type === 'return' ? filteredReturns : 
                 appliedFilters.type === 'purchase' ? filteredPurchases : 
                 [...filteredPurchases, ...filteredReturns];

    const csvData = data.map(item => ({
      Type: item.returnDate ? 'Return' : 'Purchase',
      Reference: item.referenceNumber,
      Date: formatDate(item.purchaseDate || item.returnDate),
      Supplier: item.supplierName,
      Total: item.totalAmount || item.totalReturnAmount,
      Status: item.paymentStatus || item.creditStatus
    }));

    const headers = Object.keys(csvData[0]).join(',');
    const rows = csvData.map(row => Object.values(row).join(','));
    const csv = [headers, ...rows].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `purchase-report-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const filteredPurchases = purchases.filter(purchase => {
    const matchesSupplier = !appliedFilters.supplierId || purchase.supplierId === appliedFilters.supplierId;
    const matchesStartDate = !appliedFilters.startDate || new Date(purchase.purchaseDate) >= new Date(appliedFilters.startDate);
    const matchesEndDate = !appliedFilters.endDate || new Date(purchase.purchaseDate) <= new Date(appliedFilters.endDate);
    return matchesSupplier && matchesStartDate && matchesEndDate;
  });

  const filteredReturns = returns.filter(returnItem => {
    const matchesSupplier = !appliedFilters.supplierId || returnItem.supplierId === appliedFilters.supplierId;
    const matchesStartDate = !appliedFilters.startDate || new Date(returnItem.returnDate) >= new Date(appliedFilters.startDate);
    const matchesEndDate = !appliedFilters.endDate || new Date(returnItem.returnDate) <= new Date(appliedFilters.endDate);
    return matchesSupplier && matchesStartDate && matchesEndDate;
  });

  const displayData = appliedFilters.type === 'purchase' ? filteredPurchases :
                      appliedFilters.type === 'return' ? filteredReturns :
                      [...filteredPurchases, ...filteredReturns].sort((a, b) => 
                        new Date(b.purchaseDate || b.returnDate) - new Date(a.purchaseDate || a.returnDate)
                      );

  // Note: Purchase totalAmount is already reduced when returns are created
  // So we should NOT subtract returns again - that would be double counting
  const totalPurchases = filteredPurchases.reduce((sum, purchase) => sum + purchase.totalAmount, 0);
  const totalReturns = filteredReturns.reduce((sum, ret) => sum + ret.totalReturnAmount, 0);
  // Net Amount = Total Purchases (already adjusted for returns)
  // Returns are shown separately for information only
  const netAmount = totalPurchases;

  const supplierOptions = suppliers.map(supplier => ({
    value: supplier.id,
    label: `${supplier.name} (${supplier.phone || 'N/A'})`
  }));

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-[#3a3a3c] dark:text-white">Purchase Report</h1>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">View purchases and returns report</p>
        </div>
        <Button onClick={handleExportCSV} variant="secondary" icon={Download}>
          Export CSV
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <div className="flex items-center gap-4">
            <div className="p-3 bg-[#f0f0f1] dark:bg-[#27272a] rounded-lg">
              <DollarSign className="w-6 h-6 text-[#636366] dark:text-[#a1a1aa]" />
            </div>
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Total Purchases</p>
              <p className="text-2xl font-bold text-[#48484a] dark:text-[#48484a] dark:text-[#fafafa]">{formatCurrency(totalPurchases)}</p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-4">
            <div className="p-3 bg-[#f0f0f1] dark:bg-[#27272a] rounded-lg">
              <DollarSign className="w-6 h-6 text-[#636366] dark:text-[#a1a1aa]" />
            </div>
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Total Returns</p>
              <p className="text-2xl font-bold text-[#48484a] dark:text-[#48484a] dark:text-[#fafafa]">{formatCurrency(totalReturns)}</p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-4">
            <div className="p-3 bg-[#f0f0f1] dark:bg-[#27272a] rounded-lg">
              <DollarSign className="w-6 h-6 text-[#636366] dark:text-[#a1a1aa]" />
            </div>
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Net Purchase Value</p>
              <p className="text-2xl font-bold text-[#48484a] dark:text-[#48484a] dark:text-[#fafafa]">{formatCurrency(netAmount)}</p>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <div className="space-y-4">
          <div className="flex items-center gap-2 mb-4">
            <Filter className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            <h3 className="font-semibold text-[#3a3a3c] dark:text-white">Filters</h3>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Select
              label="Type"
              value={filters.type}
              onChange={(e) => setFilters({ ...filters, type: e.target.value })}
              options={[
                { value: 'all', label: 'All' },
                { value: 'purchase', label: 'Purchase' },
                { value: 'return', label: 'Return' }
              ]}
            />
            <Select
              label="Supplier"
              value={filters.supplierId}
              onChange={(e) => setFilters({ ...filters, supplierId: e.target.value })}
              options={[{ value: '', label: 'All Suppliers' }, ...supplierOptions]}
            />
            <Input
              type="date"
              label="Start Date"
              value={filters.startDate}
              onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
            />
            <Input
              type="date"
              label="End Date"
              value={filters.endDate}
              onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
            />
          </div>
          
          <div className="flex gap-3 pt-4">
            <Button onClick={handleApplyFilters} icon={Filter} className="flex-1">
              Apply Filters
            </Button>
            <Button onClick={handleClearFilters} variant="secondary" className="flex-1">
              Clear Filters
            </Button>
          </div>
        </div>
      </Card>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-[#f7f7f8] dark:bg-[#18181b]">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 dark:text-gray-300">TYPE</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 dark:text-gray-300">REFERENCE</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 dark:text-gray-300">DATE</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 dark:text-gray-300">SUPPLIER</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-700 dark:text-gray-300">AMOUNT</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 dark:text-gray-300">STATUS</th>
                <th className="px-4 py-3 text-center text-xs font-medium text-gray-700 dark:text-gray-300">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {displayData.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-4 py-8 text-center text-gray-500 dark:text-gray-400">
                    No data found
                  </td>
                </tr>
              ) : (
                displayData.map((item, index) => (
                  <tr key={index} className="hover:bg-[#f0f0f1] dark:hover:bg-[#18181b]">
                    <td className="px-4 py-3">
                      <span className="px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800 dark:bg-[#27272a] dark:text-[#a1a1aa]">
                        {item.returnDate ? 'Return' : 'Purchase'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-[#3a3a3c] dark:text-gray-100 font-mono">
                      {item.referenceNumber || 'N/A'}
                    </td>
                    <td className="px-4 py-3 text-sm text-[#3a3a3c] dark:text-gray-100">
                      {formatDate(item.purchaseDate || item.returnDate) || 'N/A'}
                    </td>
                    <td className="px-4 py-3 text-sm text-[#3a3a3c] dark:text-gray-100">
                      {item.supplierName || 'N/A'}
                    </td>
                    <td className="px-4 py-3 text-sm text-right font-semibold text-[#3a3a3c] dark:text-gray-100">
                      {formatCurrency(item.totalAmount || item.totalReturnAmount || 0)}
                    </td>
                    <td className="px-4 py-3">
                      {(() => {
                        const status = item.paymentStatus || item.creditStatus || 'unknown';
                        return (
                          <span className="px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800 dark:bg-[#27272a] dark:text-[#a1a1aa]">
                            {status}
                          </span>
                        );
                      })()}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() => handleView(item)}
                        className="p-1.5 hover:bg-gray-100 dark:hover:bg-[#27272a] text-[#636366] dark:text-[#a1a1aa] rounded"
                        title="View Details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* View Details Modal */}
      <Modal
        isOpen={showViewModal}
        onClose={() => setShowViewModal(false)}
        title={selectedItem?.isReturn ? 'Purchase Return Details' : 'Purchase Details'}
      >
        {selectedItem && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Reference</p>
                <p className="font-mono font-semibold">{selectedItem.referenceNumber}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Date</p>
                <p className="font-semibold">{formatDate(selectedItem.purchaseDate || selectedItem.returnDate)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Supplier</p>
                <p className="font-semibold">{selectedItem.supplierName}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Status</p>
                <span className="px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800 dark:bg-[#27272a] dark:text-[#a1a1aa]">
                  {selectedItem.paymentStatus || selectedItem.creditStatus}
                </span>
              </div>
            </div>

            <div className="border-t dark:border-gray-700 pt-4">
              <h4 className="font-semibold mb-3">Items</h4>
              <div className="space-y-2">
                {selectedItem.items && JSON.parse(selectedItem.items).map((item, index) => {
                  const product = products.find(p => p.id === item.productId);
                  return (
                    <div key={index} className="flex justify-between text-sm bg-[#f7f7f8] dark:bg-[#18181b] p-2 rounded">
                      <span>{product?.name || 'Unknown'}</span>
                      <span>{item.quantity} × {formatCurrency(item.unitPrice)} = {formatCurrency(item.quantity * item.unitPrice)}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="border-t dark:border-gray-700 pt-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-400">Subtotal</span>
                <span className="font-semibold">{formatCurrency(selectedItem.subtotal || 0)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-400">Discount</span>
                <span className="font-semibold text-[#636366] dark:text-[#a1a1aa]">-{formatCurrency(selectedItem.discountAmount || 0)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-400">Tax</span>
                <span className="font-semibold">{formatCurrency(selectedItem.taxAmount || 0)}</span>
              </div>
              <div className="flex justify-between text-lg font-bold border-t dark:border-gray-700 pt-2">
                <span>Total</span>
                <span>{formatCurrency(selectedItem.totalAmount || selectedItem.totalReturnAmount || 0)}</span>
              </div>
              {!selectedItem.isReturn && (
                <>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600 dark:text-gray-400">Paid</span>
                    <span className="font-semibold text-[#48484a] dark:text-[#48484a] dark:text-[#fafafa]">{formatCurrency(selectedItem.paidAmount || 0)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600 dark:text-gray-400">Remaining</span>
                    <span className="font-semibold text-[#636366] dark:text-[#a1a1aa]">{formatCurrency(selectedItem.dueAmount || 0)}</span>
                  </div>
                </>
              )}
            </div>

            {selectedItem.notes && (
              <div className="border-t dark:border-gray-700 pt-4">
                <p className="text-sm text-gray-600 dark:text-gray-400">Notes</p>
                <p className="text-sm">{selectedItem.notes}</p>
              </div>
            )}

            {selectedItem.isReturn && selectedItem.returnReason && (
              <div className="border-t dark:border-gray-700 pt-4">
                <p className="text-sm text-gray-600 dark:text-gray-400">Return Reason</p>
                <p className="text-sm">{selectedItem.returnReason}</p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
