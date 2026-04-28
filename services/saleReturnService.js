const { v4: uuidv4 } = require('uuid');
const { generateReferenceNumber } = require('../utils/helpers.cjs');

function getAllSaleReturns(db) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        sr.*,
        c.name as customerName,
        c.type as customerType,
        s.referenceNumber as saleReference
      FROM saleReturns sr
      LEFT JOIN customers c ON sr.customerId = c.id
      LEFT JOIN sales s ON sr.saleId = s.id
      WHERE sr.isDeleted = 0
      ORDER BY sr.returnDate DESC, sr.createdAt DESC
    `;
    
    db.all(query, [], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function getSaleReturnById(db, id) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        sr.*,
        c.name as customerName,
        c.type as customerType,
        c.phone as customerPhone,
        p.name as productName,
        p.sku as productSku,
        s.referenceNumber as saleReference
      FROM saleReturns sr
      LEFT JOIN customers c ON sr.customerId = c.id
      LEFT JOIN products p ON sr.productId = p.id
      LEFT JOIN sales s ON sr.saleId = s.id
      WHERE sr.id = ? AND sr.isDeleted = 0
    `;
    
    db.get(query, [id], (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function createSaleReturn(db, data) {
  return new Promise(async (resolve, reject) => {
    const { saleId, items, returnReason, returnDate, notes } = data;
    
    if (!saleId || !items || !Array.isArray(items) || items.length === 0) {
      reject(new Error('Sale ID and items are required'));
      return;
    }

    try {
      const returnId = uuidv4();
      const referenceNumber = generateReferenceNumber('SRET');
      const actualReturnDate = returnDate || new Date().toISOString().split('T')[0];

      // Get sale details
      const sale = await new Promise((res, rej) => {
        db.get('SELECT customerId FROM sales WHERE id = ? AND isDeleted = 0', [saleId], (err, row) => {
          if (err) rej(err);
          else res(row);
        });
      });

      if (!sale) {
        reject(new Error('Sale not found'));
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
        // Insert sale return
        await new Promise((res, rej) => {
          db.run(
            `INSERT INTO saleReturns (
              id, referenceNumber, saleId, customerId, returnDate,
              returnReason, items, subtotal, discountAmount, taxAmount,
              totalReturnAmount, refundStatus, refundDate, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              returnId,
              referenceNumber,
              saleId,
              sale.customerId,
              actualReturnDate,
              returnReason || 'No reason provided',
              JSON.stringify(items),
              subtotal,
              discountAmount,
              taxAmount,
              totalReturnAmount,
              'Refunded',
              actualReturnDate,
              notes || null
            ],
            (err) => {
              if (err) rej(err);
              else res();
            }
          );
        });

        // Update stock for each item (INCREASE stock - return means stock goes up)
        for (const item of items) {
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

        // Update customer balance (reduce totalPurchased)
        await new Promise((res, rej) => {
          db.run(
            'UPDATE customers SET totalPurchased = totalPurchased - ? WHERE id = ?',
            [totalReturnAmount, sale.customerId],
            (err) => {
              if (err) rej(err);
              else res();
            }
          );
        });

        // ✅ FIX: Get original sale details
        const originalSale = await new Promise((res, rej) => {
          db.get(
            'SELECT * FROM sales WHERE id = ? AND isDeleted = 0',
            [saleId],
            (err, row) => {
              if (err) rej(err);
              else res(row);
            }
          );
        });

        if (!originalSale) {
          throw new Error('Original sale not found');
        }

        // ✅ FIX: Calculate new sale totals after return
        const newSaleTotalAmount = originalSale.totalAmount - totalReturnAmount;
        const newSalePaidAmount = originalSale.paidAmount;
        const newSaleDueAmount = Math.max(0, newSaleTotalAmount - newSalePaidAmount);
        
        let newSalePaymentStatus = 'paid';
        if (newSaleDueAmount > 0) {
          newSalePaymentStatus = newSalePaidAmount > 0 ? 'partial' : 'unpaid';
        }

        // ✅ FIX: Update original sale record
        await new Promise((res, rej) => {
          db.run(
            'UPDATE sales SET totalAmount = ?, dueAmount = ?, paymentStatus = ? WHERE id = ?',
            [newSaleTotalAmount, newSaleDueAmount, newSalePaymentStatus, saleId],
            (err) => {
              if (err) {
                console.error('❌ Error updating sale after return:', err);
                rej(err);
              } else {
                console.log('✅ Sale updated after return:', { newTotal: newSaleTotalAmount, newDue: newSaleDueAmount });
                res();
              }
            }
          );
        });

        // ✅ FIX: Check if sale has a related due and update it
        const relatedDue = await new Promise((res, rej) => {
          db.get(
            'SELECT * FROM dues WHERE relatedId = ? AND type = ? AND isDeleted = 0',
            [saleId, 'sale'],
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
                  console.error('❌ Error updating due after return:', err);
                  rej(err);
                } else {
                  console.log('✅ Due updated after return:', { newTotal: newDueTotalAmount, newDue: newDueDueAmount });
                  res();
                }
              }
            );
          });

          // ✅ FIX: Update customer totalDue
          const dueDifference = relatedDue.dueAmount - newDueDueAmount;
          if (dueDifference > 0) {
            await new Promise((res, rej) => {
              db.run(
                'UPDATE customers SET totalDue = totalDue - ? WHERE id = ?',
                [dueDifference, sale.customerId],
                (err) => {
                  if (err) {
                    console.error('❌ Error updating customer totalDue after return:', err);
                    rej(err);
                  } else {
                    console.log('✅ Customer totalDue reduced by:', dueDifference);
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

function deleteSaleReturn(db, id) {
  return new Promise(async (resolve, reject) => {
    try {
      // ✅ FIX: Get return record with correct query
      const returnRecord = await new Promise((res, rej) => {
        db.get(
          'SELECT * FROM saleReturns WHERE id = ? AND isDeleted = 0',
          [id],
          (err, row) => {
            if (err) rej(err);
            else res(row);
          }
        );
      });

      if (!returnRecord) {
        reject(new Error('Sale return not found'));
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
        // ✅ FIX: Reverse stock changes for all items
        for (const item of items) {
          await new Promise((res, rej) => {
            db.run(
              'UPDATE products SET stock = stock - ? WHERE id = ?',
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

        // Get original sale
        const sale = await new Promise((res, rej) => {
          db.get(
            'SELECT * FROM sales WHERE id = ? AND isDeleted = 0',
            [returnRecord.saleId],
            (err, row) => {
              if (err) rej(err);
              else res(row);
            }
          );
        });

        if (!sale) {
          throw new Error('Original sale not found');
        }

        // ✅ FIX: Restore sale amounts (add back the return amount)
        const newSaleTotalAmount = sale.totalAmount + returnRecord.totalReturnAmount;
        const newSalePaidAmount = sale.paidAmount;
        const newSaleDueAmount = Math.max(0, newSaleTotalAmount - newSalePaidAmount);
        
        let newSalePaymentStatus = 'paid';
        if (newSaleDueAmount > 0) {
          newSalePaymentStatus = newSalePaidAmount > 0 ? 'partial' : 'unpaid';
        }

        await new Promise((res, rej) => {
          db.run(
            'UPDATE sales SET totalAmount = ?, dueAmount = ?, paymentStatus = ? WHERE id = ?',
            [newSaleTotalAmount, newSaleDueAmount, newSalePaymentStatus, returnRecord.saleId],
            (err) => {
              if (err) {
                console.error('❌ Error restoring sale amounts:', err);
                rej(err);
              } else {
                console.log('✅ Sale amounts restored');
                res();
              }
            }
          );
        });

        // ✅ FIX: Check and update related due
        const relatedDue = await new Promise((res, rej) => {
          db.get(
            'SELECT * FROM dues WHERE relatedId = ? AND type = ? AND isDeleted = 0',
            [returnRecord.saleId, 'sale'],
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

          // ✅ FIX: Restore customer totalDue
          const dueDifference = newDueDueAmount - relatedDue.dueAmount;
          if (dueDifference > 0) {
            await new Promise((res, rej) => {
              db.run(
                'UPDATE customers SET totalDue = totalDue + ? WHERE id = ?',
                [dueDifference, returnRecord.customerId],
                (err) => {
                  if (err) {
                    console.error('❌ Error restoring customer totalDue:', err);
                    rej(err);
                  } else {
                    console.log('✅ Customer totalDue restored by:', dueDifference);
                    res();
                  }
                }
              );
            });
          }
        }

        // Restore customer totalPurchased
        await new Promise((res, rej) => {
          db.run(
            'UPDATE customers SET totalPurchased = totalPurchased + ? WHERE id = ?',
            [returnRecord.totalReturnAmount, returnRecord.customerId],
            (err) => {
              if (err) rej(err);
              else res();
            }
          );
        });

        // Mark return as deleted
        await new Promise((res, rej) => {
          db.run(
            'UPDATE saleReturns SET isDeleted = 1 WHERE id = ?',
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

        console.log('✅ Sale return deleted successfully');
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

function getReturnsBySale(db, saleId) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        sr.*,
        p.name as productName,
        p.sku as productSku
      FROM saleReturns sr
      LEFT JOIN products p ON sr.productId = p.id
      WHERE sr.saleId = ? AND sr.isDeleted = 0
      ORDER BY sr.returnDate DESC
    `;
    
    db.all(query, [saleId], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function getReturnsByCustomer(db, customerId) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        sr.*,
        p.name as productName,
        p.sku as productSku,
        s.referenceNumber as saleReference
      FROM saleReturns sr
      LEFT JOIN products p ON sr.productId = p.id
      LEFT JOIN sales s ON sr.saleId = s.id
      WHERE sr.customerId = ? AND sr.isDeleted = 0
      ORDER BY sr.returnDate DESC
    `;
    
    db.all(query, [customerId], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

module.exports = {
  getAllSaleReturns,
  getSaleReturnById,
  createSaleReturn,
  deleteSaleReturn,
  getReturnsBySale,
  getReturnsByCustomer
};
