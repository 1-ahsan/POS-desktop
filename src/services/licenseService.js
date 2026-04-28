import axios from 'axios';
import { importSPKI, jwtVerify } from 'jose';

const config = {
  API_URL: 'https://apexvimlicense.vercel.app/api',
  RSA_PUBLIC_KEY: `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAmnUEjCaRZMPV5ZlDAM5H
nRre6MjlXNU+zU/awF7QZxyqiPhOf98NtY3Eyl9+5dVncNmije39/CM7qqbUmE6f
qdE6DmVF2z1kOF5fAMwjqNIT22mv4/eeV/+t9fAmg2C2Jdj8zqGe2Cf5kadE6+3+
kmXTrctBeIVWfbMhwLEjB7OdtjXl0XvKYqPuVxloPDsbsxnM/kZbIpTaQU03ZvGo
U/Srx6pqiAoVkDFDVqpCw64d+ByvSMfUy76tPB7D9W0sDrc64N9obSXDjsfSKD09
3BsPDkkqbokfQkNimfbcJ5PCL2qXwQqMCCj8f0Kdtg3y5/QuWveZC+6XtiGR/n60
qwIDAQAB
-----END PUBLIC KEY-----`,
  ONLINE_VALIDATION_HOURS: 24,
  HEARTBEAT_INTERVAL_MS: 30 * 60 * 1000,
  STORAGE_KEYS: {
    LICENSE_KEY: 'license_key',
    ACTIVATION_TOKEN: 'activation_token',
    HARDWARE_FINGERPRINT: 'hardware_fingerprint',
    LAST_VALIDATION: 'last_validation',
    LAST_HEARTBEAT: 'last_heartbeat',
    LICENSE_INFO: 'license_info'
  }
};

function withTimeout(promise, ms = 5000) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('Storage timeout')), ms))
  ]);
}

function getStorageAPI() {
  if (window.electron?.storage) {
    return {
      set: window.electron.storage.set,
      get: window.electron.storage.get,
      delete: window.electron.storage.delete,
      clear: window.electron.storage.clear
    };
  }

  if (window.electronAPI?.storageSet) {
    return {
      set: window.electronAPI.storageSet,
      get: window.electronAPI.storageGet,
      delete: window.electronAPI.storageDelete,
      clear: window.electronAPI.storageClear
    };
  }

  return null;
}

const storage = {
  async set(key, value) {
    try {
      const api = getStorageAPI();
      if (!api) return false;
      const result = await withTimeout(api.set(key, value), 3000);
      return result?.success !== false;
    } catch (error) {
      console.error('Storage set error:', key, error);
      return false;
    }
  },
  async get(key) {
    try {
      const api = getStorageAPI();
      if (!api) return null;
      return await withTimeout(api.get(key), 3000);
    } catch (error) {
      console.error('Storage get error:', key, error);
      return null;
    }
  },
  async delete(key) {
    try {
      const api = getStorageAPI();
      if (!api) return false;
      const result = await withTimeout(api.delete(key), 3000);
      return result?.success !== false;
    } catch (error) {
      console.error('Storage delete error:', key, error);
      return false;
    }
  },
  async clear() {
    try {
      const api = getStorageAPI();
      if (!api) return false;
      const result = await withTimeout(api.clear(), 3000);
      return result?.success !== false;
    } catch (error) {
      console.error('Storage clear error:', error);
      return false;
    }
  }
};

let rsaPublicKeyPromise = null;
let cachedHardwareIdentity = null;
let heartbeatTimer = null;
let heartbeatInFlight = null;

const nowIso = () => new Date().toISOString();

async function getSystemInfoFromBridge() {
  if (!window.electronAPI?.getSystemInfo) {
    return null;
  }

  try {
    return await window.electronAPI.getSystemInfo();
  } catch (error) {
    console.warn('System info IPC failed:', error);
    return null;
  }
}

async function getAppVersion() {
  if (window.electronAPI?.getAppVersion) {
    try {
      return await window.electronAPI.getAppVersion();
    } catch (error) {
      console.warn('getAppVersion IPC failed:', error);
    }
  }
  return 'dev';
}

async function generateBrowserFingerprint() {
  try {
    const platform = navigator.platform || 'unknown';
    const hardwareConcurrency = navigator.hardwareConcurrency || 4;
    const screenWidth = window.screen?.width || 1920;
    const screenHeight = window.screen?.height || 1080;
    const colorDepth = window.screen?.colorDepth || 24;
    const userAgent = navigator.userAgent || 'unknown';
    const combined = `POS-APP|${platform}|${hardwareConcurrency}|${screenWidth}x${screenHeight}|${colorDepth}|${userAgent}`;

    const encoder = new TextEncoder();
    const data = encoder.encode(combined);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch (error) {
    console.error('Fingerprint generation error:', error);
    return `fallback-${Date.now()}`;
  }
}

async function buildFallbackSnapshot() {
  return {
    machineName: navigator.platform || 'Unknown machine',
    machineId: null,
    osPlatform: navigator.platform || 'browser',
    osVersion: navigator.userAgent || 'unknown',
    cpuModel: navigator.hardwareConcurrency ? `Logical cores: ${navigator.hardwareConcurrency}` : 'browser',
    macAddresses: [],
    ipAddresses: [],
    appVersion: await getAppVersion(),
    extra: {
      screen: `${window.screen?.width || 0}x${window.screen?.height || 0}`,
      userAgent: navigator.userAgent
    }
  };
}

async function getHardwareIdentity(force = false) {
  if (cachedHardwareIdentity && !force) {
    return cachedHardwareIdentity;
  }

  const systemInfo = await getSystemInfoFromBridge();
  if (systemInfo?.fingerprint) {
    cachedHardwareIdentity = {
      fingerprint: systemInfo.fingerprint,
      snapshot: systemInfo.machineInfo
    };
    return cachedHardwareIdentity;
  }

  const fingerprint = await generateBrowserFingerprint();
  const snapshot = await buildFallbackSnapshot();
  cachedHardwareIdentity = { fingerprint, snapshot };
  return cachedHardwareIdentity;
}

async function verifyActivationTokenSignature(token) {
  try {
    if (!rsaPublicKeyPromise) {
      rsaPublicKeyPromise = importSPKI(config.RSA_PUBLIC_KEY, 'RS256');
    }
    const publicKey = await rsaPublicKeyPromise;
    const { payload } = await jwtVerify(token, publicKey);
    return { valid: true, payload };
  } catch (error) {
    console.error('Activation token verification failed:', error);
    return { valid: false };
  }
}

function shouldPerformOnlineValidation(lastValidationIso) {
  if (!lastValidationIso) return true;
  const lastValidationDate = new Date(lastValidationIso);
  if (Number.isNaN(lastValidationDate.getTime())) return true;
  const diffHours = (Date.now() - lastValidationDate.getTime()) / (1000 * 60 * 60);
  return diffHours >= config.ONLINE_VALIDATION_HOURS;
}

async function applyServerLicenseState(payload = {}) {
  const existing = (await storage.get(config.STORAGE_KEYS.LICENSE_INFO)) || {};
  const updated = {
    ...existing,
    expiresAt: payload.expiresAt ?? existing.expiresAt ?? null,
    licenseType: payload.licenseType || existing.licenseType || 'lifetime',
    lockReason: payload.lockReason || null,
    lastSyncedAt: nowIso()
  };
  await storage.set(config.STORAGE_KEYS.LICENSE_INFO, updated);
  return updated;
}

async function getStoredActivationBundle() {
  const [licenseKey, activationToken, storedFingerprint] = await Promise.all([
    storage.get(config.STORAGE_KEYS.LICENSE_KEY),
    storage.get(config.STORAGE_KEYS.ACTIVATION_TOKEN),
    storage.get(config.STORAGE_KEYS.HARDWARE_FINGERPRINT)
  ]);

  if (!licenseKey || !activationToken) {
    return null;
  }

  const identity = await getHardwareIdentity();
  return {
    licenseKey,
    activationToken,
    hardwareFingerprint: identity?.fingerprint || storedFingerprint,
    machineInfo: identity?.snapshot
  };
}

async function performOnlineValidation(endpoint, payload, options = {}) {
  try {
    const response = await axios.post(`${config.API_URL}/activation/${endpoint}`, payload, {
      timeout: options.timeout || 15000
    });

    const serverOk = (response.data?.success ?? response.data?.valid ?? true) !== false;
    if (serverOk && response.data) {
      await applyServerLicenseState(response.data);
    }

    return {
      success: serverOk,
      payload: response.data
    };
  } catch (error) {
    if (error.response) {
      return {
        success: false,
        blocked: error.response.status === 401 || error.response.status === 403,
        code: error.response.data?.code,
        message: error.response.data?.error
      };
    }
    throw error;
  }
}

async function markOnlineSync(key) {
  await storage.set(key, nowIso());
}

async function clearLicenseCache() {
  await storage.clear();
  cachedHardwareIdentity = null;
  stopLicenseHeartbeat();
}

async function sendHeartbeat(reason = 'scheduled') {
  if (heartbeatInFlight) {
    return heartbeatInFlight;
  }

  heartbeatInFlight = (async () => {
    const bundle = await getStoredActivationBundle();
    if (!bundle) {
      heartbeatInFlight = null;
      return { success: false };
    }

    try {
      const result = await performOnlineValidation('heartbeat', {
        licenseKey: bundle.licenseKey,
        hardwareFingerprint: bundle.hardwareFingerprint,
        activationToken: bundle.activationToken,
        machineInfo: bundle.machineInfo,
        reason
      }, { timeout: 10000 });

      if (result.success) {
        await storage.set(config.STORAGE_KEYS.LAST_HEARTBEAT, nowIso());
      } else if (result.blocked) {
        await clearLicenseCache();
      }

      heartbeatInFlight = null;
      return result;
    } catch (error) {
      console.warn('Heartbeat request failed:', error.message);
      heartbeatInFlight = null;
      return { success: false, networkError: true };
    }
  })();

  return heartbeatInFlight;
}

export function startLicenseHeartbeat() {
  if (heartbeatTimer) {
    return;
  }

  heartbeatTimer = setInterval(() => {
    sendHeartbeat().catch((error) => console.error('Heartbeat loop error:', error));
  }, config.HEARTBEAT_INTERVAL_MS);

  sendHeartbeat('immediate').catch((error) => console.warn('Initial heartbeat failed:', error.message));
}

export function stopLicenseHeartbeat() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
}

export async function activateLicense(rawLicenseKey) {
  const licenseKey = (rawLicenseKey || '').trim();
  if (!licenseKey) {
    return { success: false, error: 'License key is required' };
  }

  try {
    const identity = await getHardwareIdentity(true);
    const fingerprint = identity?.fingerprint || (await generateBrowserFingerprint());
    const payload = {
      licenseKey,
      hardwareFingerprint: fingerprint,
      machineInfo: identity?.snapshot || (await buildFallbackSnapshot())
    };

    const response = await axios.post(`${config.API_URL}/activation/activate`, payload, {
      timeout: 30000
    });

    if (response.data?.success) {
      await storage.set(config.STORAGE_KEYS.LICENSE_KEY, licenseKey);
      await storage.set(config.STORAGE_KEYS.ACTIVATION_TOKEN, response.data.activationToken);
      await storage.set(config.STORAGE_KEYS.HARDWARE_FINGERPRINT, fingerprint);
      await markOnlineSync(config.STORAGE_KEYS.LAST_VALIDATION);
      await storage.set(config.STORAGE_KEYS.LAST_HEARTBEAT, nowIso());
      await applyServerLicenseState(response.data);
      startLicenseHeartbeat();

      return {
        success: true,
        message: response.data.message || 'License activated successfully'
      };
    }

    return {
      success: false,
      error: response.data?.error || 'Activation failed'
    };
  } catch (error) {
    if (error.response) {
      return {
        success: false,
        error: error.response.data?.error || 'Activation failed'
      };
    }

    return {
      success: false,
      error: 'Network error. Please check your internet connection.'
    };
  }
}

export async function validateActivation() {
  try {
    const [
      licenseKey,
      activationToken,
      storedFingerprint,
      lastValidation,
      licenseInfo
    ] = await Promise.all([
      storage.get(config.STORAGE_KEYS.LICENSE_KEY),
      storage.get(config.STORAGE_KEYS.ACTIVATION_TOKEN),
      storage.get(config.STORAGE_KEYS.HARDWARE_FINGERPRINT),
      storage.get(config.STORAGE_KEYS.LAST_VALIDATION),
      storage.get(config.STORAGE_KEYS.LICENSE_INFO)
    ]);

    if (!licenseKey || !activationToken) {
      stopLicenseHeartbeat();
      return {
        valid: false,
        code: 'missing_activation',
        message: 'No activation found. Please enter your license key.'
      };
    }

    const identity = await getHardwareIdentity();
    const hardwareFingerprint = identity?.fingerprint || storedFingerprint;
    if (hardwareFingerprint && !storedFingerprint) {
      await storage.set(config.STORAGE_KEYS.HARDWARE_FINGERPRINT, hardwareFingerprint);
    }

    const tokenResult = await verifyActivationTokenSignature(activationToken);
    if (!tokenResult.valid) {
      stopLicenseHeartbeat();
      return {
        valid: false,
        code: 'invalid_token',
        message: 'Activation data is corrupted. Please re-activate.'
      };
    }

    if (tokenResult.payload.licenseKey && tokenResult.payload.licenseKey !== licenseKey) {
      stopLicenseHeartbeat();
      return {
        valid: false,
        code: 'license_mismatch',
        message: 'Stored activation does not match this license key.'
      };
    }

    if (
      tokenResult.payload.hardwareFingerprint &&
      hardwareFingerprint &&
      tokenResult.payload.hardwareFingerprint !== hardwareFingerprint
    ) {
      stopLicenseHeartbeat();
      return {
        valid: false,
        code: 'fingerprint_mismatch',
        message: 'This license was activated on another machine. Please re-activate.'
      };
    }

    const now = new Date();
    if (licenseInfo?.lockReason) {
      stopLicenseHeartbeat();
      return {
        valid: false,
        code: 'locked',
        message: licenseInfo.lockReason
      };
    }

    // Check token's embedded expiry (for time-bound licenses)
    // Lifetime licenses have no expiresAt, so they never expire
    const tokenExpiry = tokenResult.payload.expiresAt;
    if (tokenExpiry && now > new Date(tokenExpiry)) {
      stopLicenseHeartbeat();
      return {
        valid: false,
        code: 'expired',
        message: 'Your license has expired. Please contact support to renew.'
      };
    }

    // Also check server-synced expiry if available (in case admin changed it)
    if (licenseInfo?.expiresAt && now > new Date(licenseInfo.expiresAt)) {
      stopLicenseHeartbeat();
      return {
        valid: false,
        code: 'expired',
        message: 'Your license has expired. Please contact support to renew.'
      };
    }

    let onlineResult = null;
    const needsOnline = shouldPerformOnlineValidation(lastValidation);

    if (needsOnline) {
      try {
        onlineResult = await performOnlineValidation('validate', {
          licenseKey,
          hardwareFingerprint,
          activationToken,
          machineInfo: identity?.snapshot
        });
      } catch (error) {
        console.warn('Online validation error:', error.message);
        onlineResult = { success: false, networkError: true };
      }

      if (onlineResult?.blocked) {
        await clearLicenseCache();
        return {
          valid: false,
          code: onlineResult.code || 'license_blocked',
          message: onlineResult.message || 'Your license has been locked. Please contact support.'
        };
      }

      if (onlineResult?.success) {
        await markOnlineSync(config.STORAGE_KEYS.LAST_VALIDATION);
      }
    }

    startLicenseHeartbeat();

    return {
      valid: true,
      online: Boolean(needsOnline && onlineResult?.success),
      warning:
        needsOnline && !onlineResult?.success
          ? 'Could not reach the license server. Using offline validation.'
          : undefined,
      licenseInfo: await getLicenseInfo(),
      code: 'ok'
    };
  } catch (error) {
    console.error('Validation error:', error);
    stopLicenseHeartbeat();
    return {
      valid: false,
      code: 'validation_error',
      message: 'Unable to validate license. Please try again.'
    };
  }
}

export async function deactivateLicense() {
  try {
    const bundle = await getStoredActivationBundle();
    if (!bundle) {
      return { success: false, error: 'No activation found' };
    }

    const storedFingerprint = await storage.get(config.STORAGE_KEYS.HARDWARE_FINGERPRINT);
    const hardwareFingerprint = storedFingerprint || bundle.hardwareFingerprint;

    // Try to deactivate on server first
    let serverDeactivated = false;
    try {
      const response = await axios.post(`${config.API_URL}/activation/deactivate`, {
        licenseKey: bundle.licenseKey,
        hardwareFingerprint,
        activationToken: bundle.activationToken
      }, { timeout: 15000 });
      
      serverDeactivated = response.data?.success === true;
      console.log('Server deactivation result:', response.data);
    } catch (error) {
      console.error('Server deactivation failed:', error.response?.data || error.message);
      // If server says activation not found, that's fine - proceed with local clear
      if (error.response?.status === 404) {
        serverDeactivated = true;
      } else {
        return { 
          success: false, 
          error: error.response?.data?.error || 'Failed to deactivate on server. Please check your internet connection.' 
        };
      }
    }

    // Only clear local data if server deactivation succeeded
    if (serverDeactivated) {
      await storage.clear();
      stopLicenseHeartbeat();
      return { success: true, message: 'License deactivated successfully' };
    }

    return { success: false, error: 'Server deactivation failed' };
  } catch (error) {
    console.error('Deactivation error:', error);
    return { success: false, error: 'Deactivation failed' };
  }
}

export async function getLicenseInfo() {
  const [licenseKey, licenseInfo, lastValidation, lastHeartbeat] = await Promise.all([
    storage.get(config.STORAGE_KEYS.LICENSE_KEY),
    storage.get(config.STORAGE_KEYS.LICENSE_INFO),
    storage.get(config.STORAGE_KEYS.LAST_VALIDATION),
    storage.get(config.STORAGE_KEYS.LAST_HEARTBEAT)
  ]);

  if (!licenseKey || !licenseInfo) {
    return null;
  }

  return {
    licenseKey,
    licenseType: licenseInfo.licenseType || 'lifetime',
    expiresAt: licenseInfo.expiresAt || null,
    lockReason: licenseInfo.lockReason || null,
    lastValidation,
    lastHeartbeat,
    lastSyncedAt: licenseInfo.lastSyncedAt || null
  };
}

export async function isActivated() {
  const licenseKey = await storage.get(config.STORAGE_KEYS.LICENSE_KEY);
  return !!licenseKey;
}

export async function triggerHeartbeat() {
  return sendHeartbeat('manual');
}
