const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  dbQuery: (query, params) => ipcRenderer.invoke('db-query', { query, params }),
  dbRun: (query, params) => ipcRenderer.invoke('db-run', { query, params }),
  dbAll: (query, params) => ipcRenderer.invoke('db-all', { query, params }),
  dbGet: (query, params) => ipcRenderer.invoke('db-get', { query, params }),
  
  authLogin: (username, password) => ipcRenderer.invoke('auth-login', { username, password }),
  authChangePassword: (userId, oldPassword, newPassword) => ipcRenderer.invoke('auth-change-password', { userId, oldPassword, newPassword }),
  
  adminsGetAll: () => ipcRenderer.invoke('admins-get-all'),
  adminsCreate: (username, password) => ipcRenderer.invoke('admins-create', { username, password }),
  adminsUpdate: (id, username, password) => ipcRenderer.invoke('admins-update', { id, username, password }),
  adminsDelete: (id) => ipcRenderer.invoke('admins-delete', id),
  
  customersGetAll: () => ipcRenderer.invoke('customers-get-all'),
  customersGetById: (id) => ipcRenderer.invoke('customers-get-by-id', id),
  customersCreate: (data) => ipcRenderer.invoke('customers-create', data),
  customersUpdate: (id, data) => ipcRenderer.invoke('customers-update', { id, data }),
  customersDelete: (id) => ipcRenderer.invoke('customers-delete', id),
  customersGetDetails: (id) => ipcRenderer.invoke('customers-get-details', id),
  
  suppliersGetAll: () => ipcRenderer.invoke('suppliers-get-all'),
  suppliersGetById: (id) => ipcRenderer.invoke('suppliers-get-by-id', id),
  suppliersCreate: (data) => ipcRenderer.invoke('suppliers-create', data),
  suppliersUpdate: (id, data) => ipcRenderer.invoke('suppliers-update', { id, data }),
  suppliersDelete: (id) => ipcRenderer.invoke('suppliers-delete', id),
  suppliersGetDetails: (id) => ipcRenderer.invoke('suppliers-get-details', id),
  
  categoriesGetAll: () => ipcRenderer.invoke('categories-get-all'),
  categoriesGetById: (id) => ipcRenderer.invoke('categories-get-by-id', id),
  categoriesCreate: (data) => ipcRenderer.invoke('categories-create', data),
  categoriesUpdate: (id, data) => ipcRenderer.invoke('categories-update', { id, data }),
  categoriesDelete: (id) => ipcRenderer.invoke('categories-delete', id),
  
  unitsGetAll: () => ipcRenderer.invoke('units-get-all'),
  unitsGetById: (id) => ipcRenderer.invoke('units-get-by-id', id),
  unitsCreate: (data) => ipcRenderer.invoke('units-create', data),
  unitsUpdate: (id, data) => ipcRenderer.invoke('units-update', { id, data }),
  unitsDelete: (id) => ipcRenderer.invoke('units-delete', id),
  
  productsGetAll: () => ipcRenderer.invoke('products-get-all'),
  productsGetById: (id) => ipcRenderer.invoke('products-get-by-id', id),
  productsCreate: (data) => ipcRenderer.invoke('products-create', data),
  productsUpdate: (id, data) => ipcRenderer.invoke('products-update', { id, data }),
  productsDelete: (id) => ipcRenderer.invoke('products-delete', id),
  productsGetDetails: (id) => ipcRenderer.invoke('products-get-details', id),
  
  purchasesGetAll: () => ipcRenderer.invoke('purchases-get-all'),
  purchasesGetById: (id) => ipcRenderer.invoke('purchases-get-by-id', id),
  purchasesGetWithItems: (id) => ipcRenderer.invoke('purchases-get-with-items', id),
  purchasesCreate: (data) => ipcRenderer.invoke('purchases-create', data),
  purchasesUpdate: (id, data) => ipcRenderer.invoke('purchases-update', { id, data }),
  purchasesDelete: (id) => ipcRenderer.invoke('purchases-delete', id),
  purchasesSearch: (searchTerm) => ipcRenderer.invoke('purchases-search', searchTerm),
  purchasesByDateRange: (startDate, endDate) => ipcRenderer.invoke('purchases-by-date-range', { startDate, endDate }),
  purchasesBySupplier: (supplierId) => ipcRenderer.invoke('purchases-by-supplier', supplierId),
  
  purchaseReturnsGetAll: () => ipcRenderer.invoke('purchase-returns-get-all'),
  purchaseReturnsGetById: (id) => ipcRenderer.invoke('purchase-returns-get-by-id', id),
  purchaseReturnsCreate: (data) => ipcRenderer.invoke('purchase-returns-create', data),
  purchaseReturnsDelete: (id) => ipcRenderer.invoke('purchase-returns-delete', id),
  purchaseReturnsByPurchase: (purchaseId) => ipcRenderer.invoke('purchase-returns-by-purchase', purchaseId),
  purchaseReturnsBySupplier: (supplierId) => ipcRenderer.invoke('purchase-returns-by-supplier', supplierId),
  
  purchaseDuesGetAll: () => ipcRenderer.invoke('purchase-dues-get-all'),
  purchaseDuesGetPending: () => ipcRenderer.invoke('purchase-dues-get-pending'),
  purchaseDuesGetById: (id) => ipcRenderer.invoke('purchase-dues-get-by-id', id),
  purchaseDuesGetPayments: (dueId) => ipcRenderer.invoke('purchase-dues-get-payments', dueId),
  purchaseDuesRecordPayment: (data) => ipcRenderer.invoke('purchase-dues-record-payment', data),
  purchaseDuesDeletePayment: (paymentId) => ipcRenderer.invoke('purchase-dues-delete-payment', paymentId),
  purchaseDuesBySupplier: (supplierId) => ipcRenderer.invoke('purchase-dues-by-supplier', supplierId),
  purchaseDuesMarkAsPaid: (dueId) => ipcRenderer.invoke('purchase-dues-mark-as-paid', dueId),
  
  salesGetAll: () => ipcRenderer.invoke('sales-get-all'),
  salesGetById: (id) => ipcRenderer.invoke('sales-get-by-id', id),
  salesGetWithItems: (id) => ipcRenderer.invoke('sales-get-with-items', id),
  salesCreate: (data) => ipcRenderer.invoke('sales-create', data),
  salesUpdate: (id, data) => ipcRenderer.invoke('sales-update', { id, data }),
  salesDelete: (id) => ipcRenderer.invoke('sales-delete', id),
  salesSearch: (searchTerm) => ipcRenderer.invoke('sales-search', searchTerm),
  salesByDateRange: (startDate, endDate) => ipcRenderer.invoke('sales-by-date-range', { startDate, endDate }),
  salesByCustomer: (customerId) => ipcRenderer.invoke('sales-by-customer', customerId),
  
  saleReturnsGetAll: () => ipcRenderer.invoke('sale-returns-get-all'),
  saleReturnsGetById: (id) => ipcRenderer.invoke('sale-returns-get-by-id', id),
  saleReturnsCreate: (data) => ipcRenderer.invoke('sale-returns-create', data),
  saleReturnsDelete: (id) => ipcRenderer.invoke('sale-returns-delete', id),
  saleReturnsBySale: (saleId) => ipcRenderer.invoke('sale-returns-by-sale', saleId),
  saleReturnsByCustomer: (customerId) => ipcRenderer.invoke('sale-returns-by-customer', customerId),
  
  saleDuesGetAll: () => ipcRenderer.invoke('sale-dues-get-all'),
  saleDuesGetPending: () => ipcRenderer.invoke('sale-dues-get-pending'),
  saleDuesGetById: (id) => ipcRenderer.invoke('sale-dues-get-by-id', id),
  saleDuesGetPayments: (dueId) => ipcRenderer.invoke('sale-dues-get-payments', dueId),
  saleDuesRecordPayment: (data) => ipcRenderer.invoke('sale-dues-record-payment', data),
  saleDuesDeletePayment: (paymentId) => ipcRenderer.invoke('sale-dues-delete-payment', paymentId),
  saleDuesByCustomer: (customerId) => ipcRenderer.invoke('sale-dues-by-customer', customerId),
  saleDuesMarkAsPaid: (dueId) => ipcRenderer.invoke('sale-dues-mark-as-paid', dueId),
  
  printReceipt: (receiptData) => ipcRenderer.invoke('print-receipt', receiptData),
  clearAllData: () => ipcRenderer.invoke('clear-all-data'),
  savePDF: (content, fileName) => ipcRenderer.invoke('save-pdf', { content, fileName }),
  
  backupGetMetadata: () => ipcRenderer.invoke('backup-get-metadata'),
  backupCreate: (category) => ipcRenderer.invoke('backup-create', category),
  backupRestore: (category, backupId) => ipcRenderer.invoke('backup-restore', { category, backupId }),
  backupDelete: (category, backupId) => ipcRenderer.invoke('backup-delete', { category, backupId }),
  backupExport: (category, backupId) => ipcRenderer.invoke('backup-export', { category, backupId }),
  backupImport: (category) => ipcRenderer.invoke('backup-import', category),
  
  // Navigation Shortcuts - Simple APIs
  shortcutsGetAll: () => ipcRenderer.invoke('shortcuts-get-all'),
  shortcutsUpdateKeybinding: (id, keybinding) => ipcRenderer.invoke('shortcuts-update-keybinding', { id, keybinding }),
  shortcutsClearKeybinding: (id) => ipcRenderer.invoke('shortcuts-clear-keybinding', id),
  shortcutsResetToDefault: (id) => ipcRenderer.invoke('shortcuts-reset-to-default', id),
  shortcutsResetAll: () => ipcRenderer.invoke('shortcuts-reset-all'),
  shortcutsCheckConflict: (keybinding, excludeId) => ipcRenderer.invoke('shortcuts-check-conflict', { keybinding, excludeId }),
  
  // Auto-Update APIs
  checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  onUpdateDownloading: (callback) => ipcRenderer.on('update-downloading', (event, version) => callback(version)),
  onUpdateProgress: (callback) => ipcRenderer.on('update-progress', (event, progress) => callback(progress)),
  
  // Window Controls for custom title bar
  windowMinimize: () => ipcRenderer.invoke('window-minimize'),
  windowMaximize: () => ipcRenderer.invoke('window-maximize'),
  windowClose: () => ipcRenderer.invoke('window-close'),
  windowIsMaximized: () => ipcRenderer.invoke('window-is-maximized'),
  getSystemInfo: () => ipcRenderer.invoke('system-info:get'),
  
  // License Storage APIs (moved here for better compatibility)
  storageSet: (key, value) => ipcRenderer.invoke('storage:set', key, value),
  storageGet: (key) => ipcRenderer.invoke('storage:get', key),
  storageDelete: (key) => ipcRenderer.invoke('storage:delete', key),
  storageClear: () => ipcRenderer.invoke('storage:clear')
});

// License Activation Storage API (keeping for backward compatibility)
contextBridge.exposeInMainWorld('electron', {
  storage: {
    set: (key, value) => ipcRenderer.invoke('storage:set', key, value),
    get: (key) => ipcRenderer.invoke('storage:get', key),
    delete: (key) => ipcRenderer.invoke('storage:delete', key),
    clear: () => ipcRenderer.invoke('storage:clear')
  }
});
