/**
 * Activation Screen Component
 * Beautiful UI for license activation
 */

import React, { useState, useEffect } from 'react';
import { activateLicense } from '../services/licenseService';
import CustomTitleBar from './common/CustomTitleBar';
import { ThemeProvider } from '../contexts/ThemeContext';
import './ActivationScreen.css';

export default function ActivationScreen({ onActivated, initialError = '' }) {
  const [licenseKey, setLicenseKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(initialError);
  const [success, setSuccess] = useState('');

  useEffect(() => {
    setError(initialError || '');
  }, [initialError]);

  const formatLicenseKey = (value) => {
    // Remove all non-alphanumeric characters
    const cleaned = value.replace(/[^A-Z0-9]/gi, '').toUpperCase();
    
    // Split into groups of 5
    const groups = cleaned.match(/.{1,5}/g) || [];
    
    // Join with dashes, limit to 5 groups
    return groups.slice(0, 5).join('-');
  };

  const handleInputChange = (e) => {
    const formatted = formatLicenseKey(e.target.value);
    setLicenseKey(formatted);
    setError('');
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text');
    const formatted = formatLicenseKey(pasted);
    setLicenseKey(formatted);
    setError('');
  };

  const handleActivate = async () => {
    // Validation
    if (!licenseKey) {
      setError('Please enter a license key');
      return;
    }

    const pattern = /^[A-Z0-9]{5}-[A-Z0-9]{5}-[A-Z0-9]{5}-[A-Z0-9]{5}-[A-Z0-9]{5}$/;
    if (!pattern.test(licenseKey)) {
      setError('Invalid license key format. Format: XXXXX-XXXXX-XXXXX-XXXXX-XXXXX');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const result = await activateLicense(licenseKey);

      if (result.success) {
        setSuccess('License activated successfully!');
        setTimeout(() => {
          if (onActivated) {
            onActivated();
          }
        }, 1500);
      } else {
        setError(result.error || 'Activation failed');
      }
    } catch (err) {
      setError('An unexpected error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !loading) {
      handleActivate();
    }
  };

  return (
    <ThemeProvider>
      <div className="activation-wrapper flex flex-col h-screen">
        <CustomTitleBar />
        <div className="activation-screen flex-1">
      <div className="activation-card">
        <div className="activation-header">
          <div className="activation-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>
          <h1>Activate Your License</h1>
          <p>Enter your license key to activate the application</p>
        </div>

        <div className="activation-body">
          <div className="input-group">
            <label htmlFor="license-key">License Key</label>
            <input
              id="license-key"
              type="text"
              value={licenseKey}
              onChange={handleInputChange}
              onPaste={handlePaste}
              onKeyPress={handleKeyPress}
              placeholder="XXXXX-XXXXX-XXXXX-XXXXX-XXXXX"
              maxLength={29}
              disabled={loading}
              autoFocus
            />
            <span className="input-hint">
              Format: XXXXX-XXXXX-XXXXX-XXXXX-XXXXX
            </span>
          </div>

          {error && (
            <div className="message error-message">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <line x1="15" y1="9" x2="9" y2="15" />
                <line x1="9" y1="9" x2="15" y2="15" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="message success-message">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
              <span>{success}</span>
            </div>
          )}

          <button
            className="activate-button"
            onClick={handleActivate}
            disabled={loading || !licenseKey}
          >
            {loading ? (
              <>
                <span className="spinner"></span>
                Activating...
              </>
            ) : (
              'Activate License'
            )}
          </button>
        </div>

        <div className="activation-footer">
          <p>
            Don't have a license key?{' '}
            <a href="#" onClick={(e) => e.preventDefault()}>
              Contact Support
            </a>
          </p>
        </div>
      </div>
        </div>
      </div>
    </ThemeProvider>
  );
}
