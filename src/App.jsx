import React, { useState, useEffect, useCallback } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { AppProvider } from './contexts/AppContext';
import { ShortcutProvider } from './contexts/ShortcutContext';
import ErrorBoundary from './components/common/ErrorBoundary';
import CustomTitleBar from './components/common/CustomTitleBar';
import LoginPage from './components/pages/LoginPage';
import DashboardPage from './components/pages/DashboardPage';
import CustomersPage from './components/pages/CustomersPage';
import SuppliersPage from './components/pages/SuppliersPage';
import CategoriesPage from './components/pages/CategoriesPage';
import ProductsPage from './components/pages/ProductsPage';
import SalesPage from './components/pages/SalesPage';
import SaleReturnsPage from './components/pages/SaleReturnsPage';
import SaleDuesPage from './components/pages/SaleDuesPage';
import SaleReportPage from './components/pages/SaleReportPage';
import PurchasesPage from './components/pages/PurchasesPage';
import PurchaseReturnsPage from './components/pages/PurchaseReturnsPage';
import PurchaseDuesPage from './components/pages/PurchaseDuesPage';
import PurchaseReportPage from './components/pages/PurchaseReportPage';
import SettingsPage from './components/pages/SettingsPageNew';
import BackupRestorePage from './components/pages/BackupRestorePage';
import ProtectedRoute from './components/common/ProtectedRoute';
import LowStockNotification from './components/common/LowStockNotification';

// License Activation
import { validateActivation } from './services/licenseService';
import ActivationScreen from './components/ActivationScreen';

const LICENSE_CODE_MESSAGES = {
  missing_activation: 'No activation record found for this device.',
  invalid_token: 'Activation data is corrupted. Please re-activate.',
  license_mismatch: 'Saved license key does not match the activation payload.',
  fingerprint_mismatch: 'This license belongs to another machine. Please activate again.',
  offline_expired: 'Offline grace period has ended. Connect to the internet to re-validate.',
  expired: 'Your license subscription has expired.',
  locked: 'This license has been locked by the administrator.',
  license_blocked: 'This license has been blocked by the server.',
  validation_error: 'License validation failed. Please try again.'
};

function describeLicenseCode(code) {
  if (!code) return '';
  return LICENSE_CODE_MESSAGES[code] || 'License validation failed. Please try again.';
}

function formatDateTime(isoString) {
  if (!isoString) return null;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString();
}

function relativeTimeFromNow(isoString) {
  if (!isoString) return null;
  const target = new Date(isoString);
  if (Number.isNaN(target.getTime())) return null;
  const diffMs = target.getTime() - Date.now();
  const diffHours = Math.round(diffMs / (1000 * 60 * 60));
  if (Math.abs(diffHours) < 24) {
    return `${diffHours}h`;
  }
  const diffDays = Math.round(diffHours / 24);
  return `${diffDays}d`;
}

function maskLicenseKey(key) {
  if (!key) return '';
  if (key.length <= 10) return key;
  return `${key.slice(0, 5)}...${key.slice(-5)}`;
}

function App() {
  const [isActivated, setIsActivated] = useState(false);
  const [isChecking, setIsChecking] = useState(true);
  const [licenseInfo, setLicenseInfo] = useState(null);
  const [licenseWarning, setLicenseWarning] = useState('');
  const [activationError, setActivationError] = useState('');
  const [isRefreshingLicense, setIsRefreshingLicense] = useState(false);

  const checkActivation = useCallback(async (options = {}) => {
    const background = options.background ?? false;
    if (background) {
      setIsRefreshingLicense(true);
    } else {
      setIsChecking(true);
    }

    try {
      const result = await validateActivation();
      setIsActivated(result.valid);
      setLicenseInfo(result.licenseInfo || null);
      setLicenseWarning(result.warning || '');

      if (!result.valid) {
        const failureMessage = result.message || describeLicenseCode(result.code);
        if (failureMessage) {
          console.warn('Activation check:', failureMessage);
        }
        setActivationError(failureMessage || 'License validation failed.');
      } else {
        setActivationError('');
      }
    } catch (error) {
      console.error('Activation check error:', error);
      setIsActivated(false);
      setLicenseInfo(null);
      setLicenseWarning('');
      setActivationError('Could not verify license. Please try again.');
    } finally {
      if (background) {
        setIsRefreshingLicense(false);
      } else {
        setIsChecking(false);
      }
    }
  }, []);

  useEffect(() => {
    checkActivation();
  }, [checkActivation]);

  const handleActivationComplete = useCallback(() => {
    checkActivation();
  }, [checkActivation]);

  const handleLicenseRefresh = useCallback(() => {
    checkActivation({ background: true });
  }, [checkActivation]);

  const renderLicenseBanner = () => {
    if (!licenseInfo && !licenseWarning) {
      return null;
    }

    const isLifetime = licenseInfo?.licenseType === 'lifetime' || !licenseInfo?.expiresAt;
    const isExpired = licenseInfo?.expiresAt && new Date(licenseInfo.expiresAt) < new Date();
    
    const severityClasses = licenseWarning || isExpired
      ? 'bg-amber-500/10 border border-amber-400/40 text-amber-50'
      : 'bg-emerald-500/10 border border-emerald-400/40 text-emerald-50';

    // Calculate time remaining for time-bound licenses
    let timeRemainingText = '';
    if (!isLifetime && licenseInfo?.expiresAt && !isExpired) {
      const now = new Date();
      const expiry = new Date(licenseInfo.expiresAt);
      const diffMs = expiry.getTime() - now.getTime();
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      const diffHours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      
      if (diffDays > 30) {
        const months = Math.floor(diffDays / 30);
        timeRemainingText = `${months} month${months > 1 ? 's' : ''} remaining`;
      } else if (diffDays > 0) {
        timeRemainingText = `${diffDays} day${diffDays > 1 ? 's' : ''} remaining`;
      } else if (diffHours > 0) {
        timeRemainingText = `${diffHours} hour${diffHours > 1 ? 's' : ''} remaining`;
      }
    }

    const statusText = isExpired 
      ? '⚠️ License Expired' 
      : isLifetime 
        ? '✓ Lifetime License' 
        : `✓ Active${timeRemainingText ? ` • ${timeRemainingText}` : ''}`;

    return (
      <div className={`px-4 py-2 text-sm flex items-center gap-3 ${severityClasses}`}>
        <span className="font-semibold uppercase tracking-wide text-xs">License</span>
        <span>{licenseWarning || statusText}</span>
        <span className="text-xs opacity-70">
          Key: {maskLicenseKey(licenseInfo?.licenseKey)}
        </span>
        <button
          type="button"
          className="ml-auto text-xs font-semibold uppercase tracking-wide border border-white/40 rounded px-2 py-1 bg-white/10 hover:bg-white/20 transition disabled:opacity-60"
          onClick={handleLicenseRefresh}
          disabled={isRefreshingLicense}
        >
          {isRefreshingLicense ? 'Syncing...' : 'Sync'}
        </button>
      </div>
    );
  };

  // Show loading while checking license
  if (isChecking) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        fontSize: '18px',
        color: '#666',
        fontFamily: 'system-ui, -apple-system, sans-serif'
      }}>
        Checking license...
      </div>
    );
  }

  // Show activation screen if not activated
  if (!isActivated) {
    return <ActivationScreen onActivated={handleActivationComplete} initialError={activationError} />;
  }

  // Show main app if activated
  return (
    <ErrorBoundary>
      <HashRouter>
        <ThemeProvider>
          <div className="flex flex-col h-screen overflow-hidden">
            <CustomTitleBar />
            <div className="flex-1 overflow-hidden">
          <AuthProvider>
            <AppProvider>
              <ShortcutProvider>
                <Routes>
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
                  <Route path="/customers" element={<ProtectedRoute><CustomersPage /></ProtectedRoute>} />
                  <Route path="/suppliers" element={<ProtectedRoute><SuppliersPage /></ProtectedRoute>} />
                  <Route path="/categories" element={<ProtectedRoute><CategoriesPage /></ProtectedRoute>} />
                  <Route path="/products" element={<ProtectedRoute><ProductsPage /></ProtectedRoute>} />
                  <Route path="/sales" element={<ProtectedRoute><SalesPage /></ProtectedRoute>} />
                  <Route path="/sale-returns" element={<ProtectedRoute><SaleReturnsPage /></ProtectedRoute>} />
                  <Route path="/sale-dues" element={<ProtectedRoute><SaleDuesPage /></ProtectedRoute>} />
                  <Route path="/sale-report" element={<ProtectedRoute><SaleReportPage /></ProtectedRoute>} />
                  <Route path="/purchases" element={<ProtectedRoute><PurchasesPage /></ProtectedRoute>} />
                  <Route path="/purchase-returns" element={<ProtectedRoute><PurchaseReturnsPage /></ProtectedRoute>} />
                  <Route path="/purchase-dues" element={<ProtectedRoute><PurchaseDuesPage /></ProtectedRoute>} />
                  <Route path="/purchase-report" element={<ProtectedRoute><PurchaseReportPage /></ProtectedRoute>} />
                  <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
                  <Route path="/backup-restore" element={<ProtectedRoute><BackupRestorePage /></ProtectedRoute>} />
                  <Route path="/" element={<Navigate to="/login" replace />} />
                </Routes>
                <LowStockNotification />
              </ShortcutProvider>
            </AppProvider>
          </AuthProvider>
            </div>
          </div>
        </ThemeProvider>
      </HashRouter>
    </ErrorBoundary>
  );
}

export default App;
