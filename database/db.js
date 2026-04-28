const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { app } = require('electron');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

const dbPath = path.join(app.getPath('userData'), 'electronic-accessories.db');
let db;

function initDatabase() {
  db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
      console.error('Database connection error:', err);
    } else {
      console.log('Connected to SQLite database');
      createTables();
      runMigrations();
      initShortcutSystem();
    }
  });
}

function initShortcutSystem() {
  const { initShortcutTables } = require('./shortcutManager');
  initShortcutTables(db)
    .then(() => console.log('✅ Shortcut system initialized'))
    .catch(err => console.error('❌ Error initializing shortcut system:', err));
}

function runMigrations() {
  db.run(`ALTER TABLE dues ADD COLUMN dueDate DATE`, (err) => {
    if (err && !err.message.includes('duplicate column name')) {
      console.log('Migration: dueDate column already exists or error:', err.message);
    } else if (!err) {
      console.log('Migration: Added dueDate column to dues table');
    }
  });

  db.run(`ALTER TABLE settings ADD COLUMN businessLogo TEXT`, (err) => {
    if (err && !err.message.includes('duplicate column name')) {
      console.log('Migration: businessLogo column already exists or error:', err.message);
    } else if (!err) {
      console.log('Migration: Added businessLogo column to settings table');
    }
  });

  db.run(`ALTER TABLE settings ADD COLUMN currencyCode TEXT DEFAULT 'INR'`, (err) => {
    if (err && !err.message.includes('duplicate column name')) {
      console.log('Migration: currencyCode column already exists or error:', err.message);
    } else if (!err) {
      console.log('Migration: Added currencyCode column to settings table');
    }
  });

  db.run(`ALTER TABLE settings ADD COLUMN currencySymbol TEXT DEFAULT '₹'`, (err) => {
    if (err && !err.message.includes('duplicate column name')) {
      console.log('Migration: currencySymbol column already exists or error:', err.message);
    } else if (!err) {
      console.log('Migration: Added currencySymbol column to settings table');
    }
  });

  db.run(`ALTER TABLE settings ADD COLUMN currencyLocale TEXT DEFAULT 'en-IN'`, (err) => {
    if (err && !err.message.includes('duplicate column name')) {
      console.log('Migration: currencyLocale column already exists or error:', err.message);
    } else if (!err) {
      console.log('Migration: Added currencyLocale column to settings table');
    }
  });

  db.run(`ALTER TABLE settings ADD COLUMN scannerEnabled INTEGER DEFAULT 0`, (err) => {
    if (err && !err.message.includes('duplicate column name')) {
      console.log('Migration: scannerEnabled column already exists or error:', err.message);
    } else if (!err) {
      console.log('Migration: Added scannerEnabled column to settings table');
    }
  });

  // ✅ FIX: Add isDeleted column to duePayments table
  db.run(`ALTER TABLE duePayments ADD COLUMN isDeleted INTEGER DEFAULT 0`, (err) => {
    if (err && !err.message.includes('duplicate column name')) {
      console.log('Migration: isDeleted column already exists or error:', err.message);
    } else if (!err) {
      console.log('✅ Migration: Added isDeleted column to duePayments table');
    }
  });
}

function createTables() {
  db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      passwordHash TEXT NOT NULL,
      role TEXT NOT NULL,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS settings (
      id TEXT PRIMARY KEY,
      businessName TEXT NOT NULL,
      businessAddress TEXT NOT NULL,
      businessPhone TEXT NOT NULL,
      businessEmail TEXT,
      businessLogo TEXT,
      taxRate REAL DEFAULT 0,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      name TEXT NOT NULL,
      phone TEXT,
      email TEXT,
      address TEXT,
      city TEXT,
      referenceNumber TEXT UNIQUE NOT NULL,
      totalPurchased REAL DEFAULT 0,
      totalDue REAL DEFAULT 0,
      isDeleted INTEGER DEFAULT 0,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS suppliers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT,
      address TEXT NOT NULL,
      city TEXT,
      contactPerson TEXT,
      referenceNumber TEXT UNIQUE NOT NULL,
      totalPurchased REAL DEFAULT 0,
      totalDue REAL DEFAULT 0,
      isDeleted INTEGER DEFAULT 0,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      description TEXT,
      isDeleted INTEGER DEFAULT 0,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS units (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      symbol TEXT UNIQUE NOT NULL,
      description TEXT,
      isDeleted INTEGER DEFAULT 0,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Insert default units if table is empty
    db.get('SELECT COUNT(*) as count FROM units WHERE isDeleted = 0', [], (err, row) => {
      if (!err && row.count === 0) {
        const defaultUnits = [
          { id: uuidv4(), name: 'Pieces', symbol: 'pcs', description: 'Individual items' },
          { id: uuidv4(), name: 'Box', symbol: 'box', description: 'Boxed items' },
          { id: uuidv4(), name: 'Kilogram', symbol: 'kg', description: 'Weight measurement' },
          { id: uuidv4(), name: 'Liter', symbol: 'ltr', description: 'Volume measurement' },
          { id: uuidv4(), name: 'Meter', symbol: 'mtr', description: 'Length measurement' }
        ];
        defaultUnits.forEach(unit => {
          db.run('INSERT OR IGNORE INTO units (id, name, symbol, description) VALUES (?, ?, ?, ?)', 
            [unit.id, unit.name, unit.symbol, unit.description]);
        });
      }
    });

    db.run(`CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      categoryId TEXT NOT NULL,
      sku TEXT UNIQUE NOT NULL,
      unit TEXT DEFAULT 'pcs',
      description TEXT,
      purchasePrice REAL NOT NULL,
      sellingPrice REAL NOT NULL,
      stock INTEGER DEFAULT 0,
      lowStockThreshold INTEGER DEFAULT 0,
      referenceNumber TEXT UNIQUE NOT NULL,
      isDeleted INTEGER DEFAULT 0,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (categoryId) REFERENCES categories(id)
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS sales (
      id TEXT PRIMARY KEY,
      referenceNumber TEXT UNIQUE NOT NULL,
      customerId TEXT NOT NULL,
      saleDate DATE NOT NULL,
      subtotal REAL NOT NULL,
      discount REAL DEFAULT 0,
      discountType TEXT DEFAULT 'amount',
      discountAmount REAL DEFAULT 0,
      tax REAL DEFAULT 0,
      taxType TEXT DEFAULT 'percentage',
      taxAmount REAL NOT NULL,
      totalAmount REAL NOT NULL,
      paidAmount REAL NOT NULL,
      dueAmount REAL NOT NULL,
      paymentStatus TEXT NOT NULL,
      notes TEXT,
      isDeleted INTEGER DEFAULT 0,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (customerId) REFERENCES customers(id)
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS saleItems (
      id TEXT PRIMARY KEY,
      saleId TEXT NOT NULL,
      productId TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unitPrice REAL NOT NULL,
      discount REAL DEFAULT 0,
      discountType TEXT DEFAULT 'amount',
      tax REAL DEFAULT 0,
      taxType TEXT DEFAULT 'percentage',
      totalPrice REAL NOT NULL,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (saleId) REFERENCES sales(id),
      FOREIGN KEY (productId) REFERENCES products(id)
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS purchases (
      id TEXT PRIMARY KEY,
      referenceNumber TEXT UNIQUE NOT NULL,
      supplierId TEXT NOT NULL,
      purchaseDate DATE NOT NULL,
      subtotal REAL NOT NULL,
      discount REAL DEFAULT 0,
      discountType TEXT DEFAULT 'amount',
      discountAmount REAL DEFAULT 0,
      tax REAL DEFAULT 0,
      taxType TEXT DEFAULT 'percentage',
      taxAmount REAL NOT NULL,
      totalAmount REAL NOT NULL,
      paidAmount REAL NOT NULL,
      dueAmount REAL NOT NULL,
      paymentStatus TEXT NOT NULL,
      notes TEXT,
      isDeleted INTEGER DEFAULT 0,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (supplierId) REFERENCES suppliers(id)
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS purchaseItems (
      id TEXT PRIMARY KEY,
      purchaseId TEXT NOT NULL,
      productId TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unitPrice REAL NOT NULL,
      discount REAL DEFAULT 0,
      discountType TEXT DEFAULT 'amount',
      tax REAL DEFAULT 0,
      taxType TEXT DEFAULT 'percentage',
      totalPrice REAL NOT NULL,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (purchaseId) REFERENCES purchases(id),
      FOREIGN KEY (productId) REFERENCES products(id)
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS saleReturns (
      id TEXT PRIMARY KEY,
      referenceNumber TEXT UNIQUE NOT NULL,
      saleId TEXT NOT NULL,
      customerId TEXT NOT NULL,
      returnDate DATE NOT NULL,
      returnReason TEXT NOT NULL,
      items TEXT NOT NULL,
      subtotal REAL NOT NULL,
      discountAmount REAL NOT NULL,
      taxAmount REAL NOT NULL,
      totalReturnAmount REAL NOT NULL,
      refundStatus TEXT NOT NULL,
      refundDate DATE,
      notes TEXT,
      isDeleted INTEGER DEFAULT 0,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (saleId) REFERENCES sales(id),
      FOREIGN KEY (customerId) REFERENCES customers(id)
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS purchaseReturns (
      id TEXT PRIMARY KEY,
      referenceNumber TEXT UNIQUE NOT NULL,
      purchaseId TEXT NOT NULL,
      supplierId TEXT NOT NULL,
      returnDate DATE NOT NULL,
      returnReason TEXT NOT NULL,
      items TEXT NOT NULL,
      subtotal REAL NOT NULL,
      discountAmount REAL NOT NULL,
      taxAmount REAL NOT NULL,
      totalReturnAmount REAL NOT NULL,
      creditStatus TEXT NOT NULL,
      creditDate DATE,
      notes TEXT,
      isDeleted INTEGER DEFAULT 0,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (purchaseId) REFERENCES purchases(id),
      FOREIGN KEY (supplierId) REFERENCES suppliers(id)
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS dues (
      id TEXT PRIMARY KEY,
      referenceNumber TEXT UNIQUE NOT NULL,
      type TEXT NOT NULL,
      relatedId TEXT NOT NULL,
      entityId TEXT NOT NULL,
      totalAmount REAL NOT NULL,
      paidAmount REAL DEFAULT 0,
      dueAmount REAL NOT NULL,
      dueDate DATE,
      paymentStatus TEXT NOT NULL,
      notes TEXT,
      isDeleted INTEGER DEFAULT 0,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS duePayments (
      id TEXT PRIMARY KEY,
      dueId TEXT NOT NULL,
      paymentAmount REAL NOT NULL,
      paymentDate DATE NOT NULL,
      paymentMethod TEXT NOT NULL,
      referenceNumber TEXT UNIQUE NOT NULL,
      notes TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (dueId) REFERENCES dues(id)
    )`, () => {
      createIndexes();
      seedInitialData();
    });
  });
}

function createIndexes() {
  db.run(`CREATE INDEX IF NOT EXISTS idx_customers_reference ON customers(referenceNumber)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_suppliers_reference ON suppliers(referenceNumber)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_sales_date ON sales(saleDate)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_purchases_date ON purchases(purchaseDate)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_dues_status ON dues(paymentStatus)`);
}

function seedInitialData() {
  db.get('SELECT COUNT(*) as count FROM users', [], async (err, row) => {
    if (err) {
      console.error('Error checking users:', err);
      return;
    }

    if (row.count === 0) {
      const userId = uuidv4();
      const passwordHash = await bcrypt.hash('apex5475', 10);
      
      db.run(
        'INSERT INTO users (id, username, passwordHash, role) VALUES (?, ?, ?, ?)',
        [userId, 'apexvim', passwordHash, 'admin'],
        (err) => {
          if (err) {
            console.error('Error creating default admin:', err);
          } else {
            console.log('✅ Default admin created: apexvim');
          }
        }
      );
    }
  });

  db.get('SELECT COUNT(*) as count FROM settings', [], (err, row) => {
    if (err) {
      console.error('Error checking settings:', err);
      return;
    }

    console.log('Settings count:', row?.count);

    if (row && row.count === 0) {
      const settingsId = uuidv4();
      console.log('Creating initial settings with ID:', settingsId);
      db.run(
        'INSERT INTO settings (id, businessName, businessAddress, businessPhone, businessEmail, taxRate) VALUES (?, ?, ?, ?, ?, ?)',
        [settingsId, 'ApexVim Manager', 'Business Address', 'Phone Number', '', 0],
        (err) => {
          if (err) {
            console.error('Error creating initial settings:', err);
          } else {
            console.log('✅ Initial settings created successfully');
          }
        }
      );
    } else {
      console.log('Settings already exist, count:', row?.count);
    }
  });

  db.get('SELECT COUNT(*) as count FROM customers WHERE type = ?', ['WalkIn'], (err, row) => {
    if (err) {
      console.error('Error checking WalkIn customer:', err);
      return;
    }

    if (row.count === 0) {
      const walkInId = uuidv4();
      db.run(
        'INSERT INTO customers (id, type, name, phone, email, address, city, referenceNumber, totalPurchased, totalDue) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [walkInId, 'WalkIn', 'WalkIn Customer', 'N/A', null, null, null, 'WALKIN-001', 0, 0]
      );
    }
  });
}

function query(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) {
        reject(err);
      } else {
        resolve(rows);
      }
    });
  });
}

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) {
        console.error('Database run error:', err, 'SQL:', sql, 'Params:', params);
        reject(err);
      } else {
        resolve({ lastID: this.lastID, changes: this.changes });
      }
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) {
        reject(err);
      } else {
        resolve(rows);
      }
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) {
        console.error('Database get error:', err, 'SQL:', sql, 'Params:', params);
        reject(err);
      } else {
        // Return the row as-is (null if not found, or the row object)
        resolve(row);
      }
    });
  });
}

function getDatabase() {
  return db;
}

function clearAllData() {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run('BEGIN TRANSACTION', (err) => {
        if (err) {
          reject(err);
          return;
        }

        db.all("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'", [], (err, tables) => {
          if (err) {
            db.run('ROLLBACK');
            reject(err);
            return;
          }

          // ✅ FIX: Preserve users, settings, and units tables
          const tableNames = tables.map(t => t.name).filter(name => 
            name !== 'users' && 
            name !== 'settings' && 
            name !== 'units'
          );

          if (tableNames.length === 0) {
            db.run('COMMIT', (err) => {
              if (err) reject(err);
              else resolve({ success: true, message: 'No data to clear' });
            });
            return;
          }

          let completed = 0;
          let hasError = false;

          tableNames.forEach((tableName) => {
            if (hasError) return;

            db.run(`DELETE FROM ${tableName}`, (err) => {
              if (err && !hasError) {
                hasError = true;
                db.run('ROLLBACK');
                reject(err);
                return;
              }

              completed++;
              if (completed === tableNames.length) {
                db.get('SELECT COUNT(*) as count FROM customers WHERE type = ?', ['WalkIn'], (err, row) => {
                  if (err) {
                    db.run('COMMIT', (commitErr) => {
                      if (commitErr) reject(commitErr);
                      else resolve({ success: true, message: 'All data cleared successfully' });
                    });
                    return;
                  }

                  if (row && row.count === 0) {
                    const walkInId = uuidv4();
                    db.run(
                      'INSERT INTO customers (id, type, name, phone, email, address, city, referenceNumber, totalPurchased, totalDue) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                      [walkInId, 'WalkIn', 'WalkIn Customer', 'N/A', null, null, null, 'WALKIN-001', 0, 0],
                      (err) => {
                        if (err) {
                          db.run('ROLLBACK');
                          reject(err);
                          return;
                        }

                        db.run('COMMIT', (err) => {
                          if (err) reject(err);
                          else resolve({ success: true, message: 'All data cleared successfully' });
                        });
                      }
                    );
                  } else {
                    db.run('COMMIT', (err) => {
                      if (err) reject(err);
                      else resolve({ success: true, message: 'All data cleared successfully' });
                    });
                  }
                });
              }
            });
          });
        });
      });
    });
  });
}

module.exports = {
  initDatabase,
  query,
  run,
  all,
  get,
  getDatabase,
  clearAllData
};
