import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../contexts/AppContext';
import Button from '../common/Button';
import Input from '../common/Input';
import Loading from '../common/Loading';
import Modal from '../common/Modal';
import { currencies, searchCurrencies, getCurrencyByCode } from '../../utils/currencies';
import { Search, ChevronDown, UserPlus, Edit2, Trash2, Shield, Database, ScanBarcode } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function SettingsPage() {
  const { settings, updateSettings } = useApp();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    businessName: '',
    businessAddress: '',
    businessPhone: '',
    businessEmail: '',
    businessLogo: '',
    taxRate: 18,
    currencyCode: 'INR',
    currencySymbol: '₹',
    currencyLocale: 'en-IN',
    scannerEnabled: false
  });
  const [message, setMessage] = useState('');
  const [logoPreview, setLogoPreview] = useState('');
  const [showClearModal, setShowClearModal] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [showCurrencyDropdown, setShowCurrencyDropdown] = useState(false);
  const [currencySearch, setCurrencySearch] = useState('');
  const currencyDropdownRef = useRef(null);
  
  // Admin management states
  const [admins, setAdmins] = useState([]);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [showDeleteAdminModal, setShowDeleteAdminModal] = useState(false);
  const [adminToDelete, setAdminToDelete] = useState(null);
  const [editingAdmin, setEditingAdmin] = useState(null);
  const [adminForm, setAdminForm] = useState({ username: '', password: '', confirmPassword: '' });
  const [adminMessage, setAdminMessage] = useState('');

  useEffect(() => {
    if (settings) {
      setFormData({
        businessName: settings.businessName || '',
        businessAddress: settings.businessAddress || '',
        businessPhone: settings.businessPhone || '',
        businessEmail: settings.businessEmail || '',
        businessLogo: settings.businessLogo || '',
        taxRate: settings.taxRate || 18,
        currencyCode: settings.currencyCode || 'INR',
        currencySymbol: settings.currencySymbol || '₹',
        currencyLocale: settings.currencyLocale || 'en-IN',
        scannerEnabled: settings.scannerEnabled === 1 || settings.scannerEnabled === true
      });
      setLogoPreview(settings.businessLogo || '');
    }
    loadAdmins();
  }, [settings]);

  const loadAdmins = async () => {
    try {
      const data = await window.electronAPI.adminsGetAll();
      setAdmins(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to load admins:', error);
    }
  };

  useEffect(() => {
    if (!showCurrencyDropdown) return;
    
    function handleClickOutside(event) {
      if (currencyDropdownRef.current && !currencyDropdownRef.current.contains(event.target)) {
        setShowCurrencyDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showCurrencyDropdown]);

  const handleLogoUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target.result;
      setFormData(prev => ({ ...prev, businessLogo: base64 }));
      setLogoPreview(base64);
    };
    reader.readAsDataURL(file);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    // Validate required fields
    if (!formData.businessName || !formData.businessAddress || !formData.businessPhone) {
      setMessage('❌ Please fill in all required fields');
      setLoading(false);
      return;
    }

    try {
      const result = await updateSettings(formData);

      if (result.success) {
        setMessage('✅ Settings updated successfully! Refreshing...');
        // Reload page to apply currency changes everywhere
        setTimeout(() => {
          window.location.reload();
        }, 1500);
      } else {
        setMessage('❌ Error updating settings: ' + (result.error || 'Unknown error'));
        setLoading(false);
      }
    } catch (error) {
      console.error('Error in handleSubmit:', error);
      setMessage('❌ Error updating settings: ' + error.message);
      setLoading(false);
    }
  };

  const handleCurrencySelect = (currency) => {
    setFormData(prev => ({
      ...prev,
      currencyCode: currency.code,
      currencySymbol: currency.symbol,
      currencyLocale: currency.locale
    }));
    setShowCurrencyDropdown(false);
    setCurrencySearch('');
  };

  const filteredCurrencies = searchCurrencies(currencySearch);
  const selectedCurrency = getCurrencyByCode(formData.currencyCode);

  const handleClearAllData = () => {
    setShowClearModal(true);
    setConfirmText('');
  };

  const handleConfirmClear = async () => {
    if (confirmText !== 'DELETE ALL DATA') {
      alert('Confirmation text did not match. Please type "DELETE ALL DATA" exactly.');
      return;
    }

    setShowClearModal(false);
    setLoading(true);
    setMessage('');

    try {
      const result = await window.electronAPI.clearAllData();
      if (result.success) {
        setMessage('✅ All data has been cleared successfully! Reloading...');
        setTimeout(() => {
          window.location.reload();
        }, 2000);
      } else {
        setMessage('Error clearing data: ' + result.message);
      }
    } catch (error) {
      setMessage('Error clearing data: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Admin Management Functions
  const handleAddAdmin = () => {
    setEditingAdmin(null);
    setAdminForm({ username: '', password: '', confirmPassword: '' });
    setAdminMessage('');
    setShowAdminModal(true);
  };

  const handleEditAdmin = (admin) => {
    setEditingAdmin(admin);
    setAdminForm({ username: admin.username, password: '', confirmPassword: '' });
    setAdminMessage('');
    setShowAdminModal(true);
  };

  const handleDeleteAdminClick = (admin) => {
    setAdminToDelete(admin);
    setShowDeleteAdminModal(true);
  };

  const handleConfirmDeleteAdmin = async () => {
    if (!adminToDelete) return;
    
    try {
      await window.electronAPI.adminsDelete(adminToDelete.id);
      setShowDeleteAdminModal(false);
      setAdminToDelete(null);
      loadAdmins();
    } catch (error) {
      alert('Error deleting admin: ' + error.message);
    }
  };

  const handleSaveAdmin = async () => {
    setAdminMessage('');

    if (!adminForm.username.trim()) {
      setAdminMessage('❌ Username is required');
      return;
    }

    if (!editingAdmin && !adminForm.password) {
      setAdminMessage('❌ Password is required');
      return;
    }

    if (adminForm.password && adminForm.password !== adminForm.confirmPassword) {
      setAdminMessage('❌ Passwords do not match');
      return;
    }

    if (adminForm.password && adminForm.password.length < 4) {
      setAdminMessage('❌ Password must be at least 4 characters');
      return;
    }

    try {
      if (editingAdmin) {
        await window.electronAPI.adminsUpdate(editingAdmin.id, adminForm.username, adminForm.password || null);
      } else {
        await window.electronAPI.adminsCreate(adminForm.username, adminForm.password);
      }
      setShowAdminModal(false);
      loadAdmins();
    } catch (error) {
      setAdminMessage('❌ ' + error.message);
    }
  };

  if (!settings || !settings.id) {
    return (
      <div className="p-6">
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
          <p className="text-red-700 dark:text-red-300 font-semibold">
            ⚠️ Settings not loaded. Please refresh the page.
          </p>
        </div>
        <Loading />
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#3a3a3c] dark:text-white">Settings</h1>
        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Configure your business settings</p>
      </div>

      <div className="max-w-3xl">
        <form onSubmit={handleSubmit} className="bg-[#fefefe] dark:bg-[#111113] rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4 sm:p-6 space-y-4 sm:space-y-6">
          {message && (
            <div className="p-3 sm:p-4 rounded-lg text-sm sm:text-base bg-[#f0f0f1] dark:bg-[#27272a] text-[#3a3a3c] dark:text-[#a1a1aa]">
              {message}
            </div>
          )}

          <Input
            label="Business Name"
            name="businessName"
            value={formData.businessName}
            onChange={handleChange}
            required
            disabled={loading}
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Business Logo
            </label>
            <div className="flex items-center gap-4">
              {logoPreview && (
                <div className="w-24 h-24 border-2 border-gray-300 dark:border-gray-600 rounded-lg overflow-hidden bg-white dark:bg-gray-700 flex items-center justify-center">
                  <img src={logoPreview} alt="Logo" className="max-w-full max-h-full object-contain" />
                </div>
              )}
              <div className="flex-1">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  style={{ display: 'none' }}
                  id="logo-upload"
                  disabled={loading}
                />
                <Button
                  type="button"
                  onClick={() => document.getElementById('logo-upload').click()}
                  variant="secondary"
                  disabled={loading}
                >
                  {logoPreview ? 'Change Logo' : 'Upload Logo'}
                </Button>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Recommended: Square image, max 500KB
                </p>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Business Address <span className="text-red-500">*</span>
            </label>
            <textarea
              name="businessAddress"
              value={formData.businessAddress}
              onChange={handleChange}
              required
              disabled={loading}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 dark:border-[#e8e8ea] dark:border-[#27272a] rounded-lg bg-white dark:bg-[#18181b] text-[#48484a] dark:text-[#48484a] dark:text-[#fafafa] focus:ring-2 focus:ring-[#3f3f46] focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed"
            />
          </div>

          <Input
            label="Business Phone"
            name="businessPhone"
            value={formData.businessPhone}
            onChange={handleChange}
            required
            disabled={loading}
          />

          <Input
            label="Business Email"
            name="businessEmail"
            type="email"
            value={formData.businessEmail}
            onChange={handleChange}
            disabled={loading}
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Currency <span className="text-red-500">*</span>
            </label>
            <div className="relative" ref={currencyDropdownRef}>
              <button
                type="button"
                onClick={() => setShowCurrencyDropdown(!showCurrencyDropdown)}
                disabled={loading}
                className="w-full px-3 py-2 border border-gray-300 dark:border-[#e8e8ea] dark:border-[#27272a] rounded-lg bg-white dark:bg-[#18181b] text-[#48484a] dark:text-[#48484a] dark:text-[#fafafa] focus:ring-2 focus:ring-[#3f3f46] focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-between"
              >
                <span className="flex items-center gap-2">
                  <span className="text-lg">{selectedCurrency.symbol}</span>
                  <span className="font-medium">{selectedCurrency.code}</span>
                  <span className="text-gray-500 dark:text-gray-400">- {selectedCurrency.name}</span>
                </span>
                <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform ${showCurrencyDropdown ? 'rotate-180' : ''}`} />
              </button>

              {showCurrencyDropdown && (
                <div className="absolute z-50 w-full mt-1 bg-[#fefefe] dark:bg-[#111113] border border-gray-300 dark:border-gray-600 rounded-lg shadow-lg max-h-96 overflow-hidden">
                  <div className="p-2 border-b border-gray-200 dark:border-gray-700">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="text"
                        placeholder="Search currency..."
                        value={currencySearch}
                        onChange={(e) => setCurrencySearch(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 border border-gray-300 dark:border-[#e8e8ea] dark:border-[#27272a] rounded-lg bg-white dark:bg-[#18181b] text-[#48484a] dark:text-[#48484a] dark:text-[#fafafa] text-sm focus:ring-2 focus:ring-[#3f3f46] focus:border-transparent"
                        autoFocus
                      />
                    </div>
                  </div>
                  <div className="overflow-y-auto max-h-80">
                    {filteredCurrencies.map((currency) => (
                      <button
                        key={currency.code}
                        type="button"
                        onClick={() => handleCurrencySelect(currency)}
                        className={`w-full px-3 py-2 text-left hover:bg-gray-100 dark:hover:bg-[#27272a] flex items-center gap-3 ${
                          currency.code === formData.currencyCode ? 'bg-[#f0f0f1] dark:bg-[#27272a]' : ''
                        }`}
                      >
                        <span className="text-xl w-8">{currency.symbol}</span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[#3a3a3c] dark:text-white">{currency.code}</span>
                            <span className="text-sm text-gray-500 dark:text-gray-400 truncate">{currency.name}</span>
                          </div>
                        </div>
                        {currency.code === formData.currencyCode && (
                          <svg className="w-5 h-5 text-emerald-600 dark:text-emerald-400" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                        )}
                      </button>
                    ))}
                    {filteredCurrencies.length === 0 && (
                      <div className="px-3 py-8 text-center text-gray-500 dark:text-gray-400">
                        No currencies found
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              This currency will be used throughout the application
            </p>
          </div>

          <Input
            label="Default Tax Rate (%)"
            name="taxRate"
            type="number"
            min="0"
            max="100"
            value={formData.taxRate}
            onChange={handleChange}
            required
            disabled={loading}
            integerOnly={true}
          />

          <div className="p-4 bg-[#f7f7f8] dark:bg-[#18181b] rounded-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-[#f0f0f1] dark:bg-[#27272a] rounded-lg">
                  <ScanBarcode className="w-5 h-5 text-[#636366] dark:text-[#a1a1aa]" />
                </div>
                <div>
                  <h4 className="font-medium text-[#3a3a3c] dark:text-white">Barcode Scanner</h4>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Enable barcode scanning for quick sales</p>
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.scannerEnabled}
                  onChange={(e) => setFormData({ ...formData, scannerEnabled: e.target.checked })}
                  disabled={loading}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-300 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-[#3f3f46] rounded-full peer dark:bg-gray-600 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-emerald-600"></div>
              </label>
            </div>
            {formData.scannerEnabled && (
              <div className="mt-3 p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-lg">
                <p className="text-xs text-emerald-700 dark:text-emerald-300">
                  ✓ Scanner enabled. You can now scan barcodes on the Sales page and print barcode labels from Products page.
                </p>
              </div>
            )}
          </div>

          <div className="flex justify-end space-x-3 sm:space-x-4 pt-4 border-t border-gray-200 dark:border-gray-700">
            <Button type="submit" disabled={loading} className="w-full sm:w-auto">
              {loading ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>

        <div className="bg-[#fefefe] dark:bg-[#111113] rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4 sm:p-6 mt-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-[#f0f0f1] dark:bg-[#27272a] rounded-lg">
                <Database className="w-5 h-5 text-[#636366] dark:text-[#a1a1aa]" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#3a3a3c] dark:text-white">Backup & Restore</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">Manage data backups and restore points</p>
              </div>
            </div>
            <Button onClick={() => navigate('/backup-restore')} icon={Database} size="sm">
              Open Backup Manager
            </Button>
          </div>
          
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
            <p className="text-sm text-blue-900 dark:text-blue-100">
              <strong>Backup System Features:</strong>
            </p>
            <ul className="text-xs text-blue-700 dark:text-blue-300 mt-2 space-y-1 list-disc list-inside">
              <li>Create separate backups for each data category</li>
              <li>Restore specific data without affecting other modules</li>
              <li>Multiple backup versions with timestamps</li>
              <li>Export and import backups to external storage</li>
              <li>View backup history and file sizes</li>
            </ul>
          </div>
        </div>

        {/* Admin Management Section */}
        <div className="bg-[#fefefe] dark:bg-[#111113] rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4 sm:p-6 mt-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-[#f0f0f1] dark:bg-[#27272a] rounded-lg">
                <Shield className="w-5 h-5 text-[#636366] dark:text-[#a1a1aa]" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#3a3a3c] dark:text-white">Admin Management</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">Manage admin accounts</p>
              </div>
            </div>
            <Button onClick={handleAddAdmin} icon={UserPlus} size="sm">
              Add Admin
            </Button>
          </div>
          
          <div className="space-y-3">
            {admins.length === 0 ? (
              <p className="text-center text-gray-500 dark:text-gray-400 py-4">No admins found</p>
            ) : (
              admins.map((admin, index) => (
                <div key={admin.id} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[#f0f0f1] dark:bg-[#27272a] rounded-full flex items-center justify-center">
                      <span className="text-[#636366] dark:text-[#a1a1aa] font-semibold">
                        {admin.username.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium text-[#3a3a3c] dark:text-white">{admin.username}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {index === 0 ? 'Primary Admin' : 'Admin'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleEditAdmin(admin)}
                      className="p-2 hover:bg-gray-100 dark:hover:bg-[#27272a] text-[#636366] dark:text-[#a1a1aa] rounded-lg transition-colors"
                      title="Edit Admin"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    {admins.length > 1 && (
                      <button
                        onClick={() => handleDeleteAdminClick(admin)}
                        className="p-2 hover:bg-gray-100 dark:hover:bg-[#27272a] text-[#636366] dark:text-[#a1a1aa] rounded-lg transition-colors"
                        title="Delete Admin"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-red-50 dark:bg-red-900/20 rounded-lg shadow-sm border-2 border-red-200 dark:border-red-800 p-4 sm:p-6 mt-6">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0">
              <svg className="w-6 h-6 text-red-600 dark:text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-bold text-red-900 dark:text-red-100 mb-2">Danger Zone</h3>
              <p className="text-sm text-red-800 dark:text-red-200 mb-4">
                This action will permanently delete all data from the database including sales, purchases, products, customers, suppliers, and all related records. <strong>Admin accounts will NOT be affected.</strong>
              </p>
              <Button
                variant="danger"
                onClick={handleClearAllData}
                disabled={loading}
                className="w-full sm:w-auto"
              >
                Clear All Data
              </Button>
            </div>
          </div>
        </div>
      </div>

      <Modal
        isOpen={showClearModal}
        onClose={() => setShowClearModal(false)}
        title="⚠️ Confirm Data Deletion"
        size="md"
      >
        <div className="space-y-4">
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
            <p className="text-sm text-red-900 dark:text-red-100 font-semibold mb-2">
              This will permanently delete ALL data:
            </p>
            <ul className="text-sm text-red-800 dark:text-red-200 space-y-1 list-disc list-inside">
              <li>All Sales & Purchases</li>
              <li>All Products & Stock</li>
              <li>All Customers & Suppliers</li>
              <li>All Dues & Payments</li>
              <li>All Returns & Reports</li>
            </ul>
            <p className="text-sm text-green-700 dark:text-green-400 mt-2 font-medium">
              ✓ Admin accounts will NOT be deleted
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Type <span className="font-bold text-red-600">DELETE ALL DATA</span> to confirm:
            </label>
            <Input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE ALL DATA"
              className="font-mono"
            />
          </div>

          <div className="flex gap-3 pt-4">
            <Button
              onClick={() => setShowClearModal(false)}
              variant="secondary"
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              onClick={handleConfirmClear}
              variant="danger"
              disabled={confirmText !== 'DELETE ALL DATA'}
              className="flex-1"
            >
              Delete All Data
            </Button>
          </div>
        </div>
      </Modal>

      {/* Add/Edit Admin Modal */}
      <Modal
        isOpen={showAdminModal}
        onClose={() => setShowAdminModal(false)}
        title={editingAdmin ? 'Edit Admin' : 'Add New Admin'}
        size="md"
      >
        <div className="space-y-4">
          {adminMessage && (
            <div className="p-3 rounded-lg text-sm bg-[#f0f0f1] dark:bg-[#27272a] text-[#3a3a3c] dark:text-[#a1a1aa]">
              {adminMessage}
            </div>
          )}

          <Input
            label="Username"
            value={adminForm.username}
            onChange={(e) => setAdminForm({ ...adminForm, username: e.target.value })}
            placeholder="Enter username"
            required
          />

          <Input
            label={editingAdmin ? 'New Password (leave empty to keep current)' : 'Password'}
            type="password"
            value={adminForm.password}
            onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
            placeholder={editingAdmin ? 'Enter new password (optional)' : 'Enter password'}
            required={!editingAdmin}
          />

          <Input
            label="Confirm Password"
            type="password"
            value={adminForm.confirmPassword}
            onChange={(e) => setAdminForm({ ...adminForm, confirmPassword: e.target.value })}
            placeholder="Confirm password"
            required={!editingAdmin || adminForm.password}
          />

          <div className="flex gap-3 pt-4">
            <Button
              onClick={() => setShowAdminModal(false)}
              variant="secondary"
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveAdmin}
              className="flex-1"
            >
              {editingAdmin ? 'Update Admin' : 'Add Admin'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Admin Confirmation Modal */}
      <Modal
        isOpen={showDeleteAdminModal}
        onClose={() => setShowDeleteAdminModal(false)}
        title="⚠️ Delete Admin"
        size="sm"
      >
        <div className="space-y-4">
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
            <p className="text-sm text-red-900 dark:text-red-100">
              Are you sure you want to delete admin <strong>{adminToDelete?.username}</strong>? This action cannot be undone.
            </p>
          </div>

          <div className="flex gap-3 pt-2">
            <Button
              onClick={() => setShowDeleteAdminModal(false)}
              variant="secondary"
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              onClick={handleConfirmDeleteAdmin}
              variant="danger"
              className="flex-1"
            >
              Delete Admin
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
