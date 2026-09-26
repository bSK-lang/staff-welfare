const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const multer = require('multer');
const xlsx = require('xlsx');
const { getDb, adaptQuery } = require('../database/db-adapter.js');
const { authenticateToken, requireAdmin } = require('../middleware/auth.js');
const { sendAdminPrivilegesGranted } = require('../services/emailService.js');
const { validate } = require('../middleware/validate.js');
const { z } = require('zod');
const {
  adminCreateSchema,
  adminFromStaffSchema,
  adminProfileUpdateSchema,
  adminSettingSchema,
  staffCreateSchema,
  staffUpdateSchema,
  staffResetPasswordSchema,
  staffChangeRoleSchema,
  distributeInterestSchema,
  interestAllocationsQuerySchema,
  applicationRejectSchema,
  applicationQuerySchema,
  breakdownQuerySchema,
  idParamSchema,
  staffIdParamSchema,
} = require('../schemas/index.js');

// Configure multer for file uploads
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
    if (allowedTypes.includes(file.mimetype) || file.originalname.match(/\.(xlsx|xls)$/)) {
      cb(null, true);
    } else {
      cb(new Error('Only Excel files are allowed'));
    }
  }
});

// Generate secure random password
function generatePassword(length = 12) {
  const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
  let password = '';
  const randomBytes = crypto.randomBytes(length);
  for (let i = 0; i < length; i++) {
    password += charset[randomBytes[i] % charset.length];
  }
  // Ensure it has at least one number and one special char
  if (!/\d/.test(password)) password = password.slice(0, -1) + '5';
  if (!/[!@#$%^&*]/.test(password)) password = password.slice(0, -1) + '@';
  return password;
}

// All routes require admin
router.use(authenticateToken, requireAdmin);

// ── Admin Audit Log ──────────────────────────────────────────────────────────

// GET /api/admin/audit-log - Get admin login/logout history
router.get('/audit-log', async (req, res) => {
  const db = getDb();
  try {
    const { usePostgres } = require('../database/db-adapter.js');
    
    let query;
    if (usePostgres) {
      // PostgreSQL version
      query = `
        SELECT 
          a.id,
          a.admin_id,
          a.action,
          a.login_time,
          a.logout_time,
          a.ip_address,
          a.user_agent,
          ad.username,
          ad.email,
          ad.full_name,
          u.staff_number as welfare_id,
          CASE 
            WHEN a.logout_time IS NULL THEN 
              EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - a.login_time))/60
            ELSE 
              EXTRACT(EPOCH FROM (a.logout_time - a.login_time))/60
          END as session_duration_minutes
        FROM admin_audit_log a
        JOIN admins ad ON ad.id = a.admin_id
        LEFT JOIN users u ON u.id = ad.linked_staff_id
        ORDER BY a.login_time DESC
        LIMIT 500
      `;
    } else {
      // SQLite version
      query = `
        SELECT 
          a.id,
          a.admin_id,
          a.action,
          a.login_time,
          a.logout_time,
          a.ip_address,
          a.user_agent,
          ad.username,
          ad.email,
          ad.full_name,
          u.staff_number as welfare_id,
          CASE 
            WHEN a.logout_time IS NULL THEN 
              CAST((julianday('now') - julianday(a.login_time)) * 24 * 60 AS INTEGER)
            ELSE 
              CAST((julianday(a.logout_time) - julianday(a.login_time)) * 24 * 60 AS INTEGER)
          END as session_duration_minutes
        FROM admin_audit_log a
        JOIN admins ad ON ad.id = a.admin_id
        LEFT JOIN users u ON u.id = ad.linked_staff_id
        ORDER BY a.login_time DESC
        LIMIT 500
      `;
    }
    
    const logs = await db.all(query, []);
    
    res.json(logs || []);
  } catch (err) {
    console.error('Error fetching audit log:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// DELETE /api/admin/audit-log - Clear all audit log entries
router.delete('/audit-log', async (req, res) => {
  const db = getDb();
  try {
    const result = await db.run('DELETE FROM admin_audit_log', []);
    res.json({ 
      message: 'Audit log cleared successfully', 
      deleted: result.changes || 0 
    });
  } catch (err) {
    console.error('Error clearing audit log:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// ── Admin Management ─────────────────────────────────────────────────────────

// GET /api/admin/admins - List all admin accounts
router.get('/admins', async (req, res) => {
  const db = getDb();
  try {
    const adminsQuery = adaptQuery(`
      SELECT a.id, a.username, a.email, a.full_name, a.is_active, a.created_at,
             a.linked_staff_id,
             u.staff_number as linked_staff_number,
             p.other_names, p.surname
      FROM admins a
      LEFT JOIN users u ON u.id = a.linked_staff_id
      LEFT JOIN profiles p ON p.user_id = a.linked_staff_id
      ORDER BY a.created_at DESC
    `, []);
    
    const adminsRaw = await db.all(adminsQuery.sql, adminsQuery.params);
    const admins = (adminsRaw || []).map(a => ({
      ...a,
      linked_staff_name: a.other_names || a.surname
        ? `${a.other_names || ''} ${a.surname || ''}`.trim()
        : null
    }));
    res.json(admins || []);
  } catch (err) {
    console.error('Error fetching admins:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// POST /api/admin/admins - Create new admin account
router.post('/admins', validate(adminCreateSchema), async (req, res) => {

  const db = getDb();
  const { username, email, full_name, password, linked_staff_id, require_password_change } = req.body;

  try {
    // Check username uniqueness
    const usernameQuery = adaptQuery('SELECT id FROM admins WHERE LOWER(username) = LOWER(?)', [username]);
    const existingUsername = await db.get(usernameQuery.sql, usernameQuery.params);
    if (existingUsername) {
      return res.status(400).json({ error: 'Username already exists' });
    }

    // Check email uniqueness
    const emailQuery = adaptQuery('SELECT id FROM admins WHERE LOWER(email) = LOWER(?)', [email]);
    const existingEmail = await db.get(emailQuery.sql, emailQuery.params);
    if (existingEmail) {
      return res.status(400).json({ error: 'Email already exists' });
    }

    // If linked_staff_id provided, verify it exists
    if (linked_staff_id) {
      const staffQuery = adaptQuery('SELECT id FROM users WHERE id = ?', [linked_staff_id]);
      const staff = await db.get(staffQuery.sql, staffQuery.params);
      if (!staff) {
        return res.status(400).json({ error: 'Linked staff member not found' });
      }
    }

    // Hash password
    const hash = bcrypt.hashSync(password, 12);

    // Insert admin
    const insertQuery = adaptQuery(
      `INSERT INTO admins (username, email, full_name, password, linked_staff_id, must_change_password)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [username, email, full_name, hash, linked_staff_id || null, require_password_change ? 1 : 0]
    );
    const result = await db.run(insertQuery.sql, insertQuery.params);

    // Send email notification if this is a staff member being granted admin privileges
    if (linked_staff_id && require_password_change) {
      try {
        // Construct admin login URL - use production domain format
        const baseUrl = process.env.BASE_URL || 'https://rmustaffwelfarefund.com';
        const adminLoginUrl = `${baseUrl}/admin/login`;
        
        await sendAdminPrivilegesGranted(
          email,
          full_name,
          username,
          password, // Send the plain text password (Admin@2026)
          adminLoginUrl
        );
        console.log('✅ Admin privileges email sent to:', email);
      } catch (emailError) {
        console.error('❌ Failed to send admin privileges email:', emailError);
        // Don't fail the admin creation if email fails
      }
    }

    res.status(201).json({
      message: 'Admin account created successfully',
      admin: {
        id: result.lastID,
        username,
        email,
        full_name
      }
    });
  } catch (err) {
    console.error('Error creating admin:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// POST /api/admin/admins/from-staff/:staffId - Create admin account from existing staff
router.post('/admins/from-staff/:staffId', validate(staffIdParamSchema, 'params'), validate(adminFromStaffSchema), async (req, res) => {

  const { staffId } = req.params;
  const { username, password } = req.body;
  const db = getDb();

  try {
    // Get staff details
    const staffQuery = adaptQuery(`
      SELECT u.id, u.email, p.first_name, p.surname
      FROM users u
      LEFT JOIN profiles p ON p.user_id = u.id
      WHERE u.id = ?
    `, [staffId]);
    const staff = await db.get(staffQuery.sql, staffQuery.params);

    if (!staff) {
      return res.status(404).json({ error: 'Staff member not found' });
    }

    // Check username uniqueness
    const usernameQuery = adaptQuery('SELECT id FROM admins WHERE LOWER(username) = LOWER(?)', [username]);
    const existingUsername = await db.get(usernameQuery.sql, usernameQuery.params);
    if (existingUsername) {
      return res.status(400).json({ error: 'Username already exists' });
    }

    // Check if staff already has admin account
    const linkedQuery = adaptQuery('SELECT id FROM admins WHERE linked_staff_id = ?', [staffId]);
    const existingAdmin = await db.get(linkedQuery.sql, linkedQuery.params);
    if (existingAdmin) {
      return res.status(400).json({ error: 'This staff member already has an admin account' });
    }

    const full_name = `${staff.first_name} ${staff.surname}`.trim();
    const admin_email = `admin.${staff.email}`; // Different email for admin account

    // Hash password
    const hash = bcrypt.hashSync(password, 12);

    // Insert admin linked to staff
    const insertQuery = adaptQuery(
      `INSERT INTO admins (username, email, full_name, password, linked_staff_id)
       VALUES (?, ?, ?, ?, ?)`,
      [username, admin_email, full_name, hash, staffId]
    );
    const result = await db.run(insertQuery.sql, insertQuery.params);

    res.status(201).json({
      message: 'Admin account created successfully. Staff can now login with both accounts.',
      admin: {
        id: result.lastID,
        username,
        email: admin_email,
        full_name,
        linked_staff_id: staffId
      },
      info: {
        staff_login: `Uses their welfare ID/email and staff password`,
        admin_login: `Uses username "${username}" and the new admin password`
      }
    });
  } catch (err) {
    console.error('Error creating admin from staff:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// DELETE /api/admin/admins/:id - Deactivate admin account
router.delete('/admins/:id', async (req, res) => {
  const { id } = req.params;
  const db = getDb();

  try {
    // Prevent deleting last admin
    const countQuery = adaptQuery('SELECT COUNT(*) as count FROM admins WHERE is_active = 1', []);
    const count = await db.get(countQuery.sql, countQuery.params);
    
    if (parseInt(count.count) <= 1) {
      return res.status(400).json({ error: 'Cannot deactivate the last active admin account' });
    }

    const updateQuery = adaptQuery(
      'UPDATE admins SET is_active = 0, updated_at = datetime(\'now\') WHERE id = ?',
      [id]
    );
    await db.run(updateQuery.sql, updateQuery.params);

    res.json({ message: 'Admin account deactivated successfully' });
  } catch (err) {
    console.error('Error deactivating admin:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// PUT /api/admin/admins/:id/activate - Activate admin account
router.put('/admins/:id/activate', async (req, res) => {
  const { id } = req.params;
  const db = getDb();

  try {
    const updateQuery = adaptQuery(
      'UPDATE admins SET is_active = 1, updated_at = datetime(\'now\') WHERE id = ?',
      [id]
    );
    await db.run(updateQuery.sql, updateQuery.params);

    res.json({ message: 'Admin account activated successfully' });
  } catch (err) {
    console.error('Error activating admin:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// DELETE /api/admin/admins/:id/permanent - Permanently delete admin account
router.delete('/admins/:id/permanent', async (req, res) => {
  const { id } = req.params;
  const db = getDb();

  try {
    // Check if admin exists
    const admin = await db.get('SELECT * FROM admins WHERE id = ?', [id]);
    
    if (!admin) {
      return res.status(404).json({ error: 'Admin account not found' });
    }
    
    // Prevent deleting yourself (current logged in admin)
    if (admin.id === req.user.id) {
      return res.status(400).json({ error: 'You cannot delete your own admin account' });
    }
    
    // Permanently delete the admin account
    await db.run('DELETE FROM admins WHERE id = ?', [id]);
    
    res.json({ message: 'Admin account permanently deleted', username: admin.username });
  } catch (err) {
    console.error('Error deleting admin:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// ── User Management ──────────────────────────────────────────────────────────

// GET /api/admin/staff  – list all staff
router.get('/staff', async (req, res) => {
  const db = getDb();
  try {
    const staff = await db.all(`
      SELECT u.id, u.staff_number, u.email, u.is_active, u.created_at, u.role,
             p.first_name, p.surname, p.other_names, p.phone, 
             p.staff_school_id, p.next_of_kin, p.next_of_kin_contact,
             p.monthly_contribution, p.deduction_start_month
      FROM users u
      LEFT JOIN profiles p ON p.user_id = u.id
      WHERE u.staff_number != 'ADMIN001'
      ORDER BY u.staff_number
    `, []);
    
    // Ensure we always return an array
    res.json(staff || []);
  } catch (err) {
    console.error('Error fetching staff:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// POST /api/admin/staff  – create staff account
router.post('/staff', validate(staffCreateSchema), async (req, res) => {
  const db = getDb();
  const {
    staff_number, staff_school_id, email, first_name, surname, other_names,
    phone, next_of_kin, next_of_kin_contact, monthly_contribution, deduction_start_month
  } = req.body;

  try {
    // Check uniqueness
    const exists = await db.get('SELECT id FROM users WHERE staff_number = ? OR email = ?', [staff_number, email]);
    if (exists) return res.status(409).json({ error: 'Staff number or email already exists' });

    // Use default password "password123" for all new staff
    const hash = bcrypt.hashSync('password123', 12);

    // Create user with must_change_password flag
    const userResult = await db.run(`
      INSERT INTO users (staff_number, email, password, must_change_password) 
      VALUES (?, ?, ?, 1)
    `, [staff_number, email, hash]);

    const userId = userResult.lastInsertRowid;

    // Insert profile with contribution fields
    await db.run(`
      INSERT INTO profiles (
        user_id, first_name, surname, other_names, phone, 
        staff_school_id, next_of_kin, next_of_kin_contact,
        monthly_contribution, deduction_start_month
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      userId, 
      '', 
      surname, 
      other_names || null,
      phone || null, 
      staff_school_id || null, 
      next_of_kin || null, 
      next_of_kin_contact || null,
      monthly_contribution || null,
      deduction_start_month || null
    ]);

    res.status(201).json({ 
      id: userId, 
      message: 'Staff account created successfully with default password: password123'
    });
  } catch (err) {
    console.error('Staff creation error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// POST /api/admin/staff/bulk-upload  – bulk create staff from Excel
router.post('/staff/bulk-upload', upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const db = getDb();
  const results = {
    total: 0,
    successful: 0,
    failed: 0,
    errors: []
  };

  try {
    // Parse Excel file
    const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data = xlsx.utils.sheet_to_json(sheet);

    if (!data || data.length === 0) {
      return res.status(400).json({ error: 'Excel file is empty or invalid' });
    }

    results.total = data.length;

    // Process each row
    for (let i = 0; i < data.length; i++) {
      const row = data[i];
      const rowNumber = i + 2; // Excel row (accounting for header)

      try {
        // Extract and validate required fields
        const staff_number = String(row['Welfare ID'] || row['welfare_id'] || '').trim();
        const staff_school_id = String(row['Staff ID'] || row['staff_id'] || '').trim();
        const email = String(row['Email'] || row['email'] || '').trim().toLowerCase();
        const first_name = String(row['First Name'] || row['first_name'] || '').trim();
        const surname = String(row['Surname'] || row['surname'] || '').trim();
        const other_names = String(row['Other Names'] || row['other_names'] || '').trim();
        const phone = String(row['Phone'] || row['phone'] || '').trim();
        const next_of_kin = String(row['Next of Kin'] || row['next_of_kin'] || '').trim();
        const next_of_kin_contact = String(row['Next of Kin Contact'] || row['next_of_kin_contact'] || '').trim();

        // Validate required fields
        if (!staff_number || !email || !first_name || !surname) {
          results.failed++;
          results.errors.push({
            row: rowNumber,
            error: 'Missing required fields (Welfare ID, Email, First Name, Surname)'
          });
          continue;
        }

        // Validate email format
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          results.failed++;
          results.errors.push({
            row: rowNumber,
            error: 'Invalid email format'
          });
          continue;
        }

        // Check if user already exists
        const exists = await db.get('SELECT id FROM users WHERE staff_number = ? OR email = ?', [staff_number, email]);
        if (exists) {
          results.failed++;
          results.errors.push({
            row: rowNumber,
            error: 'Staff number or email already exists'
          });
          continue;
        }

        // Use default password "password123" for all new staff
        const hash = bcrypt.hashSync('password123', 12);

        // Create user
        const userResult = await db.prepare(`
          INSERT INTO users (staff_number, email, password, role, must_change_password) 
          VALUES (?, ?, ?, ?, ?)
        `).run(staff_number, email, hash, 'staff', 1);

        const userId = userResult.lastInsertRowid;

        // Create profile
        await db.prepare(`
          INSERT INTO profiles (user_id, first_name, surname, other_names, phone, staff_school_id, next_of_kin, next_of_kin_contact)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          userId, 
          first_name, 
          surname, 
          other_names || null,
          phone || null, 
          staff_school_id || null, 
          next_of_kin || null, 
          next_of_kin_contact || null
        );

        results.successful++;
      } catch (err) {
        results.failed++;
        results.errors.push({
          row: rowNumber,
          error: err.message
        });
      }
    }

    res.json({
      message: `Bulk upload completed: ${results.successful} successful, ${results.failed} failed`,
      results
    });
  } catch (err) {
    console.error('Bulk upload error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// PUT /api/admin/staff/:id  – update staff
router.put('/staff/:id', validate(idParamSchema, 'params'), validate(staffUpdateSchema), async (req, res) => {
  const db = getDb();
  const {
    first_name, surname, other_names, phone, account_number,
    next_of_kin, next_of_kin_contact, email, staff_number,
    staff_school_id, monthly_contribution, deduction_start_month
  } = req.body;

  try {
    // Update users table (email and staff_number)
    if (email || staff_number) {
      const updateFields = [];
      const updateValues = [];
      
      if (email) {
        updateFields.push('email = ?');
        updateValues.push(email);
      }
      if (staff_number) {
        updateFields.push('staff_number = ?');
        updateValues.push(staff_number);
      }
      
      updateFields.push("updated_at = datetime('now')");
      updateValues.push(req.params.id);
      
      await db.prepare(`UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`)
        .run(...updateValues);
    }
    
    // Update profiles table
    await db.prepare(`
      UPDATE profiles SET
        first_name    = COALESCE(?, first_name),
        surname       = COALESCE(?, surname),
        other_names   = COALESCE(?, other_names),
        phone         = COALESCE(?, phone),
        account_number= COALESCE(?, account_number),
        next_of_kin   = COALESCE(?, next_of_kin),
        next_of_kin_contact = COALESCE(?, next_of_kin_contact),
        staff_school_id = COALESCE(?, staff_school_id),
        monthly_contribution = COALESCE(?, monthly_contribution),
        deduction_start_month = COALESCE(?, deduction_start_month),
        updated_at    = datetime('now')
      WHERE user_id = ?
    `).run(first_name||null, surname||null, other_names||null,
           phone||null, account_number||null, next_of_kin||null, 
           next_of_kin_contact||null, staff_school_id||null,
           monthly_contribution !== undefined ? monthly_contribution : null,
           deduction_start_month||null,
           req.params.id);

    res.json({ message: 'Staff updated' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/admin/staff/:id/toggle  – activate / deactivate
router.put('/staff/:id/toggle', async (req, res) => {
  const db = getDb();
  try {
    const user = await db.prepare('SELECT is_active FROM users WHERE id = ? AND role = \'staff\'').get(req.params.id);
    if (!user) return res.status(404).json({ error: 'Staff not found' });

    const newStatus = user.is_active ? 0 : 1;
    await db.prepare("UPDATE users SET is_active = ?, updated_at = datetime('now') WHERE id = ?")
      .run(newStatus, req.params.id);

    res.json({ is_active: newStatus, message: `Account ${newStatus ? 'activated' : 'deactivated'}` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/admin/staff/:id/reset-password
router.put('/staff/:id/reset-password', validate(idParamSchema, 'params'), validate(staffResetPasswordSchema), async (req, res) => {

  const db = getDb();
  try {
    const { new_password } = req.body;
    const userId = req.params.id;

    // Verify user exists and is not an admin-role account
    const user = await db.prepare('SELECT id, role FROM users WHERE id = ?').get(userId);
    if (!user) return res.status(404).json({ error: 'Staff member not found' });
    if (user.role === 'admin') return res.status(403).json({ error: 'Cannot reset admin account passwords via this endpoint. Use admin account management instead.' });

    // Hash the password
    const hash = bcrypt.hashSync(new_password, 12);

    await db.prepare(
      `UPDATE users SET password = ?, must_change_password = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
    ).run(hash, userId);

    res.json({ message: 'Password reset successfully' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// PUT /api/admin/staff/:id/change-role - change user role between admin and staff
router.put('/staff/:id/change-role', validate(idParamSchema, 'params'), validate(staffChangeRoleSchema), async (req, res) => {

  const db = getDb();
  const { new_role } = req.body;
  const userId = parseInt(req.params.id);

  try {
    // Get current user info with profile
    const user = await db.get(`
      SELECT u.id, u.role, u.email, u.staff_number,
             p.first_name, p.surname
      FROM users u
      LEFT JOIN profiles p ON p.user_id = u.id
      WHERE u.id = ?
    `, [userId]);
    
    if (!user) return res.status(404).json({ error: 'User not found' });

    // If demoting from admin to staff, check if they are the last admin
    if (user.role === 'admin' && new_role === 'staff') {
      const adminCount = await db.get('SELECT COUNT(*) as count FROM users WHERE role = ?', ['admin']);
      if (adminCount.count <= 1) {
        return res.status(400).json({ error: 'Cannot demote the last administrator. There must be at least one admin.' });
      }
    }

    // If promoting to admin, generate new admin credentials
    if (user.role === 'staff' && new_role === 'admin') {
      if (!user.first_name || !user.surname) {
        return res.status(400).json({ error: 'Cannot promote to admin: User profile incomplete (first name and surname required)' });
      }

      // Generate admin email: firstname.surname@welfare.org
      const adminEmail = `${user.first_name.toLowerCase()}.${user.surname.toLowerCase()}@welfare.org`;

      // Check if admin email already exists
      const emailExists = await db.get('SELECT id FROM users WHERE email = ? AND id != ?', [adminEmail, userId]);
      if (emailExists) {
        return res.status(400).json({ error: `Admin email ${adminEmail} already exists. Cannot generate duplicate admin credentials.` });
      }

      // Hash default password "password123"
      const hash = bcrypt.hashSync('password123', 12);

      // Update user with new admin credentials and set must_change_password
      await db.run(`
        UPDATE users 
        SET role = ?, 
            email = ?, 
            password = ?, 
            must_change_password = 1,
            updated_at = datetime('now') 
        WHERE id = ?
      `, [new_role, adminEmail, hash, userId]);

      res.json({ 
        message: `User promoted to admin successfully`,
        new_role,
        admin_email: adminEmail,
        default_password: 'password123',
        must_change_password: true,
        info: 'New admin login credentials have been generated. User must change password on first login.'
      });
    } 
    // If demoting from admin to staff, keep existing credentials
    else {
      await db.run("UPDATE users SET role = ?, updated_at = datetime('now') WHERE id = ?", [new_role, userId]);

      res.json({ 
        message: `User role changed to ${new_role} successfully`, 
        new_role 
      });
    }
  } catch (err) {
    console.error('Change role error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// DELETE /api/admin/staff/:id - delete staff member permanently
router.delete('/staff/:id', async (req, res) => {
  const db = getDb();
  try {
    // Check if staff exists and is not admin
    const user = await db.prepare('SELECT id, role FROM users WHERE id = ?').get(req.params.id);
    if (!user) return res.status(404).json({ error: 'Staff member not found' });
    if (user.role === 'admin') return res.status(403).json({ error: 'Cannot delete admin accounts' });

    // Delete user (CASCADE will delete related records)
    await db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);

    res.json({ message: 'Staff member deleted successfully' });
  } catch (err) {
    console.error('Delete staff error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// ── Global Ledger ────────────────────────────────────────────────────────────

// GET /api/admin/ledger  – system-wide financial summary
router.get('/ledger', async (req, res) => {
  const db = getDb();

  try {
    // Count only staff members (exclude pure admin accounts like ADMIN001)
    // Staff members have role='staff' OR they're admins who also have a staff profile
    const staffCountRow = await db.prepare(`
      SELECT COUNT(*) as n 
      FROM users 
      WHERE is_active=1 
        AND (role='staff' OR (role='admin' AND staff_number NOT LIKE 'ADMIN%'))
    `).get();
    const staffCount = staffCountRow.n;

    const mc = await db.prepare('SELECT COALESCE(SUM(amount),0) as total FROM monthly_contributions').get();

    const loans = await db.prepare(`
      SELECT
        COALESCE(SUM(amount_disbursed),0)  as total_disbursed,
        COALESCE(SUM(amount_received),0)   as total_received,
        COALESCE(SUM(amount_recovered),0)  as total_recovered_stored
      FROM loans WHERE status IN ('active','closed')
    `).get();

    const actualRecovered = await db.prepare(
      "SELECT COALESCE(SUM(amount),0) as total FROM loan_repayments WHERE type='recovery'"
    ).get();
    const actualRefunded = await db.prepare(
      "SELECT COALESCE(SUM(amount),0) as total FROM loan_repayments WHERE type='refund'"
    ).get();

    const benefits = await db.prepare('SELECT COALESCE(SUM(amount),0) as total FROM benefits_withdrawn').get();

    const overheads = await db.prepare(`
      SELECT scope, type, COALESCE(SUM(amount),0) as total
      FROM overheads GROUP BY scope, type
    `).all();

    const overheadSummary = { individual: {}, group: {} };
    if (overheads && Array.isArray(overheads)) {
      overheads.forEach(o => { overheadSummary[o.scope][o.type] = o.total; });
    }

    const pendingLoans = await db.prepare(`
      SELECT l.id, l.user_id, l.amount_disbursed, l.interest_rate, l.loan_term_months, l.created_at,
             lc.name as category, u.staff_number,
             p.other_names, p.surname
      FROM loans l
      JOIN loan_categories lc ON lc.id = l.category_id
      JOIN users u ON u.id = l.user_id
      LEFT JOIN profiles p ON p.user_id = l.user_id
      WHERE l.status = 'pending'
      ORDER BY l.created_at ASC
    `).all();

    // Build staff names in JS to avoid SQLite vs PostgreSQL || concat differences
    const pendingLoansWithNames = pendingLoans.map(l => ({
      ...l,
      staff_name: `${l.other_names || ''} ${l.surname || ''}`.trim() || l.staff_number
    }));

    const loanDisbursed  = parseFloat(loans.total_disbursed) || 0;
    const loanReceived   = parseFloat(loans.total_received) || 0;
    const benefitsWithdrawn = parseFloat(benefits.total) || 0;
    const contributions  = parseFloat(mc.total) || 0;

    // Dividend = (Loan_Received - Loan_Disbursed) / (Accrued_Benefit - Benefits_Withdrawn)
    // Simplified: accrued = contributions (base) — full formula needs per-staff ledger
    const profitNumerator   = loanReceived - loanDisbursed;
    const accrualDenominator = Math.max(contributions - benefitsWithdrawn, 1);
    const dividend = profitNumerator / accrualDenominator;
    const interest = dividend * profitNumerator;

    // Accrued Benefit = Monthly Contributions + (Loan Disbursed & Interest - Loan Disbursed)
    const accruedBenefit = contributions + (loanReceived - loanDisbursed);

    res.json({
      staff_count: staffCount,
      total_contributions: contributions,
      loan_disbursed: loanDisbursed,
      loan_received: loanReceived,
      loan_recovered: actualRecovered.total,
      loan_refunded: actualRefunded.total,
      benefits_withdrawn: benefitsWithdrawn,
      overhead_summary: overheadSummary,
      dividend,
      interest,
      profit: profitNumerator,
      accrued_benefit: accruedBenefit,
      pending_loans: pendingLoansWithNames,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/admin/ledger/staff  – per-staff financial summary
router.get('/ledger/staff', async (req, res) => {
  const db = getDb();

  try {
    // Fetch all active users with welfare IDs (including admins with welfare IDs)
    const staffList = await db.prepare(`
      SELECT u.id, u.staff_number, 
             p.surname, 
             p.other_names,
             COALESCE(p.surname || ' ' || p.other_names, p.surname, 'Unknown') as name
      FROM users u
      LEFT JOIN profiles p ON p.user_id = u.id
      WHERE u.is_active = 1 
        AND u.staff_number IS NOT NULL 
        AND u.staff_number != 'ADMIN001'
      ORDER BY u.staff_number ASC
    `).all();

    const rows = [];
    for (const s of staffList) {
      // Fetch financial data with explicit COALESCE for safety
      const mc   = await db.prepare("SELECT COALESCE(SUM(amount),0) as t FROM monthly_contributions WHERE user_id=?").get(s.id);
      const ld   = await db.prepare("SELECT COALESCE(SUM(amount_disbursed),0) as t FROM loans WHERE user_id=? AND status IN ('active','closed')").get(s.id);
      const lr   = await db.prepare("SELECT COALESCE(SUM(amount_received),0) as t FROM loans WHERE user_id=? AND status IN ('active','closed')").get(s.id);
      const lrec = await db.prepare("SELECT COALESCE(SUM(amount),0) as t FROM loan_repayments WHERE user_id=? AND type='recovery'").get(s.id);
      const bw   = await db.prepare("SELECT COALESCE(SUM(amount),0) as t FROM benefits_withdrawn WHERE user_id=?").get(s.id);
      
      // Get loan details with interest rates to calculate loan balance
      const loanDetails = await db.prepare(`
        SELECT amount_disbursed, interest_rate 
        FROM loans 
        WHERE user_id=? AND status IN ('active','closed')
      `).all(s.id);
      
      // Calculate total loan amount owed (principal + interest)
      // Handle both old decimal format (0.10) and new whole number format (10)
      // If rate is less than 1, assume it's old decimal format, otherwise it's percentage
      let totalLoanOwed = 0;
      loanDetails.forEach(loan => {
        const rate = loan.interest_rate || 0;
        // If rate is < 1, it's in decimal format (0.10 = 10%), convert to percentage
        const ratePercent = rate < 1 ? rate * 100 : rate;
        totalLoanOwed += loan.amount_disbursed * (1 + ratePercent / 100);
      });
      
      // Calculate actual loan balance: total owed minus repayments made
      const loanBalance = Math.max(0, totalLoanOwed - (lrec?.t || 0));
      
      // Calculate accrued benefit: contributions minus benefits already withdrawn
      const contributions = mc?.t || 0;
      const accruedBenefit = Math.max(0, contributions - (bw?.t || 0));
      const revisedAccruedBenefit = accruedBenefit - loanBalance; // Allow negative values

      rows.push({
        ...s,
        contributions: contributions,
        loan_disbursed: ld?.t || 0,
        loan_received: lr?.t || 0,
        loan_recovered: lrec?.t || 0,
        loan_balance: loanBalance,
        benefits_withdrawn: bw?.t || 0,
        accrued_benefit: accruedBenefit,
        revised_accrued_benefit: revisedAccruedBenefit,
      });
    }

    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/admin/contributions/recent  – all recent monthly contributions
router.get('/contributions/recent', async (req, res) => {
  const db = getDb();
  
  try {
    const contributions = await db.prepare(`
      SELECT 
        mc.id,
        mc.user_id,
        mc.amount,
        mc.month,
        mc.notes,
        mc.created_at,
        u.staff_number,
        p.surname,
        p.other_names,
        recorder.staff_number as recorded_by_staff
      FROM monthly_contributions mc
      LEFT JOIN users u ON u.id = mc.user_id
      LEFT JOIN profiles p ON p.user_id = mc.user_id
      LEFT JOIN users recorder ON recorder.id = mc.recorded_by
      ORDER BY mc.created_at DESC, mc.month DESC
      LIMIT 500
    `).all();
    
    res.json({ contributions });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── System Settings ──────────────────────────────────────────────────────────

// GET /api/admin/settings
router.get('/settings', async (req, res) => {
  try {
    const settings = await getDb().prepare('SELECT * FROM system_settings').all();
    res.json(settings);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/admin/settings/:key
router.put('/settings/:key', validate(adminSettingSchema), async (req, res) => {

  const db = getDb();
  try {
    await db.prepare(`
      UPDATE system_settings SET value = ?, updated_by = ?, updated_at = datetime('now') WHERE key = ?
    `).run(req.body.value, req.user.id, req.params.key);

    res.json({ message: 'Setting updated' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/admin/profile/:id - Update admin email/password
router.put('/profile/:id', validate(idParamSchema, 'params'), validate(adminProfileUpdateSchema), async (req, res) => {

  const { current_password, new_email, new_password } = req.body;
  const userId = parseInt(req.params.id);

  // Ensure admin can only update their own profile
  if (req.user.id !== userId) {
    return res.status(403).json({ error: 'You can only update your own profile' });
  }

  const db = getDb();

  try {
    // Determine which table to use based on JWT token type
    const isAdminsTable = req.user.type === 'admin';
    const tableName = isAdminsTable ? 'admins' : 'users';
    
    console.log(`Password change request for ID ${userId}, type: ${req.user.type}, table: ${tableName}`);
    
    // Get user from appropriate table
    const user = await db.get(`SELECT * FROM ${tableName} WHERE id = ?`, [userId]);
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const passwordMatch = bcrypt.compareSync(current_password, user.password);
    if (!passwordMatch) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    // Update email if provided
    if (new_email && new_email !== user.email) {
      // Check if email already exists in both tables
      const emailCheckUsers = await db.get('SELECT id FROM users WHERE email = ? AND id != ?', [new_email, userId]);
      const emailCheckAdmins = await db.get('SELECT id FROM admins WHERE email = ? AND id != ?', [new_email, userId]);
      
      if (emailCheckUsers || emailCheckAdmins) {
        return res.status(400).json({ error: 'Email already in use by another account' });
      }
      
      const emailUpdateResult = await db.run(
        `UPDATE ${tableName} SET email = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, 
        [new_email, userId]
      );
      console.log(`Email update result for ${tableName}.${userId}:`, emailUpdateResult);
      
      if (!emailUpdateResult || emailUpdateResult.changes === 0) {
        return res.status(500).json({ error: 'Email update failed: no rows affected' });
      }
    }

    // Update password if provided
    if (new_password) {
      if (new_password.length < 6) {
        return res.status(400).json({ error: 'New password must be at least 6 characters' });
      }
      
      const hash = bcrypt.hashSync(new_password, 12);
      const updateResult = await db.run(
        `UPDATE ${tableName} SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, 
        [hash, userId]
      );
      
      console.log(`Password update attempt for ${tableName}.${userId}:`, updateResult);
      
      // Verify the update actually affected a row
      if (!updateResult || updateResult.changes === 0) {
        console.error(`Password update failed: no rows affected for ${tableName}.${userId}`);
        return res.status(500).json({ error: 'Password update failed: database did not update any rows' });
      }
      
      // Explicitly verify the password was updated by reading it back
      const updatedUser = await db.get(`SELECT password FROM ${tableName} WHERE id = ?`, [userId]);
      if (!updatedUser || updatedUser.password === user.password) {
        console.error(`Password verification failed: hash unchanged in database for ${tableName}.${userId}`);
        return res.status(500).json({ error: 'Password update verification failed: password unchanged in database' });
      }
      
      console.log(`Password successfully updated and verified for ${tableName}.${userId}`);
    }

    res.json({ message: 'Admin profile updated successfully' });
  } catch (err) {
    console.error('Admin profile update error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// POST /api/admin/fix-null-passwords - Fix any NULL passwords in database
router.post('/fix-null-passwords', async (req, res) => {
  const db = getDb();
  
  try {
    // Find users with NULL passwords
    const usersWithNullPw = await db.all('SELECT id, email, staff_number FROM users WHERE password IS NULL');
    
    if (usersWithNullPw.length === 0) {
      return res.json({ message: 'No users with NULL passwords found', fixed: 0 });
    }

    const hash = bcrypt.hashSync('password123', 12);
    
    // Update all NULL passwords to default "password123"
    for (const user of usersWithNullPw) {
      await db.run(
        'UPDATE users SET password = ?, must_change_password = 1 WHERE id = ?',
        [hash, user.id]
      );
    }

    res.json({ 
      message: `Fixed ${usersWithNullPw.length} users with NULL passwords`,
      fixed: usersWithNullPw.length,
      users: usersWithNullPw.map(u => ({ id: u.id, email: u.email, staff_number: u.staff_number }))
    });
  } catch (err) {
    console.error('Fix NULL passwords error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// POST /api/admin/check-user-password - Check if a user's password is set correctly
router.post('/check-user-password', validate(z.object({ email: z.string().email() })), async (req, res) => {
  const db = getDb();
  const { email } = req.body;
  
  try {
    // Don't normalize email - use as provided
    const query = adaptQuery('SELECT id, email, staff_number, password, role, is_active, must_change_password FROM users WHERE LOWER(email) = LOWER(?)', [email]);
    const user = await db.get(query.sql, query.params);
    
    if (!user) {
      return res.json({ found: false, message: 'User not found' });
    }

    const passwordIsNull = !user.password;
    let passwordMatchesDefault = false;
    
    if (!passwordIsNull) {
      passwordMatchesDefault = bcrypt.compareSync('password123', user.password);
    }

    res.json({ 
      found: true,
      user: {
        id: user.id,
        email: user.email,
        staff_number: user.staff_number,
        role: user.role,
        is_active: user.is_active,
        must_change_password: user.must_change_password
      },
      passwordIsNull,
      passwordMatchesDefault,
      passwordHashPrefix: user.password ? user.password.substring(0, 10) : null
    });
  } catch (err) {
    console.error('Check user password error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// GET /api/admin/breakdown?year=2026 — monthly breakdown for all summary card metrics
router.get('/breakdown', authenticateToken, requireAdmin, validate(breakdownQuerySchema, 'query'), async (req, res) => {
  const db  = getDb();
  const { usePostgres } = require('../database/db-adapter.js');
  const year = req.query.year || new Date().getFullYear();

  // Date truncation expression — SQLite vs PostgreSQL
  const monthExpr = usePostgres
    ? `TO_CHAR(DATE_TRUNC('month', created_at), 'YYYY-MM')`
    : `strftime('%Y-%m', created_at)`;
  const yearFilter = usePostgres
    ? `EXTRACT(YEAR FROM created_at) = $1`
    : `strftime('%Y', created_at) = ?`;

  try {
    // Helper — zero-fill all 12 months
    const allMonths = Array.from({ length: 12 }, (_, i) => {
      const m = String(i + 1).padStart(2, '0');
      return `${year}-${m}`;
    });
    const toMap = rows => {
      const m = {};
      rows.forEach(r => { m[r.month] = parseFloat(r.total); });
      return allMonths.map(mo => ({ month: mo, total: m[mo] || 0 }));
    };

    const [contributions, disbursed, received, benefits, recovered, refunded] = await Promise.all([
      db.all(
        `SELECT ${monthExpr} as month, COALESCE(SUM(amount),0) as total
         FROM monthly_contributions WHERE ${yearFilter} GROUP BY 1 ORDER BY 1`,
        [usePostgres ? year : String(year)]
      ),
      db.all(
        `SELECT ${monthExpr} as month, COALESCE(SUM(amount_disbursed),0) as total
         FROM loans WHERE status IN ('active','closed') AND ${yearFilter} GROUP BY 1 ORDER BY 1`,
        [usePostgres ? year : String(year)]
      ),
      db.all(
        `SELECT ${monthExpr} as month, COALESCE(SUM(amount_received),0) as total
         FROM loans WHERE status IN ('active','closed') AND ${yearFilter} GROUP BY 1 ORDER BY 1`,
        [usePostgres ? year : String(year)]
      ),
      db.all(
        `SELECT ${monthExpr} as month, COALESCE(SUM(amount),0) as total
         FROM benefits_withdrawn WHERE ${yearFilter} GROUP BY 1 ORDER BY 1`,
        [usePostgres ? year : String(year)]
      ),
      db.all(
        `SELECT ${monthExpr} as month, COALESCE(SUM(amount),0) as total
         FROM loan_repayments WHERE type='recovery' AND ${yearFilter} GROUP BY 1 ORDER BY 1`,
        [usePostgres ? year : String(year)]
      ),
      db.all(
        `SELECT ${monthExpr} as month, COALESCE(SUM(amount),0) as total
         FROM loan_repayments WHERE type='refund' AND ${yearFilter} GROUP BY 1 ORDER BY 1`,
        [usePostgres ? year : String(year)]
      ),
    ]);

    // Available years — earliest record year to current year
    const earliestRow = await db.get(
      usePostgres
        ? `SELECT MIN(EXTRACT(YEAR FROM created_at)::int) as yr FROM monthly_contributions`
        : `SELECT MIN(CAST(strftime('%Y', created_at) AS INTEGER)) as yr FROM monthly_contributions`
    , []);
    const earliest = (earliestRow && earliestRow.yr) ? parseInt(earliestRow.yr) : new Date().getFullYear();
    const availableYears = [];
    for (let y = new Date().getFullYear(); y >= earliest; y--) availableYears.push(y);

    res.json({
      year,
      availableYears,
      contributions: toMap(contributions),
      disbursed:     toMap(disbursed),
      received:      toMap(received),
      benefits:      toMap(benefits),
      recovered:     toMap(recovered),
      refunded:      toMap(refunded),
    });
  } catch (err) {
    console.error('Breakdown error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});



// ── Membership Applications Management ───────────────────────────────────────

// GET /api/admin/applications - Get all membership applications
router.get('/applications', validate(applicationQuerySchema, 'query'), async (req, res) => {
  const db = getDb();
  try {
    const { status } = req.query;
    
    let query = `
      SELECT 
        id,
        reference_number,
        status,
        full_name,
        email,
        phone,
        employee_id,
        department,
        monthly_contribution,
        deduction_start_month,
        created_at
      FROM membership_applications
    `;
    
    const params = [];
    if (status) {
      query += ' WHERE status = ?';
      params.push(status);
    }
    
    query += ' ORDER BY created_at DESC';
    
    const applications = await db.all(query, params);
    res.json(applications || []);
  } catch (err) {
    console.error('Error fetching applications:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// GET /api/admin/applications/count - Get count of applications by status
router.get('/applications/count', async (req, res) => {
  const db = getDb();
  try {
    const counts = await db.all(`
      SELECT status, COUNT(*) as count
      FROM membership_applications
      GROUP BY status
    `);
    
    const result = {
      pending: 0,
      approved: 0,
      rejected: 0,
      total: 0
    };
    
    counts.forEach(row => {
      result[row.status] = row.count;
      result.total += row.count;
    });
    
    res.json(result);
  } catch (err) {
    console.error('Error fetching application counts:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// GET /api/admin/applications/:id - Get single application details
router.get('/applications/:id', async (req, res) => {
  const db = getDb();
  try {
    const application = await db.get(`
      SELECT *
      FROM membership_applications
      WHERE id = ?
    `, [req.params.id]);
    
    if (!application) {
      return res.status(404).json({ error: 'Application not found' });
    }
    
    // Debug log to see what fields are being returned
    console.log('Application fields:', Object.keys(application));
    console.log('Deduction start month value:', application.deduction_start_month);
    
    res.json(application);
  } catch (err) {
    console.error('Error fetching application:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// PUT /api/admin/applications/:id/approve - Approve application
router.put('/applications/:id/approve', async (req, res) => {
  const db = getDb();
  
  try {
    const application = await db.get(
      'SELECT * FROM membership_applications WHERE id = ?',
      [req.params.id]
    );
    
    if (!application) {
      return res.status(404).json({ error: 'Application not found' });
    }
    
    if (application.status !== 'pending') {
      return res.status(400).json({ error: 'Application has already been processed' });
    }
    
    // Check if user with this email already exists
    const existingEmail = await db.get(
      'SELECT id FROM users WHERE email = ?',
      [application.email]
    );
    
    if (existingEmail) {
      // Auto-delete duplicate application
      await db.run('DELETE FROM membership_applications WHERE id = ?', [req.params.id]);
      return res.status(400).json({ 
        error: 'A user with this email already exists. Duplicate application has been automatically deleted.' 
      });
    }
    
    // Check if RMU Staff ID (employee_id) already exists in profiles
    const existingStaffId = await db.get(
      'SELECT p.id, u.staff_number, u.email FROM profiles p JOIN users u ON u.id = p.user_id WHERE p.staff_school_id = ?',
      [application.employee_id]
    );
    
    if (existingStaffId) {
      // Auto-delete duplicate application
      await db.run('DELETE FROM membership_applications WHERE id = ?', [req.params.id]);
      return res.status(400).json({ 
        error: `A user with RMU Staff ID "${application.employee_id}" already exists (Welfare ID: ${existingStaffId.staff_number}). Duplicate application has been automatically deleted.` 
      });
    }
    
    // Generate next sequential welfare ID (RMUSWF001, RMUSWF002, etc.)
    // Find the first available number starting from 001
    const existingIds = await db.all(
      "SELECT staff_number FROM users WHERE staff_number LIKE 'RMUSWF%'"
    );
    
    // Extract existing numbers into a Set for quick lookup
    const usedNumbers = new Set();
    existingIds.forEach(row => {
      const match = row.staff_number.match(/^RMUSWF(\d{3})$/);
      if (match) {
        usedNumbers.add(parseInt(match[1], 10));
      }
    });
    
    // Find first available number starting from 1
    let nextNumber = null;
    for (let i = 1; i <= 999; i++) {
      if (!usedNumbers.has(i)) {
        nextNumber = i;
        break;
      }
    }
    
    if (nextNumber === null) {
      return res.status(500).json({ 
        error: 'Maximum welfare IDs reached (999). All IDs from 001-999 are assigned.' 
      });
    }
    
    // Format with leading zeros (001, 002, etc.)
    const welfareId = `RMUSWF${String(nextNumber).padStart(3, '0')}`;
    
    // Create user account with default password
    const defaultPassword = 'password123';
    const hashedPassword = bcrypt.hashSync(defaultPassword, 12);
    
    const userResult = await db.run(`
      INSERT INTO users (staff_number, email, password, role, must_change_password)
      VALUES (?, ?, ?, 'staff', 1)
    `, [welfareId, application.email, hashedPassword]);
    
    const userId = userResult.lastInsertRowid || userResult.lastID;
    
    // Extract names from full_name
    // Format: "Surname OtherNames..."
    const nameParts = application.full_name.split(' ');
    const surname = nameParts[0] || '';
    const otherNames = nameParts.slice(1).join(' ') || '';  // Everything after surname goes to other_names
    
    // Create profile with institutional staff ID stored separately
    await db.run(`
      INSERT INTO profiles (
        user_id, 
        surname, 
        first_name, 
        other_names, 
        phone,
        staff_school_id,
        next_of_kin, 
        next_of_kin_contact,
        monthly_contribution,
        deduction_start_month
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      userId,
      surname,
      '',  // first_name is empty - we use other_names now
      otherNames,
      application.phone,
      application.employee_id, // Store institutional staff ID in staff_school_id
      application.nok_name,
      application.nok_phone,
      application.monthly_contribution,
      application.deduction_start_month
    ]);
    
    // Update application status
    const { usePostgres } = require('../database/db-adapter.js');
    
    if (usePostgres) {
      await db.run(`
        UPDATE membership_applications 
        SET status = 'approved',
            reviewed_by = $1,
            reviewed_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
      `, [req.user.id, req.params.id]);
    } else {
      await db.run(`
        UPDATE membership_applications 
        SET status = 'approved',
            reviewed_by = ?,
            reviewed_at = datetime('now'),
            updated_at = datetime('now')
        WHERE id = ?
      `, [req.user.id, req.params.id]);
    }
    
    // Send approval email with credentials (don't fail if email sending fails)
    let emailSent = false;
    try {
      const { sendApplicationApproval } = require('../services/emailService.js');
      const loginUrl = `${req.protocol}://${req.get('host')}/login`;
      await sendApplicationApproval(
        application.email,
        application.full_name,
        defaultPassword,
        loginUrl
      );
      console.log('✅ Approval email sent to:', application.email);
      emailSent = true;
    } catch (emailError) {
      console.error('⚠️  Failed to send approval email (non-critical):', emailError.message);
      // Continue anyway - user account was created successfully
    }
    
    res.json({ 
      success: true,
      message: emailSent 
        ? 'Application approved successfully. User account created and approval email sent.' 
        : 'Application approved successfully. User account created. (Note: Approval email could not be sent)',
      email: application.email,
      welfareId: welfareId,
      institutionalStaffId: application.employee_id,
      defaultPassword: defaultPassword,
      emailSent: emailSent
    });
  } catch (err) {
    console.error('Error approving application:', err);
    res.status(500).json({ success: false, error: 'Server error: ' + err.message });
  }
});

// PUT /api/admin/applications/:id/reject - Reject application
router.put('/applications/:id/reject', validate(idParamSchema, 'params'), validate(applicationRejectSchema), async (req, res) => {
  const db = getDb();
  const { rejection_reason } = req.body;
  
  try {
    const application = await db.get(
      'SELECT * FROM membership_applications WHERE id = ?',
      [req.params.id]
    );
    
    if (!application) {
      return res.status(404).json({ error: 'Application not found' });
    }
    
    if (application.status !== 'pending') {
      return res.status(400).json({ error: 'Application has already been processed' });
    }
    
    // Update application status
    const { usePostgres } = require('../database/db-adapter.js');
    
    if (usePostgres) {
      await db.run(`
        UPDATE membership_applications 
        SET status = 'rejected',
            rejection_reason = $1,
            reviewed_by = $2,
            reviewed_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $3
      `, [rejection_reason, req.user.id, req.params.id]);
    } else {
      await db.run(`
        UPDATE membership_applications 
        SET status = 'rejected',
            rejection_reason = ?,
            reviewed_by = ?,
            reviewed_at = datetime('now'),
            updated_at = datetime('now')
        WHERE id = ?
      `, [rejection_reason, req.user.id, req.params.id]);
    }
    
    // Send rejection email (don't fail if email sending fails)
    try {
      const { sendApplicationRejection } = require('../services/emailService.js');
      await sendApplicationRejection(
        application.email,
        application.full_name,
        rejection_reason
      );
      console.log('✅ Rejection email sent to:', application.email);
    } catch (emailError) {
      console.error('⚠️  Failed to send rejection email (non-critical):', emailError.message);
      // Continue anyway - application was rejected successfully
    }
    
    res.json({ 
      success: true,
      message: 'Application rejected successfully',
      emailSent: true // We'll track this if needed
    });
  } catch (err) {
    console.error('Error rejecting application:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// DELETE /api/admin/applications/:id - Delete application
router.delete('/applications/:id', async (req, res) => {
  const db = getDb();
  try {
    const application = await db.get(
      'SELECT id FROM membership_applications WHERE id = ?',
      [req.params.id]
    );
    
    if (!application) {
      return res.status(404).json({ error: 'Application not found' });
    }
    
    await db.run('DELETE FROM membership_applications WHERE id = ?', [req.params.id]);
    
    res.json({ message: 'Application deleted successfully' });
  } catch (err) {
    console.error('Error deleting application:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// ── Interest Distribution ─────────────────────────────────────────────────────

// GET /api/admin/overheads/all — all overhead records with staff details
router.get('/overheads/all', async (req, res) => {
  const db = getDb();
  try {
    const rows = await db.prepare(`
      SELECT
        o.id,
        o.scope,
        o.type,
        o.amount,
        o.month,
        o.description,
        o.created_at,
        u.staff_number,
        p.surname,
        p.other_names,
        p.staff_school_id
      FROM overheads o
      JOIN users u ON u.id = o.user_id
      LEFT JOIN profiles p ON p.user_id = o.user_id
      ORDER BY o.created_at DESC
      LIMIT 500
    `).all();
    res.json({ overheads: rows });
  } catch (err) {
    console.error('overheads/all error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// POST /api/admin/distribute-interest
// Distributes last month's net returns (Returns on Investment - All Overheads)
// proportionally to each staff member based on their contribution balance × dividend per share.
// Guarded: same period cannot be distributed twice.
router.post('/distribute-interest', validate(distributeInterestSchema), async (req, res) => {
  const db = getDb();
  const { usePostgres } = require('../database/db-adapter.js');

  // Default period = previous month
  let period = req.body.period;
  if (!period) {
    const now = new Date();
    const y = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
    const m = now.getMonth() === 0 ? 12 : now.getMonth();
    period = `${y}-${String(m).padStart(2, '0')}`;
  }

  try {
    // ── Guard: already distributed for this period? ───────────────────────────
    const existing = await db.prepare(
      `SELECT COUNT(*) as cnt FROM interest_allocations WHERE period = ?`
    ).get(period);
    const alreadyDone = parseInt(existing.cnt) > 0;
    if (alreadyDone) {
      return res.status(409).json({
        error: `Interest for period ${period} has already been distributed.`
      });
    }

    // ── Step 1: Calculate Returns on Investment for the period ────────────────
    // Loans that were active (approved) in the given period:
    // returns = SUM(amount_received - amount_disbursed) for loans active in that period
    const loansRow = await db.prepare(`
      SELECT
        COALESCE(SUM(amount_received), 0)  AS total_received,
        COALESCE(SUM(amount_disbursed), 0) AS total_disbursed
      FROM loans
      WHERE status IN ('active', 'closed')
        AND disbursement_date <= ?
    `).get(`${period}-28`);  // use end-of-month anchor; disbursed on or before end of period

    const totalReceived  = parseFloat(loansRow.total_received)  || 0;
    const totalDisbursed = parseFloat(loansRow.total_disbursed) || 0;
    const returnsOnInvestment = totalReceived - totalDisbursed;

    // ── Step 2: Sum ALL overheads recorded in the period ─────────────────────
    const overheadsRow = await db.prepare(`
      SELECT COALESCE(SUM(amount), 0) AS total_overheads
      FROM overheads
      WHERE month = ?
    `).get(period);
    const totalOverheads = parseFloat(overheadsRow.total_overheads) || 0;

    // ── Step 3: Net Returns ───────────────────────────────────────────────────
    const netReturns = returnsOnInvestment - totalOverheads;
    if (netReturns <= 0) {
      return res.status(400).json({
        error: `Net returns for ${period} are ${netReturns.toFixed(2)} (after subtracting overheads of ${totalOverheads.toFixed(2)}). Nothing to distribute.`,
        returns_on_investment: returnsOnInvestment,
        total_overheads: totalOverheads,
        net_returns: netReturns
      });
    }

    // ── Step 4: Total contributions (all staff) ───────────────────────────────
    const contribRow = await db.prepare(
      `SELECT COALESCE(SUM(amount), 0) AS total FROM monthly_contributions`
    ).get();
    const totalContributions = parseFloat(contribRow.total) || 0;
    if (totalContributions <= 0) {
      return res.status(400).json({ error: 'No contribution records found. Cannot distribute.' });
    }

    // ── Step 5: Dividend per share ────────────────────────────────────────────
    const dividendPerShare = netReturns / totalContributions;

    // ── Step 6: Load all active staff with their individual contribution totals
    const staffRows = await db.prepare(`
      SELECT
        u.id        AS user_id,
        u.staff_number,
        p.surname,
        p.other_names,
        COALESCE((
          SELECT SUM(mc.amount)
          FROM monthly_contributions mc
          WHERE mc.user_id = u.id
        ), 0) AS contribution_balance
      FROM users u
      LEFT JOIN profiles p ON p.user_id = u.id
      WHERE u.is_active = 1
        AND u.role = 'staff'
    `).all();

    if (!staffRows || staffRows.length === 0) {
      return res.status(400).json({ error: 'No active staff found.' });
    }

    // ── Step 7: Calculate each staff member's interest share ─────────────────
    const allocations = staffRows
      .filter(s => parseFloat(s.contribution_balance) > 0)
      .map(s => {
        const balance  = parseFloat(s.contribution_balance);
        const interest = parseFloat((balance * dividendPerShare).toFixed(2));
        return {
          user_id:              s.user_id,
          staff_number:         s.staff_number,
          name:                 `${s.other_names || ''} ${s.surname || ''}`.trim(),
          contribution_balance: balance,
          interest_amount:      interest,
        };
      });

    if (allocations.length === 0) {
      return res.status(400).json({ error: 'No staff with contributions found.' });
    }

    // ── Step 8: Insert allocations atomically ─────────────────────────────────
    // SQLite: use BEGIN/COMMIT for real transaction.
    // PostgreSQL: each statement is auto-committed (pool releases connection
    // per call); rely on ON CONFLICT DO NOTHING + the period guard above.
    if (!usePostgres) await db.run('BEGIN');
    try {
      for (const alloc of allocations) {
        const insertSql = usePostgres
          ? `INSERT INTO interest_allocations
               (user_id, period, contribution_balance, dividend_per_share, interest_amount, net_returns, distributed_by)
             VALUES ($1,$2,$3,$4,$5,$6,$7)
             ON CONFLICT (user_id, period) DO NOTHING`
          : `INSERT OR IGNORE INTO interest_allocations
               (user_id, period, contribution_balance, dividend_per_share, interest_amount, net_returns, distributed_by)
             VALUES (?,?,?,?,?,?,?)`;

        const params = [
          alloc.user_id,
          period,
          alloc.contribution_balance.toFixed(2),
          dividendPerShare.toFixed(10),
          alloc.interest_amount.toFixed(2),
          netReturns.toFixed(2),
          req.user.id
        ];

        if (usePostgres) {
          const q = adaptQuery(insertSql, params);
          await db.run(q.sql, q.params);
        } else {
          await db.run(insertSql, params);
        }
      }
      if (!usePostgres) await db.run('COMMIT');
    } catch (insertErr) {
      if (!usePostgres) await db.run('ROLLBACK').catch(() => {});
      throw insertErr;
    }

    // ── Response ──────────────────────────────────────────────────────────────
    res.status(201).json({
      message:           `Interest distributed for ${period}`,
      period,
      returns_on_investment: returnsOnInvestment,
      total_overheads:   totalOverheads,
      net_returns:       netReturns,
      total_contributions: totalContributions,
      dividend_per_share:  dividendPerShare,
      staff_count:       allocations.length,
      allocations
    });

  } catch (err) {
    console.error('distribute-interest error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// GET /api/admin/interest-allocations
// Returns all interest allocation records.
// Query params: ?period=YYYY-MM  &search=keyword
router.get('/interest-allocations', validate(interestAllocationsQuerySchema, 'query'), async (req, res) => {
  const db = getDb();
  const { period, search } = req.query;

  try {
    const rows = await db.prepare(`
      SELECT
        ia.id,
        ia.period,
        ia.contribution_balance,
        ia.dividend_per_share,
        ia.interest_amount,
        ia.net_returns,
        ia.created_at,
        u.staff_number,
        p.surname,
        p.other_names,
        p.staff_school_id,
        adm.username AS distributed_by_name
      FROM interest_allocations ia
      JOIN users u ON u.id = ia.user_id
      LEFT JOIN profiles p ON p.user_id = ia.user_id
      LEFT JOIN admins adm ON adm.id = ia.distributed_by
      ORDER BY ia.period DESC, u.staff_number ASC
    `).all();

    // Filter by period if provided
    let filtered = period
      ? rows.filter(r => r.period === period)
      : rows;

    // Filter by search keyword (welfare ID, staff ID, or name)
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      filtered = filtered.filter(r => {
        const fullName = `${r.other_names || ''} ${r.surname || ''}`.toLowerCase();
        return (
          (r.staff_number || '').toLowerCase().includes(q) ||
          (r.staff_school_id || '').toLowerCase().includes(q) ||
          fullName.includes(q)
        );
      });
    }

    // Build list of distinct periods for the dropdown
    const allPeriods = [...new Set(rows.map(r => r.period))].sort().reverse();

    res.json({ allocations: filtered, periods: allPeriods });
  } catch (err) {
    console.error('interest-allocations error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

module.exports = router;

// ── MFA (TOTP) ───────────────────────────────────────────────────────────────
const speakeasy = require('speakeasy');
const QRCode    = require('qrcode');

// GET /api/admin/mfa/setup
// Generates a new TOTP secret + QR code for the logged-in admin.
// Does NOT enable MFA yet — the admin must verify a code first.
router.get('/mfa/setup', async (req, res) => {
  try {
    const secret = speakeasy.generateSecret({
      name:   `RMU Welfare (${req.user.email})`,
      issuer: 'RMU Staff Welfare Fund',
      length: 20,
    });

    // Store the pending secret (not yet enabled) so verify can confirm it
    const db = getDb();
    await db.prepare(
      'UPDATE admins SET mfa_secret = ?, mfa_enabled = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
    ).run(secret.base32, req.user.id);

    // Return QR code as a data URL so the frontend can render it directly
    const qrDataUrl = await QRCode.toDataURL(secret.otpauth_url);

    res.json({
      secret:  secret.base32,  // manual-entry fallback
      qr:      qrDataUrl,      // <img src={qr}>
    });
  } catch (err) {
    console.error('MFA setup error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// POST /api/admin/mfa/verify
// Confirms the TOTP code and enables MFA for the logged-in admin.
router.post('/mfa/verify', async (req, res) => {
  const { token } = req.body;
  if (!token || !/^\d{6}$/.test(String(token))) {
    return res.status(400).json({ error: 'A 6-digit code is required' });
  }
  try {
    const db    = getDb();
    const admin = await db.prepare(
      'SELECT mfa_secret FROM admins WHERE id = ?'
    ).get(req.user.id);

    if (!admin?.mfa_secret) {
      return res.status(400).json({ error: 'No MFA setup in progress. Start setup first.' });
    }

    const valid = speakeasy.totp.verify({
      secret:   admin.mfa_secret,
      encoding: 'base32',
      token:    String(token),
      window:   1,  // allow 30 s clock drift
    });

    if (!valid) {
      return res.status(400).json({ error: 'Invalid code. Please try again.' });
    }

    await db.prepare(
      'UPDATE admins SET mfa_enabled = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
    ).run(req.user.id);

    res.json({ message: 'MFA enabled successfully.' });
  } catch (err) {
    console.error('MFA verify error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// DELETE /api/admin/mfa
// Disables MFA — requires current password confirmation.
router.delete('/mfa', async (req, res) => {
  const { password } = req.body;
  if (!password) {
    return res.status(400).json({ error: 'Current password is required to disable MFA' });
  }
  try {
    const db    = getDb();
    const admin = await db.prepare('SELECT password FROM admins WHERE id = ?').get(req.user.id);
    if (!admin) return res.status(404).json({ error: 'Admin not found' });

    const bcrypt = require('bcryptjs');
    if (!bcrypt.compareSync(password, admin.password)) {
      return res.status(401).json({ error: 'Incorrect password' });
    }

    await db.prepare(
      'UPDATE admins SET mfa_secret = NULL, mfa_enabled = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
    ).run(req.user.id);

    res.json({ message: 'MFA disabled.' });
  } catch (err) {
    console.error('MFA disable error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// GET /api/admin/mfa/status — returns mfa_enabled flag for the logged-in admin
router.get('/mfa/status', async (req, res) => {
  try {
    const db    = getDb();
    const admin = await db.prepare(
      'SELECT mfa_enabled FROM admins WHERE id = ?'
    ).get(req.user.id);
    res.json({ mfa_enabled: Boolean(admin?.mfa_enabled) });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});
