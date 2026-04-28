const db = require('../database/db');
const { v4: uuidv4 } = require('uuid');

async function getAllProducts() {
  try {
    const products = await db.all(
      `SELECT p.id, p.name, p.categoryId, p.sku, p.unit, p.description, 
              p.purchasePrice, p.sellingPrice as salePrice, p.stock, 
              p.lowStockThreshold as minStockLevel, p.referenceNumber, 
              p.isDeleted, p.createdAt, p.updatedAt, c.name as categoryName 
       FROM products p 
       LEFT JOIN categories c ON p.categoryId = c.id 
       WHERE p.isDeleted = 0 
       ORDER BY p.createdAt DESC`,
      []
    );
    return { success: true, data: products };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function getProductById(id) {
  try {
    const product = await db.get(
      `SELECT p.id, p.name, p.categoryId, p.sku, p.unit, p.description, 
              p.purchasePrice, p.sellingPrice as salePrice, p.stock, 
              p.lowStockThreshold as minStockLevel, p.referenceNumber, 
              p.isDeleted, p.createdAt, p.updatedAt, c.name as categoryName 
       FROM products p 
       LEFT JOIN categories c ON p.categoryId = c.id 
       WHERE p.id = ? AND p.isDeleted = 0`,
      [id]
    );
    if (!product) {
      return { success: false, error: 'Product not found' };
    }
    return { success: true, data: product };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function createProduct(productData) {
  try {
    const count = await db.get('SELECT COUNT(*) as count FROM products', []);
    const referenceNumber = `PROD-${String(count.count + 1).padStart(5, '0')}`;
    
    const category = await db.get('SELECT * FROM categories WHERE id = ?', [productData.categoryId]);
    const categoryPrefix = category.name.substring(0, 3).toUpperCase();
    const categoryCount = await db.get(
      'SELECT COUNT(*) as count FROM products WHERE categoryId = ?',
      [productData.categoryId]
    );
    const sku = `${categoryPrefix}-${String(categoryCount.count + 1).padStart(4, '0')}`;
    
    const id = uuidv4();
    await db.run(
      `INSERT INTO products (id, name, categoryId, sku, unit, description, purchasePrice, sellingPrice, stock, lowStockThreshold, referenceNumber)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      [id, productData.name, productData.categoryId, sku, productData.unit || 'pcs', productData.description, productData.purchasePrice, productData.salePrice, productData.minStockLevel || 0, referenceNumber]
    );

    const product = await db.get(
      `SELECT p.id, p.name, p.categoryId, p.sku, p.unit, p.description, 
              p.purchasePrice, p.sellingPrice as salePrice, p.stock, 
              p.lowStockThreshold as minStockLevel, p.referenceNumber, 
              p.isDeleted, p.createdAt, p.updatedAt, c.name as categoryName 
       FROM products p 
       LEFT JOIN categories c ON p.categoryId = c.id 
       WHERE p.id = ?`,
      [id]
    );
    return { success: true, data: product };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function updateProduct(id, productData) {
  try {
    const existing = await db.get('SELECT * FROM products WHERE id = ?', [id]);
    if (!existing) {
      return { success: false, error: 'Product not found' };
    }

    await db.run(
      `UPDATE products SET name = ?, categoryId = ?, unit = ?, description = ?, purchasePrice = ?, sellingPrice = ?, lowStockThreshold = ?, updatedAt = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [productData.name, productData.categoryId, productData.unit || 'pcs', productData.description, productData.purchasePrice, productData.salePrice, productData.minStockLevel, id]
    );

    const product = await db.get(
      `SELECT p.id, p.name, p.categoryId, p.sku, p.unit, p.description, 
              p.purchasePrice, p.sellingPrice as salePrice, p.stock, 
              p.lowStockThreshold as minStockLevel, p.referenceNumber, 
              p.isDeleted, p.createdAt, p.updatedAt, c.name as categoryName 
       FROM products p 
       LEFT JOIN categories c ON p.categoryId = c.id 
       WHERE p.id = ?`,
      [id]
    );
    return { success: true, data: product };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function deleteProduct(id) {
  try {
    const existing = await db.get('SELECT * FROM products WHERE id = ?', [id]);
    if (!existing) {
      return { success: false, error: 'Product not found' };
    }

    if (existing.stock > 0) {
      return { success: false, error: `Cannot delete product with ${existing.stock} items in stock` };
    }

    await db.run(
      'UPDATE products SET isDeleted = 1, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
      [id]
    );

    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function getProductDetails(id) {
  try {
    const product = await db.get(
      `SELECT p.*, c.name as categoryName 
       FROM products p 
       LEFT JOIN categories c ON p.categoryId = c.id 
       WHERE p.id = ? AND p.isDeleted = 0`,
      [id]
    );

    if (!product) {
      return { success: false, error: 'Product not found' };
    }

    const recentSales = await db.all(
      `SELECT si.*, s.saleDate, s.referenceNumber 
       FROM saleItems si 
       JOIN sales s ON si.saleId = s.id 
       WHERE si.productId = ? AND s.isDeleted = 0 
       ORDER BY s.saleDate DESC LIMIT 5`,
      [id]
    );

    const recentPurchases = await db.all(
      `SELECT pi.*, p.purchaseDate, p.referenceNumber 
       FROM purchaseItems pi 
       JOIN purchases p ON pi.purchaseId = p.id 
       WHERE pi.productId = ? AND p.isDeleted = 0 
       ORDER BY p.purchaseDate DESC LIMIT 5`,
      [id]
    );

    return { success: true, data: { product, recentSales, recentPurchases } };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

module.exports = {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  getProductDetails
};
