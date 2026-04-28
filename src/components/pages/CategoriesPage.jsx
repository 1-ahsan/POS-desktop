import React, { useState, useEffect } from 'react';
import { Plus, Search, Edit2, Trash2 } from 'lucide-react';
import Button from '../common/Button';
import Input from '../common/Input';
import Card from '../common/Card';
import Table from '../common/Table';
import Modal from '../common/Modal';
import Loading from '../common/Loading';
import { parseImportFile, validateImportFile } from '../../utils/fileParser';

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    description: ''
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async () => {
    try {
      setLoading(true);
      const data = await window.electronAPI.categoriesGetAll();
      setCategories(data);
    } catch (error) {
      console.error('Failed to load categories:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingCategory(null);
    setFormData({ name: '', description: '' });
    setErrors({});
    setShowModal(true);
  };

  const handleEdit = (category) => {
    setEditingCategory(category);
    setFormData({
      name: category.name,
      description: category.description || ''
    });
    setErrors({});
    setShowModal(true);
  };

  const handleDelete = async (category) => {
    if (category.productCount > 0) {
      alert('Cannot delete category with products. Please reassign or delete the products first.');
      return;
    }
    
    if (!confirm(`Delete category "${category.name}"?`)) return;
    
    try {
      await window.electronAPI.categoriesDelete(category.id);
      loadCategories();
    } catch (error) {
      alert('Failed to delete category');
    }
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = 'Name is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      if (editingCategory) {
        await window.electronAPI.categoriesUpdate(editingCategory.id, formData);
      } else {
        await window.electronAPI.categoriesCreate(formData);
      }
      setShowModal(false);
      loadCategories();
    } catch (error) {
      console.error('Category save error:', error);
      if (error.message && (error.message.includes('already exists') || error.message.includes('UNIQUE constraint'))) {
        setErrors({ name: 'Category name already exists' });
      } else {
        alert(`Failed to save category: ${error.message || 'Unknown error'}`);
      }
    }
  };

  const handleExportCSV = () => {
    const csvData = categories.map(category => ({
      Name: category.name,
      Description: category.description || ''
    }));

    const headers = Object.keys(csvData[0]).join(',');
    const rows = csvData.map(row => Object.values(row).map(val => `"${val}"`).join(','));
    const csv = [headers, ...rows].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `categories-${new Date().toISOString().split('T')[0]}.csv`;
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
      
      const importedCategories = [];
      for (const row of data) {
        const name = row['Name'] || row['name'] || '';
        if (!name) continue;
        
        importedCategories.push({
          name: name,
          description: row['Description'] || row['description'] || ''
        });
      }

      if (importedCategories.length === 0) {
        alert('No valid categories found in file');
        e.target.value = '';
        return;
      }

      for (const category of importedCategories) {
        await window.electronAPI.categoriesCreate(category);
      }

      loadCategories();
      alert(`Successfully imported ${importedCategories.length} categories!`);
    } catch (error) {
      alert('Failed to import file: ' + error.message);
    }
    e.target.value = '';
  };

  const filteredCategories = Array.isArray(categories) ? categories.filter(c =>
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (c.description && c.description.toLowerCase().includes(searchTerm.toLowerCase()))
  ) : [];

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold">Categories</h1>
        <div className="flex gap-2">
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleImportFile}
            style={{ display: 'none' }}
            id="import-categories-file"
          />
          <Button onClick={() => document.getElementById('import-categories-file').click()} variant="secondary">
            Import
          </Button>
          <Button onClick={handleExportCSV} variant="secondary">
            Export CSV
          </Button>
          <Button onClick={handleAdd} icon={Plus}>
            Add Category
          </Button>
        </div>
      </div>

      <Card className="mb-6">
        <Input
          type="text"
          placeholder="Search by name or description..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          icon={Search}
        />
      </Card>

      <Card>
        <Table
          headers={['Name', 'Description', 'Products', 'Actions']}
          data={filteredCategories}
          renderRow={(category) => (
            <>
              <td className="px-4 py-3 text-sm font-medium">
                {category.name}
              </td>
              <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                {category.description || '-'}
              </td>
              <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                {category.productCount || 0}
              </td>
              <td className="px-4 py-3 text-sm">
                <div className="flex gap-2">
                  <button
                    onClick={() => handleEdit(category)}
                    className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(category)}
                    className="p-1 text-[#636366] dark:text-[#a1a1aa] rounded hover:bg-gray-100 dark:hover:bg-[#27272a]"
                    disabled={category.productCount > 0}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </td>
            </>
          )}
          emptyMessage="No categories found"
        />
      </Card>

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingCategory ? 'Edit Category' : 'Add Category'}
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
            label="Description"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="secondary" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button type="submit">
              {editingCategory ? 'Update' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
