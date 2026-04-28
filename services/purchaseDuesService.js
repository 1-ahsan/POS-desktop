const { v4: uuidv4 } = require('uuid');
const { generateReferenceNumber } = require('../utils/helpers.cjs');

function getAllPurchaseDues(db) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        d.*,
        s.name as supplierName,
        s.referenceNumber as supplierReference,
        p.referenceNumber as purchaseReference,
        p.purchaseDate
      FROM dues d
      LEFT JOIN suppliers s ON d.entityId = s.id
      LEFT JOIN purchases p ON d.relatedId = p.id
      WHERE d.type = 'purchase' AND d.isDeleted = 0
      ORDER BY d.createdAt DESC
    `;
    
    db.all(query, [], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function getPendingPurchaseDues(db) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        d.*,
        s.name as supplierName,
        s.referenceNumber as supplierReference,
        p.referenceNumber as purchaseReference,
        p.purchaseDate
      FROM dues d
      LEFT JOIN suppliers s ON d.entityId = s.id
      LEFT JOIN purchases p ON d.relatedId = p.id
      WHERE d.type = 'purchase' AND d.paymentStatus IN ('pending', 'partial') AND d.isDeleted = 0
      ORDER BY p.purchaseDate ASC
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
        s.name as supplierName,
        s.referenceNumber as supplierReference,
        p.referenceNumber as purchaseReference,
        p.purchaseDate
      FROM dues d
      LEFT JOIN suppliers s ON d.entityId = s.id
      LEFT JOIN purchases p ON d.relatedId = p.id
      WHERE d.id = ? AND d.isDeleted = 0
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

    const paymentId = uuidv4();
    const referenceNumber = generateReferenceNumber('PAY');

    db.serialize(() => {
      db.run('BEGIN TRANSACTION');

      try {
        db.get(
          'SELECT * FROM dues WHERE id = ? AND isDeleted = 0',
          [dueId],
          function(err, due) {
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

            if (amount > due.dueAmount) {
              db.run('ROLLBACK');
              reject(new Error('Payment amount exceeds due amount'));
              return;
            }

            const newPaidAmount = due.paidAmount + amount;
            const newDueAmount = due.dueAmount - amount;
            const newStatus = newDueAmount <= 0 ? 'paid' : 'partial';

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

                db.run(
                  'UPDATE dues SET paidAmount = ?, dueAmount = ?, paymentStatus = ? WHERE id = ?',
                  [newPaidAmount, newDueAmount, newStatus, dueId],
                  function(err) {
                    if (err) {
                      db.run('ROLLBACK');
                      reject(err);
                      return;
                    }

                    db.run(
                      'UPDATE purchases SET paidAmount = ?, dueAmount = ?, paymentStatus = ? WHERE id = ?',
                      [newPaidAmount, newDueAmount, newStatus === 'paid' ? 'paid' : 'partial', due.relatedId],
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

function deleteDuePayment(db, paymentId) {
  return new Promise(async (resolve, reject) => {
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');

      try {
        db.get(
          'SELECT * FROM duePayments WHERE id = ? AND isDeleted = 0',
          [paymentId],
          function(err, payment) {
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
              'SELECT * FROM dues WHERE id = ?',
              [payment.dueId],
              function(err, due) {
                if (err) {
                  db.run('ROLLBACK');
                  reject(err);
                  return;
                }

                const newPaidAmount = due.paidAmount - payment.amount;
                const newDueAmount = due.dueAmount + payment.amount;
                const newStatus = newDueAmount >= due.totalAmount ? 'pending' : 'partial';

                db.run(
                  'UPDATE duePayments SET isDeleted = 1 WHERE id = ?',
                  [paymentId],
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

                        db.run(
                          'UPDATE purchases SET paidAmount = ?, dueAmount = ?, paymentStatus = ? WHERE id = ?',
                          [newPaidAmount, newDueAmount, newStatus === 'paid' ? 'paid' : (newStatus === 'partial' ? 'partial' : 'unpaid'), due.relatedId],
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

function getDuesBySupplier(db, supplierId) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        d.*,
        s.name as supplierName,
        s.referenceNumber as supplierReference,
        p.referenceNumber as purchaseReference,
        p.purchaseDate
      FROM dues d
      LEFT JOIN suppliers s ON d.entityId = s.id
      LEFT JOIN purchases p ON d.relatedId = p.id
      WHERE d.type = 'purchase' AND d.entityId = ? AND d.isDeleted = 0
      ORDER BY p.purchaseDate ASC
    `;
    
    db.all(query, [supplierId], (err, rows) => {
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
          [dueId, 'purchase'],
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
          'UPDATE purchases SET paidAmount = totalAmount, dueAmount = 0, paymentStatus = ? WHERE id = ?',
          ['paid', due.relatedId],
          (err) => {
            if (err) rej(err);
            else res();
          }
        );
      });

      await new Promise((res, rej) => {
        db.run(
          'UPDATE suppliers SET totalDue = totalDue - ? WHERE id = ?',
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
  getAllPurchaseDues,
  getPendingPurchaseDues,
  getDueById,
  getDuePayments,
  recordDuePayment,
  deleteDuePayment,
  getDuesBySupplier,
  markAsPaid
};
