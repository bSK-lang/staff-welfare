const express = require('express');
const router = express.Router();
const { getDb } = require('../database/db-adapter.js');

// Generate unique reference number
function generateReferenceNumber() {
  const year = new Date().getFullYear();
  const random = Math.floor(10000 + Math.random() * 90000);
  return `RSWF-${year}-${random}`;
}

// POST /api/applications - Submit new membership application
router.post('/', async (req, res) => {
  console.log('📝 Application submission received');
  
  try {
    const {
      surname,
      firstName,
      otherNames,
      dob,
      gender,
      phone,
      email,
      nokName,
      nokPhone,
      nokRelationship,
      employeeId,
      department,
      jobTitle,
      employmentType,
      employmentDate,
      supervisorName,
      supervisorEmail,
      monthlyContribution,
      deductionStartMonth
    } = req.body;

    console.log('📋 Application data:', { email, employeeId, surname, firstName });

    // Validation
    if (!surname || !firstName || !dob || !gender || !phone || !email ||
        !nokName || !nokPhone || !nokRelationship ||
        !employeeId || !department || !jobTitle || !employmentType || !employmentDate ||
        !monthlyContribution || !deductionStartMonth) {
      console.log('❌ Validation failed: missing required fields');
      return res.status(400).json({ error: 'All required fields must be provided' });
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      console.log('❌ Validation failed: invalid email');
      return res.status(400).json({ error: 'Invalid email address' });
    }
    
    // Validate supervisor email if provided
    if (supervisorEmail && !emailRegex.test(supervisorEmail)) {
      console.log('❌ Validation failed: invalid supervisor email');
      return res.status(400).json({ error: 'Invalid supervisor email address' });
    }

    console.log('🔍 Checking for existing application...');
    
    // Check if email or employee ID already exists
    const db = getDb();
    const existing = await db.get(
      'SELECT id FROM membership_applications WHERE email = ? OR employee_id = ?',
      [email, employeeId]
    );

    if (existing) {
      console.log('❌ Application already exists');
      return res.status(409).json({ 
        error: 'An application with this email or employee ID already exists' 
      });
    }

    console.log('🎲 Generating reference number...');
    
    // Generate unique reference number
    let referenceNumber;
    let attempts = 0;
    do {
      referenceNumber = generateReferenceNumber();
      const duplicate = await db.get(
        'SELECT id FROM membership_applications WHERE reference_number = ?',
        [referenceNumber]
      );
      if (!duplicate) break;
      attempts++;
    } while (attempts < 10);

    if (attempts === 10) {
      console.log('❌ Failed to generate unique reference number');
      return res.status(500).json({ error: 'Failed to generate unique reference number' });
    }

    // Construct full name
    const fullName = `${surname} ${firstName}${otherNames ? ' ' + otherNames : ''}`;

    console.log('💾 Inserting application into database...');
    
    // Insert application
    const result = await db.run(`
      INSERT INTO membership_applications (
        reference_number,
        full_name,
        date_of_birth,
        gender,
        phone,
        email,
        nok_name,
        nok_phone,
        nok_relationship,
        employee_id,
        department,
        job_title,
        employment_type,
        employment_date,
        supervisor_name,
        supervisor_email,
        monthly_contribution,
        deduction_start_month,
        status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
    `, [
      referenceNumber,
      fullName,
      dob,
      gender,
      phone,
      email,
      nokName,
      nokPhone,
      nokRelationship,
      employeeId,
      department,
      jobTitle,
      employmentType,
      employmentDate,
      supervisorName || null,
      supervisorEmail || null,
      monthlyContribution,
      deductionStartMonth
    ]);

    console.log('✅ Application inserted successfully');

    // Send confirmation email (don't fail if email sending fails)
    try {
      const { sendApplicationConfirmation } = require('../services/emailService.js');
      await sendApplicationConfirmation(email, fullName, referenceNumber);
      console.log('✅ Confirmation email sent to:', email);
    } catch (emailError) {
      console.error('⚠️  Failed to send confirmation email (non-critical):', emailError.message);
      // Continue anyway - application was saved successfully
    }

    console.log('🎉 Application submission completed successfully');

    res.status(201).json({
      success: true,
      message: 'Application submitted successfully',
      referenceNumber: referenceNumber,
      applicationId: result.lastInsertRowid || result.lastID
    });

  } catch (error) {
    console.error('Error submitting application:', error);
    console.error('Error message:', error.message);
    console.error('Error stack:', error.stack);
    
    // Send more detailed error in development
    const errorMessage = process.env.NODE_ENV === 'production' 
      ? 'Failed to submit application. Please try again.'
      : `Failed to submit application: ${error.message}`;
    
    res.status(500).json({ error: errorMessage });
  }
});

// GET /api/applications/:reference - Get application status by reference number
router.get('/:reference', async (req, res) => {
  try {
    const { reference } = req.params;
    const db = getDb();
    
    const application = await db.get(
      'SELECT reference_number, status, full_name, email, created_at FROM membership_applications WHERE reference_number = ?',
      [reference]
    );

    if (!application) {
      return res.status(404).json({ error: 'Application not found' });
    }

    res.json({
      success: true,
      application: application
    });

  } catch (error) {
    console.error('Error fetching application:', error);
    res.status(500).json({ error: 'Failed to fetch application' });
  }
});

module.exports = router;
