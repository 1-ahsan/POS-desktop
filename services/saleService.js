const { v4: uuidv4 } = require('uuid');
const { generateReferenceNumber } = require('../utils/helpers.cjs');

function getAllSales(db) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        s.*,
        c.name as customerName,
        c.type as customerType,
        c.referenceNumber as customerReference
      FROM sales s
      LEFT JOIN customers c ON s.customerId = c.id
      WHERE s.isDeleted = 0
      ORDER BY s.createdAt DESC
    `;
    
    db.all(query, [], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function getSaleById(db, id) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        s.*,
        c.name as customerName,
        c.type as customerType,
        c.referenceNumber as customerReference,
        c.phone as customerPhone,
        c.address as customerAddress
      FROM sales s
      LEFT JOIN customers c ON s.customerId = c.id
      WHERE s.id = ? AND s.isDeleted = 0
    `;
    
    db.get(query, [id], (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function getSaleItems(db, saleId) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        si.*,
        p.name as productName,
        p.sku as productSku
      FROM saleItems si
      LEFT JOIN products p ON si.productId = p.id
      WHERE si.saleId = ?
    `;
    
    db.all(query, [saleId], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function getSaleWithItems(db, id) {
  return new Promise(async (resolve, reject) => {
    try {
      const sale = await getSaleById(db, id);
      if (!sale) {
        reject(new Error('Sale not found'));
        return;
      }
      
      const items = await getSaleItems(db, id);
      sale.items = items;
      resolve(sale);
    } catch (error) {
      reject(error);
    }
  });
}

function createSale(db, data) {
  return new Promise(async (resolve, reject) => {
    const { customerId, items, discount = 0, discountType = 'amount', tax = 0, taxType = 'percentage', actionType, dueDate, notes } = data;
    
    if (!customerId || !items || items.length === 0) {
      reject(new Error('Customer and items are required'));
      return;
    }

    if (!actionType || !['save', 'saveAndPrint', 'due'].includes(actionType)) {
      reject(new Error('Invalid action type'));
      return;
    }

    try {
      const customer = await new Promise((res, rej) => {
        db.get('SELECT * FROM customers WHERE id = ?', [customerId], (err, row) => {
          if (err) rej(err);
          else res(row);
        });
      });

      if (!customer) {
        reject(new Error('Customer not found'));
        return;
      }

      const isWalkIn = customer.type === 'WalkIn';

      if (isWalkIn && actionType === 'due') {
        reject(new Error('Walk-In customers cannot have dues'));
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

      const saleId = uuidv4();
      const referenceNumber = generateReferenceNumber('SALE');
      const saleDate = new Date().toISOString().split('T')[0];

      await new Promise((res, rej) => {
        db.run('BEGIN TRANSACTION', (err) => {
          if (err) rej(err);
          else res();
        });
      });

      try {
        await new Promise((res, rej) => {
          db.run(
            `INSERT INTO sales (
              id, referenceNumber, customerId, saleDate, 
              subtotal, discount, discountType, discountAmount,
              tax, taxType, taxAmount, totalAmount, 
              paidAmount, dueAmount, paymentStatus, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              saleId, referenceNumber, customerId, saleDate,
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
          const product = await new Promise((res, rej) => {
            db.get('SELECT stock FROM products WHERE id = ?', [item.productId], (err, row) => {
              if (err) rej(err);
              else res(row);
            });
          });

          if (!product || product.stock < item.quantity) {
            throw new Error(`Insufficient stock for product. Available: ${product?.stock || 0}, Required: ${item.quantity}`);
          }

          const itemId = uuidv4();
          const itemTotal = item.quantity * item.unitPrice;

          await new Promise((res, rej) => {
            db.run(
              `INSERT INTO saleItems (
                id, saleId, productId, quantity, unitPrice, totalPrice
              ) VALUES (?, ?, ?, ?, ?, ?)`,
              [itemId, saleId, item.productId, item.quantity, item.unitPrice, itemTotal],
              (err) => {
                if (err) rej(err);
                else res();
              }
            );
          });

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

        // ✅ FIX: Create due record and update customer totalDue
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
                dueId, dueReference, 'sale', saleId, customerId,
                totalAmount, 0, totalAmount, dueDate, 'pending'
              ],
              (err) => {
                if (err) {
                  console.error('❌ Error creating due record:', err);
                  rej(err);
                } else {
                  console.log('✅ Due record created:', dueReference);
                  res();
                }
              }
            );
          });

          // Update customer totalDue
          await new Promise((res, rej) => {
            db.run(
              'UPDATE customers SET totalDue = totalDue + ? WHERE id = ?',
              [totalAmount, customerId],
              (err) => {
                if (err) {
                  console.error('❌ Error updating customer totalDue:', err);
                  rej(err);
                } else {
                  console.log('✅ Customer totalDue updated by:', totalAmount);
                  res();
                }
              }
            );
          });
        }

        await new Promise((res, rej) => {
          db.run(
            'UPDATE customers SET totalPurchased = totalPurchased + ? WHERE id = ?',
            [totalAmount, customerId],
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

        resolve({ id: saleId, referenceNumber, actionType });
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

function updateSale(db, id, data) {
  return new Promise(async (resolve, reject) => {
    try {
      const existing = await getSaleById(db, id);
      if (!existing) {
        reject(new Error('Sale not found'));
        return;
      }

      // ✅ FIX: Check for existing due record
      const existingDue = await new Promise((res, rej) => {
        db.get(
          'SELECT * FROM dues WHERE relatedId = ? AND type = ? AND isDeleted = 0',
          [id, 'sale'],
          (err, row) => {
            if (err) rej(err);
            else res(row);
          }
        );
      });

      const existingItems = await getSaleItems(db, id);

      await new Promise((res, rej) => {
        db.run('BEGIN TRANSACTION', (err) => {
          if (err) rej(err);
          else res();
        });
      });

      try {
        // Restore stock from old items
        for (const item of existingItems) {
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
          db.run('DELETE FROM saleItems WHERE saleId = ?', [id], (err) => {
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
                  console.error('❌ Error updating due record:', err);
                  rej(err);
                } else {
                  console.log('✅ Due record updated');
                  res();
                }
              }
            );
          });

          // Update customer totalDue by the difference
          if (amountDifference !== 0) {
            await new Promise((res, rej) => {
              db.run(
                'UPDATE customers SET totalDue = totalDue + ? WHERE id = ?',
                [amountDifference, existing.customerId],
                (err) => {
                  if (err) {
                    console.error('❌ Error updating customer totalDue:', err);
                    rej(err);
                  } else {
                    console.log('✅ Customer totalDue adjusted by:', amountDifference);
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
            `UPDATE sales SET 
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
          const product = await new Promise((res, rej) => {
            db.get('SELECT stock FROM products WHERE id = ?', [item.productId], (err, row) => {
              if (err) rej(err);
              else res(row);
            });
          });

          if (!product || product.stock < item.quantity) {
            throw new Error(`Insufficient stock for product`);
          }

          const itemId = uuidv4();
          const itemTotal = item.quantity * item.unitPrice;

          await new Promise((res, rej) => {
            db.run(
              `INSERT INTO saleItems (
                id, saleId, productId, quantity, unitPrice, totalPrice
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

function deleteSale(db, id) {
  return new Promise(async (resolve, reject) => {
    try {
      const sale = await getSaleById(db, id);
      if (!sale) {
        reject(new Error('Sale not found'));
        return;
      }

      const items = await getSaleItems(db, id);

      // ✅ FIX: Check for related due record
      const relatedDue = await new Promise((res, rej) => {
        db.get(
          'SELECT * FROM dues WHERE relatedId = ? AND type = ? AND isDeleted = 0',
          [id, 'sale'],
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
        // Restore stock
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

        // ✅ FIX: Delete related due and adjust customer totalDue
        if (relatedDue) {
          // Mark due as deleted
          await new Promise((res, rej) => {
            db.run(
              'UPDATE dues SET isDeleted = 1 WHERE id = ?',
              [relatedDue.id],
              (err) => {
                if (err) {
                  console.error('❌ Error deleting due record:', err);
                  rej(err);
                } else {
                  console.log('✅ Due record marked as deleted');
                  res();
                }
              }
            );
          });

          // Reduce customer totalDue by the outstanding due amount
          if (relatedDue.dueAmount > 0) {
            await new Promise((res, rej) => {
              db.run(
                'UPDATE customers SET totalDue = totalDue - ? WHERE id = ?',
                [relatedDue.dueAmount, sale.customerId],
                (err) => {
                  if (err) {
                    console.error('❌ Error updating customer totalDue:', err);
                    rej(err);
                  } else {
                    console.log('✅ Customer totalDue reduced by:', relatedDue.dueAmount);
                    res();
                  }
                }
              );
            });
          }
        }

        // Mark sale as deleted
        await new Promise((res, rej) => {
          db.run(
            'UPDATE sales SET isDeleted = 1, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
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

        console.log('✅ Sale deleted successfully with all related records');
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

function searchSales(db, searchTerm) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        s.*,
        c.name as customerName,
        c.type as customerType
      FROM sales s
      LEFT JOIN customers c ON s.customerId = c.id
      WHERE s.isDeleted = 0 
      AND (s.referenceNumber LIKE ? OR c.name LIKE ?)
      ORDER BY s.createdAt DESC
    `;
    
    const searchPattern = `%${searchTerm}%`;
    db.all(query, [searchPattern, searchPattern], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function getSalesByDateRange(db, startDate, endDate) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        s.*,
        c.name as customerName,
        c.type as customerType
      FROM sales s
      LEFT JOIN customers c ON s.customerId = c.id
      WHERE s.isDeleted = 0 
      AND s.saleDate BETWEEN ? AND ?
      ORDER BY s.saleDate DESC
    `;
    
    db.all(query, [startDate, endDate], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function getSalesByCustomer(db, customerId) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        s.*,
        c.name as customerName,
        c.type as customerType
      FROM sales s
      LEFT JOIN customers c ON s.customerId = c.id
      WHERE s.isDeleted = 0 AND s.customerId = ?
      ORDER BY s.createdAt DESC
    `;
    
    db.all(query, [customerId], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

module.exports = {
  getAllSales,
  getSaleById,
  getSaleItems,
  getSaleWithItems,
  createSale,
  updateSale,
  deleteSale,
  searchSales,
  getSalesByDateRange,
  getSalesByCustomer
};
