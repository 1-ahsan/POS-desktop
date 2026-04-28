const { v4: uuidv4 } = require('uuid');

// Sirf Navigation Shortcuts - Simple!
const DEFAULT_SHORTCUTS = [
  { commandKey: 'nav.dashboard', label: 'Dashboard', route: '/dashboard', defaultKey: 'Ctrl+Shift+D' },
  { commandKey: 'nav.sales', label: 'Sales', route: '/sales', defaultKey: 'Ctrl+Shift+S' },
  { commandKey: 'nav.purchases', label: 'Purchases', route: '/purchases', defaultKey: 'Ctrl+Shift+P' },
  { commandKey: 'nav.products', label: 'Products', route: '/products', defaultKey: 'Ctrl+Shift+R' },
  { commandKey: 'nav.customers', label: 'Customers', route: '/customers', defaultKey: 'Ctrl+Shift+C' },
  { commandKey: 'nav.suppliers', label: 'Suppliers', route: '/suppliers', defaultKey: 'Ctrl+Shift+U' },
  { commandKey: 'nav.categories', label: 'Categories', route: '/categories', defaultKey: 'Ctrl+Shift+T' },
  { commandKey: 'nav.settings', label: 'Settings', route: '/settings', defaultKey: 'Ctrl+,' },
  { commandKey: 'nav.saleDues', label: 'Sale Dues', route: '/sale-dues', defaultKey: null },
  { commandKey: 'nav.purchaseDues', label: 'Purchase Dues', route: '/purchase-dues', defaultKey: null },
  { commandKey: 'nav.saleReturns', label: 'Sale Returns', route: '/sale-returns', defaultKey: null },
  { commandKey: 'nav.purchaseReturns', label: 'Purchase Returns', route: '/purchase-returns', defaultKey: null },
  { commandKey: 'nav.saleReport', label: 'Sale Report', route: '/sale-report', defaultKey: null },
  { commandKey: 'nav.purchaseReport', label: 'Purchase Report', route: '/purchase-report', defaultKey: null },
];

// Simple table for navigation shortcuts
function initShortcutTables(db) {
  return new Promise((resolve, reject) => {
    db.run(`CREATE TABLE IF NOT EXISTS navigation_shortcuts (
      id TEXT PRIMARY KEY,
      commandKey TEXT UNIQUE NOT NULL,
      label TEXT NOT NULL,
      route TEXT NOT NULL,
      keybinding TEXT,
      defaultKey TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )`, (err) => {
      if (err) {
        reject(err);
        return;
      }

      db.get('SELECT COUNT(*) as count FROM navigation_shortcuts', [], (err, row) => {
        if (err) {
          reject(err);
          return;
        }

        if (row.count === 0) {
          seedDefaultShortcuts(db).then(resolve).catch(reject);
        } else {
          resolve();
        }
      });
    });
  });
}

function seedDefaultShortcuts(db) {
  return new Promise((resolve, reject) => {
    const stmt = db.prepare(`
      INSERT INTO navigation_shortcuts (id, commandKey, label, route, keybinding, defaultKey)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    let completed = 0;
    DEFAULT_SHORTCUTS.forEach(shortcut => {
      stmt.run(
        uuidv4(),
        shortcut.commandKey,
        shortcut.label,
        shortcut.route,
        shortcut.defaultKey,
        shortcut.defaultKey,
        (err) => {
          if (err) console.error('Error seeding shortcut:', err);
          completed++;
          if (completed === DEFAULT_SHORTCUTS.length) {
            stmt.finalize();
            resolve();
          }
        }
      );
    });
  });
}

// Get all navigation shortcuts
async function getAllShortcuts(db) {
  return new Promise((resolve, reject) => {
    db.all('SELECT * FROM navigation_shortcuts ORDER BY label', [], (err, rows) => {
      if (err) reject(err);
      else resolve({ success: true, data: rows });
    });
  });
}

// Update keybinding for a shortcut
async function updateKeybinding(db, id, keybinding) {
  return new Promise((resolve, reject) => {
    // Check conflict first
    db.get('SELECT * FROM navigation_shortcuts WHERE keybinding = ? AND id != ?', 
      [keybinding, id], (err, conflict) => {
      if (err) {
        reject(err);
        return;
      }
      
      if (conflict) {
        resolve({ success: false, error: 'Key already used by: ' + conflict.label, conflict });
        return;
      }

      db.run('UPDATE navigation_shortcuts SET keybinding = ? WHERE id = ?', 
        [keybinding, id], function(err) {
        if (err) reject(err);
        else resolve({ success: true });
      });
    });
  });
}

// Reset single shortcut to default
async function resetToDefault(db, id) {
  return new Promise((resolve, reject) => {
    db.run('UPDATE navigation_shortcuts SET keybinding = defaultKey WHERE id = ?', 
      [id], function(err) {
      if (err) reject(err);
      else resolve({ success: true });
    });
  });
}

// Reset all shortcuts to default
async function resetAllToDefault(db) {
  return new Promise((resolve, reject) => {
    db.run('UPDATE navigation_shortcuts SET keybinding = defaultKey', [], function(err) {
      if (err) reject(err);
      else resolve({ success: true });
    });
  });
}

// Check for keybinding conflict
async function checkConflict(db, keybinding, excludeId) {
  return new Promise((resolve, reject) => {
    db.get('SELECT * FROM navigation_shortcuts WHERE keybinding = ? AND id != ?', 
      [keybinding, excludeId || ''], (err, row) => {
      if (err) reject(err);
      else resolve({ hasConflict: !!row, conflict: row });
    });
  });
}

// Clear keybinding (set to null)
async function clearKeybinding(db, id) {
  return new Promise((resolve, reject) => {
    db.run('UPDATE navigation_shortcuts SET keybinding = NULL WHERE id = ?', 
      [id], function(err) {
      if (err) reject(err);
      else resolve({ success: true });
    });
  });
}

module.exports = {
  initShortcutTables,
  getAllShortcuts,
  updateKeybinding,
  resetToDefault,
  resetAllToDefault,
  checkConflict,
  clearKeybinding
};
