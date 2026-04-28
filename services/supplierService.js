const db = require('../database/db');
const { v4: uuidv4 } = require('uuid');

async function getAllSuppliers() {
  try {
    const suppliers = await db.all(
      'SELECT * FROM suppliers WHERE isDeleted = 0 ORDER BY createdAt DESC',
      []
    );
    return { success: true, data: suppliers };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function getSupplierById(id) {
  try {
    const supplier = await db.get(
      'SELECT * FROM suppliers WHERE id = ? AND isDeleted = 0',
      [id]
    );
    if (!supplier) {
      return { success: false, error: 'Supplier not found' };
    }
    return { success: true, data: supplier };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function createSupplier(supplierData) {
  try {
    const count = await db.get('SELECT COUNT(*) as count FROM suppliers', []);
    const referenceNumber = `SUPP-${String(count.count + 1).padStart(5, '0')}`;
    
    const id = uuidv4();
    await db.run(
      `INSERT INTO suppliers (id, name, phone, email, address, city, contactPerson, referenceNumber, totalPurchased, totalDue)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0)`,
      [id, supplierData.name, supplierData.phone, supplierData.email, supplierData.address, supplierData.city, supplierData.contactPerson, referenceNumber]
    );

    const supplier = await db.get('SELECT * FROM suppliers WHERE id = ?', [id]);
    return { success: true, data: supplier };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function updateSupplier(id, supplierData) {
  try {
    const existing = await db.get('SELECT * FROM suppliers WHERE id = ?', [id]);
    if (!existing) {
      return { success: false, error: 'Supplier not found' };
    }

    await db.run(
      `UPDATE suppliers SET name = ?, phone = ?, email = ?, address = ?, city = ?, contactPerson = ?, updatedAt = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [supplierData.name, supplierData.phone, supplierData.email, supplierData.address, supplierData.city, supplierData.contactPerson, id]
    );

    const supplier = await db.get('SELECT * FROM suppliers WHERE id = ?', [id]);
    return { success: true, data: supplier };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function deleteSupplier(id) {
  try {
    const existing = await db.get('SELECT * FROM suppliers WHERE id = ?', [id]);
    if (!existing) {
      return { success: false, error: 'Supplier not found' };
    }

    const dues = await db.get(
      'SELECT COUNT(*) as count FROM dues WHERE entityId = ? AND paymentStatus != ? AND isDeleted = 0',
      [id, 'Paid']
    );

    if (dues.count > 0) {
      return { success: false, error: 'Cannot delete supplier with outstanding dues' };
    }

    await db.run(
      'UPDATE suppliers SET isDeleted = 1, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
      [id]
    );

    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function getSupplierDetails(id) {
  try {
    const supplier = await db.get(
      'SELECT * FROM suppliers WHERE id = ? AND isDeleted = 0',
      [id]
    );

    if (!supplier) {
      return { success: false, error: 'Supplier not found' };
    }

    const purchases = await db.all(
      'SELECT * FROM purchases WHERE supplierId = ? AND isDeleted = 0 ORDER BY purchaseDate DESC LIMIT 5',
      [id]
    );

    const dues = await db.all(
      'SELECT * FROM dues WHERE entityId = ? AND type = ? AND paymentStatus != ? AND isDeleted = 0',
      [id, 'Purchase', 'Paid']
    );

    return { success: true, data: { supplier, purchases, dues } };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

module.exports = {
  getAllSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  getSupplierDetails
};
