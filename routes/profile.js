const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const multer = require('multer');
const { getDb } = require('../database/db-adapter.js');
const { authenticateToken, requireOwnerOrAdmin } = require('../middleware/auth.js');

// Configure multer for in-memory storage (base64)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype) {
      return cb(null, true);
    } else {
      cb(new Error('Only image files (JPEG, PNG, GIF, WebP) are allowed'));
    }
  }
});

// GET /api/profile/:userId
router.get('/:userId', authenticateToken, requireOwnerOrAdmin, async (req, res) => {
  const db = getDb();
  const userId = parseInt(req.params.userId);

  try {
    const profile = await db.prepare(`
      SELECT u.id, u.staff_number, u.email, u.role, u.is_active,
             p.first_name, p.surname, p.other_names, p.phone,
             p.staff_school_id, p.profile_picture, p.next_of_kin, p.next_of_kin_contact, p.created_at
      FROM users u
      LEFT JOIN profiles p ON p.user_id = u.id
      WHERE u.id = ?
    `).get(userId);

    if (!profile) return res.status(404).json({ error: 'Profile not found' });

    const beneficiaries = await db.prepare(
      'SELECT * FROM beneficiaries WHERE user_id = ? ORDER BY id'
    ).all(userId);

    res.json({ ...profile, beneficiaries });
  } catch (err) {
    console.error('Profile fetch error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// PUT /api/profile/:userId
router.put('/:userId', authenticateToken, requireOwnerOrAdmin, [
  body('first_name').optional().trim(),
  body('surname').notEmpty().trim(),
  body('other_names').notEmpty().trim().withMessage('Other names are required'),
  body('phone').optional().trim(),
  body('next_of_kin').optional().trim(),
  body('next_of_kin_contact').optional().trim(),
  body('beneficiaries').optional().isArray({ max: 4 })
    .withMessage('Maximum 4 beneficiaries allowed'),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const db = getDb();
  const userId = parseInt(req.params.userId);
  const { first_name, surname, other_names, phone, next_of_kin, next_of_kin_contact, beneficiaries } = req.body;

  // Validate beneficiary percentages sum to 100 if provided
  if (beneficiaries && beneficiaries.length > 0) {
    const total = beneficiaries.reduce((sum, b) => sum + parseFloat(b.share_percent || 0), 0);
    if (Math.abs(total - 100) > 0.01) {
      return res.status(400).json({ error: 'Beneficiary share percentages must total 100%' });
    }
  }

  try {
    // Upsert profile
    const existing = await db.prepare('SELECT id FROM profiles WHERE user_id = ?').get(userId);
    if (existing) {
      await db.prepare(`
        UPDATE profiles SET
          first_name = ?, surname = ?, other_names = ?,
          phone = ?, next_of_kin = ?, next_of_kin_contact = ?,
          updated_at = datetime('now')
        WHERE user_id = ?
      `).run(first_name, surname, other_names || null, phone || null,
             next_of_kin || null, next_of_kin_contact || null, userId);
    } else {
      await db.prepare(`
        INSERT INTO profiles (user_id, first_name, surname, other_names, phone, next_of_kin, next_of_kin_contact)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(userId, first_name, surname, other_names || null, phone || null,
             next_of_kin || null, next_of_kin_contact || null);
    }

    // Update beneficiaries
    if (beneficiaries !== undefined) {
      await db.prepare('DELETE FROM beneficiaries WHERE user_id = ?').run(userId);
      for (const b of beneficiaries) {
        await db.prepare(`
          INSERT INTO beneficiaries (user_id, full_name, relationship, phone, share_percent)
          VALUES (?, ?, ?, ?, ?)
        `).run(userId, b.full_name, b.relationship || null, b.phone || null, parseFloat(b.share_percent));
      }
    }

    res.json({ message: 'Profile updated successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/profile/:userId/picture - Upload profile picture
router.post('/:userId/picture', authenticateToken, requireOwnerOrAdmin, (req, res, next) => {
  upload.single('profile_picture')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      console.log('Multer error:', err.message);
      return res.status(400).json({ error: `Upload error: ${err.message}` });
    } else if (err) {
      console.log('Upload error:', err.message);
      return res.status(400).json({ error: err.message });
    }
    next();
  });
}, async (req, res) => {
  console.log('Profile picture upload request received for user:', req.params.userId);
  console.log('File received:', req.file ? 'Yes' : 'No');
  
  if (!req.file) {
    console.log('No file in request');
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const db = getDb();
  const userId = parseInt(req.params.userId);

  try {
    console.log('Processing file:', req.file.originalname, 'Size:', req.file.size, 'Type:', req.file.mimetype);
    
    // Convert image to base64 data URL
    const base64Image = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    console.log('Base64 image length:', base64Image.length);
    
    // Update or insert profile with picture
    const existing = await db.prepare('SELECT id, profile_picture FROM profiles WHERE user_id = ?').get(userId);
    console.log('Existing profile:', existing ? 'Found' : 'Not found');
    
    if (existing) {
      const updateResult = await db.prepare('UPDATE profiles SET profile_picture = ?, updated_at = datetime(\'now\') WHERE user_id = ?')
        .run(base64Image, userId);
      console.log('Profile picture updated for user:', userId, 'Changes:', updateResult.changes);
      
      // Verify the update
      const verified = await db.prepare('SELECT profile_picture FROM profiles WHERE user_id = ?').get(userId);
      console.log('Verification - profile_picture saved:', verified && verified.profile_picture ? 'Yes (length: ' + verified.profile_picture.length + ')' : 'No');
    } else {
      await db.prepare('INSERT INTO profiles (user_id, profile_picture) VALUES (?, ?)')
        .run(userId, base64Image);
      console.log('Profile picture inserted for user:', userId);
    }

    res.json({ 
      message: 'Profile picture uploaded successfully',
      picture_url: base64Image
    });
  } catch (err) {
    console.error('Profile picture upload error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

module.exports = router;
