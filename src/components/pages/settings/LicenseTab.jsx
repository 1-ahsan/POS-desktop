import React, { useState, useEffect, useCallback } from 'react';
import { 
  Key, Shield, Clock, Calendar, CheckCircle, AlertTriangle, 
  RefreshCw, XCircle, Wifi, WifiOff, Timer, Infinity
} from 'lucide-react';
import { getLicenseInfo, triggerHeartbeat, deactivateLicense } from '../../../services/licenseService';
import Button from '../../common/Button';

function formatTimeRemaining(expiresAt) {
  if (!expiresAt) return null;
  
  const now = new Date();
  const expiry = new Date(expiresAt);
  const diffMs = expiry.getTime() - now.getTime();
  
  if (diffMs <= 0) {
    return { expired: true, text: 'Expired', color: 'text-red-600' };
  }
  
  const diffSeconds = Math.floor(diffMs / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);
  const diffMonths = Math.floor(diffDays / 30);
  const diffYears = Math.floor(diffDays / 365);
  
  let text = '';
  let color = 'text-emerald-600';
  
  if (diffYears > 0) {
    const remainingMonths = Math.floor((diffDays % 365) / 30);
    text = `${diffYears} year${diffYears > 1 ? 's' : ''}`;
    if (remainingMonths > 0) {
      text += `, ${remainingMonths} month${remainingMonths > 1 ? 's' : ''}`;
    }
  } else if (diffMonths > 0) {
    const remainingDays = diffDays % 30;
    text = `${diffMonths} month${diffMonths > 1 ? 's' : ''}`;
    if (remainingDays > 0) {
      text += `, ${remainingDays} day${remainingDays > 1 ? 's' : ''}`;
    }
  } else if (diffDays > 0) {
    const remainingHours = diffHours % 24;
    text = `${diffDays} day${diffDays > 1 ? 's' : ''}`;
    if (remainingHours > 0) {
      text += `, ${remainingHours} hour${remainingHours > 1 ? 's' : ''}`;
    }
    if (diffDays <= 7) color = 'text-orange-600';
  } else if (diffHours > 0) {
    const remainingMinutes = diffMinutes % 60;
    text = `${diffHours} hour${diffHours > 1 ? 's' : ''}`;
    if (remainingMinutes > 0) {
      text += `, ${remainingMinutes} minute${remainingMinutes > 1 ? 's' : ''}`;
    }
    color = 'text-orange-600';
  } else if (diffMinutes > 0) {
    text = `${diffMinutes} minute${diffMinutes > 1 ? 's' : ''}`;
    color = 'text-red-600';
  } else {
    text = 'Less than a minute';
    color = 'text-red-600';
  }
  
  return { expired: false, text, color, diffDays, diffHours, diffMinutes };
}

function formatDate(isoString) {
  if (!isoString) return 'N/A';
  try {
    return new Date(isoString).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return 'Invalid date';
  }
}

function InfoCard({ icon: Icon, label, value, subValue, iconColor = 'text-emerald-600', className = '' }) {
  return (
    <div className={`bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4 ${className}`}>
      <div className="flex items-start gap-3">
        <div className={`p-2 rounded-lg bg-white dark:bg-gray-700 shadow-sm ${iconColor}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">
            {label}
          </p>
          <p className="text-sm font-semibold text-gray-900 dark:text-white mt-1 truncate">
            {value}
          </p>
          {subValue && (
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              {subValue}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LicenseTab() {
  const [licenseInfo, setLicenseInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deactivating, setDeactivating] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState(null);
  const [showDeactivateConfirm, setShowDeactivateConfirm] = useState(false);

  const loadLicenseInfo = useCallback(async () => {
    try {
      const info = await getLicenseInfo();
      setLicenseInfo(info);
      if (info?.expiresAt) {
        setTimeRemaining(formatTimeRemaining(info.expiresAt));
      } else {
        setTimeRemaining(null);
      }
    } catch (error) {
      console.error('Failed to load license info:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLicenseInfo();
  }, [loadLicenseInfo]);

  // Update time remaining every minute
  useEffect(() => {
    if (!licenseInfo?.expiresAt) return;
    
    const interval = setInterval(() => {
      setTimeRemaining(formatTimeRemaining(licenseInfo.expiresAt));
    }, 60000); // Update every minute
    
    return () => clearInterval(interval);
  }, [licenseInfo?.expiresAt]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await triggerHeartbeat();
      await loadLicenseInfo();
    } catch (error) {
      console.error('Refresh failed:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const handleDeactivate = async () => {
    setDeactivating(true);
    try {
      const result = await deactivateLicense();
      if (result.success) {
        window.location.reload();
      } else {
        alert(result.error || 'Deactivation failed');
      }
    } catch (error) {
      alert('Deactivation failed: ' + error.message);
    } finally {
      setDeactivating(false);
      setShowDeactivateConfirm(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <RefreshCw className="w-8 h-8 animate-spin text-emerald-600" />
      </div>
    );
  }

  if (!licenseInfo) {
    return (
      <div className="text-center py-12">
        <XCircle className="w-16 h-16 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
          No License Found
        </h3>
        <p className="text-gray-600 dark:text-gray-400">
          Please activate a license to use this application.
        </p>
      </div>
    );
  }

  const isLifetime = licenseInfo.licenseType === 'lifetime' || !licenseInfo.expiresAt;
  const isExpired = timeRemaining?.expired;

  return (
    <div className="space-y-6">
      {/* License Status Header */}
      <div className={`rounded-xl p-6 ${
        isExpired 
          ? 'bg-red-50 dark:bg-red-900/20 border-2 border-red-200 dark:border-red-800'
          : 'bg-emerald-50 dark:bg-emerald-900/20 border-2 border-emerald-200 dark:border-emerald-800'
      }`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className={`p-3 rounded-full ${
              isExpired 
                ? 'bg-red-100 dark:bg-red-900/40' 
                : 'bg-emerald-100 dark:bg-emerald-900/40'
            }`}>
              {isExpired ? (
                <AlertTriangle className="w-8 h-8 text-red-600 dark:text-red-400" />
              ) : (
                <CheckCircle className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
              )}
            </div>
            <div>
              <h2 className={`text-xl font-bold ${
                isExpired 
                  ? 'text-red-900 dark:text-red-100' 
                  : 'text-emerald-900 dark:text-emerald-100'
              }`}>
                {isExpired ? 'License Expired' : 'License Active'}
              </h2>
              <p className={`text-sm ${
                isExpired 
                  ? 'text-red-700 dark:text-red-300' 
                  : 'text-emerald-700 dark:text-emerald-300'
              }`}>
                {isLifetime ? 'Lifetime License - Never Expires' : `Expires: ${formatDate(licenseInfo.expiresAt)}`}
              </p>
            </div>
          </div>
          <Button
            onClick={handleRefresh}
            disabled={refreshing}
            variant="secondary"
            className="flex items-center gap-2"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            Sync
          </Button>
        </div>
      </div>

      {/* Time Remaining - Only for time-bound licenses */}
      {!isLifetime && (
        <div className={`rounded-xl p-6 border-2 ${
          isExpired
            ? 'bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-800'
            : timeRemaining?.diffDays <= 7
              ? 'bg-orange-50 dark:bg-orange-900/10 border-orange-200 dark:border-orange-800'
              : 'bg-blue-50 dark:bg-blue-900/10 border-blue-200 dark:border-blue-800'
        }`}>
          <div className="flex items-center gap-4">
            <div className={`p-3 rounded-full ${
              isExpired
                ? 'bg-red-100 dark:bg-red-900/40'
                : timeRemaining?.diffDays <= 7
                  ? 'bg-orange-100 dark:bg-orange-900/40'
                  : 'bg-blue-100 dark:bg-blue-900/40'
            }`}>
              <Timer className={`w-8 h-8 ${
                isExpired
                  ? 'text-red-600 dark:text-red-400'
                  : timeRemaining?.diffDays <= 7
                    ? 'text-orange-600 dark:text-orange-400'
                    : 'text-blue-600 dark:text-blue-400'
              }`} />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400 uppercase tracking-wide">
                Time Remaining
              </p>
              <p className={`text-2xl font-bold ${timeRemaining?.color || 'text-gray-900 dark:text-white'}`}>
                {timeRemaining?.text || 'Calculating...'}
              </p>
              {!isExpired && timeRemaining?.diffDays <= 7 && (
                <p className="text-sm text-orange-600 dark:text-orange-400 mt-1">
                  ⚠️ Your license is expiring soon. Please renew to continue using the application.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Lifetime Badge */}
      {isLifetime && (
        <div className="rounded-xl p-6 bg-gradient-to-r from-purple-50 to-indigo-50 dark:from-purple-900/20 dark:to-indigo-900/20 border-2 border-purple-200 dark:border-purple-800">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-full bg-purple-100 dark:bg-purple-900/40">
              <Infinity className="w-8 h-8 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-purple-700 dark:text-purple-300 uppercase tracking-wide">
                License Type
              </p>
              <p className="text-2xl font-bold text-purple-900 dark:text-purple-100">
                Lifetime License
              </p>
              <p className="text-sm text-purple-600 dark:text-purple-400 mt-1">
                ✓ This license never expires. Use offline or online - no restrictions.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* License Details Grid */}
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          License Details
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <InfoCard
            icon={Key}
            label="License Key"
            value={licenseInfo.licenseKey || 'N/A'}
            iconColor="text-blue-600"
          />
          <InfoCard
            icon={Shield}
            label="Plan Type"
            value={isLifetime ? 'Lifetime' : 'Time-Bound'}
            subValue={isLifetime ? 'Never expires' : `Valid until ${formatDate(licenseInfo.expiresAt)}`}
            iconColor="text-purple-600"
          />
          <InfoCard
            icon={Calendar}
            label="Expiry Date"
            value={isLifetime ? 'Never' : formatDate(licenseInfo.expiresAt)}
            iconColor={isExpired ? 'text-red-600' : 'text-emerald-600'}
          />
          <InfoCard
            icon={Clock}
            label="Last Validated"
            value={formatDate(licenseInfo.lastValidation)}
            subValue="Server validation"
            iconColor="text-cyan-600"
          />
        </div>
      </div>

      {/* Sync Status */}
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Sync Status
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <InfoCard
            icon={Wifi}
            label="Last Heartbeat"
            value={formatDate(licenseInfo.lastHeartbeat)}
            subValue="Background sync"
            iconColor="text-green-600"
          />
          <InfoCard
            icon={RefreshCw}
            label="Last Synced"
            value={formatDate(licenseInfo.lastSyncedAt)}
            subValue="Data sync with server"
            iconColor="text-indigo-600"
          />
        </div>
      </div>

      {/* Lock Status - if locked */}
      {licenseInfo.lockReason && (
        <div className="rounded-xl p-6 bg-red-50 dark:bg-red-900/20 border-2 border-red-200 dark:border-red-800">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-full bg-red-100 dark:bg-red-900/40">
              <XCircle className="w-8 h-8 text-red-600 dark:text-red-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-red-700 dark:text-red-300 uppercase tracking-wide">
                License Locked
              </p>
              <p className="text-lg font-semibold text-red-900 dark:text-red-100">
                {licenseInfo.lockReason}
              </p>
              <p className="text-sm text-red-600 dark:text-red-400 mt-1">
                Please contact support to resolve this issue.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Deactivate Section */}
      <div className="rounded-xl p-6 bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
          Transfer License
        </h3>
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
          Deactivate this license to use it on another device. This will sign you out and require re-activation.
        </p>
        
        {!showDeactivateConfirm ? (
          <Button
            onClick={() => setShowDeactivateConfirm(true)}
            variant="secondary"
            className="text-red-600 hover:text-red-700 border-red-300 hover:border-red-400"
          >
            Deactivate License
          </Button>
        ) : (
          <div className="flex items-center gap-3">
            <Button
              onClick={handleDeactivate}
              disabled={deactivating}
              variant="danger"
            >
              {deactivating ? 'Deactivating...' : 'Confirm Deactivation'}
            </Button>
            <Button
              onClick={() => setShowDeactivateConfirm(false)}
              variant="secondary"
            >
              Cancel
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
