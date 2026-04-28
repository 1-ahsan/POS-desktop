import React, { useState } from 'react';
import { Settings, Shield, User, Database, Keyboard, Key } from 'lucide-react';
import BusinessSettingsTab from './settings/BusinessSettingsTab';
import AdminManagementTab from './settings/AdminManagementTab';
import ProfileTab from './settings/ProfileTab';
import BackupRestoreTab from './settings/BackupRestoreTab';
import AccessibilityTab from './settings/AccessibilityTab';
import LicenseTab from './settings/LicenseTab';
import Loading from '../common/Loading';
import { useApp } from '../../contexts/AppContext';
import Button from '../common/Button';
import Input from '../common/Input';
import Modal from '../common/Modal';

export default function SettingsPageNew() {
  const { settings } = useApp();
  const [activeTab, setActiveTab] = useState('business');
  const [showClearModal, setShowClearModal] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const tabs = [
    { id: 'business', label: 'Business Settings', icon: Settings },
    { id: 'license', label: 'License', icon: Key },
    { id: 'admins', label: 'Admin Management', icon: Shield },
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'backup', label: 'Backup & Restore', icon: Database },
    { id: 'accessibility', label: 'Accessibility', icon: Keyboard }
  ];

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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#3a3a3c] dark:text-white">Settings</h1>
        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Manage your application settings</p>
      </div>

      <div className="bg-[#fefefe] dark:bg-[#111113] rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
        <div className="border-b border-gray-200 dark:border-gray-700">
          <div className="flex overflow-x-auto">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-6 py-4 font-medium text-sm whitespace-nowrap border-b-2 transition-colors ${
                    activeTab === tab.id
                      ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
                      : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-6">
          {activeTab === 'business' && <BusinessSettingsTab />}
          {activeTab === 'license' && <LicenseTab />}
          {activeTab === 'admins' && <AdminManagementTab />}
          {activeTab === 'profile' && <ProfileTab />}
          {activeTab === 'backup' && <BackupRestoreTab />}
          {activeTab === 'accessibility' && <AccessibilityTab />}
        </div>
      </div>

      <div className="bg-red-50 dark:bg-red-900/20 rounded-lg shadow-sm border-2 border-red-200 dark:border-red-800 p-6">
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
            >
              Clear All Data
            </Button>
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
    </div>
  );
}
