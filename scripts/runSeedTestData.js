const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const os = require('os');
const { seedTestData } = require('./seedTestData');

// Use the same path as the Electron app
const appDataPath = process.env.APPDATA || (process.platform === 'darwin' ? path.join(os.homedir(), 'Library', 'Application Support') : path.join(os.homedir(), '.local', 'share'));
const dbPath = path.join(appDataPath, 'electronic-accessories-app', 'electronic-accessories.db');
const db = new sqlite3.Database(dbPath);

console.log('Connected to database:', dbPath);
console.log('Starting test data seeding...\n');

seedTestData(db)
  .then(() => {
    console.log('\n✅ All done! Test data has been seeded successfully.');
    db.close();
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Error seeding test data:', error);
    db.close();
    process.exit(1);
  });
