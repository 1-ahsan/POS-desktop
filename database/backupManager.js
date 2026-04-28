const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const { v4: uuidv4 } = require('uuid');

const BACKUP_DIR = path.join(app.getPath('userData'), 'backups');

if (!fs.existsSync(BACKUP_DIR)) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

const BACKUP_CATEGORIES = {
  users: { 
    name: 'Admin Users', 
    table: 'users', 
    dependencies: [],
    description: 'Admin accounts and credentials'
  },
  settings: { 
    name: 'Business Settings', 
    table: 'settings', 
    dependencies: [],
    description: 'Business information and configuration'
  },
  categories: { 
    name: 'Product Categories', 
    table: 'categories', 
    dependencies: [],
    description: 'Product categorization structure'
  },
  units: { 
    name: 'Measurement Units', 
    table: 'units', 
    dependencies: [],
    description: 'Units of measurement (pcs, kg, ltr)'
  },
  customers: { 
    name: 'Customers', 
    table: 'customers', 
    dependencies: [],
    description: 'Customer database and history'
  },
  suppliers: { 
    name: 'Suppliers', 
    table: 'suppliers', 
    dependencies: [],
    description: 'Supplier information and contacts'
  },
  products: { 
    name: 'Products', 
    table: 'products', 
    dependencies: ['categories'],
    description: 'Product catalog, prices, and stock'
  },
  sales: { 
    name: 'Sales', 
    table: 'sales', 
    dependencies: ['customers'], 
    childTables: ['saleItems'],
    description: 'Sales transactions and invoices'
  },
  purchases: { 
    name: 'Purchases', 
    table: 'purchases', 
    dependencies: ['suppliers'], 
    childTables: ['purchaseItems'],
    description: 'Purchase orders and receipts'
  },
  saleReturns: { 
    name: 'Sale Returns', 
    table: 'saleReturns', 
    dependencies: ['sales', 'customers'],
    description: 'Customer return transactions'
  },
  purchaseReturns: { 
    name: 'Purchase Returns', 
    table: 'purchaseReturns', 
    dependencies: ['purchases', 'suppliers'],
    description: 'Supplier return transactions'
  },
  saleDues: { 
    name: 'Sale Dues', 
    table: 'dues', 
    dependencies: ['sales', 'customers'],
    childTables: ['duePayments'],
    description: 'Customer outstanding payments',
    filter: "type = 'sale'"
  },
  purchaseDues: { 
    name: 'Purchase Dues', 
    table: 'dues', 
    dependencies: ['purchases', 'suppliers'],
    childTables: ['duePayments'],
    description: 'Supplier outstanding payments',
    filter: "type = 'purchase'"
  }
};

function getBackupMetadata() {
  const metadata = {};
  
  Object.keys(BACKUP_CATEGORIES).forEach(category => {
    const categoryPath = path.join(BACKUP_DIR, category);
    if (!fs.existsSync(categoryPath)) {
      metadata[category] = {
        name: BACKUP_CATEGORIES[category].name,
        description: BACKUP_CATEGORIES[category].description,
        hasBackup: false,
        versions: [],
        lastBackup: null,
        totalSize: 0
      };
    } else {
      const files = fs.readdirSync(categoryPath)
        .filter(f => f.endsWith('.json'))
        .map(f => {
          const filePath = path.join(categoryPath, f);
          const stats = fs.statSync(filePath);
          const content = JSON.parse(fs.readFileSync(filePath, 'utf8'));
          return {
            id: content.id,
            filename: f,
            timestamp: content.timestamp,
            recordCount: content.recordCount,
            size: stats.size,
            createdAt: stats.birthtime,
            isUploaded: content.isUploaded || false,
            uploadedAt: content.uploadedAt || null
          };
        })
        .sort((a, b) => b.timestamp - a.timestamp);
      
      metadata[category] = {
        name: BACKUP_CATEGORIES[category].name,
        description: BACKUP_CATEGORIES[category].description,
        hasBackup: files.length > 0,
        versions: files,
        lastBackup: files.length > 0 ? files[0].timestamp : null,
        totalSize: files.reduce((sum, f) => sum + f.size, 0)
      };
    }
  });
  
  return metadata;
}

async function createBackup(db, category) {
  if (!BACKUP_CATEGORIES[category]) {
    throw new Error(`Invalid backup category: ${category}`);
  }
  
  const config = BACKUP_CATEGORIES[category];
  const categoryPath = path.join(BACKUP_DIR, category);
  
  if (!fs.existsSync(categoryPath)) {
    fs.mkdirSync(categoryPath, { recursive: true });
  }
  
  const mainData = await new Promise((resolve, reject) => {
    let query = `SELECT * FROM ${config.table} WHERE isDeleted = 0`;
    if (config.filter) {
      query += ` AND ${config.filter}`;
    }
    db.all(query, [], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
  
  const backupData = {
    id: uuidv4(),
    category,
    categoryName: config.name,
    timestamp: Date.now(),
    recordCount: mainData.length,
    mainTable: config.table,
    data: mainData,
    childData: {}
  };
  
  if (config.childTables) {
    for (const childTable of config.childTables) {
      const childData = await new Promise((resolve, reject) => {
        const query = childTable === 'duePayments' 
          ? `SELECT * FROM ${childTable} WHERE isDeleted = 0`
          : `SELECT * FROM ${childTable}`;
        db.all(query, [], (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        });
      });
      backupData.childData[childTable] = childData;
    }
  }
  
  const filename = `backup_${Date.now()}_${backupData.id}.json`;
  const filePath = path.join(categoryPath, filename);
  
  fs.writeFileSync(filePath, JSON.stringify(backupData, null, 2), 'utf8');
  
  return {
    success: true,
    backupId: backupData.id,
    filename,
    recordCount: mainData.length,
    timestamp: backupData.timestamp
  };
}

async function restoreBackup(db, category, backupId) {
  if (!BACKUP_CATEGORIES[category]) {
    throw new Error(`Invalid backup category: ${category}`);
  }
  
  const categoryPath = path.join(BACKUP_DIR, category);
  const files = fs.readdirSync(categoryPath).filter(f => f.includes(backupId));
  
  if (files.length === 0) {
    throw new Error('Backup file not found');
  }
  
  const filePath = path.join(categoryPath, files[0]);
  const backupData = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const config = BACKUP_CATEGORIES[category];
  
  return new Promise((resolve, reject) => {
    db.run('BEGIN TRANSACTION', async (err) => {
      if (err) {
        reject(err);
        return;
      }
      
      try {
        await new Promise((res, rej) => {
          db.run(`DELETE FROM ${config.table}`, [], (err) => {
            if (err) rej(err);
            else res();
          });
        });
        
        if (config.childTables) {
          for (const childTable of config.childTables) {
            await new Promise((res, rej) => {
              db.run(`DELETE FROM ${childTable}`, [], (err) => {
                if (err) rej(err);
                else res();
              });
            });
          }
        }
        
        for (const record of backupData.data) {
          const columns = Object.keys(record);
          const placeholders = columns.map(() => '?').join(', ');
          const values = columns.map(col => record[col]);
          
          await new Promise((res, rej) => {
            db.run(
              `INSERT INTO ${config.table} (${columns.join(', ')}) VALUES (${placeholders})`,
              values,
              (err) => {
                if (err) rej(err);
                else res();
              }
            );
          });
        }
        
        if (config.childTables) {
          for (const childTable of config.childTables) {
            const childRecords = backupData.childData[childTable] || [];
            for (const record of childRecords) {
              const columns = Object.keys(record);
              const placeholders = columns.map(() => '?').join(', ');
              const values = columns.map(col => record[col]);
              
              await new Promise((res, rej) => {
                db.run(
                  `INSERT INTO ${childTable} (${columns.join(', ')}) VALUES (${placeholders})`,
                  values,
                  (err) => {
                    if (err) rej(err);
                    else res();
                  }
                );
              });
            }
          }
        }
        
        db.run('COMMIT', (err) => {
          if (err) {
            db.run('ROLLBACK');
            reject(err);
          } else {
            resolve({
              success: true,
              recordsRestored: backupData.recordCount,
              category: backupData.categoryName
            });
          }
        });
      } catch (error) {
        db.run('ROLLBACK');
        reject(error);
      }
    });
  });
}

async function deleteBackup(category, backupId) {
  if (!BACKUP_CATEGORIES[category]) {
    throw new Error(`Invalid backup category: ${category}`);
  }
  
  const categoryPath = path.join(BACKUP_DIR, category);
  const files = fs.readdirSync(categoryPath).filter(f => f.includes(backupId));
  
  if (files.length === 0) {
    throw new Error('Backup file not found');
  }
  
  const filePath = path.join(categoryPath, files[0]);
  fs.unlinkSync(filePath);
  
  return { success: true };
}

async function exportBackup(category, backupId) {
  if (!BACKUP_CATEGORIES[category]) {
    throw new Error(`Invalid backup category: ${category}`);
  }
  
  const categoryPath = path.join(BACKUP_DIR, category);
  const files = fs.readdirSync(categoryPath).filter(f => f.includes(backupId));
  
  if (files.length === 0) {
    throw new Error('Backup file not found');
  }
  
  const filePath = path.join(categoryPath, files[0]);
  return {
    success: true,
    filePath,
    data: fs.readFileSync(filePath, 'utf8')
  };
}

async function importBackup(category, fileData) {
  if (!BACKUP_CATEGORIES[category]) {
    throw new Error(`Invalid backup category: ${category}`);
  }
  
  const backupData = JSON.parse(fileData);
  
  if (backupData.category !== category) {
    throw new Error('Backup category mismatch');
  }
  
  const categoryPath = path.join(BACKUP_DIR, category);
  if (!fs.existsSync(categoryPath)) {
    fs.mkdirSync(categoryPath, { recursive: true });
  }
  
  const uploadTimestamp = Date.now();
  backupData.uploadedAt = uploadTimestamp;
  backupData.isUploaded = true;
  
  const filename = `backup_${uploadTimestamp}_${backupData.id}.json`;
  const filePath = path.join(categoryPath, filename);
  
  fs.writeFileSync(filePath, JSON.stringify(backupData, null, 2), 'utf8');
  
  return {
    success: true,
    backupId: backupData.id,
    filename,
    uploadedAt: uploadTimestamp
  };
}

module.exports = {
  BACKUP_CATEGORIES,
  getBackupMetadata,
  createBackup,
  restoreBackup,
  deleteBackup,
  exportBackup,
  importBackup
};
