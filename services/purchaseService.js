const { v4: uuidv4 } = require('uuid');
const { generateReferenceNumber } = require('../utils/helpers.cjs');

function getAllPurchases(db) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        p.*,
        s.name as supplierName,
        s.referenceNumber as supplierReference
      FROM purchases p
      LEFT JOIN suppliers s ON p.supplierId = s.id
      WHERE p.isDeleted = 0
      ORDER BY p.createdAt DESC
    `;
    
    db.all(query, [], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function getPurchaseById(db, id) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        p.*,
        s.name as supplierName,
        s.referenceNumber as supplierReference,
        s.phone as supplierPhone,
        s.address as supplierAddress
      FROM purchases p
      LEFT JOIN suppliers s ON p.supplierId = s.id
      WHERE p.id = ? AND p.isDeleted = 0
    `;
    
    db.get(query, [id], (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function getPurchaseItems(db, purchaseId) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        pi.*,
        p.name as productName,
        p.sku as productSku
      FROM purchaseItems pi
      LEFT JOIN products p ON pi.productId = p.id
      WHERE pi.purchaseId = ?
    `;
    
    db.all(query, [purchaseId], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function getPurchaseWithItems(db, id) {
  return new Promise(async (resolve, reject) => {
    try {
      const purchase = await getPurchaseById(db, id);
      if (!purchase) {
        reject(new Error('Purchase not found'));
        return;
      }
      
      const items = await getPurchaseItems(db, id);
      purchase.items = items;
      resolve(purchase);
    } catch (error) {
      reject(error);
    }
  });
}

function createPurchase(db, data) {
  return new Promise(async (resolve, reject) => {
    const { supplierId, items, discount = 0, discountType = 'amount', tax = 0, taxType = 'percentage', actionType, dueDate, notes } = data;
    
    if (!supplierId || !items || items.length === 0) {
      reject(new Error('Supplier and items are required'));
      return;
    }

    if (!actionType || !['save', 'saveAndPrint', 'due'].includes(actionType)) {
      reject(new Error('Invalid action type'));
      return;
    }

    try {
      const supplier = await new Promise((res, rej) => {
        db.get('SELECT * FROM suppliers WHERE id = ?', [supplierId], (err, row) => {
          if (err) rej(err);
          else res(row);
        });
      });

      if (!supplier) {
        reject(new Error('Supplier not found'));
        return;
      }

      if (actionType === 'due' && !dueDate) {
        reject(new Error('Due date is required for due action'));
        return;
      }

      let subtotal = 0;
      for (const item of items) {
        if (!item.productId || !item.quantity || item.quantity <= 0 || !item.unitPrice || item.unitPrice <= 0) {
          reject(new Error('Invalid item data'));
          return;
        }
        subtotal += item.quantity * item.unitPrice;
      }

      const discountAmount = discountType === 'percentage' ? (subtotal * discount / 100) : discount;
      const amountAfterDiscount = subtotal - discountAmount;
      const taxAmount = taxType === 'percentage' ? (amountAfterDiscount * tax / 100) : tax;
      const totalAmount = amountAfterDiscount + taxAmount;

      let paidAmount = 0;
      let dueAmount = 0;
      let paymentStatus = 'paid';

      if (actionType === 'due') {
        paidAmount = 0;
        dueAmount = totalAmount;
        paymentStatus = 'unpaid';
      } else {
        paidAmount = totalAmount;
        dueAmount = 0;
        paymentStatus = 'paid';
      }

      const purchaseId = uuidv4();
      const referenceNumber = generateReferenceNumber('PURCHASE');
      const purchaseDate = new Date().toISOString().split('T')[0];

      await new Promise((res, rej) => {
        db.run('BEGIN TRANSACTION', (err) => {
          if (err) rej(err);
          else res();
        });
      });

      try {
        await new Promise((res, rej) => {
          db.run(
            `INSERT INTO purchases (
              id, referenceNumber, supplierId, purchaseDate, 
              subtotal, discount, discountType, discountAmount,
              tax, taxType, taxAmount, totalAmount, 
              paidAmount, dueAmount, paymentStatus, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              purchaseId, referenceNumber, supplierId, purchaseDate,
              subtotal, discount, discountType, discountAmount,
              tax, taxType, taxAmount, totalAmount,
              paidAmount, dueAmount, paymentStatus, notes || null
            ],
            (err) => {
              if (err) rej(err);
              else res();
            }
          );
        });

        for (const item of items) {
          const itemId = uuidv4();
          const itemTotal = item.quantity * item.unitPrice;

          await new Promise((res, rej) => {
            db.run(
              `INSERT INTO purchaseItems (
                id, purchaseId, productId, quantity, unitPrice, totalPrice
              ) VALUES (?, ?, ?, ?, ?, ?)`,
              [itemId, purchaseId, item.productId, item.quantity, item.unitPrice, itemTotal],
              (err) => {
                if (err) rej(err);
                else res();
              }
            );
          });

          await new Promise((res, rej) => {
            db.run(
              'UPDATE products SET stock = stock + ? WHERE id = ?',
              [item.quantity, item.productId],
              (err) => {
                if (err) rej(err);
                else res();
              }
            );
          });
        }

        // ✅ FIX: Create due record and update supplier totalDue
        if (actionType === 'due') {
          const dueId = uuidv4();
          const dueReference = generateReferenceNumber('DUE');
          
          // Create due record
          await new Promise((res, rej) => {
            db.run(
              `INSERT INTO dues (
                id, referenceNumber, type, relatedId, entityId, 
                totalAmount, paidAmount, dueAmount, dueDate, paymentStatus
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                dueId, dueReference, 'purchase', purchaseId, supplierId,
                totalAmount, 0, totalAmount, dueDate, 'pending'
              ],
              (err) => {
                if (err) {
                  console.error('❌ Error creating purchase due record:', err);
                  rej(err);
                } else {
                  console.log('✅ Purchase due record created:', dueReference);
                  res();
                }
              }
            );
          });

          // Update supplier totalDue
          await new Promise((res, rej) => {
            db.run(
              'UPDATE suppliers SET totalDue = totalDue + ? WHERE id = ?',
              [totalAmount, supplierId],
              (err) => {
                if (err) {
                  console.error('❌ Error updating supplier totalDue:', err);
                  rej(err);
                } else {
                  console.log('✅ Supplier totalDue updated by:', totalAmount);
                  res();
                }
              }
            );
          });
        }

        await new Promise((res, rej) => {
          db.run(
            'UPDATE suppliers SET totalPurchased = totalPurchased + ? WHERE id = ?',
            [totalAmount, supplierId],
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

        resolve({ id: purchaseId, referenceNumber, actionType });
      } catch (error) {
        await new Promise((res) => {
          db.run('ROLLBACK', () => res());
        });
        reject(error);
      }
    } catch (error) {
      reject(error);
    }
  });
}

function updatePurchase(db, id, data) {
  return new Promise(async (resolve, reject) => {
    try {
      const existing = await getPurchaseById(db, id);
      if (!existing) {
        reject(new Error('Purchase not found'));
        return;
      }

      // ✅ FIX: Check for existing due record
      const existingDue = await new Promise((res, rej) => {
        db.get(
          'SELECT * FROM dues WHERE relatedId = ? AND type = ? AND isDeleted = 0',
          [id, 'purchase'],
          (err, row) => {
            if (err) rej(err);
            else res(row);
          }
        );
      });

      const existingItems = await getPurchaseItems(db, id);

      await new Promise((res, rej) => {
        db.run('BEGIN TRANSACTION', (err) => {
          if (err) rej(err);
          else res();
        });
      });

      try {
        // Reverse stock from old items
        for (const item of existingItems) {
          await new Promise((res, rej) => {
            db.run(
              'UPDATE products SET stock = stock - ? WHERE id = ?',
              [item.quantity, item.productId],
              (err) => {
                if (err) rej(err);
                else res();
              }
            );
          });
        }

        await new Promise((res, rej) => {
          db.run('DELETE FROM purchaseItems WHERE purchaseId = ?', [id], (err) => {
            if (err) rej(err);
            else res();
          });
        });

        const { items, discount = 0, discountType = 'amount', tax = 0, taxType = 'percentage', notes } = data;

        let subtotal = 0;
        for (const item of items) {
          subtotal += item.quantity * item.unitPrice;
        }

        const discountAmount = discountType === 'percentage' ? (subtotal * discount / 100) : discount;
        const amountAfterDiscount = subtotal - discountAmount;
        const taxAmount = taxType === 'percentage' ? (amountAfterDiscount * tax / 100) : tax;
        const totalAmount = amountAfterDiscount + taxAmount;

        // ✅ FIX: Calculate payment status based on existing due
        let paidAmount = existing.paidAmount;
        let dueAmount = existing.dueAmount;
        let paymentStatus = existing.paymentStatus;

        if (existingDue) {
          // Calculate the difference in total amount
          const amountDifference = totalAmount - existing.totalAmount;
          
          // Adjust due amount by the difference
          dueAmount = existingDue.dueAmount + amountDifference;
          paidAmount = existingDue.paidAmount;
          
          // Determine new payment status
          if (dueAmount <= 0) {
            paymentStatus = 'paid';
            dueAmount = 0;
            paidAmount = totalAmount;
          } else if (paidAmount > 0) {
            paymentStatus = 'partial';
          } else {
            paymentStatus = 'unpaid';
          }

          // Update due record
          await new Promise((res, rej) => {
            db.run(
              'UPDATE dues SET totalAmount = ?, dueAmount = ?, paymentStatus = ? WHERE id = ?',
              [totalAmount, dueAmount, paymentStatus === 'paid' ? 'paid' : (paymentStatus === 'partial' ? 'partial' : 'pending'), existingDue.id],
              (err) => {
                if (err) {
                  console.error('❌ Error updating purchase due record:', err);
                  rej(err);
                } else {
                  console.log('✅ Purchase due record updated');
                  res();
                }
              }
            );
          });

          // Update supplier totalDue by the difference
          if (amountDifference !== 0) {
            await new Promise((res, rej) => {
              db.run(
                'UPDATE suppliers SET totalDue = totalDue + ? WHERE id = ?',
                [amountDifference, existing.supplierId],
                (err) => {
                  if (err) {
                    console.error('❌ Error updating supplier totalDue:', err);
                    rej(err);
                  } else {
                    console.log('✅ Supplier totalDue adjusted by:', amountDifference);
                    res();
                  }
                }
              );
            });
          }
        } else {
          // No due exists, mark as paid
          paidAmount = totalAmount;
          dueAmount = 0;
          paymentStatus = 'paid';
        }

        await new Promise((res, rej) => {
          db.run(
            `UPDATE purchases SET 
              subtotal = ?, discount = ?, discountType = ?, discountAmount = ?,
              tax = ?, taxType = ?, taxAmount = ?, totalAmount = ?,
              paidAmount = ?, dueAmount = ?, paymentStatus = ?, notes = ?,
              updatedAt = CURRENT_TIMESTAMP
            WHERE id = ?`,
            [
              subtotal, discount, discountType, discountAmount,
              tax, taxType, taxAmount, totalAmount,
              paidAmount, dueAmount, paymentStatus, notes || null, id
            ],
            (err) => {
              if (err) rej(err);
              else res();
            }
          );
        });

        for (const item of items) {
          const itemId = uuidv4();
          const itemTotal = item.quantity * item.unitPrice;

          await new Promise((res, rej) => {
            db.run(
              `INSERT INTO purchaseItems (
                id, purchaseId, productId, quantity, unitPrice, totalPrice
              ) VALUES (?, ?, ?, ?, ?, ?)`,
              [itemId, id, item.productId, item.quantity, item.unitPrice, itemTotal],
              (err) => {
                if (err) rej(err);
                else res();
              }
            );
          });

          await new Promise((res, rej) => {
            db.run(
              'UPDATE products SET stock = stock + ? WHERE id = ?',
              [item.quantity, item.productId],
              (err) => {
                if (err) rej(err);
                else res();
              }
            );
          });
        }

        await new Promise((res, rej) => {
          db.run('COMMIT', (err) => {
            if (err) rej(err);
            else res();
          });
        });

        resolve({ id, referenceNumber: existing.referenceNumber });
      } catch (error) {
        await new Promise((res) => {
          db.run('ROLLBACK', () => res());
        });
        reject(error);
      }
    } catch (error) {
      reject(error);
    }
  });
}

function deletePurchase(db, id) {
  return new Promise(async (resolve, reject) => {
    try {
      const purchase = await getPurchaseById(db, id);
      if (!purchase) {
        reject(new Error('Purchase not found'));
        return;
      }

      const items = await getPurchaseItems(db, id);

      // ✅ FIX: Check for related due record
      const relatedDue = await new Promise((res, rej) => {
        db.get(
          'SELECT * FROM dues WHERE relatedId = ? AND type = ? AND isDeleted = 0',
          [id, 'purchase'],
          (err, row) => {
            if (err) rej(err);
            else res(row);
          }
        );
      });

      await new Promise((res, rej) => {
        db.run('BEGIN TRANSACTION', (err) => {
          if (err) rej(err);
          else res();
        });
      });

      try {
        // Reverse stock
        for (const item of items) {
          await new Promise((res, rej) => {
            db.run(
              'UPDATE products SET stock = stock - ? WHERE id = ?',
              [item.quantity, item.productId],
              (err) => {
                if (err) rej(err);
                else res();
              }
            );
          });
        }

        // ✅ FIX: Delete related due and adjust supplier totalDue
        if (relatedDue) {
          // Mark due as deleted
          await new Promise((res, rej) => {
            db.run(
              'UPDATE dues SET isDeleted = 1 WHERE id = ?',
              [relatedDue.id],
              (err) => {
                if (err) {
                  console.error('❌ Error deleting purchase due record:', err);
                  rej(err);
                } else {
                  console.log('✅ Purchase due record marked as deleted');
                  res();
                }
              }
            );
          });

          // Reduce supplier totalDue by the outstanding due amount
          if (relatedDue.dueAmount > 0) {
            await new Promise((res, rej) => {
              db.run(
                'UPDATE suppliers SET totalDue = totalDue - ? WHERE id = ?',
                [relatedDue.dueAmount, purchase.supplierId],
                (err) => {
                  if (err) {
                    console.error('❌ Error updating supplier totalDue:', err);
                    rej(err);
                  } else {
                    console.log('✅ Supplier totalDue reduced by:', relatedDue.dueAmount);
                    res();
                  }
                }
              );
            });
          }
        }

        // Mark purchase as deleted
        await new Promise((res, rej) => {
          db.run(
            'UPDATE purchases SET isDeleted = 1, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
            [id],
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

        console.log('✅ Purchase deleted successfully with all related records');
        resolve(true);
      } catch (error) {
        await new Promise((res) => {
          db.run('ROLLBACK', () => res());
        });
        reject(error);
      }
    } catch (error) {
      reject(error);
    }
  });
}

function searchPurchases(db, searchTerm) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        p.*,
        s.name as supplierName
      FROM purchases p
      LEFT JOIN suppliers s ON p.supplierId = s.id
      WHERE p.isDeleted = 0 
      AND (p.referenceNumber LIKE ? OR s.name LIKE ?)
      ORDER BY p.createdAt DESC
    `;
    
    const searchPattern = `%${searchTerm}%`;
    db.all(query, [searchPattern, searchPattern], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function getPurchasesByDateRange(db, startDate, endDate) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        p.*,
        s.name as supplierName
      FROM purchases p
      LEFT JOIN suppliers s ON p.supplierId = s.id
      WHERE p.isDeleted = 0 
      AND p.purchaseDate BETWEEN ? AND ?
      ORDER BY p.purchaseDate DESC
    `;
    
    db.all(query, [startDate, endDate], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function getPurchasesBySupplier(db, supplierId) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        p.*,
        s.name as supplierName
      FROM purchases p
      LEFT JOIN suppliers s ON p.supplierId = s.id
      WHERE p.isDeleted = 0 AND p.supplierId = ?
      ORDER BY p.createdAt DESC
    `;
    
    db.all(query, [supplierId], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

module.exports = {
  getAllPurchases,
  getPurchaseById,
  getPurchaseItems,
  getPurchaseWithItems,
  createPurchase,
  updatePurchase,
  deletePurchase,
  searchPurchases,
  getPurchasesByDateRange,
  getPurchasesBySupplier
};
