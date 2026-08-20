const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { getDb } = require('../database/db-adapter');
const { authenticateToken, requireOwnerOrAdmin } = require('../middleware/auth');

// Configure multer for profile picture uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '..', 'public', 'uploads', 'profiles');
    // Create directory if it doesn't exist
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'profile-' + req.params.userId + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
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
             p.profile_picture, p.next_of_kin, p.next_of_kin_contact, p.created_at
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
  body('first_name').notEmpty().trim(),
  body('surname').notEmpty().trim(),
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
router.post('/:userId/picture', authenticateToken, requireOwnerOrAdmin, upload.single('profile_picture'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const db = getDb();
  const userId = parseInt(req.params.userId);

  try {
    // Get old profile picture path to delete it
    const profile = await db.prepare('SELECT profile_picture FROM profiles WHERE user_id = ?').get(userId);
    
    // Delete old profile picture if exists
    if (profile && profile.profile_picture) {
      const oldPath = path.join(__dirname, '..', 'public', profile.profile_picture.replace('/uploads/', 'uploads/'));
      if (fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
      }
    }

    // Save new picture path (relative URL)
    const picturePath = `/uploads/profiles/${req.file.filename}`;
    
    // Update or insert profile with picture
    const existing = await db.prepare('SELECT id FROM profiles WHERE user_id = ?').get(userId);
    if (existing) {
      await db.prepare('UPDATE profiles SET profile_picture = ?, updated_at = datetime(\'now\') WHERE user_id = ?')
        .run(picturePath, userId);
    } else {
      await db.prepare('INSERT INTO profiles (user_id, profile_picture) VALUES (?, ?)')
        .run(userId, picturePath);
    }

    res.json({ 
      message: 'Profile picture uploaded successfully',
      picture_url: picturePath
    });
  } catch (err) {
    console.error('Profile picture upload error:', err);
    // Delete uploaded file on error
    if (req.file) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

module.exports = router;
