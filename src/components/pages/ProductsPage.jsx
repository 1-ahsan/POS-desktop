import React, { useState, useEffect } from 'react';
import { Plus, Search, Edit2, Trash2, AlertCircle, Barcode, Printer } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { printBarcodeLabels } from '../../utils/barcodeGenerator';
import { formatCurrency } from '../../utils/formatters';
import Button from '../common/Button';
import Input from '../common/Input';
import Select from '../common/Select';
import Card from '../common/Card';
import Table from '../common/Table';
import Modal from '../common/Modal';
import Loading from '../common/Loading';
import { cachedCall, dataCache } from '../../utils/dataCache';
import { parseImportFile, validateImportFile } from '../../utils/fileParser';

export default function ProductsPage() {
  const { settings } = useApp();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [showLowStock, setShowLowStock] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [showUnitsModal, setShowUnitsModal] = useState(false);
  const [showBarcodeModal, setShowBarcodeModal] = useState(false);
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [labelSize, setLabelSize] = useState('medium');
  const [editingProduct, setEditingProduct] = useState(null);
  const [editingUnit, setEditingUnit] = useState(null);
  
  const scannerEnabled = settings?.scannerEnabled === 1 || settings?.scannerEnabled === true;
  const [formData, setFormData] = useState({
    name: '',
    categoryId: '',
    unit: 'pcs',
    purchasePrice: '',
    salePrice: '',
    minStockLevel: '',
    description: ''
  });
  const [unitFormData, setUnitFormData] = useState({
    name: '',
    symbol: '',
    description: ''
  });
  const [errors, setErrors] = useState({});
  const [unitErrors, setUnitErrors] = useState({});

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [productsData, categoriesData, unitsData] = await Promise.all([
        cachedCall('products', () => window.electronAPI.productsGetAll()),
        cachedCall('categories', () => window.electronAPI.categoriesGetAll()),
        cachedCall('units', () => window.electronAPI.unitsGetAll())
      ]);
      setProducts(Array.isArray(productsData) ? productsData : []);
      setCategories(Array.isArray(categoriesData) ? categoriesData : []);
      setUnits(Array.isArray(unitsData) ? unitsData : []);
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    console.log('Opening Add Product Modal');
    console.log('Categories state:', categories);
    console.log('Categories is array?', Array.isArray(categories));
    console.log('Categories length:', categories?.length);
    console.log('Units state:', units);
    console.log('Units is array?', Array.isArray(units));
    console.log('Units length:', units?.length);
    
    setEditingProduct(null);
    setFormData({
      name: '',
      categoryId: '',
      unit: 'pcs',
      purchasePrice: '',
      salePrice: '',
      minStockLevel: '',
      description: ''
    });
    setErrors({});
    setShowModal(true);
  };

  const handleEdit = (product) => {
    setEditingProduct(product);
    setFormData({
      name: product.name,
      categoryId: product.categoryId,
      unit: product.unit,
      purchasePrice: product.purchasePrice,
      salePrice: product.salePrice,
      minStockLevel: product.minStockLevel,
      description: product.description || ''
    });
    setErrors({});
    setShowModal(true);
  };

  const handleDelete = async (product) => {
    if (!confirm(`Delete product "${product.name}"?`)) return;
    
    try {
      await window.electronAPI.productsDelete(product.id);
      loadData();
    } catch (error) {
      alert('Failed to delete product');
    }
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = 'Name is required';
    if (!formData.categoryId) newErrors.categoryId = 'Category is required';
    if (!formData.purchasePrice || parseFloat(formData.purchasePrice) <= 0) {
      newErrors.purchasePrice = 'Valid purchase price is required';
    }
    if (!formData.salePrice || parseFloat(formData.salePrice) <= 0) {
      newErrors.salePrice = 'Valid sale price is required';
    }
    if (!formData.minStockLevel || parseInt(formData.minStockLevel) < 0) {
      newErrors.minStockLevel = 'Valid minimum stock level is required';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      const data = {
        ...formData,
        purchasePrice: parseFloat(formData.purchasePrice),
        salePrice: parseFloat(formData.salePrice),
        minStockLevel: parseInt(formData.minStockLevel)
      };

      console.log('Submitting product data:', data);

      if (editingProduct) {
        await window.electronAPI.productsUpdate(editingProduct.id, data);
      } else {
        await window.electronAPI.productsCreate(data);
      }
      dataCache.invalidate('products');
      setShowModal(false);
      loadData();
    } catch (error) {
      console.error('Failed to save product:', error);
      alert(`Failed to save product: ${error.message || error}`);
    }
  };

  const handleManageUnits = () => {
    setShowUnitsModal(true);
  };

  const handleAddUnit = () => {
    setEditingUnit(null);
    setUnitFormData({ name: '', symbol: '', description: '' });
    setUnitErrors({});
  };

  const handleEditUnit = (unit) => {
    setEditingUnit(unit);
    setUnitFormData({ name: unit.name, symbol: unit.symbol, description: unit.description || '' });
    setUnitErrors({});
  };

  const handleDeleteUnit = async (unit) => {
    if (!confirm(`Delete unit "${unit.name}"?`)) return;
    
    try {
      await window.electronAPI.unitsDelete(unit.id);
      loadData();
    } catch (error) {
      alert(error.message || 'Failed to delete unit');
    }
  };

  const validateUnitForm = () => {
    const newErrors = {};
    if (!unitFormData.name.trim()) newErrors.name = 'Name is required';
    if (!unitFormData.symbol.trim()) newErrors.symbol = 'Symbol is required';
    setUnitErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleUnitSubmit = async (e) => {
    e.preventDefault();
    if (!validateUnitForm()) return;

    try {
      if (editingUnit) {
        await window.electronAPI.unitsUpdate(editingUnit.id, unitFormData);
      } else {
        await window.electronAPI.unitsCreate(unitFormData);
      }
      setEditingUnit(null);
      setUnitFormData({ name: '', symbol: '', description: '' });
      loadData();
    } catch (error) {
      alert(error.message || 'Failed to save unit');
    }
  };

  const getStockStatus = (stock, minLevel) => {
    if (stock === 0) return { color: 'text-[#636366] dark:text-[#a1a1aa]', bg: 'bg-[#f0f0f1] dark:bg-[#27272a]', label: 'Out of Stock' };
    if (stock <= minLevel) return { color: 'text-[#636366] dark:text-[#a1a1aa]', bg: 'bg-[#f0f0f1] dark:bg-[#27272a]', label: 'Low Stock' };
    return { color: 'text-[#636366] dark:text-[#a1a1aa]', bg: 'bg-[#f0f0f1] dark:bg-[#27272a]', label: 'In Stock' };
  };

  const filteredProducts = Array.isArray(products) ? products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.referenceNumber.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = !filterCategory || p.categoryId === filterCategory;
    const matchesLowStock = !showLowStock || p.stock <= p.minStockLevel;
    return matchesSearch && matchesCategory && matchesLowStock;
  }) : [];

  const handleToggleProductSelection = (productId) => {
    setSelectedProducts(prev => 
      prev.includes(productId) 
        ? prev.filter(id => id !== productId)
        : [...prev, productId]
    );
  };

  const handleSelectAllProducts = () => {
    if (selectedProducts.length === filteredProducts.length) {
      setSelectedProducts([]);
    } else {
      setSelectedProducts(filteredProducts.map(p => p.id));
    }
  };

  const handlePrintBarcodes = (mode) => {
    let productsToPrint = [];
    
    if (mode === 'single' && editingProduct) {
      productsToPrint = [editingProduct];
    } else if (mode === 'selected') {
      productsToPrint = products.filter(p => selectedProducts.includes(p.id));
    } else if (mode === 'all') {
      productsToPrint = filteredProducts;
    }
    
    if (productsToPrint.length === 0) {
      alert('No products selected');
      return;
    }
    
    const formattedProducts = productsToPrint.map(p => ({
      ...p,
      formattedPrice: formatCurrency(p.salePrice || p.sellingPrice)
    }));
    
    printBarcodeLabels(formattedProducts, labelSize);
    setShowBarcodeModal(false);
    setSelectedProducts([]);
  };

  const handleExportCSV = () => {
    const csvData = products.map(product => ({
      Name: product.name,
      SKU: product.sku,
      Category: product.categoryName,
      Unit: product.unit,
      'Purchase Price': product.purchasePrice,
      'Selling Price': product.sellingPrice,
      Stock: product.stock,
      'Min Stock': product.lowStockThreshold,
      Description: product.description || ''
    }));

    const headers = Object.keys(csvData[0]).join(',');
    const rows = csvData.map(row => Object.values(row).map(val => `"${val}"`).join(','));
    const csv = [headers, ...rows].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `products-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate file type
    const validation = validateImportFile(file);
    if (!validation.valid) {
      alert(validation.error);
      e.target.value = '';
      return;
    }

    try {
      const { data } = await parseImportFile(file);
      
      const importedProducts = [];
      for (const row of data) {
        const name = row['Name'] || row['name'] || '';
        const categoryName = row['Category'] || row['category'] || '';
        
        if (!name) continue;
        
        const category = categories.find(c => c.name === categoryName);
        
        if (!category) {
          alert(`Category "${categoryName}" not found for product "${name}". Skipping.`);
          continue;
        }

        importedProducts.push({
          name: name,
          categoryId: category.id,
          unit: row['Unit'] || row['unit'] || 'pcs',
          purchasePrice: parseFloat(row['Purchase Price'] || row['purchasePrice'] || row['Purchase'] || 0) || 0,
          salePrice: parseFloat(row['Sale Price'] || row['salePrice'] || row['Selling Price'] || row['sellingPrice'] || row['Sale'] || 0) || 0,
          minStockLevel: parseInt(row['Min Stock'] || row['minStockLevel'] || row['Low Stock'] || row['lowStockThreshold'] || 0) || 0,
          description: row['Description'] || row['description'] || ''
        });
      }

      if (importedProducts.length === 0) {
        alert('No valid products found in file');
        e.target.value = '';
        return;
      }

      for (const product of importedProducts) {
        await window.electronAPI.productsCreate(product);
      }

      dataCache.invalidate('products');
      loadData();
      alert(`Successfully imported ${importedProducts.length} products!`);
    } catch (error) {
      alert('Failed to import file: ' + error.message);
    }
    e.target.value = '';
  };

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-semibold">Products</h1>
        <div className="flex gap-2">
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleImportFile}
            style={{ display: 'none' }}
            id="import-products-file"
          />
          <Button onClick={() => document.getElementById('import-products-file').click()} variant="secondary">
            Import
          </Button>
          <Button onClick={handleExportCSV} variant="secondary">
            Export CSV
          </Button>
          {scannerEnabled && (
            <Button onClick={() => setShowBarcodeModal(true)} variant="secondary">
              <Barcode className="w-4 h-4 mr-2" />
              Print Barcodes
            </Button>
          )}
          <Button onClick={handleAdd}>
            <Plus className="w-4 h-4 mr-2" />
            Add Product
          </Button>
        </div>
      </div>

      <Card className="mb-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Input
            type="text"
            placeholder="Search by name, SKU, or reference..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            icon={Search}
          />
          <Select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
          >
            <option value="">All Categories</option>
            {Array.isArray(categories) && categories.map(cat => (
              <option key={cat.id} value={cat.id}>{cat.name}</option>
            ))}
          </Select>
          <label className="flex items-center gap-2 px-4 py-2 bg-[#f7f7f8] dark:bg-[#18181b] rounded-lg cursor-pointer">
            <input
              type="checkbox"
              checked={showLowStock}
              onChange={(e) => setShowLowStock(e.target.checked)}
              className="w-4 h-4 text-[#636366] dark:text-[#a1a1aa]"
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">Low Stock Only</span>
          </label>
        </div>
      </Card>

      <Card>
        <Table
          headers={scannerEnabled ? ['', 'SKU', 'Reference', 'Name', 'Category', 'Stock', 'Unit', 'Purchase', 'Sale', 'Actions'] : ['SKU', 'Reference', 'Name', 'Category', 'Stock', 'Unit', 'Purchase', 'Sale', 'Actions']}
          data={filteredProducts}
          renderRow={(product) => {
            const status = getStockStatus(product.stock, product.minStockLevel);
            return (
              <>
                {scannerEnabled && (
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selectedProducts.includes(product.id)}
                      onChange={() => handleToggleProductSelection(product.id)}
                      className="w-4 h-4 text-emerald-600 rounded border-gray-300 focus:ring-emerald-500"
                    />
                  </td>
                )}
                <td className="px-4 py-3 text-sm font-mono text-gray-600 dark:text-gray-400">
                  {product.sku}
                </td>
                <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                  {product.referenceNumber}
                </td>
                <td className="px-4 py-3 text-sm font-medium">
                  {product.name}
                </td>
                <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                  {product.categoryName}
                </td>
                <td className="px-4 py-3 text-sm">
                  <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${status.bg} ${status.color}`}>
                    {product.stock === 0 && <AlertCircle className="w-3 h-3" />}
                    {product.stock} / {product.minStockLevel}
                  </span>
                </td>
                <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                  {product.unit}
                </td>
                <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                  {product.purchasePrice.toFixed(2)}
                </td>
                <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                  {product.salePrice.toFixed(2)}
                </td>
                <td className="px-4 py-3 text-sm">
                  <div className="flex gap-2">
                    {scannerEnabled && (
                      <button
                        onClick={() => {
                          setEditingProduct(product);
                          handlePrintBarcodes('single');
                        }}
                        className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
                        title="Print Barcode"
                      >
                        <Barcode className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => handleEdit(product)}
                      className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(product)}
                      className="p-1 hover:bg-gray-100 dark:hover:bg-[#27272a] text-[#636366] dark:text-[#a1a1aa] rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </>
            );
          }}
          emptyMessage="No products found"
        />
      </Card>

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingProduct ? 'Edit Product' : 'Add Product'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Name"
            required
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            error={errors.name}
          />
          <Select
            label="Category"
            required
            value={formData.categoryId}
            onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
            error={errors.categoryId}
          >
            <option value="">Select Category</option>
            {Array.isArray(categories) && categories.map(cat => (
              <option key={cat.id} value={cat.id}>{cat.name}</option>
            ))}
          </Select>
          <div className="flex gap-2">
            <div className="flex-1">
              <Select
                label="Unit"
                required
                value={formData.unit}
                onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
              >
                <option value="">Select Unit</option>
                {Array.isArray(units) && units.map(unit => (
                  <option key={unit.id} value={unit.symbol}>{unit.name} ({unit.symbol})</option>
                ))}
              </Select>
            </div>
            <div className="pt-6">
              <Button type="button" variant="secondary" onClick={handleManageUnits} size="sm">
                Manage Units
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Purchase Price"
              type="number"
              required
              value={formData.purchasePrice}
              onChange={(e) => setFormData({ ...formData, purchasePrice: e.target.value })}
              error={errors.purchasePrice}
              min="1"
              integerOnly={true}
            />
            <Input
              label="Sale Price"
              type="number"
              required
              value={formData.salePrice}
              onChange={(e) => setFormData({ ...formData, salePrice: e.target.value })}
              error={errors.salePrice}
              min="1"
              integerOnly={true}
            />
          </div>
          <Input
            label="Minimum Stock Level"
            type="number"
            required
            value={formData.minStockLevel}
            onChange={(e) => setFormData({ ...formData, minStockLevel: e.target.value })}
            error={errors.minStockLevel}
            min="0"
            integerOnly={true}
          />
          <Input
            label="Description"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          />
          {editingProduct && (
            <div className="p-3 bg-[#f0f0f1] dark:bg-[#27272a] rounded-lg">
              <p className="text-sm text-[#3a3a3c] dark:text-[#a1a1aa]">
                Note: Stock quantity cannot be edited directly. It will be updated through purchase and sale transactions.
              </p>
            </div>
          )}
          <div className="flex gap-2 justify-end pt-4">
            <Button type="button" variant="secondary" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button type="submit">
              {editingProduct ? 'Update' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={showUnitsModal}
        onClose={() => setShowUnitsModal(false)}
        title="Manage Units"
        size="lg"
      >
        <div className="space-y-4">
          <form onSubmit={handleUnitSubmit} className="p-4 bg-[#f7f7f8] dark:bg-[#18181b] rounded-lg space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Unit Name"
                placeholder="e.g., Dozen"
                required
                value={unitFormData.name}
                onChange={(e) => setUnitFormData({ ...unitFormData, name: e.target.value })}
                error={unitErrors.name}
              />
              <Input
                label="Symbol"
                placeholder="e.g., dz"
                required
                value={unitFormData.symbol}
                onChange={(e) => setUnitFormData({ ...unitFormData, symbol: e.target.value })}
                error={unitErrors.symbol}
              />
            </div>
            <Input
              label="Description"
              placeholder="Optional description"
              value={unitFormData.description}
              onChange={(e) => setUnitFormData({ ...unitFormData, description: e.target.value })}
            />
            <div className="flex gap-2 justify-end">
              {editingUnit && (
                <Button type="button" variant="secondary" size="sm" onClick={handleAddUnit}>
                  Cancel Edit
                </Button>
              )}
              <Button type="submit" size="sm">
                {editingUnit ? 'Update Unit' : 'Add Unit'}
              </Button>
            </div>
          </form>

          <div className="max-h-64 overflow-y-auto">
            <Table
              headers={['Name', 'Symbol', 'Description', 'Actions']}
              data={units}
              renderRow={(unit) => (
                <>
                  <td className="px-4 py-3 text-sm font-medium">{unit.name}</td>
                  <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">{unit.symbol}</td>
                  <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">{unit.description || '-'}</td>
                  <td className="px-4 py-3 text-sm">
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleEditUnit(unit)}
                        className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteUnit(unit)}
                        className="p-1 hover:bg-gray-100 dark:hover:bg-[#27272a] text-[#636366] dark:text-[#a1a1aa] rounded"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </>
              )}
              emptyMessage="No units found"
            />
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={showBarcodeModal}
        onClose={() => setShowBarcodeModal(false)}
        title="Print Barcode Labels"
        size="md"
      >
        <div className="space-y-4">
          <div className="p-4 bg-[#f7f7f8] dark:bg-[#18181b] rounded-lg">
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
              Select products from the table using checkboxes, then choose print option below.
            </p>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[#3a3a3c] dark:text-white">
                Selected: {selectedProducts.length} products
              </span>
              <Button variant="secondary" size="sm" onClick={handleSelectAllProducts}>
                {selectedProducts.length === filteredProducts.length ? 'Deselect All' : 'Select All'}
              </Button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Label Size
            </label>
            <div className="flex gap-2">
              {['small', 'medium', 'large'].map(size => (
                <button
                  key={size}
                  onClick={() => setLabelSize(size)}
                  className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors ${
                    labelSize === size
                      ? 'bg-emerald-600 text-white'
                      : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                  }`}
                >
                  {size.charAt(0).toUpperCase() + size.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <Button
              onClick={() => handlePrintBarcodes('selected')}
              disabled={selectedProducts.length === 0}
              variant="secondary"
              className="flex items-center justify-center gap-2"
            >
              <Printer className="w-4 h-4" />
              Print Selected ({selectedProducts.length})
            </Button>
            <Button
              onClick={() => handlePrintBarcodes('all')}
              className="flex items-center justify-center gap-2"
            >
              <Printer className="w-4 h-4" />
              Print All ({filteredProducts.length})
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
