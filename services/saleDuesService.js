const { v4: uuidv4 } = require('uuid');
const { generateReferenceNumber } = require('../utils/helpers.cjs');

function getAllSaleDues(db) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        d.*,
        c.name as customerName,
        c.type as customerType,
        c.phone as customerPhone,
        s.referenceNumber as saleReference
      FROM dues d
      LEFT JOIN customers c ON d.entityId = c.id
      LEFT JOIN sales s ON d.relatedId = s.id
      WHERE d.type = 'sale' AND d.isDeleted = 0 AND c.type != 'WalkIn'
      ORDER BY d.createdAt DESC
    `;
    
    db.all(query, [], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function getPendingSaleDues(db) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        d.*,
        c.name as customerName,
        c.type as customerType,
        c.phone as customerPhone,
        s.referenceNumber as saleReference
      FROM dues d
      LEFT JOIN customers c ON d.entityId = c.id
      LEFT JOIN sales s ON d.relatedId = s.id
      WHERE d.type = 'sale' 
      AND d.isDeleted = 0 
      AND c.type != 'WalkIn'
      AND d.dueAmount > 0
      ORDER BY d.createdAt DESC
    `;
    
    db.all(query, [], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function getDueById(db, id) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        d.*,
        c.name as customerName,
        c.type as customerType,
        c.phone as customerPhone,
        c.address as customerAddress,
        s.referenceNumber as saleReference,
        s.saleDate
      FROM dues d
      LEFT JOIN customers c ON d.entityId = c.id
      LEFT JOIN sales s ON d.relatedId = s.id
      WHERE d.id = ? AND d.type = 'sale' AND d.isDeleted = 0
    `;
    
    db.get(query, [id], (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function getDuePayments(db, dueId) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT * FROM duePayments 
      WHERE dueId = ? AND isDeleted = 0
      ORDER BY paymentDate DESC, createdAt DESC
    `;
    
    db.all(query, [dueId], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function recordDuePayment(db, data) {
  return new Promise(async (resolve, reject) => {
    const { dueId, paymentDate, amount, paymentMethod, notes } = data;
    
    if (!dueId || !paymentDate || !amount || amount <= 0) {
      reject(new Error('Due ID, payment date, and valid amount are required'));
      return;
    }

    db.serialize(() => {
      db.run('BEGIN TRANSACTION');

      try {
        db.get(
          'SELECT * FROM dues WHERE id = ? AND type = ? AND isDeleted = 0',
          [dueId, 'sale'],
          (err, due) => {
            if (err) {
              db.run('ROLLBACK');
              reject(err);
              return;
            }

            if (!due) {
              db.run('ROLLBACK');
              reject(new Error('Sale due not found'));
              return;
            }

            if (amount > due.dueAmount) {
              db.run('ROLLBACK');
              reject(new Error(`Payment amount (${amount}) cannot exceed due amount (${due.dueAmount})`));
              return;
            }

            const paymentId = uuidv4();
            const referenceNumber = generateReferenceNumber('PAY');

            db.run(
              `INSERT INTO duePayments (
                id, referenceNumber, dueId, paymentDate, 
                amount, paymentMethod, notes
              ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
              [
                paymentId, referenceNumber, dueId, paymentDate,
                amount, paymentMethod || 'cash', notes || null
              ],
              function(err) {
                if (err) {
                  db.run('ROLLBACK');
                  reject(err);
                  return;
                }

                const newPaidAmount = due.paidAmount + amount;
                const newDueAmount = due.dueAmount - amount;
                const newStatus = newDueAmount <= 0 ? 'paid' : 'partial';

                db.run(
                  'UPDATE dues SET paidAmount = ?, dueAmount = ?, paymentStatus = ? WHERE id = ?',
                  [newPaidAmount, newDueAmount, newStatus, dueId],
                  function(err) {
                    if (err) {
                      db.run('ROLLBACK');
                      reject(err);
                      return;
                    }

                    const salePaymentStatus = newDueAmount <= 0 ? 'paid' : 'partial';

                    db.run(
                      'UPDATE sales SET paidAmount = ?, dueAmount = ?, paymentStatus = ? WHERE id = ?',
                      [newPaidAmount, newDueAmount, salePaymentStatus, due.relatedId],
                      function(err) {
                        if (err) {
                          db.run('ROLLBACK');
                          reject(err);
                          return;
                        }

                        db.run('COMMIT', (err) => {
                          if (err) reject(err);
                          else resolve({ id: paymentId, referenceNumber });
                        });
                      }
                    );
                  }
                );
              }
            );
          }
        );
      } catch (error) {
        db.run('ROLLBACK');
        reject(error);
      }
    });
  });
}

function deleteDuePayment(db, id) {
  return new Promise(async (resolve, reject) => {
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');

      try {
        db.get(
          'SELECT * FROM duePayments WHERE id = ? AND isDeleted = 0',
          [id],
          (err, payment) => {
            if (err) {
              db.run('ROLLBACK');
              reject(err);
              return;
            }

            if (!payment) {
              db.run('ROLLBACK');
              reject(new Error('Payment not found'));
              return;
            }

            db.get(
              'SELECT * FROM dues WHERE id = ? AND type = ? AND isDeleted = 0',
              [payment.dueId, 'sale'],
              (err, due) => {
                if (err) {
                  db.run('ROLLBACK');
                  reject(err);
                  return;
                }

                if (!due) {
                  db.run('ROLLBACK');
                  reject(new Error('Due not found'));
                  return;
                }

                const newPaidAmount = due.paidAmount - payment.amount;
                const newDueAmount = due.dueAmount + payment.amount;
                const newStatus = newDueAmount >= due.totalAmount ? 'pending' : 'partial';

                db.run(
                  'UPDATE duePayments SET isDeleted = 1 WHERE id = ?',
                  [id],
                  function(err) {
                    if (err) {
                      db.run('ROLLBACK');
                      reject(err);
                      return;
                    }

                    db.run(
                      'UPDATE dues SET paidAmount = ?, dueAmount = ?, paymentStatus = ? WHERE id = ?',
                      [newPaidAmount, newDueAmount, newStatus, due.id],
                      function(err) {
                        if (err) {
                          db.run('ROLLBACK');
                          reject(err);
                          return;
                        }

                        const salePaymentStatus = newDueAmount >= due.totalAmount ? 'unpaid' : 'partial';

                        db.run(
                          'UPDATE sales SET paidAmount = ?, dueAmount = ?, paymentStatus = ? WHERE id = ?',
                          [newPaidAmount, newDueAmount, salePaymentStatus, due.relatedId],
                          function(err) {
                            if (err) {
                              db.run('ROLLBACK');
                              reject(err);
                              return;
                            }

                            db.run('COMMIT', (err) => {
                              if (err) reject(err);
                              else resolve({ success: true });
                            });
                          }
                        );
                      }
                    );
                  }
                );
              }
            );
          }
        );
      } catch (error) {
        db.run('ROLLBACK');
        reject(error);
      }
    });
  });
}

function getDuesByCustomer(db, customerId) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        d.*,
        c.name as customerName,
        c.type as customerType,
        s.referenceNumber as saleReference
      FROM dues d
      LEFT JOIN customers c ON d.entityId = c.id
      LEFT JOIN sales s ON d.relatedId = s.id
      WHERE d.type = 'sale' 
      AND d.entityId = ? 
      AND d.isDeleted = 0
      AND c.type != 'WalkIn'
      ORDER BY d.createdAt DESC
    `;
    
    db.all(query, [customerId], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function markAsPaid(db, dueId) {
  return new Promise(async (resolve, reject) => {
    try {
      await new Promise((res, rej) => {
        db.run('BEGIN TRANSACTION', (err) => {
          if (err) rej(err);
          else res();
        });
      });

      const due = await new Promise((res, rej) => {
        db.get(
          'SELECT * FROM dues WHERE id = ? AND type = ? AND isDeleted = 0',
          [dueId, 'sale'],
          (err, row) => {
            if (err) rej(err);
            else res(row);
          }
        );
      });

      if (!due) {
        await new Promise((res) => db.run('ROLLBACK', () => res()));
        reject(new Error('Due not found'));
        return;
      }

      await new Promise((res, rej) => {
        db.run(
          'UPDATE dues SET paidAmount = totalAmount, dueAmount = 0, paymentStatus = ? WHERE id = ?',
          ['paid', dueId],
          (err) => {
            if (err) rej(err);
            else res();
          }
        );
      });

      await new Promise((res, rej) => {
        db.run(
          'UPDATE sales SET paidAmount = totalAmount, dueAmount = 0, paymentStatus = ? WHERE id = ?',
          ['paid', due.relatedId],
          (err) => {
            if (err) rej(err);
            else res();
          }
        );
      });

      await new Promise((res, rej) => {
        db.run(
          'UPDATE customers SET totalDue = totalDue - ? WHERE id = ?',
          [due.dueAmount, due.entityId],
          (err) => {
            if (err) rej(err);
            else res();
          }
        );
      });

      await new Promise((res, rej) => {
        db.run('COMMIT', (err) => {
          if (err) rej(err);
          else res();
        });
      });

      resolve({ success: true });
    } catch (error) {
      await new Promise((res) => db.run('ROLLBACK', () => res()));
      reject(error);
    }
  });
}

module.exports = {
  getAllSaleDues,
  getPendingSaleDues,
  getDueById,
  getDuePayments,
  recordDuePayment,
  deleteDuePayment,
  getDuesByCustomer,
  markAsPaid
};
