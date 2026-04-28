import React, { useState, useEffect } from 'react';
import { Plus, Search, Edit2, Trash2 } from 'lucide-react';
import Button from '../common/Button';
import Input from '../common/Input';
import Card from '../common/Card';
import Table from '../common/Table';
import Modal from '../common/Modal';
import Loading from '../common/Loading';
import { parseImportFile, validateImportFile } from '../../utils/fileParser';

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    address: ''
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    loadSuppliers();
  }, []);

  const loadSuppliers = async () => {
    try {
      setLoading(true);
      const data = await window.electronAPI.suppliersGetAll();
      setSuppliers(data);
    } catch (error) {
      console.error('Failed to load suppliers:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingSupplier(null);
    setFormData({ name: '', contactPerson: '', phone: '', email: '', address: '' });
    setErrors({});
    setShowModal(true);
  };

  const handleEdit = (supplier) => {
    setEditingSupplier(supplier);
    setFormData({
      name: supplier.name,
      contactPerson: supplier.contactPerson || '',
      phone: supplier.phone || '',
      email: supplier.email || '',
      address: supplier.address || ''
    });
    setErrors({});
    setShowModal(true);
  };

  const handleDelete = async (supplier) => {
    if (!confirm(`Delete supplier "${supplier.name}"?`)) return;
    
    try {
      await window.electronAPI.suppliersDelete(supplier.id);
      loadSuppliers();
    } catch (error) {
      alert('Failed to delete supplier');
    }
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = 'Name is required';
    if (!formData.address.trim()) newErrors.address = 'Address is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      if (editingSupplier) {
        await window.electronAPI.suppliersUpdate(editingSupplier.id, formData);
      } else {
        await window.electronAPI.suppliersCreate(formData);
      }
      setShowModal(false);
      loadSuppliers();
    } catch (error) {
      alert('Failed to save supplier');
    }
  };

  const handleExportCSV = () => {
    const csvData = suppliers.map(supplier => ({
      Name: supplier.name,
      Phone: supplier.phone,
      Email: supplier.email || '',
      Address: supplier.address,
      City: supplier.city || '',
      'Contact Person': supplier.contactPerson || ''
    }));

    const headers = Object.keys(csvData[0]).join(',');
    const rows = csvData.map(row => Object.values(row).map(val => `"${val}"`).join(','));
    const csv = [headers, ...rows].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `suppliers-${new Date().toISOString().split('T')[0]}.csv`;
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
      
      const importedSuppliers = [];
      for (const row of data) {
        const name = row['Name'] || row['name'] || '';
        if (!name) continue;
        
        importedSuppliers.push({
          name: name,
          phone: row['Phone'] || row['phone'] || '',
          email: row['Email'] || row['email'] || '',
          address: row['Address'] || row['address'] || '',
          city: row['City'] || row['city'] || '',
          contactPerson: row['Contact Person'] || row['contactPerson'] || ''
        });
      }

      if (importedSuppliers.length === 0) {
        alert('No valid suppliers found in file');
        e.target.value = '';
        return;
      }

      for (const supplier of importedSuppliers) {
        await window.electronAPI.suppliersCreate(supplier);
      }

      loadSuppliers();
      alert(`Successfully imported ${importedSuppliers.length} suppliers!`);
    } catch (error) {
      alert('Failed to import file: ' + error.message);
    }
    e.target.value = '';
  };

  const filteredSuppliers = Array.isArray(suppliers) ? suppliers.filter(s =>
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (s.contactPerson && s.contactPerson.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (s.phone && s.phone.includes(searchTerm))
  ) : [];

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-semibold">Suppliers</h1>
        <div className="flex gap-2">
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleImportFile}
            style={{ display: 'none' }}
            id="import-suppliers-file"
          />
          <Button onClick={() => document.getElementById('import-suppliers-file').click()} variant="secondary">
            Import
          </Button>
          <Button onClick={handleExportCSV} variant="secondary">
            Export CSV
          </Button>
          <Button onClick={handleAdd}>
            <Plus className="w-4 h-4 mr-2" />
            Add Supplier
          </Button>
        </div>
      </div>

      <Card className="mb-6">
        <Input
          type="text"
          placeholder="Search by name, contact person, or phone..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          icon={Search}
        />
      </Card>

      <Card>
        <Table
          headers={['Reference', 'Name', 'Contact Person', 'Phone', 'Email', 'Address', 'Actions']}
          data={filteredSuppliers}
          renderRow={(supplier) => (
            <>
              <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                {supplier.referenceNumber}
              </td>
              <td className="px-4 py-3 text-sm font-medium">
                {supplier.name}
              </td>
              <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                {supplier.contactPerson || '-'}
              </td>
              <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                {supplier.phone || '-'}
              </td>
              <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                {supplier.email || '-'}
              </td>
              <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                {supplier.address || '-'}
              </td>
              <td className="px-4 py-3 text-sm">
                <div className="flex gap-2">
                  <button
                    onClick={() => handleEdit(supplier)}
                    className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(supplier)}
                    className="p-1 hover:bg-gray-100 dark:hover:bg-[#27272a] text-[#636366] dark:text-[#a1a1aa] rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </td>
            </>
          )}
          emptyMessage="No suppliers found"
        />
      </Card>

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingSupplier ? 'Edit Supplier' : 'Add Supplier'}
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
            label="Contact Person"
            value={formData.contactPerson}
            onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
          />
          <Input
            label="Phone"
            value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
          />
          <Input
            label="Email"
            type="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
          />
          <Input
            label="Address"
            required
            value={formData.address}
            onChange={(e) => setFormData({ ...formData, address: e.target.value })}
            error={errors.address}
          />
          <div className="flex gap-2 justify-end pt-4">
            <Button type="button" variant="secondary" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button type="submit">
              {editingSupplier ? 'Update' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
