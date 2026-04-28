const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const { machineIdSync } = require('node-machine-id');
const dbModule = require('./database/db');
const { initAutoUpdater, checkForUpdates } = require('./updater');

let mainWindow;
let db; // Raw sqlite3 database object for services

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    frame: false, // Remove default title bar
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
      zoomFactor: 1.0
    },
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'assets', 'icon.png'),
    title: 'Tradeflow Prime',
    backgroundColor: '#f7f7f8'
  });

  if (process.env.NODE_ENV === 'development' || !app.isPackaged) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, 'dist', 'index.html'));
    // Temporarily enable DevTools in production for debugging
    mainWindow.webContents.openDevTools();
  }

  // Initialize auto-updater after window is ready
  mainWindow.webContents.on('did-finish-load', () => {
    initAutoUpdater(mainWindow);
  });

  // Enable zoom shortcuts
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.control) {
      if (input.key === '=' || input.key === '+') {
        // Zoom in (max 3x)
        const currentZoom = mainWindow.webContents.getZoomFactor();
        const newZoom = Math.min(currentZoom + 0.1, 3.0);
        mainWindow.webContents.setZoomFactor(newZoom);
        event.preventDefault();
      } else if (input.key === '-') {
        // Zoom out (min 0.5x)
        const currentZoom = mainWindow.webContents.getZoomFactor();
        const newZoom = Math.max(currentZoom - 0.1, 0.5);
        mainWindow.webContents.setZoomFactor(newZoom);
        event.preventDefault();
      } else if (input.key === '0') {
        // Reset zoom
        mainWindow.webContents.setZoomFactor(1.0);
        event.preventDefault();
      }
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Window control handlers for custom title bar
ipcMain.handle('window-minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.handle('window-maximize', () => {
  if (mainWindow) {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  }
});

ipcMain.handle('window-close', () => {
  if (mainWindow) mainWindow.close();
});

ipcMain.handle('window-is-maximized', () => {
  return mainWindow ? mainWindow.isMaximized() : false;
});

// IPC handler for manual update check from UI
ipcMain.handle('check-for-updates', async () => {
  try {
    return await checkForUpdates();
  } catch (error) {
    console.error('Manual update check failed:', error);
    throw error;
  }
});

// Get current app version
ipcMain.handle('get-app-version', () => {
  return app.getVersion();
});

app.whenReady().then(() => {
  console.log('App ready, initializing database...');
  dbModule.initDatabase();
  
  // Get raw sqlite3 database object for services
  setTimeout(() => {
    db = dbModule.getDatabase();
    console.log('Database object ready:', !!db);
  }, 500);
  
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

ipcMain.handle('db-query', async (event, { query, params }) => {
  return dbModule.query(query, params);
});

ipcMain.handle('db-run', async (event, { query, params }) => {
  try {
    const result = await dbModule.run(query, params);
    console.log('DB Run successful:', { query: query.substring(0, 50), changes: result.changes });
    return result;
  } catch (error) {
    console.error('DB Run error:', error, 'Query:', query);
    throw error;
  }
});

ipcMain.handle('db-all', async (event, { query, params }) => {
  return dbModule.all(query, params);
});

ipcMain.handle('db-get', async (event, { query, params }) => {
  try {
    const result = await dbModule.get(query, params);
    console.log('DB Get result:', { query: query.substring(0, 50), found: !!result, hasId: result?.id });
    return result;
  } catch (error) {
    console.error('DB Get error:', error, 'Query:', query);
    throw error;
  }
});

ipcMain.handle('auth-login', async (event, { username, password }) => {
  const { login } = require('./services/authService');
  const result = await login(username, password);
  if (!result.success) throw new Error(result.error);
  return result.user;
});

ipcMain.handle('auth-change-password', async (event, { userId, oldPassword, newPassword }) => {
  const { changePassword } = require('./services/authService');
  const result = await changePassword(userId, oldPassword, newPassword);
  if (!result.success) throw new Error(result.error);
  return true;
});

ipcMain.handle('admins-get-all', async () => {
  const { getAllAdmins } = require('./services/authService');
  const result = await getAllAdmins();
  if (!result.success) throw new Error(result.error);
  return result.data;
});

ipcMain.handle('admins-create', async (event, { username, password }) => {
  const { createAdmin } = require('./services/authService');
  const result = await createAdmin(username, password);
  if (!result.success) throw new Error(result.error);
  return result.data;
});

ipcMain.handle('admins-update', async (event, { id, username, password }) => {
  const { updateAdmin } = require('./services/authService');
  const result = await updateAdmin(id, username, password);
  if (!result.success) throw new Error(result.error);
  return true;
});

ipcMain.handle('admins-delete', async (event, id) => {
  const { deleteAdmin } = require('./services/authService');
  const result = await deleteAdmin(id);
  if (!result.success) throw new Error(result.error);
  return true;
});

ipcMain.handle('customers-get-all', async () => {
  const { getAllCustomers } = require('./services/customerService');
  const result = await getAllCustomers();
  if (!result.success) throw new Error(result.error);
  return result.data;
});

ipcMain.handle('customers-get-by-id', async (event, id) => {
  const { getCustomerById } = require('./services/customerService');
  const result = await getCustomerById(id);
  if (!result.success) throw new Error(result.error);
  return result.data;
});

ipcMain.handle('customers-create', async (event, data) => {
  const { createCustomer } = require('./services/customerService');
  const result = await createCustomer(data);
  if (!result.success) throw new Error(result.error);
  return result.data;
});

ipcMain.handle('customers-update', async (event, { id, data }) => {
  const { updateCustomer } = require('./services/customerService');
  const result = await updateCustomer(id, data);
  if (!result.success) throw new Error(result.error);
  return result.data;
});

ipcMain.handle('customers-delete', async (event, id) => {
  const { deleteCustomer } = require('./services/customerService');
  const result = await deleteCustomer(id);
  if (!result.success) throw new Error(result.error);
  return true;
});

ipcMain.handle('customers-get-details', async (event, id) => {
  const { getCustomerDetails } = require('./services/customerService');
  const result = await getCustomerDetails(id);
  if (!result.success) throw new Error(result.error);
  return result.data;
});

ipcMain.handle('suppliers-get-all', async () => {
  const { getAllSuppliers } = require('./services/supplierService');
  const result = await getAllSuppliers();
  if (!result.success) throw new Error(result.error);
  return result.data;
});

ipcMain.handle('suppliers-get-by-id', async (event, id) => {
  const { getSupplierById } = require('./services/supplierService');
  const result = await getSupplierById(id);
  if (!result.success) throw new Error(result.error);
  return result.data;
});

ipcMain.handle('suppliers-create', async (event, data) => {
  const { createSupplier } = require('./services/supplierService');
  const result = await createSupplier(data);
  if (!result.success) throw new Error(result.error);
  return result.data;
});

ipcMain.handle('suppliers-update', async (event, { id, data }) => {
  const { updateSupplier } = require('./services/supplierService');
  const result = await updateSupplier(id, data);
  if (!result.success) throw new Error(result.error);
  return result.data;
});

ipcMain.handle('suppliers-delete', async (event, id) => {
  const { deleteSupplier } = require('./services/supplierService');
  const result = await deleteSupplier(id);
  if (!result.success) throw new Error(result.error);
  return true;
});

ipcMain.handle('suppliers-get-details', async (event, id) => {
  const { getSupplierDetails } = require('./services/supplierService');
  const result = await getSupplierDetails(id);
  if (!result.success) throw new Error(result.error);
  return result.data;
});

ipcMain.handle('categories-get-all', async () => {
  const { getAllCategories } = require('./services/categoryService');
  const result = await getAllCategories();
  if (!result.success) throw new Error(result.error);
  return result.data;
});

ipcMain.handle('categories-get-by-id', async (event, id) => {
  const { getCategoryById } = require('./services/categoryService');
  const result = await getCategoryById(id);
  if (!result.success) throw new Error(result.error);
  return result.data;
});

ipcMain.handle('categories-create', async (event, data) => {
  const { createCategory } = require('./services/categoryService');
  const result = await createCategory(data);
  if (!result.success) throw new Error(result.error);
  return result.data;
});

ipcMain.handle('categories-update', async (event, { id, data }) => {
  const { updateCategory } = require('./services/categoryService');
  const result = await updateCategory(id, data);
  if (!result.success) throw new Error(result.error);
  return result.data;
});

ipcMain.handle('categories-delete', async (event, id) => {
  const { deleteCategory } = require('./services/categoryService');
  const result = await deleteCategory(id);
  if (!result.success) throw new Error(result.error);
  return true;
});

ipcMain.handle('units-get-all', async () => {
  const { getAllUnits } = require('./services/unitService');
  const result = await getAllUnits();
  if (!result.success) throw new Error(result.error);
  return result.data;
});

ipcMain.handle('units-get-by-id', async (event, id) => {
  const { getUnitById } = require('./services/unitService');
  const result = await getUnitById(id);
  if (!result.success) throw new Error(result.error);
  return result.data;
});

ipcMain.handle('units-create', async (event, data) => {
  const { createUnit } = require('./services/unitService');
  const result = await createUnit(data);
  if (!result.success) throw new Error(result.error);
  return result.data;
});

ipcMain.handle('units-update', async (event, { id, data }) => {
  const { updateUnit } = require('./services/unitService');
  const result = await updateUnit(id, data);
  if (!result.success) throw new Error(result.error);
  return result.data;
});

ipcMain.handle('units-delete', async (event, id) => {
  const { deleteUnit } = require('./services/unitService');
  const result = await deleteUnit(id);
  if (!result.success) throw new Error(result.error);
  return true;
});

ipcMain.handle('products-get-all', async () => {
  const { getAllProducts } = require('./services/productService');
  const result = await getAllProducts();
  if (!result.success) throw new Error(result.error);
  return result.data;
});

ipcMain.handle('products-get-by-id', async (event, id) => {
  const { getProductById } = require('./services/productService');
  const result = await getProductById(id);
  if (!result.success) throw new Error(result.error);
  return result.data;
});

ipcMain.handle('products-create', async (event, data) => {
  const { createProduct } = require('./services/productService');
  const result = await createProduct(data);
  if (!result.success) throw new Error(result.error);
  return result.data;
});

ipcMain.handle('products-update', async (event, { id, data }) => {
  const { updateProduct } = require('./services/productService');
  const result = await updateProduct(id, data);
  if (!result.success) throw new Error(result.error);
  return result.data;
});

ipcMain.handle('products-delete', async (event, id) => {
  const { deleteProduct } = require('./services/productService');
  const result = await deleteProduct(id);
  if (!result.success) throw new Error(result.error);
  return true;
});

ipcMain.handle('products-get-details', async (event, id) => {
  const { getProductDetails } = require('./services/productService');
  const result = await getProductDetails(id);
  if (!result.success) throw new Error(result.error);
  return result.data;
});

ipcMain.handle('purchases-get-all', async () => {
  const { getAllPurchases } = require('./services/purchaseService');
  return getAllPurchases(db);
});

ipcMain.handle('purchases-get-by-id', async (event, id) => {
  const { getPurchaseById } = require('./services/purchaseService');
  return getPurchaseById(db, id);
});

ipcMain.handle('purchases-get-with-items', async (event, id) => {
  const { getPurchaseWithItems } = require('./services/purchaseService');
  return getPurchaseWithItems(db, id);
});

ipcMain.handle('purchases-create', async (event, data) => {
  try {
    const { createPurchase } = require('./services/purchaseService');
    return await createPurchase(db, data);
  } catch (error) {
    console.error('Error in purchases-create:', error);
    throw error;
  }
});

ipcMain.handle('purchases-update', async (event, { id, data }) => {
  const { updatePurchase } = require('./services/purchaseService');
  return updatePurchase(db, id, data);
});

ipcMain.handle('purchases-delete', async (event, id) => {
  const { deletePurchase } = require('./services/purchaseService');
  return deletePurchase(db, id);
});

ipcMain.handle('purchases-search', async (event, searchTerm) => {
  const { searchPurchases } = require('./services/purchaseService');
  return searchPurchases(db, searchTerm);
});

ipcMain.handle('purchases-by-date-range', async (event, { startDate, endDate }) => {
  const { getPurchasesByDateRange } = require('./services/purchaseService');
  return getPurchasesByDateRange(db, startDate, endDate);
});

ipcMain.handle('purchases-by-supplier', async (event, supplierId) => {
  const { getPurchasesBySupplier } = require('./services/purchaseService');
  return getPurchasesBySupplier(db, supplierId);
});

ipcMain.handle('purchase-returns-get-all', async () => {
  const { getAllPurchaseReturns } = require('./services/purchaseReturnService');
  return getAllPurchaseReturns(db);
});

ipcMain.handle('purchase-returns-get-by-id', async (event, id) => {
  const { getPurchaseReturnById } = require('./services/purchaseReturnService');
  return getPurchaseReturnById(db, id);
});

ipcMain.handle('purchase-returns-create', async (event, data) => {
  const { createPurchaseReturn } = require('./services/purchaseReturnService');
  return createPurchaseReturn(db, data);
});

ipcMain.handle('purchase-returns-delete', async (event, id) => {
  const { deletePurchaseReturn } = require('./services/purchaseReturnService');
  return deletePurchaseReturn(db, id);
});

ipcMain.handle('purchase-returns-by-purchase', async (event, purchaseId) => {
  const { getReturnsByPurchase } = require('./services/purchaseReturnService');
  return getReturnsByPurchase(db, purchaseId);
});

ipcMain.handle('purchase-returns-by-supplier', async (event, supplierId) => {
  const { getReturnsBySupplier } = require('./services/purchaseReturnService');
  return getReturnsBySupplier(db, supplierId);
});

ipcMain.handle('purchase-dues-get-all', async () => {
  const { getAllPurchaseDues } = require('./services/purchaseDuesService');
  return getAllPurchaseDues(db);
});

ipcMain.handle('purchase-dues-get-pending', async () => {
  const { getPendingPurchaseDues } = require('./services/purchaseDuesService');
  return getPendingPurchaseDues(db);
});

ipcMain.handle('purchase-dues-get-by-id', async (event, id) => {
  const { getDueById } = require('./services/purchaseDuesService');
  return getDueById(db, id);
});

ipcMain.handle('purchase-dues-get-payments', async (event, dueId) => {
  const { getDuePayments } = require('./services/purchaseDuesService');
  return getDuePayments(db, dueId);
});

ipcMain.handle('purchase-dues-record-payment', async (event, data) => {
  const { recordDuePayment } = require('./services/purchaseDuesService');
  return recordDuePayment(db, data);
});

ipcMain.handle('purchase-dues-delete-payment', async (event, paymentId) => {
  const { deleteDuePayment } = require('./services/purchaseDuesService');
  return deleteDuePayment(db, paymentId);
});

ipcMain.handle('purchase-dues-by-supplier', async (event, supplierId) => {
  const { getDuesBySupplier } = require('./services/purchaseDuesService');
  return getDuesBySupplier(db, supplierId);
});

ipcMain.handle('purchase-dues-mark-as-paid', async (event, dueId) => {
  try {
    const { markAsPaid } = require('./services/purchaseDuesService');
    return await markAsPaid(db, dueId);
  } catch (error) {
    console.error('Error in purchase-dues-mark-as-paid:', error);
    throw error;
  }
});

// Sale IPC handlers
ipcMain.handle('sales-get-all', async () => {
  try {
    const { getAllSales } = require('./services/saleService');
    const sales = await getAllSales(db);
    return sales || [];
  } catch (error) {
    console.error('Error in sales-get-all:', error);
    return [];
  }
});

ipcMain.handle('sales-get-by-id', async (event, id) => {
  try {
    const { getSaleById } = require('./services/saleService');
    return await getSaleById(db, id);
  } catch (error) {
    console.error('Error in sales-get-by-id:', error);
    throw error;
  }
});

ipcMain.handle('sales-get-with-items', async (event, id) => {
  try {
    const { getSaleWithItems } = require('./services/saleService');
    return await getSaleWithItems(db, id);
  } catch (error) {
    console.error('Error in sales-get-with-items:', error);
    throw error;
  }
});

ipcMain.handle('sales-create', async (event, data) => {
  try {
    const { createSale } = require('./services/saleService');
    return await createSale(db, data);
  } catch (error) {
    console.error('Error in sales-create:', error);
    throw error;
  }
});

ipcMain.handle('sales-update', async (event, { id, data }) => {
  try {
    const { updateSale } = require('./services/saleService');
    return await updateSale(db, id, data);
  } catch (error) {
    console.error('Error in sales-update:', error);
    throw error;
  }
});

ipcMain.handle('sales-delete', async (event, id) => {
  try {
    const { deleteSale } = require('./services/saleService');
    return await deleteSale(db, id);
  } catch (error) {
    console.error('Error in sales-delete:', error);
    throw error;
  }
});

ipcMain.handle('sales-search', async (event, searchTerm) => {
  try {
    const { searchSales } = require('./services/saleService');
    return await searchSales(db, searchTerm) || [];
  } catch (error) {
    console.error('Error in sales-search:', error);
    return [];
  }
});

ipcMain.handle('sales-by-date-range', async (event, { startDate, endDate }) => {
  try {
    const { getSalesByDateRange } = require('./services/saleService');
    return await getSalesByDateRange(db, startDate, endDate) || [];
  } catch (error) {
    console.error('Error in sales-by-date-range:', error);
    return [];
  }
});

ipcMain.handle('sales-by-customer', async (event, customerId) => {
  try {
    const { getSalesByCustomer } = require('./services/saleService');
    return await getSalesByCustomer(db, customerId) || [];
  } catch (error) {
    console.error('Error in sales-by-customer:', error);
    return [];
  }
});

// Sale Return IPC handlers
ipcMain.handle('sale-returns-get-all', async () => {
  try {
    const { getAllSaleReturns } = require('./services/saleReturnService');
    return await getAllSaleReturns(db) || [];
  } catch (error) {
    console.error('Error in sale-returns-get-all:', error);
    return [];
  }
});

ipcMain.handle('sale-returns-get-by-id', async (event, id) => {
  try {
    const { getSaleReturnById } = require('./services/saleReturnService');
    return await getSaleReturnById(db, id);
  } catch (error) {
    console.error('Error in sale-returns-get-by-id:', error);
    throw error;
  }
});

ipcMain.handle('sale-returns-create', async (event, data) => {
  try {
    const { createSaleReturn } = require('./services/saleReturnService');
    return await createSaleReturn(db, data);
  } catch (error) {
    console.error('Error in sale-returns-create:', error);
    throw error;
  }
});

ipcMain.handle('sale-returns-delete', async (event, id) => {
  try {
    const { deleteSaleReturn } = require('./services/saleReturnService');
    return await deleteSaleReturn(db, id);
  } catch (error) {
    console.error('Error in sale-returns-delete:', error);
    throw error;
  }
});

ipcMain.handle('sale-returns-by-sale', async (event, saleId) => {
  try {
    const { getReturnsBySale } = require('./services/saleReturnService');
    return await getReturnsBySale(db, saleId) || [];
  } catch (error) {
    console.error('Error in sale-returns-by-sale:', error);
    return [];
  }
});

ipcMain.handle('sale-returns-by-customer', async (event, customerId) => {
  try {
    const { getReturnsByCustomer } = require('./services/saleReturnService');
    return await getReturnsByCustomer(db, customerId) || [];
  } catch (error) {
    console.error('Error in sale-returns-by-customer:', error);
    return [];
  }
});

// Sale Dues IPC handlers
ipcMain.handle('sale-dues-get-all', async () => {
  try {
    const { getAllSaleDues } = require('./services/saleDuesService');
    return await getAllSaleDues(db) || [];
  } catch (error) {
    console.error('Error in sale-dues-get-all:', error);
    return [];
  }
});

ipcMain.handle('sale-dues-get-pending', async () => {
  try {
    const { getPendingSaleDues } = require('./services/saleDuesService');
    return await getPendingSaleDues(db) || [];
  } catch (error) {
    console.error('Error in sale-dues-get-pending:', error);
    return [];
  }
});

ipcMain.handle('sale-dues-get-by-id', async (event, id) => {
  try {
    const { getDueById } = require('./services/saleDuesService');
    return await getDueById(db, id);
  } catch (error) {
    console.error('Error in sale-dues-get-by-id:', error);
    throw error;
  }
});

ipcMain.handle('sale-dues-get-payments', async (event, dueId) => {
  try {
    const { getDuePayments } = require('./services/saleDuesService');
    return await getDuePayments(db, dueId) || [];
  } catch (error) {
    console.error('Error in sale-dues-get-payments:', error);
    return [];
  }
});

ipcMain.handle('sale-dues-record-payment', async (event, data) => {
  try {
    const { recordDuePayment } = require('./services/saleDuesService');
    return await recordDuePayment(db, data);
  } catch (error) {
    console.error('Error in sale-dues-record-payment:', error);
    throw error;
  }
});

ipcMain.handle('sale-dues-delete-payment', async (event, paymentId) => {
  try {
    const { deleteDuePayment } = require('./services/saleDuesService');
    return await deleteDuePayment(db, paymentId);
  } catch (error) {
    console.error('Error in sale-dues-delete-payment:', error);
    throw error;
  }
});

ipcMain.handle('sale-dues-by-customer', async (event, customerId) => {
  try {
    const { getDuesByCustomer } = require('./services/saleDuesService');
    return await getDuesByCustomer(db, customerId) || [];
  } catch (error) {
    console.error('Error in sale-dues-by-customer:', error);
    return [];
  }
});

ipcMain.handle('sale-dues-mark-as-paid', async (event, dueId) => {
  try {
    const { markAsPaid } = require('./services/saleDuesService');
    return await markAsPaid(db, dueId);
  } catch (error) {
    console.error('Error in sale-dues-mark-as-paid:', error);
    throw error;
  }
});

ipcMain.handle('print-receipt', async (event, receiptData) => {
  const { printReceipt } = require('./services/receiptService');
  try {
    const settings = await new Promise((resolve, reject) => {
      db.get('SELECT * FROM settings LIMIT 1', [], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
    
    if (settings) {
      receiptData.businessInfo = {
        name: settings.businessName || 'Business Name',
        address: settings.businessAddress || 'Business Address',
        phone: settings.businessPhone || 'Phone Number',
        email: settings.businessEmail || '',
        logo: settings.businessLogo || '' // Base64 logo image
      };
      receiptData.currencyCode = settings.currencyCode || 'PKR';
      receiptData.currencySymbol = settings.currencySymbol || 'Rs';
      receiptData.currencyLocale = settings.currencyLocale || 'en-PK';
    }
  } catch (error) {
    console.error('Error fetching settings for receipt:', error);
  }
  
  return printReceipt(receiptData);
});

ipcMain.handle('clear-all-data', async () => {
  try {
    const { clearAllData } = require('./database/db');
    return await clearAllData();
  } catch (error) {
    console.error('Error in clear-all-data:', error);
    throw error;
  }
});

ipcMain.handle('save-pdf', async (event, { content, fileName }) => {
  try {
    const { filePath, canceled } = await dialog.showSaveDialog(mainWindow, {
      title: 'Save Receipt as PDF',
      defaultPath: path.join(app.getPath('documents'), fileName),
      filters: [
        { name: 'PDF Files', extensions: ['pdf'] },
        { name: 'Text Files', extensions: ['txt'] }
      ]
    });

    if (canceled || !filePath) {
      return { success: false, canceled: true };
    }

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8">
          <style>
            body {
              font-family: 'Courier New', monospace;
              font-size: 12px;
              line-height: 1.4;
              padding: 20px;
              margin: 0;
              max-width: 400px;
            }
            pre {
              white-space: pre-wrap;
              word-wrap: break-word;
              margin: 0;
            }
          </style>
        </head>
        <body>
          <pre>${content}</pre>
        </body>
      </html>
    `;

    if (filePath.endsWith('.pdf')) {
      const printWindow = new BrowserWindow({
        show: false,
        webPreferences: {
          nodeIntegration: false
        }
      });

      await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(htmlContent)}`);
      
      const pdfData = await printWindow.webContents.printToPDF({
        pageSize: 'A4',
        printBackground: true,
        margins: {
          top: 0.5,
          bottom: 0.5,
          left: 0.5,
          right: 0.5
        }
      });

      fs.writeFileSync(filePath, pdfData);
      printWindow.close();
    } else {
      fs.writeFileSync(filePath, content, 'utf-8');
    }

    return { success: true, filePath };
  } catch (error) {
    console.error('Error saving PDF:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('backup-get-metadata', async () => {
  const { getBackupMetadata } = require('./database/backupManager');
  return getBackupMetadata();
});

ipcMain.handle('backup-create', async (event, category) => {
  const { createBackup } = require('./database/backupManager');
  return createBackup(db, category);
});

ipcMain.handle('backup-restore', async (event, { category, backupId }) => {
  const { restoreBackup } = require('./database/backupManager');
  return restoreBackup(db, category, backupId);
});

ipcMain.handle('backup-delete', async (event, { category, backupId }) => {
  const { deleteBackup } = require('./database/backupManager');
  return deleteBackup(category, backupId);
});

ipcMain.handle('backup-export', async (event, { category, backupId }) => {
  const { exportBackup } = require('./database/backupManager');
  const result = await exportBackup(category, backupId);
  
  const { filePath, canceled } = await dialog.showSaveDialog(mainWindow, {
    title: 'Export Backup',
    defaultPath: path.join(app.getPath('documents'), `${category}_backup_${Date.now()}.json`),
    filters: [{ name: 'JSON Files', extensions: ['json'] }]
  });
  
  if (canceled || !filePath) {
    return { success: false, canceled: true };
  }
  
  fs.writeFileSync(filePath, result.data, 'utf8');
  return { success: true, filePath };
});

ipcMain.handle('backup-import', async (event, category) => {
  const { importBackup } = require('./database/backupManager');
  
  const { filePaths, canceled } = await dialog.showOpenDialog(mainWindow, {
    title: 'Import Backup',
    filters: [{ name: 'JSON Files', extensions: ['json'] }],
    properties: ['openFile']
  });
  
  if (canceled || filePaths.length === 0) {
    return { success: false, canceled: true };
  }
  
  const fileData = fs.readFileSync(filePaths[0], 'utf8');
  return importBackup(category, fileData);
});

// Navigation Shortcuts - Simple handlers
ipcMain.handle('shortcuts-get-all', async () => {
  const { getAllShortcuts } = require('./database/shortcutManager');
  return getAllShortcuts(db);
});

ipcMain.handle('shortcuts-update-keybinding', async (event, { id, keybinding }) => {
  const { updateKeybinding } = require('./database/shortcutManager');
  return updateKeybinding(db, id, keybinding);
});

ipcMain.handle('shortcuts-clear-keybinding', async (event, id) => {
  const { clearKeybinding } = require('./database/shortcutManager');
  return clearKeybinding(db, id);
});

ipcMain.handle('shortcuts-reset-to-default', async (event, id) => {
  const { resetToDefault } = require('./database/shortcutManager');
  return resetToDefault(db, id);
});

ipcMain.handle('shortcuts-reset-all', async () => {
  const { resetAllToDefault } = require('./database/shortcutManager');
  return resetAllToDefault(db);
});

ipcMain.handle('shortcuts-check-conflict', async (event, { keybinding, excludeId }) => {
  const { checkConflict } = require('./database/shortcutManager');
  return checkConflict(db, keybinding, excludeId);
});

// License Activation IPC Handlers - encrypted JSON storage + system telemetry
const licenseFilePath = path.join(app.getPath('userData'), 'license-data.json');
const STORAGE_VERSION = 2;
const STORAGE_SALT = 'apexos-license-v2';
let cachedMachineId;
let cachedEncryptionKey;

function getMachineIdentifier() {
  if (cachedMachineId) return cachedMachineId;
  try {
    cachedMachineId = machineIdSync({ original: true });
  } catch (error) {
    console.warn('Machine ID unavailable, falling back to hostname:', error.message);
    cachedMachineId = os.hostname();
  }
  return cachedMachineId;
}

function getEncryptionKey() {
  if (cachedEncryptionKey) return cachedEncryptionKey;
  const machineIdentifier = getMachineIdentifier();
  cachedEncryptionKey = crypto
    .createHash('sha256')
    .update(`${STORAGE_SALT}|${machineIdentifier}`)
    .digest();
  return cachedEncryptionKey;
}

function encryptLicensePayload(data) {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const serialized = JSON.stringify(data || {});
  const encrypted = Buffer.concat([cipher.update(serialized, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return JSON.stringify({
    version: STORAGE_VERSION,
    iv: iv.toString('hex'),
    tag: tag.toString('hex'),
    data: encrypted.toString('hex')
  });
}

function decryptLicensePayload(payload) {
  if (!payload || payload.version !== STORAGE_VERSION) {
    return payload || {};
  }

  const key = getEncryptionKey();
  const iv = Buffer.from(payload.iv, 'hex');
  const tag = Buffer.from(payload.tag, 'hex');
  const encrypted = Buffer.from(payload.data, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
  return JSON.parse(decrypted);
}

function readLicenseData() {
  try {
    if (!fs.existsSync(licenseFilePath)) {
      return {};
    }

    const raw = fs.readFileSync(licenseFilePath, 'utf8');
    if (!raw.trim()) {
      return {};
    }

    try {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === STORAGE_VERSION && parsed.data) {
        return decryptLicensePayload(parsed);
      }
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (error) {
      console.error('Failed to parse license data, resetting file:', error.message);
      return {};
    }
  } catch (error) {
    console.error('Error reading license data:', error);
    return {};
  }
}

function writeLicenseData(data) {
  try {
    const payload = encryptLicensePayload(data || {});
    fs.writeFileSync(licenseFilePath, payload, 'utf8');
    return true;
  } catch (error) {
    console.error('Error writing license data:', error);
    return false;
  }
}

function getNetworkDetails() {
  const interfaces = os.networkInterfaces();
  const macs = new Set();
  const ips = [];

  Object.values(interfaces).forEach((ifaceList) => {
    (ifaceList || []).forEach((iface) => {
      if (!iface || iface.internal) return;
      if (iface.mac && iface.mac !== '00:00:00:00:00:00') {
        macs.add(iface.mac.toLowerCase());
      }
      if (iface.address) {
        ips.push(iface.address);
      }
    });
  });

  return {
    macAddresses: Array.from(macs).sort(),
    ipAddresses: ips
  };
}

function collectSystemIdentity() {
  const machineId = getMachineIdentifier();
  const platform = os.platform();
  const release = os.release();
  const osVersion = typeof os.version === 'function' ? os.version() : `${platform} ${release}`;
  const cpuModel = os.cpus()?.[0]?.model || 'Unknown CPU';
  const hostname = os.hostname();
  const { macAddresses, ipAddresses } = getNetworkDetails();

  const fingerprintSource = [machineId, hostname, platform, release, cpuModel, macAddresses.join('|')].join('|');
  const fingerprint = crypto.createHash('sha256').update(fingerprintSource).digest('hex');

  let timezone = null;
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch (error) {
    timezone = null;
  }

  let username = null;
  try {
    username = os.userInfo().username;
  } catch (error) {
    username = null;
  }

  return {
    fingerprint,
    machineInfo: {
      machineName: hostname,
      machineId,
      osPlatform: platform,
      osVersion,
      cpuModel,
      macAddresses,
      ipAddresses,
      appVersion: app.getVersion(),
      extra: {
        arch: os.arch(),
        totalMem: os.totalmem(),
        user: username,
        timezone
      }
    },
    collectedAt: new Date().toISOString()
  };
}

ipcMain.handle('system-info:get', async () => {
  return collectSystemIdentity();
});

ipcMain.handle('storage:set', async (event, key, value) => {
  try {
    const data = readLicenseData();
    data[key] = value;
    const success = writeLicenseData(data);
    console.log('Storage set:', key, success ? 'success' : 'failed');
    return { success };
  } catch (error) {
    console.error('Storage set error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('storage:get', async (event, key) => {
  try {
    const data = readLicenseData();
    const value = data[key];
    console.log('Storage get:', key, value !== undefined ? 'found' : 'not found');
    return value !== undefined ? value : null;
  } catch (error) {
    console.error('Storage get error:', error);
    return null;
  }
});

ipcMain.handle('storage:delete', async (event, key) => {
  try {
    const data = readLicenseData();
    delete data[key];
    const success = writeLicenseData(data);
    return { success };
  } catch (error) {
    console.error('Storage delete error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('storage:clear', async () => {
  try {
    const success = writeLicenseData({});
    return { success };
  } catch (error) {
    console.error('Storage clear error:', error);
    return { success: false, error: error.message };
  }
});
