const {getDb} = require('./database/db-adapter.js');

(async () => {
  const db = getDb();
  const admins = await db.all(`
    SELECT u.staff_number, u.email, u.role, p.surname, p.other_names
    FROM users u
    LEFT JOIN profiles p ON p.user_id = u.id
    WHERE u.role = 'admin' AND u.staff_number != 'ADMIN001'
  `);
  
  console.log(`\nAdmins with Welfare IDs (${admins.length}):`);
  admins.forEach(a => {
    console.log(`- ${a.staff_number}: ${a.surname} ${a.other_names || ''} (${a.email})`);
  });
  
  process.exit(0);
})();
