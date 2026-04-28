import React, { useState, useEffect } from 'react';
import { Plus, Search, Edit2, Trash2 } from 'lucide-react';
import Button from '../common/Button';
import Input from '../common/Input';
import Card from '../common/Card';
import Table from '../common/Table';
import Modal from '../common/Modal';
import Loading from '../common/Loading';
import { cachedCall, dataCache } from '../../utils/dataCache';
import { parseImportFile, validateImportFile } from '../../utils/fileParser';

export default function CustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    address: ''
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    loadCustomers();
  }, []);

  const loadCustomers = async () => {
    try {
      setLoading(true);
      const data = await cachedCall('customers', () => window.electronAPI.customersGetAll());
      const filtered = Array.isArray(data) ? data.filter(c => c.referenceNumber !== 'WALKIN-001') : [];
      setCustomers(filtered);
    } catch (error) {
      console.error('Failed to load customers:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingCustomer(null);
    setFormData({ name: '', phone: '', email: '', address: '' });
    setErrors({});
    setShowModal(true);
  };

  const handleEdit = (customer) => {
    setEditingCustomer(customer);
    setFormData({
      name: customer.name,
      phone: customer.phone || '',
      email: customer.email || '',
      address: customer.address || ''
    });
    setErrors({});
    setShowModal(true);
  };

  const handleDelete = async (customer) => {
    if (!confirm(`Delete customer "${customer.name}"?`)) return;
    
    try {
      await window.electronAPI.customersDelete(customer.id);
      loadCustomers();
    } catch (error) {
      alert('Failed to delete customer');
    }
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = 'Name is required';
    if (!formData.phone.trim()) newErrors.phone = 'Phone is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      if (editingCustomer) {
        await window.electronAPI.customersUpdate(editingCustomer.id, formData);
      } else {
        await window.electronAPI.customersCreate(formData);
      }
      dataCache.invalidate('customers');
      setShowModal(false);
      loadCustomers();
    } catch (error) {
      alert('Failed to save customer');
    }
  };

  const handleExportCSV = () => {
    const csvData = customers.filter(c => c.type !== 'WalkIn').map(customer => ({
      Name: customer.name,
      Phone: customer.phone,
      Email: customer.email || '',
      Address: customer.address || '',
      City: customer.city || ''
    }));

    const headers = Object.keys(csvData[0]).join(',');
    const rows = csvData.map(row => Object.values(row).map(val => `"${val}"`).join(','));
    const csv = [headers, ...rows].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `customers-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const validation = validateImportFile(file);
    if (!validation.valid) {
      alert(validation.error);
      e.target.value = '';
      return;
    }

    try {
      const { data } = await parseImportFile(file);
      
      const importedCustomers = [];
      for (const row of data) {
        const name = row['Name'] || row['name'] || '';
        if (!name) continue;
        
        importedCustomers.push({
          type: 'Customer',
          name: name,
          phone: row['Phone'] || row['phone'] || '',
          email: row['Email'] || row['email'] || '',
          address: row['Address'] || row['address'] || '',
          city: row['City'] || row['city'] || ''
        });
      }

      if (importedCustomers.length === 0) {
        alert('No valid customers found in file');
        e.target.value = '';
        return;
      }

      for (const customer of importedCustomers) {
        await window.electronAPI.customersCreate(customer);
      }

      dataCache.invalidate('customers');
      loadCustomers();
      alert(`Successfully imported ${importedCustomers.length} customers!`);
    } catch (error) {
      alert('Failed to import file: ' + error.message);
    }
    e.target.value = '';
  };

  const filteredCustomers = Array.isArray(customers) ? customers.filter(c =>
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.phone.includes(searchTerm) ||
    (c.email && c.email.toLowerCase().includes(searchTerm.toLowerCase()))
  ) : [];

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-semibold">Customers</h1>
        <div className="flex gap-2">
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleImportFile}
            style={{ display: 'none' }}
            id="import-customers-file"
          />
          <Button onClick={() => document.getElementById('import-customers-file').click()} variant="secondary">
            Import
          </Button>
          <Button onClick={handleExportCSV} variant="secondary">
            Export CSV
          </Button>
          <Button onClick={handleAdd}>
            <Plus className="w-4 h-4 mr-2" />
            Add Customer
          </Button>
        </div>
      </div>

      <Card className="mb-6">
        <Input
          type="text"
          placeholder="Search by name, phone, or email..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          icon={Search}
        />
      </Card>

      <Card>
        <Table
          headers={['Reference', 'Name', 'Phone', 'Email', 'Address', 'Actions']}
          data={filteredCustomers}
          renderRow={(customer) => (
            <>
              <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                {customer.referenceNumber}
              </td>
              <td className="px-4 py-3 text-sm font-medium">
                {customer.name}
              </td>
              <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                {customer.phone}
              </td>
              <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                {customer.email || '-'}
              </td>
              <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                {customer.address || '-'}
              </td>
              <td className="px-4 py-3 text-sm">
                <div className="flex gap-2">
                  <button
                    onClick={() => handleEdit(customer)}
                    className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(customer)}
                    className="p-1 hover:bg-gray-100 dark:hover:bg-[#27272a] text-[#636366] dark:text-[#a1a1aa] rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </td>
            </>
          )}
          emptyMessage="No customers found"
        />
      </Card>

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingCustomer ? 'Edit Customer' : 'Add Customer'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Name"
            required
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            error={errors.name}
          />
          <Input
            label="Phone"
            required
            value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            error={errors.phone}
          />
          <Input
            label="Email"
            type="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            error={errors.email}
          />
          <Input
            label="Address"
            value={formData.address}
            onChange={(e) => setFormData({ ...formData, address: e.target.value })}
            error={errors.address}
          />
          <div className="flex gap-2 justify-end pt-4">
            <Button type="button" variant="secondary" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button type="submit">
              {editingCustomer ? 'Update' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
