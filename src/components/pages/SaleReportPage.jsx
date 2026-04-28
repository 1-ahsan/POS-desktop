import React, { useState, useEffect } from 'react';
import { Download, Filter, DollarSign, Eye } from 'lucide-react';
import Button from '../common/Button';
import Input from '../common/Input';
import Select from '../common/Select';
import Card from '../common/Card';
import Table from '../common/Table';
import Modal from '../common/Modal';
import { formatCurrency, formatDate } from '../../utils/formatters';

export default function SaleReportPage() {
  const [sales, setSales] = useState([]);
  const [returns, setReturns] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [filters, setFilters] = useState({
    type: 'all',
    customerId: '',
    startDate: '',
    endDate: ''
  });
  const [appliedFilters, setAppliedFilters] = useState({
    type: 'all',
    customerId: '',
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
      const [salesData, returnsData, customersData, productsData] = await Promise.all([
        window.electronAPI.salesGetAll(),
        window.electronAPI.saleReturnsGetAll(),
        window.electronAPI.customersGetAll(),
        window.electronAPI.productsGetAll()
      ]);
      setSales(Array.isArray(salesData) ? salesData : []);
      setReturns(Array.isArray(returnsData) ? returnsData : []);
      setCustomers(Array.isArray(customersData) ? customersData.filter(c => c.type !== 'WalkIn') : []);
      setProducts(Array.isArray(productsData) ? productsData : []);
    } catch (error) {
      console.error('Failed to load data:', error);
    }
  };

  const handleView = async (item) => {
    try {
      if (item.returnDate) {
        // It's a return
        setSelectedItem({ ...item, isReturn: true });
      } else {
        // It's a sale - fetch complete details
        const saleDetails = await window.electronAPI.salesGetById(item.id);
        setSelectedItem({ ...saleDetails, isReturn: false });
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
      customerId: '',
      startDate: '',
      endDate: ''
    };
    setFilters(emptyFilters);
    setAppliedFilters(emptyFilters);
  };

  const handleExportCSV = () => {
    const data = appliedFilters.type === 'return' ? filteredReturns : 
                 appliedFilters.type === 'sale' ? filteredSales : 
                 [...filteredSales, ...filteredReturns];

    const csvData = data.map(item => ({
      Type: item.returnDate ? 'Return' : 'Sale',
      Reference: item.referenceNumber,
      Date: formatDate(item.saleDate || item.returnDate),
      Customer: item.customerName,
      Total: item.totalAmount || item.totalReturnAmount,
      Status: item.paymentStatus || item.refundStatus
    }));

    const headers = Object.keys(csvData[0]).join(',');
    const rows = csvData.map(row => Object.values(row).join(','));
    const csv = [headers, ...rows].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sale-report-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const filteredSales = sales.filter(sale => {
    const matchesCustomer = !appliedFilters.customerId || sale.customerId === appliedFilters.customerId;
    const matchesStartDate = !appliedFilters.startDate || new Date(sale.saleDate) >= new Date(appliedFilters.startDate);
    const matchesEndDate = !appliedFilters.endDate || new Date(sale.saleDate) <= new Date(appliedFilters.endDate);
    return matchesCustomer && matchesStartDate && matchesEndDate;
  });

  const filteredReturns = returns.filter(returnItem => {
    const matchesCustomer = !appliedFilters.customerId || returnItem.customerId === appliedFilters.customerId;
    const matchesStartDate = !appliedFilters.startDate || new Date(returnItem.returnDate) >= new Date(appliedFilters.startDate);
    const matchesEndDate = !appliedFilters.endDate || new Date(returnItem.returnDate) <= new Date(appliedFilters.endDate);
    return matchesCustomer && matchesStartDate && matchesEndDate;
  });

  const displayData = appliedFilters.type === 'sale' ? filteredSales :
                      appliedFilters.type === 'return' ? filteredReturns :
                      [...filteredSales, ...filteredReturns].sort((a, b) => 
                        new Date(b.saleDate || b.returnDate) - new Date(a.saleDate || a.returnDate)
                      );

  // Note: Sale totalAmount is already reduced when returns are created
  // So we should NOT subtract returns again - that would be double counting
  const totalSales = filteredSales.reduce((sum, sale) => sum + sale.totalAmount, 0);
  const totalReturns = filteredReturns.reduce((sum, ret) => sum + ret.totalReturnAmount, 0);
  // Net Amount = Total Sales (already adjusted for returns)
  // Returns are shown separately for information only
  const netAmount = totalSales;

  const customerOptions = customers.map(customer => ({
    value: customer.id,
    label: `${customer.name} (${customer.phone || 'N/A'})`
  }));

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-[#3a3a3c] dark:text-white">Sale Report</h1>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">View sales and returns report</p>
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
              <p className="text-sm text-[#636366] dark:text-gray-400">Total Sales</p>
              <p className="text-2xl font-bold text-[#48484a] dark:text-[#48484a] dark:text-[#fafafa]">{formatCurrency(totalSales)}</p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-4">
            <div className="p-3 bg-[#f0f0f1] dark:bg-[#27272a] rounded-lg">
              <DollarSign className="w-6 h-6 text-[#636366] dark:text-[#a1a1aa]" />
            </div>
            <div>
              <p className="text-sm text-[#636366] dark:text-gray-400">Total Returns</p>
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
              <p className="text-sm text-[#636366] dark:text-gray-400">Net Sale Value</p>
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
                { value: 'sale', label: 'Sale' },
                { value: 'return', label: 'Return' }
              ]}
            />
            <Select
              label="Customer"
              value={filters.customerId}
              onChange={(e) => setFilters({ ...filters, customerId: e.target.value })}
              options={[{ value: '', label: 'All Customers' }, ...customerOptions]}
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
        <Table
          columns={[
            { key: 'type', label: 'Type' },
            { key: 'referenceNumber', label: 'Reference' },
            { key: 'date', label: 'Date' },
            { key: 'customerName', label: 'Customer' },
            { key: 'amount', label: 'Amount' },
            { key: 'status', label: 'Status' },
            { key: 'actions', label: 'Actions' }
          ]}
          data={displayData}
          renderCell={(item, column) => {
            switch (column) {
              case 'type':
                return (
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                    item.returnDate 
                      ? 'bg-[#f0f0f1] text-[#636366] dark:bg-[#27272a] dark:text-[#a1a1aa]' 
                      : 'bg-[#f0f0f1] text-[#636366] dark:bg-[#27272a] dark:text-[#a1a1aa]'
                  }`}>
                    {item.returnDate ? 'Return' : 'Sale'}
                  </span>
                );
              case 'date':
                return formatDate(item.saleDate || item.returnDate);
              case 'amount':
                return formatCurrency(item.totalAmount || item.totalReturnAmount);
              case 'status':
                const status = item.paymentStatus || item.refundStatus;
                return (
                  <span className="px-2 py-1 rounded-full text-xs font-medium bg-[#f0f0f1] text-[#636366] dark:bg-[#27272a] dark:text-[#a1a1aa]">
                    {status}
                  </span>
                );
              case 'actions':
                return (
                  <button
                    onClick={() => handleView(item)}
                    className="p-1.5 hover:bg-[#f0f0f1] dark:hover:bg-[#27272a] text-[#636366] dark:text-[#a1a1aa] rounded"
                    title="View Details"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                );
              default:
                return item[column];
            }
          }}
        />
      </Card>

      {/* View Details Modal */}
      <Modal
        isOpen={showViewModal}
        onClose={() => setShowViewModal(false)}
        title={selectedItem?.isReturn ? 'Sale Return Details' : 'Sale Details'}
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
                <p className="font-semibold">{formatDate(selectedItem.saleDate || selectedItem.returnDate)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Customer</p>
                <p className="font-semibold">{selectedItem.customerName}</p>
              </div>
              {!selectedItem.isReturn && (
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Type</p>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                    selectedItem.customerType === 'WalkIn' 
                      ? 'bg-gray-100 text-gray-800 dark:bg-[#27272a] dark:text-[#a1a1aa]' 
                      : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-400'
                  }`}>
                    {selectedItem.customerType}
                  </span>
                </div>
              )}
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
