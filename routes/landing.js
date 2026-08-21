const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { getDb, adaptQuery } = require('../database/db-adapter');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

// GET /api/landing - Get all landing page content (public)
router.get('/', async (req, res) => {
  const db = getDb();
  try {
    const content = await db.all('SELECT section, content FROM landing_page_content ORDER BY section', []);
    
    // Convert array to object for easier frontend access
    const contentObj = {};
    content.forEach(item => {
      contentObj[item.section] = item.content;
    });
    
    res.json(contentObj);
  } catch (err) {
    console.error('Error fetching landing page content:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// PUT /api/landing/:section - Update landing page section (admin only)
router.put('/:section', authenticateToken, requireAdmin, [
  body('content').notEmpty().trim()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const db = getDb();
  const { section } = req.params;
  const { content } = req.body;

  try {
    const updateQuery = adaptQuery(
      `UPDATE landing_page_content 
       SET content = ?, updated_by = ?, updated_at = datetime('now')
       WHERE section = ?`,
      [content, req.user.id, section]
    );
    
    const result = await db.run(updateQuery.sql, updateQuery.params);
    
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Section not found' });
    }
    
    res.json({ message: 'Content updated successfully', section, content });
  } catch (err) {
    console.error('Error updating landing page content:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

module.exports = router;
