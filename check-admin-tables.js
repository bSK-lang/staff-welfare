const {getDb} = require('./database/db-adapter.js');

(async () => {
  const db = getDb();
  
  console.log('\n=== Checking Admin Tables ===\n');
  
  try {
    const admins = await db.all('SELECT id, username, email FROM admins');
    console.log('Admins table records:', admins.length);
    admins.forEach(a => console.log(`  - ${a.username} (${a.email})`));
  } catch (e) {
    console.log('Admins table error:', e.message);
  }
  
  console.log('');
  
  const adminUsers = await db.all("SELECT id, staff_number, email, role FROM users WHERE role = 'admin'");
  console.log('Admin users in users table:', adminUsers.length);
  adminUsers.forEach(u => console.log(`  - ${u.staff_number} (${u.email})`));
  
  process.exit(0);
})();
