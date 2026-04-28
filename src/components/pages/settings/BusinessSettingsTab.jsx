import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../../contexts/AppContext';
import Button from '../../common/Button';
import Input from '../../common/Input';
import { currencies, searchCurrencies, getCurrencyByCode } from '../../../utils/currencies';
import { Search, ChevronDown, ScanBarcode } from 'lucide-react';

export default function BusinessSettingsTab() {
  const { settings, updateSettings } = useApp();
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
  const [showCurrencyDropdown, setShowCurrencyDropdown] = useState(false);
  const [currencySearch, setCurrencySearch] = useState('');
  const currencyDropdownRef = useRef(null);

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
  }, [settings]);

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

    if (!formData.businessName || !formData.businessAddress || !formData.businessPhone) {
      setMessage('❌ Please fill in all required fields');
      setLoading(false);
      return;
    }

    try {
      const result = await updateSettings(formData);

      if (result.success) {
        setMessage('✅ Settings updated successfully! Refreshing...');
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

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {message && (
        <div className="p-4 rounded-lg bg-[#f0f0f1] dark:bg-[#27272a] text-[#3a3a3c] dark:text-[#a1a1aa]">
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
          className="w-full px-3 py-2 border border-gray-300 dark:border-[#27272a] rounded-lg bg-white dark:bg-[#18181b] text-[#48484a] dark:text-[#fafafa] focus:ring-2 focus:ring-[#3f3f46] focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed"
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
            className="w-full px-3 py-2 border border-gray-300 dark:border-[#27272a] rounded-lg bg-white dark:bg-[#18181b] text-[#48484a] dark:text-[#fafafa] focus:ring-2 focus:ring-[#3f3f46] focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-between"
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
                    className="w-full pl-9 pr-3 py-2 border border-gray-300 dark:border-[#27272a] rounded-lg bg-white dark:bg-[#18181b] text-[#48484a] dark:text-[#fafafa] text-sm focus:ring-2 focus:ring-[#3f3f46] focus:border-transparent"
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

      <div className="flex justify-end pt-4 border-t border-gray-200 dark:border-gray-700">
        <Button type="submit" disabled={loading}>
          {loading ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>
    </form>
  );
}
