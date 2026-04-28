import React, { createContext, useState, useContext, useEffect } from 'react';

const AppContext = createContext();

export function AppProvider({ children }) {
  const [settings, setSettings] = useState(null);
  const [walkInCustomer, setWalkInCustomer] = useState(null);

  useEffect(() => {
    loadSettings();
    loadWalkInCustomer();
  }, []);

  const loadSettings = async () => {
    try {
      const result = await window.electronAPI.dbGet(
        'SELECT * FROM settings LIMIT 1',
        []
      );
      // Check if result has an id property (meaning it's a valid settings record)
      if (result && result.id) {
        setSettings(result);
        // Sync currency settings to localStorage for formatters
        const currencySettings = {
          currencyCode: result.currencyCode || 'INR',
          currencySymbol: result.currencySymbol || '₹',
          currencyLocale: result.currencyLocale || 'en-IN'
        };
        localStorage.setItem('appSettings', JSON.stringify(currencySettings));
      } else {
        console.warn('No settings found in database');
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  };

  const loadWalkInCustomer = async () => {
    try {
      const result = await window.electronAPI.dbGet(
        'SELECT * FROM customers WHERE type = ? LIMIT 1',
        ['WalkIn']
      );
      if (result) {
        setWalkInCustomer(result);
      }
    } catch (error) {
      console.error('Error loading WalkIn customer:', error);
    }
  };

  const updateSettings = async (newSettings) => {
    try {
      // Ensure settings exists
      if (!settings || !settings.id) {
        return { success: false, error: 'Settings not loaded. Please refresh the page.' };
      }

      const result = await window.electronAPI.dbRun(
        `UPDATE settings SET 
          businessName = ?, 
          businessAddress = ?, 
          businessPhone = ?, 
          businessEmail = ?,
          businessLogo = ?,
          taxRate = ?,
          currencyCode = ?,
          currencySymbol = ?,
          currencyLocale = ?,
          scannerEnabled = ?,
          updatedAt = CURRENT_TIMESTAMP
        WHERE id = ?`,
        [
          newSettings.businessName,
          newSettings.businessAddress,
          newSettings.businessPhone,
          newSettings.businessEmail,
          newSettings.businessLogo || '',
          newSettings.taxRate,
          newSettings.currencyCode || 'INR',
          newSettings.currencySymbol || '₹',
          newSettings.currencyLocale || 'en-IN',
          newSettings.scannerEnabled ? 1 : 0,
          settings.id
        ]
      );

      // Verify update was successful
      if (!result || result.changes === 0) {
        return { success: false, error: 'Failed to update settings. No rows affected.' };
      }

      await loadSettings();
      return { success: true };
    } catch (error) {
      console.error('Error updating settings:', error);
      return { success: false, error: error.message };
    }
  };

  return (
    <AppContext.Provider value={{ settings, walkInCustomer, updateSettings, loadSettings }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within AppProvider');
  }
  return context;
}
