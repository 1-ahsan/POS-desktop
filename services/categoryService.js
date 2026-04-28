const db = require('../database/db');
const { v4: uuidv4 } = require('uuid');

async function getAllCategories() {
  try {
    const categories = await db.all(
      `SELECT c.*, COUNT(p.id) as productCount 
       FROM categories c 
       LEFT JOIN products p ON c.id = p.categoryId AND p.isDeleted = 0
       WHERE c.isDeleted = 0 
       GROUP BY c.id 
       ORDER BY c.name ASC`,
      []
    );
    return { success: true, data: categories };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function getCategoryById(id) {
  try {
    const category = await db.get(
      'SELECT * FROM categories WHERE id = ? AND isDeleted = 0',
      [id]
    );
    if (!category) {
      return { success: false, error: 'Category not found' };
    }
    return { success: true, data: category };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function createCategory(categoryData) {
  try {
    const existing = await db.get(
      'SELECT * FROM categories WHERE name = ? AND isDeleted = 0',
      [categoryData.name]
    );

    if (existing) {
      return { success: false, error: 'Category name already exists' };
    }

    const id = uuidv4();
    await db.run(
      'INSERT INTO categories (id, name, description) VALUES (?, ?, ?)',
      [id, categoryData.name, categoryData.description]
    );

    const category = await db.get('SELECT * FROM categories WHERE id = ?', [id]);
    return { success: true, data: category };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function updateCategory(id, categoryData) {
  try {
    const existing = await db.get('SELECT * FROM categories WHERE id = ?', [id]);
    if (!existing) {
      return { success: false, error: 'Category not found' };
    }

    const duplicate = await db.get(
      'SELECT * FROM categories WHERE name = ? AND id != ? AND isDeleted = 0',
      [categoryData.name, id]
    );

    if (duplicate) {
      return { success: false, error: 'Category name already exists' };
    }

    await db.run(
      'UPDATE categories SET name = ?, description = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
      [categoryData.name, categoryData.description, id]
    );

    const category = await db.get('SELECT * FROM categories WHERE id = ?', [id]);
    return { success: true, data: category };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function deleteCategory(id) {
  try {
    const existing = await db.get('SELECT * FROM categories WHERE id = ?', [id]);
    if (!existing) {
      return { success: false, error: 'Category not found' };
    }

    const products = await db.get(
      'SELECT COUNT(*) as count FROM products WHERE categoryId = ? AND isDeleted = 0',
      [id]
    );

    if (products.count > 0) {
      return { success: false, error: `Cannot delete category with ${products.count} active product(s)` };
    }

    await db.run(
      'UPDATE categories SET isDeleted = 1, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
      [id]
    );

    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

module.exports = {
  getAllCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory
};
