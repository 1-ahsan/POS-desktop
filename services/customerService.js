const db = require('../database/db');
const { v4: uuidv4 } = require('uuid');

async function getAllCustomers() {
  try {
    const customers = await db.all(
      'SELECT * FROM customers WHERE isDeleted = 0 ORDER BY createdAt DESC',
      []
    );
    return { success: true, data: customers };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function getCustomerById(id) {
  try {
    const customer = await db.get(
      'SELECT * FROM customers WHERE id = ? AND isDeleted = 0',
      [id]
    );
    if (!customer) {
      return { success: false, error: 'Customer not found' };
    }
    return { success: true, data: customer };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function createCustomer(customerData) {
  try {
    const count = await db.get('SELECT COUNT(*) as count FROM customers', []);
    const referenceNumber = `CUST-${String(count.count + 1).padStart(5, '0')}`;
    
    const id = uuidv4();
    await db.run(
      `INSERT INTO customers (id, type, name, phone, email, address, city, referenceNumber, totalPurchased, totalDue)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0)`,
      [id, 'Customer', customerData.name, customerData.phone, customerData.email, customerData.address, customerData.city, referenceNumber]
    );

    const customer = await db.get('SELECT * FROM customers WHERE id = ?', [id]);
    return { success: true, data: customer };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function updateCustomer(id, customerData) {
  try {
    const existing = await db.get('SELECT * FROM customers WHERE id = ?', [id]);
    if (!existing) {
      return { success: false, error: 'Customer not found' };
    }

    if (existing.type === 'WalkIn') {
      return { success: false, error: 'Cannot edit WalkIn customer' };
    }

    await db.run(
      `UPDATE customers SET name = ?, phone = ?, email = ?, address = ?, city = ?, updatedAt = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [customerData.name, customerData.phone, customerData.email, customerData.address, customerData.city, id]
    );

    const customer = await db.get('SELECT * FROM customers WHERE id = ?', [id]);
    return { success: true, data: customer };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function deleteCustomer(id) {
  try {
    const existing = await db.get('SELECT * FROM customers WHERE id = ?', [id]);
    if (!existing) {
      return { success: false, error: 'Customer not found' };
    }

    if (existing.type === 'WalkIn') {
      return { success: false, error: 'Cannot delete WalkIn customer' };
    }

    const dues = await db.get(
      'SELECT COUNT(*) as count FROM dues WHERE entityId = ? AND paymentStatus != ? AND isDeleted = 0',
      [id, 'Paid']
    );

    if (dues.count > 0) {
      return { success: false, error: 'Cannot delete customer with outstanding dues' };
    }

    await db.run(
      'UPDATE customers SET isDeleted = 1, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
      [id]
    );

    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function getCustomerDetails(id) {
  try {
    const customer = await db.get(
      'SELECT * FROM customers WHERE id = ? AND isDeleted = 0',
      [id]
    );

    if (!customer) {
      return { success: false, error: 'Customer not found' };
    }

    const sales = await db.all(
      'SELECT * FROM sales WHERE customerId = ? AND isDeleted = 0 ORDER BY saleDate DESC LIMIT 5',
      [id]
    );

    const dues = await db.all(
      'SELECT * FROM dues WHERE entityId = ? AND type = ? AND paymentStatus != ? AND isDeleted = 0',
      [id, 'Sale', 'Paid']
    );

    return { success: true, data: { customer, sales, dues } };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

module.exports = {
  getAllCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  getCustomerDetails
};
