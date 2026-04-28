const { v4: uuidv4 } = require('uuid');
const { generateReferenceNumber } = require('../utils/helpers.cjs');

function getAllPurchaseReturns(db) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        pr.*,
        p.referenceNumber as purchaseReference,
        s.name as supplierName,
        s.referenceNumber as supplierReference
      FROM purchaseReturns pr
      LEFT JOIN purchases p ON pr.purchaseId = p.id
      LEFT JOIN suppliers s ON pr.supplierId = s.id
      WHERE pr.isDeleted = 0
      ORDER BY pr.returnDate DESC, pr.createdAt DESC
    `;
    
    db.all(query, [], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function getPurchaseReturnById(db, id) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        pr.*,
        p.referenceNumber as purchaseReference,
        s.name as supplierName,
        s.referenceNumber as supplierReference
      FROM purchaseReturns pr
      LEFT JOIN purchases p ON pr.purchaseId = p.id
      LEFT JOIN suppliers s ON pr.supplierId = s.id
      WHERE pr.id = ? AND pr.isDeleted = 0
    `;
    
    db.get(query, [id], (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function createPurchaseReturn(db, data) {
  return new Promise(async (resolve, reject) => {
    const { purchaseId, items, returnReason, returnDate, notes } = data;
    
    if (!purchaseId || !items || !Array.isArray(items) || items.length === 0) {
      reject(new Error('Purchase ID and items are required'));
      return;
    }

    try {
      const returnId = uuidv4();
      const referenceNumber = generateReferenceNumber('PRET');
      const actualReturnDate = returnDate || new Date().toISOString().split('T')[0];

      // Get purchase details
      const purchase = await new Promise((res, rej) => {
        db.get('SELECT supplierId FROM purchases WHERE id = ? AND isDeleted = 0', [purchaseId], (err, row) => {
          if (err) rej(err);
          else res(row);
        });
      });

      if (!purchase) {
        reject(new Error('Purchase not found'));
        return;
      }

      // Calculate totals and validate stock
      let subtotal = 0;
      let discountAmount = 0;
      let taxAmount = 0;

      for (const item of items) {
        const { productId, quantity, unitPrice, discount = 0, tax = 0 } = item;

        if (!productId || !quantity || quantity <= 0 || !unitPrice || unitPrice <= 0) {
          reject(new Error('Invalid item data'));
          return;
        }

        // Check stock availability
        const product = await new Promise((res, rej) => {
          db.get('SELECT stock FROM products WHERE id = ?', [productId], (err, row) => {
            if (err) rej(err);
            else res(row);
          });
        });

        if (!product || product.stock < quantity) {
          reject(new Error(`Insufficient stock. Available: ${product?.stock || 0}, Requested: ${quantity}`));
          return;
        }

        const itemSubtotal = quantity * unitPrice;
        subtotal += itemSubtotal;
        discountAmount += discount;
        taxAmount += tax;
      }

      const totalReturnAmount = subtotal - discountAmount + taxAmount;

      // Begin transaction
      await new Promise((res, rej) => {
        db.run('BEGIN TRANSACTION', (err) => {
          if (err) rej(err);
          else res();
        });
      });

      try {
        // Insert purchase return
        await new Promise((res, rej) => {
          db.run(
            `INSERT INTO purchaseReturns (
              id, referenceNumber, purchaseId, supplierId, returnDate,
              returnReason, items, subtotal, discountAmount, taxAmount,
              totalReturnAmount, creditStatus, creditDate, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              returnId,
              referenceNumber,
              purchaseId,
              purchase.supplierId,
              actualReturnDate,
              returnReason || 'No reason provided',
              JSON.stringify(items),
              subtotal,
              discountAmount,
              taxAmount,
              totalReturnAmount,
              'Credited',
              actualReturnDate,
              notes || null
            ],
            (err) => {
              if (err) rej(err);
              else res();
            }
          );
        });

        // Update stock for each item (REDUCE stock)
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

        // Update supplier balance
        await new Promise((res, rej) => {
          db.run(
            'UPDATE suppliers SET totalPurchased = totalPurchased - ? WHERE id = ?',
            [totalReturnAmount, purchase.supplierId],
            (err) => {
              if (err) rej(err);
              else res();
            }
          );
        });

        // ✅ FIX: Get original purchase details
        const originalPurchase = await new Promise((res, rej) => {
          db.get(
            'SELECT * FROM purchases WHERE id = ? AND isDeleted = 0',
            [purchaseId],
            (err, row) => {
              if (err) rej(err);
              else res(row);
            }
          );
        });

        if (!originalPurchase) {
          throw new Error('Original purchase not found');
        }

        // ✅ FIX: Calculate new purchase totals after return
        const newPurchaseTotalAmount = originalPurchase.totalAmount - totalReturnAmount;
        const newPurchasePaidAmount = originalPurchase.paidAmount;
        const newPurchaseDueAmount = Math.max(0, newPurchaseTotalAmount - newPurchasePaidAmount);
        
        let newPurchasePaymentStatus = 'paid';
        if (newPurchaseDueAmount > 0) {
          newPurchasePaymentStatus = newPurchasePaidAmount > 0 ? 'partial' : 'unpaid';
        }

        // ✅ FIX: Update original purchase record
        await new Promise((res, rej) => {
          db.run(
            'UPDATE purchases SET totalAmount = ?, dueAmount = ?, paymentStatus = ? WHERE id = ?',
            [newPurchaseTotalAmount, newPurchaseDueAmount, newPurchasePaymentStatus, purchaseId],
            (err) => {
              if (err) {
                console.error('❌ Error updating purchase after return:', err);
                rej(err);
              } else {
                console.log('✅ Purchase updated after return:', { newTotal: newPurchaseTotalAmount, newDue: newPurchaseDueAmount });
                res();
              }
            }
          );
        });

        // ✅ FIX: Check if purchase has a related due and update it
        const relatedDue = await new Promise((res, rej) => {
          db.get(
            'SELECT * FROM dues WHERE relatedId = ? AND type = ? AND isDeleted = 0',
            [purchaseId, 'purchase'],
            (err, row) => {
              if (err) rej(err);
              else res(row);
            }
          );
        });

        if (relatedDue) {
          // Calculate new due amounts
          const newDueTotalAmount = relatedDue.totalAmount - totalReturnAmount;
          const newDuePaidAmount = relatedDue.paidAmount;
          const newDueDueAmount = Math.max(0, newDueTotalAmount - newDuePaidAmount);
          
          let newDuePaymentStatus = 'paid';
          if (newDueDueAmount > 0) {
            newDuePaymentStatus = newDuePaidAmount > 0 ? 'partial' : 'pending';
          }

          // Update due record
          await new Promise((res, rej) => {
            db.run(
              'UPDATE dues SET totalAmount = ?, dueAmount = ?, paymentStatus = ? WHERE id = ?',
              [newDueTotalAmount, newDueDueAmount, newDuePaymentStatus, relatedDue.id],
              (err) => {
                if (err) {
                  console.error('❌ Error updating purchase due after return:', err);
                  rej(err);
                } else {
                  console.log('✅ Purchase due updated after return:', { newTotal: newDueTotalAmount, newDue: newDueDueAmount });
                  res();
                }
              }
            );
          });

          // ✅ FIX: Update supplier totalDue
          const dueDifference = relatedDue.dueAmount - newDueDueAmount;
          if (dueDifference > 0) {
            await new Promise((res, rej) => {
              db.run(
                'UPDATE suppliers SET totalDue = totalDue - ? WHERE id = ?',
                [dueDifference, purchase.supplierId],
                (err) => {
                  if (err) {
                    console.error('❌ Error updating supplier totalDue after return:', err);
                    rej(err);
                  } else {
                    console.log('✅ Supplier totalDue reduced by:', dueDifference);
                    res();
                  }
                }
              );
            });
          }
        }

        // Commit transaction
        await new Promise((res, rej) => {
          db.run('COMMIT', (err) => {
            if (err) rej(err);
            else res();
          });
        });

        resolve({ id: returnId, referenceNumber, totalReturnAmount });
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

function deletePurchaseReturn(db, id) {
  return new Promise(async (resolve, reject) => {
    try {
      // ✅ FIX: Get return record with correct query
      const returnRecord = await new Promise((res, rej) => {
        db.get(
          'SELECT * FROM purchaseReturns WHERE id = ? AND isDeleted = 0',
          [id],
          (err, row) => {
            if (err) rej(err);
            else res(row);
          }
        );
      });

      if (!returnRecord) {
        reject(new Error('Purchase return not found'));
        return;
      }

      // ✅ FIX: Parse items JSON
      const items = JSON.parse(returnRecord.items);

      await new Promise((res, rej) => {
        db.run('BEGIN TRANSACTION', (err) => {
          if (err) rej(err);
          else res();
        });
      });

      try {
        // ✅ FIX: Reverse stock changes for all items (add back)
        for (const item of items) {
          await new Promise((res, rej) => {
            db.run(
              'UPDATE products SET stock = stock + ? WHERE id = ?',
              [item.quantity, item.productId],
              (err) => {
                if (err) {
                  console.error('❌ Error reversing stock:', err);
                  rej(err);
                } else {
                  console.log('✅ Stock reversed for product:', item.productId);
                  res();
                }
              }
            );
          });
        }

        // Get original purchase
        const purchase = await new Promise((res, rej) => {
          db.get(
            'SELECT * FROM purchases WHERE id = ? AND isDeleted = 0',
            [returnRecord.purchaseId],
            (err, row) => {
              if (err) rej(err);
              else res(row);
            }
          );
        });

        if (!purchase) {
          throw new Error('Original purchase not found');
        }

        // ✅ FIX: Restore purchase amounts (add back the return amount)
        const newPurchaseTotalAmount = purchase.totalAmount + returnRecord.totalReturnAmount;
        const newPurchasePaidAmount = purchase.paidAmount;
        const newPurchaseDueAmount = Math.max(0, newPurchaseTotalAmount - newPurchasePaidAmount);
        
        let newPurchasePaymentStatus = 'paid';
        if (newPurchaseDueAmount > 0) {
          newPurchasePaymentStatus = newPurchasePaidAmount > 0 ? 'partial' : 'unpaid';
        }

        await new Promise((res, rej) => {
          db.run(
            'UPDATE purchases SET totalAmount = ?, dueAmount = ?, paymentStatus = ? WHERE id = ?',
            [newPurchaseTotalAmount, newPurchaseDueAmount, newPurchasePaymentStatus, returnRecord.purchaseId],
            (err) => {
              if (err) {
                console.error('❌ Error restoring purchase amounts:', err);
                rej(err);
              } else {
                console.log('✅ Purchase amounts restored');
                res();
              }
            }
          );
        });

        // ✅ FIX: Check and update related due
        const relatedDue = await new Promise((res, rej) => {
          db.get(
            'SELECT * FROM dues WHERE relatedId = ? AND type = ? AND isDeleted = 0',
            [returnRecord.purchaseId, 'purchase'],
            (err, row) => {
              if (err) rej(err);
              else res(row);
            }
          );
        });

        if (relatedDue) {
          const newDueTotalAmount = relatedDue.totalAmount + returnRecord.totalReturnAmount;
          const newDuePaidAmount = relatedDue.paidAmount;
          const newDueDueAmount = Math.max(0, newDueTotalAmount - newDuePaidAmount);
          
          let newDuePaymentStatus = 'paid';
          if (newDueDueAmount > 0) {
            newDuePaymentStatus = newDuePaidAmount > 0 ? 'partial' : 'pending';
          }

          await new Promise((res, rej) => {
            db.run(
              'UPDATE dues SET totalAmount = ?, dueAmount = ?, paymentStatus = ? WHERE id = ?',
              [newDueTotalAmount, newDueDueAmount, newDuePaymentStatus, relatedDue.id],
              (err) => {
                if (err) {
                  console.error('❌ Error restoring due amounts:', err);
                  rej(err);
                } else {
                  console.log('✅ Due amounts restored');
                  res();
                }
              }
            );
          });

          // ✅ FIX: Restore supplier totalDue
          const dueDifference = newDueDueAmount - relatedDue.dueAmount;
          if (dueDifference > 0) {
            await new Promise((res, rej) => {
              db.run(
                'UPDATE suppliers SET totalDue = totalDue + ? WHERE id = ?',
                [dueDifference, returnRecord.supplierId],
                (err) => {
                  if (err) {
                    console.error('❌ Error restoring supplier totalDue:', err);
                    rej(err);
                  } else {
                    console.log('✅ Supplier totalDue restored by:', dueDifference);
                    res();
                  }
                }
              );
            });
          }
        }

        // Restore supplier totalPurchased
        await new Promise((res, rej) => {
          db.run(
            'UPDATE suppliers SET totalPurchased = totalPurchased + ? WHERE id = ?',
            [returnRecord.totalReturnAmount, returnRecord.supplierId],
            (err) => {
              if (err) rej(err);
              else res();
            }
          );
        });

        // Mark return as deleted
        await new Promise((res, rej) => {
          db.run(
            'UPDATE purchaseReturns SET isDeleted = 1 WHERE id = ?',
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

        console.log('✅ Purchase return deleted successfully');
        resolve({ success: true });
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

function getReturnsByPurchase(db, purchaseId) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        pr.*
      FROM purchaseReturns pr
      WHERE pr.purchaseId = ? AND pr.isDeleted = 0
      ORDER BY pr.returnDate DESC
    `;
    
    db.all(query, [purchaseId], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function getReturnsBySupplier(db, supplierId) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        pr.*,
        p.referenceNumber as purchaseReference
      FROM purchaseReturns pr
      LEFT JOIN purchases p ON pr.purchaseId = p.id
      WHERE pr.supplierId = ? AND pr.isDeleted = 0
      ORDER BY pr.returnDate DESC
    `;
    
    db.all(query, [supplierId], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

module.exports = {
  getAllPurchaseReturns,
  getPurchaseReturnById,
  createPurchaseReturn,
  deletePurchaseReturn,
  getReturnsByPurchase,
  getReturnsBySupplier
};
