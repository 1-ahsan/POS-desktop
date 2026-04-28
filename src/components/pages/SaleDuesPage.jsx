import React, { useState, useEffect } from 'react';
import { DollarSign, Download, Printer, Filter } from 'lucide-react';
import Button from '../common/Button';
import Select from '../common/Select';
import Input from '../common/Input';
import Card from '../common/Card';
import Table from '../common/Table';
import Modal from '../common/Modal';
import ReceiptModal from '../common/ReceiptModal';
import { formatCurrency, formatDate } from '../../utils/formatters';

export default function SaleDuesPage() {
  console.log('🔥 NEW SaleDuesPage v2.0 Loaded!');
  
  const [dues, setDues] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [receiptContent, setReceiptContent] = useState('');
  const [receiptHtmlContent, setReceiptHtmlContent] = useState('');
  const [filters, setFilters] = useState({
    customerId: '',
    status: '',
    startDate: '',
    endDate: ''
  });
  const [appliedFilters, setAppliedFilters] = useState({
    customerId: '',
    status: '',
    startDate: '',
    endDate: ''
  });

  useEffect(() => {
    loadData();
  }, []);

  const handleApplyFilters = () => {
    setAppliedFilters({ ...filters });
  };

  const handleClearFilters = () => {
    const emptyFilters = {
      customerId: '',
      status: '',
      startDate: '',
      endDate: ''
    };
    setFilters(emptyFilters);
    setAppliedFilters(emptyFilters);
  };

  const loadData = async () => {
    try {
      const [duesData, customersData] = await Promise.all([
        window.electronAPI.saleDuesGetAll(),
        window.electronAPI.customersGetAll()
      ]);
      setDues(Array.isArray(duesData) ? duesData : []);
      setCustomers(Array.isArray(customersData) ? customersData.filter(c => c.type !== 'WalkIn') : []);
    } catch (error) {
      console.error('Failed to load dues:', error);
      setDues([]);
    }
  };

  const handleMarkAsPaid = async (due) => {
    if (!confirm(`Mark due ${due.referenceNumber} as fully paid?`)) return;
    
    try {
      await window.electronAPI.saleDuesMarkAsPaid(due.id);
      loadData();
      alert('Due marked as paid successfully');
    } catch (error) {
      alert('Failed to mark as paid: ' + error.message);
    }
  };

  const handlePrintReceipt = async (due) => {
    try {
      const sale = await window.electronAPI.salesGetWithItems(due.relatedId);
      
      const receiptData = {
        type: 'due',
        referenceNumber: due.referenceNumber,
        saleReference: due.saleReference,
        date: sale.saleDate,
        dueDate: due.dueDate,
        customerName: due.customerName,
        customerPhone: due.customerPhone,
        items: sale.items,
        subtotal: sale.subtotal,
        discount: sale.discountAmount,
        tax: sale.taxAmount,
        total: due.totalAmount,
        paid: due.paidAmount,
        due: due.dueAmount,
        status: due.paymentStatus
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

  const handleDownloadPDF = async (due) => {
    try {
      const sale = await window.electronAPI.salesGetWithItems(due.relatedId);
      
      const receiptData = {
        type: 'due',
        referenceNumber: due.referenceNumber,
        saleReference: due.saleReference,
        date: sale.saleDate,
        dueDate: due.dueDate,
        customerName: due.customerName,
        customerPhone: due.customerPhone,
        items: sale.items,
        subtotal: sale.subtotal,
        discount: sale.discountAmount,
        tax: sale.taxAmount,
        total: due.totalAmount,
        paid: due.paidAmount,
        due: due.dueAmount,
        status: due.paymentStatus
      };

      const result = await window.electronAPI.printReceipt(receiptData);
      
      if (result.success) {
        const fileName = `Sale-Due-${due.referenceNumber}.pdf`;
        const saveResult = await window.electronAPI.savePDF(result.content, fileName);
        
        if (saveResult.success) {
          alert(`PDF saved successfully to:\n${saveResult.filePath}`);
        } else if (!saveResult.canceled) {
          alert('Failed to save PDF: ' + saveResult.error);
        }
      }
    } catch (error) {
      alert('Failed to download: ' + error.message);
    }
  };

  const handleExportCSV = () => {
    const csvData = filteredDues.map(due => ({
      Reference: due.referenceNumber,
      Sale: due.saleReference,
      Customer: due.customerName,
      'Due Date': formatDate(due.dueDate),
      Total: due.totalAmount,
      Paid: due.paidAmount,
      Due: due.dueAmount,
      Status: due.paymentStatus
    }));

    const headers = Object.keys(csvData[0]).join(',');
    const rows = csvData.map(row => Object.values(row).join(','));
    const csv = [headers, ...rows].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sale-dues-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const filteredDues = dues.filter(due => {
    const matchesCustomer = !appliedFilters.customerId || due.entityId === appliedFilters.customerId;
    const matchesStatus = !appliedFilters.status || 
      (appliedFilters.status === 'paid' && due.paymentStatus === 'paid') ||
      (appliedFilters.status === 'unpaid' && (due.paymentStatus === 'pending' || due.paymentStatus === 'partial' || due.paymentStatus === 'unpaid'));
    const matchesStartDate = !appliedFilters.startDate || new Date(due.dueDate) >= new Date(appliedFilters.startDate);
    const matchesEndDate = !appliedFilters.endDate || new Date(due.dueDate) <= new Date(appliedFilters.endDate);
    
    return matchesCustomer && matchesStatus && matchesStartDate && matchesEndDate;
  });

  const totalDue = filteredDues.reduce((sum, due) => sum + due.dueAmount, 0);
  const totalPaid = filteredDues.reduce((sum, due) => sum + due.paidAmount, 0);
  const totalAmount = filteredDues.reduce((sum, due) => sum + due.totalAmount, 0);

  const customerOptions = customers.map(customer => ({
    value: customer.id,
    label: `${customer.name} (${customer.phone || 'N/A'})`
  }));

  const getStatusBadge = (status) => {
    const badges = {
      paid: 'bg-[#f0f0f1] text-[#636366] dark:bg-[#27272a] dark:text-[#a1a1aa]',
      partial: 'bg-[#f0f0f1] text-[#636366] dark:bg-[#27272a] dark:text-[#a1a1aa]',
      pending: 'bg-[#f0f0f1] text-[#636366] dark:bg-[#27272a] dark:text-[#a1a1aa]',
      unpaid: 'bg-[#f0f0f1] text-[#636366] dark:bg-[#27272a] dark:text-[#a1a1aa]'
    };
    return badges[status] || 'bg-[#f0f0f1] text-[#636366] dark:bg-[#27272a] dark:text-[#a1a1aa]';
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-[#3a3a3c] dark:text-white">Sale Dues</h1>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Manage customer dues and payments</p>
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
              <p className="text-sm text-[#636366] dark:text-gray-400">Total Due</p>
              <p className="text-2xl font-bold text-[#48484a] dark:text-[#48484a] dark:text-[#fafafa]">{formatCurrency(totalDue)}</p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-4">
            <div className="p-3 bg-[#f0f0f1] dark:bg-[#27272a] rounded-lg">
              <DollarSign className="w-6 h-6 text-[#636366] dark:text-[#a1a1aa]" />
            </div>
            <div>
              <p className="text-sm text-[#636366] dark:text-gray-400">Total Paid</p>
              <p className="text-2xl font-bold text-[#48484a] dark:text-[#48484a] dark:text-[#fafafa]">{formatCurrency(totalPaid)}</p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-4">
            <div className="p-3 bg-[#f0f0f1] dark:bg-[#27272a] rounded-lg">
              <DollarSign className="w-6 h-6 text-[#636366] dark:text-[#a1a1aa]" />
            </div>
            <div>
              <p className="text-sm text-[#636366] dark:text-gray-400">Total Amount</p>
              <p className="text-2xl font-bold text-[#48484a] dark:text-[#48484a] dark:text-[#fafafa]">{formatCurrency(totalAmount)}</p>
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
              label="Customer"
              value={filters.customerId}
              onChange={(e) => setFilters({ ...filters, customerId: e.target.value })}
              options={[{ value: '', label: 'All Customers' }, ...customerOptions]}
            />
            <Select
              label="Status"
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              options={[
                { value: '', label: 'All' },
                { value: 'paid', label: 'Paid' },
                { value: 'unpaid', label: 'Unpaid' }
              ]}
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
            { key: 'referenceNumber', label: 'Reference' },
            { key: 'saleReference', label: 'Sale' },
            { key: 'customerName', label: 'Customer' },
            { key: 'dueDate', label: 'Due Date' },
            { key: 'totalAmount', label: 'Total' },
            { key: 'paidAmount', label: 'Paid' },
            { key: 'dueAmount', label: 'Due' },
            { key: 'paymentStatus', label: 'Status' },
            { key: 'actions', label: 'Actions' }
          ]}
          data={filteredDues}
          renderCell={(due, column) => {
            switch (column) {
              case 'dueDate':
                return formatDate(due.dueDate);
              case 'totalAmount':
              case 'paidAmount':
              case 'dueAmount':
                return formatCurrency(due[column]);
              case 'paymentStatus':
                return (
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusBadge(due.paymentStatus)}`}>
                    {due.paymentStatus}
                  </span>
                );
              case 'actions':
                return (
                  <div className="flex gap-2">
                    {due.dueAmount > 0 && (
                      <Button 
                        variant="success" 
                        size="sm" 
                        onClick={() => handleMarkAsPaid(due)}
                      >
                        Mark as Paid
                      </Button>
                    )}
                    <Button 
                      variant="secondary" 
                      size="sm" 
                      onClick={() => handleDownloadPDF(due)}
                      title="Download PDF"
                    >
                      <Download className="w-4 h-4" />
                    </Button>
                    <Button 
                      variant="secondary" 
                      size="sm" 
                      onClick={() => handlePrintReceipt(due)}
                      title="Print Receipt"
                    >
                      <Printer className="w-4 h-4" />
                    </Button>
                  </div>
                );
              default:
                return due[column];
            }
          }}
        />
      </Card>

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
