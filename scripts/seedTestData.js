const { v4: uuidv4 } = require('uuid');

/**
 * Generate reference number (CommonJS version)
 */
function generateReferenceNumber(prefix) {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `${prefix}-${timestamp}-${random}`;
}

/**
 * Seed test data for comprehensive testing
 * This creates sample data for all modules
 */

function seedTestData(db) {
  return new Promise(async (resolve, reject) => {
    try {
      console.log('Starting test data seeding...');
      
      // Get WalkIn customer
      const walkIn = await new Promise((resolve, reject) => {
        db.get("SELECT * FROM customers WHERE type = 'WalkIn'", (err, row) => {
          if (err) reject(err);
          else resolve(row);
        });
      });

      if (!walkIn) {
        reject(new Error('WalkIn customer not found. Please run the app first.'));
        return;
      }

      // Create test categories
      const categories = [
        { name: 'Cables & Adapters', description: 'Various cables and adapters' },
        { name: 'Chargers & Power', description: 'Chargers and power supplies' },
        { name: 'Audio Accessories', description: 'Headphones, earphones, speakers' },
        { name: 'Phone Accessories', description: 'Phone cases, screen protectors' },
        { name: 'Computer Accessories', description: 'Mouse, keyboard, webcam' }
      ];

      const categoryIds = [];
      for (const cat of categories) {
        const id = uuidv4();
        categoryIds.push(id);
        await new Promise((resolve, reject) => {
          db.run(
            'INSERT OR IGNORE INTO categories (id, name, description) VALUES (?, ?, ?)',
            [id, cat.name, cat.description],
            (err) => err ? reject(err) : resolve()
          );
        });
      }
      console.log('✓ Categories created');

      // Create test suppliers
      const suppliers = [
        { name: 'TechWorld Distributors', phone: '555-0101', email: 'sales@techworld.com', address: '123 Tech Street' },
        { name: 'Electronic Supply Co', phone: '555-0102', email: 'orders@electronicsupply.com', address: '456 Supply Ave' },
        { name: 'Gadget Wholesale', phone: '555-0103', email: 'info@gadgetwholesale.com', address: '789 Gadget Blvd' }
      ];

      const supplierIds = [];
      for (const supplier of suppliers) {
        const id = uuidv4();
        const ref = generateReferenceNumber('SUP');
        supplierIds.push(id);
        await new Promise((resolve, reject) => {
          db.run(
            'INSERT OR IGNORE INTO suppliers (id, referenceNumber, name, phone, email, address) VALUES (?, ?, ?, ?, ?, ?)',
            [id, ref, supplier.name, supplier.phone, supplier.email, supplier.address],
            (err) => err ? reject(err) : resolve()
          );
        });
      }
      console.log('✓ Suppliers created');

      // Create test customers
      const customers = [
        { name: 'John Smith', phone: '555-1001', email: 'john@example.com', address: '101 Customer Lane' },
        { name: 'Sarah Johnson', phone: '555-1002', email: 'sarah@example.com', address: '102 Client Street' },
        { name: 'Mike Davis', phone: '555-1003', email: 'mike@example.com', address: '103 Buyer Road' },
        { name: 'Emily Brown', phone: '555-1004', email: 'emily@example.com', address: '104 Shopper Way' }
      ];

      const customerIds = [walkIn.id]; // Include WalkIn
      for (const customer of customers) {
        const id = uuidv4();
        const ref = generateReferenceNumber('CUST');
        customerIds.push(id);
        await new Promise((resolve, reject) => {
          db.run(
            'INSERT OR IGNORE INTO customers (id, referenceNumber, name, type, phone, email, address) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [id, ref, customer.name, 'Customer', customer.phone, customer.email, customer.address],
            (err) => err ? reject(err) : resolve()
          );
        });
      }
      console.log('✓ Customers created');

      // Create test products
      const products = [
        { name: 'USB-C Cable 1m', sku: 'USBC-1M', categoryId: categoryIds[0], unit: 'pcs', purchasePrice: 5, sellingPrice: 12, stock: 50 },
        { name: 'USB-C Cable 2m', sku: 'USBC-2M', categoryId: categoryIds[0], unit: 'pcs', purchasePrice: 7, sellingPrice: 15, stock: 30 },
        { name: 'HDMI Cable 1.5m', sku: 'HDMI-1.5M', categoryId: categoryIds[0], unit: 'pcs', purchasePrice: 8, sellingPrice: 18, stock: 25 },
        { name: 'Lightning Cable', sku: 'LGT-1M', categoryId: categoryIds[0], unit: 'pcs', purchasePrice: 6, sellingPrice: 14, stock: 40 },
        { name: 'USB Wall Charger', sku: 'CHRG-WALL', categoryId: categoryIds[1], unit: 'pcs', purchasePrice: 10, sellingPrice: 25, stock: 20 },
        { name: 'Car Charger', sku: 'CHRG-CAR', categoryId: categoryIds[1], unit: 'pcs', purchasePrice: 8, sellingPrice: 20, stock: 15 },
        { name: 'Wireless Earbuds', sku: 'EAR-WIRELESS', categoryId: categoryIds[2], unit: 'pcs', purchasePrice: 25, sellingPrice: 60, stock: 12 },
        { name: 'Wired Earphones', sku: 'EAR-WIRED', categoryId: categoryIds[2], unit: 'pcs', purchasePrice: 5, sellingPrice: 12, stock: 35 },
        { name: 'Phone Case', sku: 'CASE-PHONE', categoryId: categoryIds[3], unit: 'pcs', purchasePrice: 4, sellingPrice: 15, stock: 8 }, // Low stock
        { name: 'Screen Protector', sku: 'SCREEN-PROT', categoryId: categoryIds[3], unit: 'pcs', purchasePrice: 3, sellingPrice: 10, stock: 18 },
        { name: 'Wireless Mouse', sku: 'MOUSE-WIRELESS', categoryId: categoryIds[4], unit: 'pcs', purchasePrice: 15, sellingPrice: 35, stock: 10 },
        { name: 'USB Keyboard', sku: 'KEYB-USB', categoryId: categoryIds[4], unit: 'pcs', purchasePrice: 20, sellingPrice: 45, stock: 6 } // Low stock
      ];

      const productIds = [];
      for (const product of products) {
        const id = uuidv4();
        productIds.push(id);
        await new Promise((resolve, reject) => {
          db.run(
            `INSERT OR IGNORE INTO products (id, name, sku, categoryId, unit, purchasePrice, sellingPrice, stock, lowStockThreshold) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [id, product.name, product.sku, product.categoryId, product.unit, product.purchasePrice, product.sellingPrice, product.stock, 10],
            (err) => err ? reject(err) : resolve()
          );
        });
      }
      console.log('✓ Products created');

      // Create test purchases (last 7 days)
      const purchases = [];
      for (let i = 0; i < 5; i++) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split('T')[0];

        const purchaseId = uuidv4();
        const ref = generateReferenceNumber('PUR');
        const supplierId = supplierIds[i % supplierIds.length];
        
        const items = [
          { productId: productIds[i * 2 % productIds.length], quantity: 10, unitPrice: products[i * 2 % products.length].purchasePrice },
          { productId: productIds[(i * 2 + 1) % productIds.length], quantity: 5, unitPrice: products[(i * 2 + 1) % products.length].purchasePrice }
        ];

        const subtotal = items.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);
        const totalAmount = subtotal;
        const paidAmount = i % 2 === 0 ? totalAmount : totalAmount / 2; // Some with partial payment
        const dueAmount = totalAmount - paidAmount;
        const paymentStatus = dueAmount === 0 ? 'paid' : 'partial';

        await new Promise((resolve, reject) => {
          db.run(
            `INSERT INTO purchases (
              id, referenceNumber, supplierId, purchaseDate, 
              subtotal, discount, discountType, discountAmount,
              tax, taxType, taxAmount, totalAmount, 
              paidAmount, dueAmount, paymentStatus, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [purchaseId, ref, supplierId, dateStr, subtotal, 0, 'amount', 0, 0, 'amount', 0, totalAmount, paidAmount, dueAmount, paymentStatus, 'Test purchase'],
            (err) => err ? reject(err) : resolve()
          );
        });

        for (const item of items) {
          const itemId = uuidv4();
          const itemTotal = item.quantity * item.unitPrice;
          await new Promise((resolve, reject) => {
            db.run(
              'INSERT INTO purchaseItems (id, purchaseId, productId, quantity, unitPrice, totalPrice) VALUES (?, ?, ?, ?, ?, ?)',
              [itemId, purchaseId, item.productId, item.quantity, item.unitPrice, itemTotal],
              (err) => err ? reject(err) : resolve()
            );
          });
        }

        purchases.push({ id: purchaseId, items });
      }
      console.log('✓ Purchases created');

      // Create test sales (last 7 days) - mix of WalkIn and Customer sales
      for (let i = 0; i < 10; i++) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split('T')[0];

        const saleId = uuidv4();
        const ref = generateReferenceNumber('SALE');
        const customerId = i % 3 === 0 ? walkIn.id : customerIds[1 + (i % (customerIds.length - 1))]; // Mix WalkIn and Customers
        const isWalkIn = customerId === walkIn.id;
        
        const items = [
          { productId: productIds[i % productIds.length], quantity: 2, unitPrice: products[i % products.length].sellingPrice },
        ];

        if (i % 2 === 0) {
          items.push({ productId: productIds[(i + 1) % productIds.length], quantity: 1, unitPrice: products[(i + 1) % products.length].sellingPrice });
        }

        const subtotal = items.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);
        const discount = i % 3 === 0 ? 5 : 0; // Some with discount
        const discountAmount = discount;
        const amountAfterDiscount = subtotal - discountAmount;
        const totalAmount = amountAfterDiscount;
        const paidAmount = isWalkIn ? totalAmount : (i % 4 === 0 ? totalAmount / 2 : totalAmount); // WalkIn always paid, some customers partial
        const dueAmount = totalAmount - paidAmount;
        const paymentStatus = dueAmount === 0 ? 'paid' : (paidAmount > 0 ? 'partial' : 'unpaid');

        await new Promise((resolve, reject) => {
          db.run(
            `INSERT INTO sales (
              id, referenceNumber, customerId, saleDate, 
              subtotal, discount, discountType, discountAmount,
              tax, taxType, taxAmount, totalAmount, 
              paidAmount, dueAmount, paymentStatus, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [saleId, ref, customerId, dateStr, subtotal, discount, 'amount', discountAmount, 0, 'amount', 0, totalAmount, paidAmount, dueAmount, paymentStatus, isWalkIn ? 'WalkIn sale' : 'Customer sale'],
            (err) => err ? reject(err) : resolve()
          );
        });

        for (const item of items) {
          const itemId = uuidv4();
          const itemTotal = item.quantity * item.unitPrice;
          await new Promise((resolve, reject) => {
            db.run(
              'INSERT INTO saleItems (id, saleId, productId, quantity, unitPrice, totalPrice) VALUES (?, ?, ?, ?, ?, ?)',
              [itemId, saleId, item.productId, item.quantity, item.unitPrice, itemTotal],
              (err) => err ? reject(err) : resolve()
            );
          });
        }

        // Create dues for non-WalkIn customers with due amount
        if (dueAmount > 0 && !isWalkIn) {
          const dueId = uuidv4();
          const dueRef = generateReferenceNumber('DUE');
          await new Promise((resolve, reject) => {
            db.run(
              `INSERT INTO dues (id, referenceNumber, type, relatedId, entityId, totalAmount, paidAmount, dueAmount, paymentStatus) 
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [dueId, dueRef, 'sale', saleId, customerId, totalAmount, paidAmount, dueAmount, paymentStatus === 'partial' ? 'partial' : 'pending'],
              (err) => err ? reject(err) : resolve()
            );
          });
        }
      }
      console.log('✓ Sales created (WalkIn and Customer mix)');

      console.log('\n✅ Test data seeding completed!');
      console.log('\nSeeded:');
      console.log('- 5 Categories');
      console.log('- 3 Suppliers');
      console.log('- 4 Customers + WalkIn');
      console.log('- 12 Products (2 with low stock)');
      console.log('- 5 Purchases (some with partial payment)');
      console.log('- 10 Sales (mix of WalkIn and Customer, some with dues)');
      console.log('\nYou can now test all features!');

      resolve();
    } catch (error) {
      reject(error);
    }
  });
}

module.exports = { seedTestData };
