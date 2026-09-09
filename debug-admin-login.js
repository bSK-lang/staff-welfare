const {getDb} = require('./database/db-adapter.js');
const bcrypt = require('bcryptjs');

(async () => {
  const db = getDb();
  
  console.log('\n=== Debug Admin Login Issue ===\n');
  
  // Check admins table
  console.log('1. Checking admins table:');
  const admins = await db.all('SELECT id, username, email, is_active FROM admins');
  admins.forEach(a => {
    console.log(`   - ID: ${a.id}, Username: ${a.username}, Email: ${a.email}, Active: ${a.is_active}`);
  });
  
  console.log('\n2. Checking users table (role=admin):');
  const adminUsers = await db.all("SELECT id, staff_number, email, role, is_active FROM users WHERE role = 'admin'");
  adminUsers.forEach(u => {
    console.log(`   - ID: ${u.id}, Staff#: ${u.staff_number}, Email: ${u.email}, Active: ${u.is_active}`);
  });
  
  console.log('\n3. Test password for username "admin" in admins table:');
  const adminAccount = await db.get("SELECT * FROM admins WHERE username = 'admin'");
  if (adminAccount) {
    console.log(`   Found: ${adminAccount.username} (${adminAccount.email})`);
    console.log(`   Has password: ${adminAccount.password ? 'Yes' : 'No'}`);
    
    // Test common passwords
    const testPasswords = ['Admin@1234', 'password123', 'admin123'];
    for (const pwd of testPasswords) {
      const match = bcrypt.compareSync(pwd, adminAccount.password);
      console.log(`   Test "${pwd}": ${match ? '✅ MATCH' : '❌ no match'}`);
    }
  } else {
    console.log('   ❌ No admin found with username "admin"');
  }
  
  console.log('\n4. What password did you just set?');
  console.log('   Please tell me what new password you tried to set.');
  console.log('   I will test it against the database.\n');
  
  process.exit(0);
})();
