const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const db = require('../database/db');

async function login(username, password) {
  try {
    const users = await db.all(
      'SELECT * FROM users WHERE username = ?',
      [username]
    );

    if (users.length === 0) {
      return { success: false, error: 'Invalid username or password' };
    }

    const user = users[0];
    const isValid = await bcrypt.compare(password, user.passwordHash);

    if (!isValid) {
      return { success: false, error: 'Invalid username or password' };
    }

    return {
      success: true,
      user: {
        id: user.id,
        username: user.username,
        role: user.role
      }
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function changePassword(userId, oldPassword, newPassword) {
  try {
    const users = await db.all(
      'SELECT * FROM users WHERE id = ?',
      [userId]
    );

    if (users.length === 0) {
      return { success: false, error: 'User not found' };
    }

    const user = users[0];
    const isValid = await bcrypt.compare(oldPassword, user.passwordHash);

    if (!isValid) {
      return { success: false, error: 'Invalid current password' };
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    
    await db.run(
      'UPDATE users SET passwordHash = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
      [passwordHash, userId]
    );

    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function getAllAdmins() {
  try {
    const users = await db.all(
      'SELECT id, username, role, createdAt, updatedAt FROM users ORDER BY createdAt ASC'
    );
    return { success: true, data: users };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function createAdmin(username, password) {
  try {
    // Check if username already exists
    const existing = await db.all(
      'SELECT id FROM users WHERE username = ?',
      [username]
    );

    if (existing.length > 0) {
      return { success: false, error: 'Username already exists' };
    }

    const userId = uuidv4();
    const passwordHash = await bcrypt.hash(password, 10);

    await db.run(
      'INSERT INTO users (id, username, passwordHash, role) VALUES (?, ?, ?, ?)',
      [userId, username, passwordHash, 'admin']
    );

    return { 
      success: true, 
      data: { id: userId, username, role: 'admin' } 
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function updateAdmin(userId, username, password) {
  try {
    // Check if username already exists for another user
    const existing = await db.all(
      'SELECT id FROM users WHERE username = ? AND id != ?',
      [username, userId]
    );

    if (existing.length > 0) {
      return { success: false, error: 'Username already exists' };
    }

    if (password) {
      // Update username and password
      const passwordHash = await bcrypt.hash(password, 10);
      await db.run(
        'UPDATE users SET username = ?, passwordHash = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
        [username, passwordHash, userId]
      );
    } else {
      // Update only username
      await db.run(
        'UPDATE users SET username = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
        [username, userId]
      );
    }

    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function deleteAdmin(userId) {
  try {
    // Check if this is the last admin
    const admins = await db.all('SELECT id FROM users');
    
    if (admins.length <= 1) {
      return { success: false, error: 'Cannot delete the last admin' };
    }

    await db.run('DELETE FROM users WHERE id = ?', [userId]);

    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

module.exports = {
  login,
  changePassword,
  getAllAdmins,
  createAdmin,
  updateAdmin,
  deleteAdmin
};
