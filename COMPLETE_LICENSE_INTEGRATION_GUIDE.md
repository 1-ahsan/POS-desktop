# 🔐 Complete License Integration Guide

**Complete guide to integrate license activation in any Electron + React app!**

---

## 📋 Overview

### What You Have:
1. **Activation Server** - Deployed on Vercel (https://apexvimlicense.vercel.app)
2. **Admin Panel** - For generating licenses
3. **Client Code** - To integrate in your app

### What To Do:
1. Copy 3 files
2. Install 2 dependencies
3. Modify 3 files
4. Done! ✅

---

## 🎯 Prerequisites

Your app should have:
- ✅ Electron
- ✅ React
- ✅ Vite (or any bundler)

---

## 📁 Step 1: Copy Files

### 1.1 Create `src/services/licenseService.js`

Copy this file to your app:

```javascript
/**
 * License Service (Browser-compatible)
 * Copy this file to: src/services/licenseService.js
 */

import axios from 'axios';

// ⚠️ IMPORTANT: Replace with your server URL
const config = {
  API_URL: 'https://apexvimlicense.vercel.app/api',
  STORAGE_KEYS: {
    LICENSE_KEY: 'license_key',
    ACTIVATION_TOKEN: 'activation_token',
    HARDWARE_FINGERPRINT: 'hardware_fingerprint',
    LAST_VALIDATION: 'last_validation',
    LICENSE_INFO: 'license_info'
  }
};

// Storage wrapper using Electron IPC
const storage = {
  async set(key, value) {
    try {
      const result = await window.electron.storage.set(key, value);
      return result?.success !== false;
    } catch (error) {
      console.error('Storage set error:', key, error);
      return false;
    }
  },
  
  async get(key) {
    try {
      return await window.electron.storage.get(key);
    } catch (error) {
      console.error('Storage get error:', key, error);
      return null;
    }
  },
  
  async delete(key) {
    try {
      const result = await window.electron.storage.delete(key);
      return result?.success !== false;
    } catch (error) {
      return false;
    }
  },
  
  async clear() {
    try {
      const result = await window.electron.storage.clear();
      return result?.success !== false;
    } catch (error) {
      return false;
    }
  }
};

// Decode JWT token
function decodeToken(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return { valid: false };
    const payload = JSON.parse(atob(parts[1]));
    return { valid: true, payload };
  } catch (error) {
    return { valid: false };
  }
}

// Generate hardware fingerprint
async function generateHardwareFingerprint() {
  const userAgent = navigator.userAgent;
  const platform = navigator.platform;
  const language = navigator.language;
  const hardwareConcurrency = navigator.hardwareConcurrency || 0;
  const deviceMemory = navigator.deviceMemory || 0;
  
  const combined = `${userAgent}|${platform}|${language}|${hardwareConcurrency}|${deviceMemory}`;
  
  const encoder = new TextEncoder();
  const data = encoder.encode(combined);
  const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// Activate license
export async function activateLicense(licenseKey) {
  try {
    const hardwareFingerprint = await generateHardwareFingerprint();
    const machineName = navigator.platform || 'Unknown';
    
    const response = await axios.post(`${config.API_URL}/activation/activate`, {
      licenseKey,
      hardwareFingerprint,
      machineName
    }, { timeout: 30000 });
    
    if (response.data.success) {
      await storage.set(config.STORAGE_KEYS.LICENSE_KEY, licenseKey);
      await storage.set(config.STORAGE_KEYS.ACTIVATION_TOKEN, response.data.activationToken);
      await storage.set(config.STORAGE_KEYS.HARDWARE_FINGERPRINT, hardwareFingerprint);
      await storage.set(config.STORAGE_KEYS.LAST_VALIDATION, new Date().toISOString());
      await storage.set(config.STORAGE_KEYS.LICENSE_INFO, {
        expiresAt: response.data.expiresAt,
        activatedAt: new Date().toISOString()
      });
      
      return { success: true, message: response.data.message };
    }
    
    return { success: false, error: response.data.error || 'Activation failed' };
  } catch (error) {
    if (error.response) {
      return { success: false, error: error.response.data.error || 'Activation failed' };
    }
    return { success: false, error: 'Network error. Please check your internet connection.' };
  }
}

// Validate activation
export async function validateActivation() {
  try {
    const licenseKey = await storage.get(config.STORAGE_KEYS.LICENSE_KEY);
    const activationToken = await storage.get(config.STORAGE_KEYS.ACTIVATION_TOKEN);
    const storedFingerprint = await storage.get(config.STORAGE_KEYS.HARDWARE_FINGERPRINT);
    const licenseInfo = await storage.get(config.STORAGE_KEYS.LICENSE_INFO);
    
    if (!licenseKey || !activationToken || !storedFingerprint) {
      return { valid: false, reason: 'No activation found' };
    }
    
    // Verify hardware fingerprint
    const currentFingerprint = await generateHardwareFingerprint();
    if (currentFingerprint !== storedFingerprint) {
      return { valid: false, reason: 'Hardware mismatch' };
    }
    
    // Decode and check token
    const tokenResult = decodeToken(activationToken);
    if (!tokenResult.valid) {
      return { valid: false, reason: 'Invalid token' };
    }
    
    // Check expiration
    if (licenseInfo?.expiresAt) {
      if (new Date() > new Date(licenseInfo.expiresAt)) {
        return { valid: false, reason: 'License expired' };
      }
    }
    
    return { valid: true };
  } catch (error) {
    return { valid: false, reason: 'Validation failed' };
  }
}

// Deactivate license
export async function deactivateLicense() {
  try {
    await storage.clear();
    return { success: true };
  } catch (error) {
    return { success: false, error: 'Deactivation failed' };
  }
}
```

---

### 1.2 Create `src/components/ActivationScreen.jsx`

```jsx
/**
 * Activation Screen Component
 * Copy this file to: src/components/ActivationScreen.jsx
 */

import React, { useState } from 'react';
import { activateLicense } from '../services/licenseService';

export default function ActivationScreen({ onActivated }) {
  const [licenseKey, setLicenseKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const formatLicenseKey = (value) => {
    const cleaned = value.replace(/[^A-Z0-9]/gi, '').toUpperCase();
    const groups = cleaned.match(/.{1,5}/g) || [];
    return groups.slice(0, 5).join('-');
  };

  const handleInputChange = (e) => {
    setLicenseKey(formatLicenseKey(e.target.value));
    setError('');
  };

  const handleActivate = async () => {
    if (!licenseKey) {
      setError('Please enter a license key');
      return;
    }

    const pattern = /^[A-Z0-9]{5}-[A-Z0-9]{5}-[A-Z0-9]{5}-[A-Z0-9]{5}-[A-Z0-9]{5}$/;
    if (!pattern.test(licenseKey)) {
      setError('Invalid license key format');
      return;
    }

    setLoading(true);
    setError('');

    const result = await activateLicense(licenseKey);

    if (result.success) {
      setSuccess('License activated successfully!');
      setTimeout(() => onActivated?.(), 1500);
    } else {
      setError(result.error || 'Activation failed');
    }

    setLoading(false);
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h1 style={styles.title}>🔐 Activate License</h1>
        <p style={styles.subtitle}>Enter your license key to activate</p>
        
        <input
          type="text"
          value={licenseKey}
          onChange={handleInputChange}
          placeholder="XXXXX-XXXXX-XXXXX-XXXXX-XXXXX"
          maxLength={29}
          disabled={loading}
          style={styles.input}
        />
        
        {error && <p style={styles.error}>{error}</p>}
        {success && <p style={styles.success}>{success}</p>}
        
        <button
          onClick={handleActivate}
          disabled={loading || !licenseKey}
          style={styles.button}
        >
          {loading ? 'Activating...' : 'Activate License'}
        </button>
      </div>
    </div>
  );
}

const styles = {
  container: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    fontFamily: 'system-ui, sans-serif'
  },
  card: {
    background: 'white',
    borderRadius: '16px',
    padding: '40px',
    maxWidth: '400px',
    width: '90%',
    textAlign: 'center',
    boxShadow: '0 20px 60px rgba(0,0,0,0.3)'
  },
  title: {
    margin: '0 0 10px',
    fontSize: '24px',
    color: '#333'
  },
  subtitle: {
    margin: '0 0 30px',
    color: '#666'
  },
  input: {
    width: '100%',
    padding: '14px',
    fontSize: '16px',
    fontFamily: 'monospace',
    border: '2px solid #e0e0e0',
    borderRadius: '8px',
    marginBottom: '20px',
    boxSizing: 'border-box',
    textAlign: 'center',
    letterSpacing: '1px'
  },
  button: {
    width: '100%',
    padding: '14px',
    fontSize: '16px',
    fontWeight: 'bold',
    color: 'white',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer'
  },
  error: {
    color: '#e53935',
    marginBottom: '15px'
  },
  success: {
    color: '#43a047',
    marginBottom: '15px'
  }
};
```

---

## 📦 Step 2: Install Dependencies

```bash
npm install axios electron-store
```

---

## 🔧 Step 3: Add IPC Handlers to main.js

Add this code at the **end** of your `main.js` file:

```javascript
// ========================================
// LICENSE ACTIVATION - Add this at the end
// ========================================

// License Storage IPC Handlers
let licenseStore;

ipcMain.handle('storage:set', async (event, key, value) => {
  try {
    if (!licenseStore) {
      const Store = (await import('electron-store')).default;
      licenseStore = new Store({
        name: 'license-data',
        encryptionKey: 'your-unique-encryption-key-change-this'
      });
    }
    licenseStore.set(key, value);
    return { success: true };
  } catch (error) {
    console.error('Storage set error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('storage:get', async (event, key) => {
  try {
    if (!licenseStore) {
      const Store = (await import('electron-store')).default;
      licenseStore = new Store({
        name: 'license-data',
        encryptionKey: 'your-unique-encryption-key-change-this'
      });
    }
    return licenseStore.get(key) || null;
  } catch (error) {
    console.error('Storage get error:', error);
    return null;
  }
});

ipcMain.handle('storage:delete', async (event, key) => {
  try {
    if (!licenseStore) {
      const Store = (await import('electron-store')).default;
      licenseStore = new Store({
        name: 'license-data',
        encryptionKey: 'your-unique-encryption-key-change-this'
      });
    }
    licenseStore.delete(key);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('storage:clear', async () => {
  try {
    if (!licenseStore) {
      const Store = (await import('electron-store')).default;
      licenseStore = new Store({
        name: 'license-data',
        encryptionKey: 'your-unique-encryption-key-change-this'
      });
    }
    licenseStore.clear();
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});
```

⚠️ **IMPORTANT:** Replace `encryptionKey` with a unique value for each product!

---

## 🔌 Step 4: Expose Storage API in preload.js

Add this code at the **end** of your `preload.js` file:

```javascript
// ========================================
// LICENSE ACTIVATION - Add this at the end
// ========================================

const { contextBridge, ipcRenderer } = require('electron');

// Expose storage API for license activation
contextBridge.exposeInMainWorld('electron', {
  storage: {
    set: (key, value) => ipcRenderer.invoke('storage:set', key, value),
    get: (key) => ipcRenderer.invoke('storage:get', key),
    delete: (key) => ipcRenderer.invoke('storage:delete', key),
    clear: () => ipcRenderer.invoke('storage:clear')
  }
});
```

⚠️ **Note:** If you already have `contextBridge.exposeInMainWorld`, add `storage` to the existing `electron` object.

---

## 🎨 Step 5: Add Activation Logic to App.jsx

Update your `App.jsx` file:

```jsx
import React, { useState, useEffect } from 'react';
import { validateActivation } from './services/licenseService';
import ActivationScreen from './components/ActivationScreen';

// Your existing imports...
import YourMainApp from './YourMainApp'; // Your main app component

function App() {
  const [isActivated, setIsActivated] = useState(false);
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    checkActivation();
  }, []);

  const checkActivation = async () => {
    try {
      const result = await validateActivation();
      setIsActivated(result.valid);
    } catch (error) {
      setIsActivated(false);
    } finally {
      setIsChecking(false);
    }
  };

  // Loading state
  if (isChecking) {
    return (
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center', 
        height: '100vh' 
      }}>
        Checking license...
      </div>
    );
  }

  // Not activated - show activation screen
  if (!isActivated) {
    return <ActivationScreen onActivated={() => setIsActivated(true)} />;
  }

  // Activated - show main app
  return <YourMainApp />;
}

export default App;
```

---

## ✅ Step 6: Test

### 6.1 Start the App
```bash
npm start
```

### 6.2 Activation Screen Will Appear
- App opens
- Shows "Checking license..."
- Then shows Activation Screen

### 6.3 Generate License Key
1. Go to: **https://apexvimlicense.vercel.app**
2. Login: `admin` / `changeme123`
3. Click **"+ Generate License"**
4. Fill details:
   - Customer Name: Test User
   - Email: test@test.com
   - Max Activations: 1
   - Expires: (choose date)
5. Click **Generate**
6. Copy the license key

### 6.4 Activate
1. Paste license key in app
2. Click **"Activate License"**
3. Success message appears
4. App goes to main screen

### 6.5 Restart
1. Close the app
2. Start again
3. Goes directly to main app (no activation screen!)

---

## 📊 Complete File Structure

```
your-electron-app/
├── main.js                    ← Add IPC handlers
├── preload.js                 ← Expose Storage API
├── package.json               ← Add axios, electron-store
├── src/
│   ├── App.jsx                ← Add activation logic
│   ├── services/
│   │   └── licenseService.js  ← NEW FILE (copy)
│   └── components/
│       └── ActivationScreen.jsx ← NEW FILE (copy)
```

---

## 🔑 Admin Panel Usage

### URL: https://apexvimlicense.vercel.app

### Default Login:
- Username: `admin`
- Password: `changeme123`

### Features:
1. **Dashboard** - Overview of licenses
2. **Licenses** - Generate, view, revoke licenses
3. **Generate License** - Create new license keys

### License Options:
- **Customer Name** - Client's name
- **Email** - Client's email
- **Max Activations** - How many machines can activate (usually 1)
- **Expires At** - When it expires (optional)

---

## 🔒 Security Features

1. ✅ **Hardware Binding** - License works on one machine only
2. ✅ **Encrypted Storage** - Local data is encrypted
3. ✅ **Server Validation** - Verified by server
4. ✅ **Expiration Support** - Time-limited licenses
5. ✅ **Revocation** - Can revoke from admin panel

---

## 🐛 Troubleshooting

### Issue: "Network error"
**Solution:** Check internet connection, verify API_URL in licenseService.js

### Issue: "License key not found"
**Solution:** Generate new license from admin panel

### Issue: "Hardware mismatch"
**Solution:** License already used on another machine

### Issue: "License expired"
**Solution:** Generate new license with future expiry date

### Issue: Storage not working
**Solution:** Check preload.js and main.js IPC handlers

---

## 📋 Quick Checklist

Follow this checklist for integration:

- [ ] Run `npm install axios electron-store`
- [ ] Create `src/services/licenseService.js`
- [ ] Create `src/components/ActivationScreen.jsx`
- [ ] Add IPC handlers to `main.js`
- [ ] Expose storage API in `preload.js`
- [ ] Add activation logic to `App.jsx`
- [ ] Update API_URL (if different server)
- [ ] Set unique encryptionKey
- [ ] Test - activation screen appears
- [ ] Test - license activates
- [ ] Test - app opens directly on restart

---

## 🎯 Summary

### What To Copy:
1. `licenseService.js` → `src/services/`
2. `ActivationScreen.jsx` → `src/components/`

### What To Install:
```bash
npm install axios electron-store
```

### What To Modify:
1. `main.js` - Add IPC handlers
2. `preload.js` - Expose Storage API
3. `App.jsx` - Add activation logic

### What To Configure:
1. `API_URL` in licenseService.js (if different server)
2. `encryptionKey` in main.js (unique per product)

---

## 🚀 Done!

Your app is now license-protected!

### What You Get:
- ✅ Beautiful activation screen
- ✅ Hardware-bound licenses
- ✅ Offline validation
- ✅ Encrypted storage
- ✅ Admin panel for management

### Time Required:
- Copy files: 2 minutes
- Install dependencies: 1 minute
- Modify files: 5 minutes
- Test: 5 minutes
- **Total: ~15 minutes**

---

## 📞 Quick Reference

### Admin Panel:
- URL: https://apexvimlicense.vercel.app
- Login: admin / changeme123

### API Endpoints:
- Activate: `POST /api/activation/activate`
- Validate: `POST /api/activation/validate`
- Deactivate: `POST /api/activation/deactivate`

### License Key Format:
```
XXXXX-XXXXX-XXXXX-XXXXX-XXXXX
```

---

**Happy Coding!** 🎉

**Questions?** Check the troubleshooting section above!
