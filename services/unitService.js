const db = require('../database/db');
const { v4: uuidv4 } = require('uuid');

async function getAllUnits() {
  try {
    const units = await db.all(
      'SELECT * FROM units WHERE isDeleted = 0 ORDER BY name ASC',
      []
    );
    return { success: true, data: units };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function getUnitById(id) {
  try {
    const unit = await db.get(
      'SELECT * FROM units WHERE id = ? AND isDeleted = 0',
      [id]
    );
    if (!unit) {
      return { success: false, error: 'Unit not found' };
    }
    return { success: true, data: unit };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function createUnit(unitData) {
  try {
    const existing = await db.get(
      'SELECT * FROM units WHERE (name = ? OR symbol = ?) AND isDeleted = 0',
      [unitData.name, unitData.symbol]
    );

    if (existing) {
      return { success: false, error: 'Unit name or symbol already exists' };
    }

    const id = uuidv4();
    await db.run(
      'INSERT INTO units (id, name, symbol, description) VALUES (?, ?, ?, ?)',
      [id, unitData.name, unitData.symbol, unitData.description]
    );

    const unit = await db.get('SELECT * FROM units WHERE id = ?', [id]);
    return { success: true, data: unit };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function updateUnit(id, unitData) {
  try {
    const existing = await db.get('SELECT * FROM units WHERE id = ?', [id]);
    if (!existing) {
      return { success: false, error: 'Unit not found' };
    }

    const duplicate = await db.get(
      'SELECT * FROM units WHERE (name = ? OR symbol = ?) AND id != ? AND isDeleted = 0',
      [unitData.name, unitData.symbol, id]
    );

    if (duplicate) {
      return { success: false, error: 'Unit name or symbol already exists' };
    }

    await db.run(
      'UPDATE units SET name = ?, symbol = ?, description = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
      [unitData.name, unitData.symbol, unitData.description, id]
    );

    const unit = await db.get('SELECT * FROM units WHERE id = ?', [id]);
    return { success: true, data: unit };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function deleteUnit(id) {
  try {
    const existing = await db.get('SELECT * FROM units WHERE id = ?', [id]);
    if (!existing) {
      return { success: false, error: 'Unit not found' };
    }

    const products = await db.get(
      'SELECT COUNT(*) as count FROM products WHERE unit = ? AND isDeleted = 0',
      [existing.symbol]
    );

    if (products.count > 0) {
      return { success: false, error: `Cannot delete unit with ${products.count} active product(s)` };
    }

    await db.run(
      'UPDATE units SET isDeleted = 1, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
      [id]
    );

    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

module.exports = {
  getAllUnits,
  getUnitById,
  createUnit,
  updateUnit,
  deleteUnit
};
