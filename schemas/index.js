'use strict';

/**
 * schemas/index.js
 *
 * Central Zod schema registry for all API routes.
 * Every schema is a pure data-validation object — no DB or auth logic here.
 *
 * Naming convention:  <resource><Action>Schema
 * e.g.  authLoginSchema, staffCreateSchema, loanRepaymentSchema
 */

const { z } = require('zod');

// ─────────────────────────────────────────────────────────────────────────────
// Shared primitives
// ─────────────────────────────────────────────────────────────────────────────

const positiveInt   = z.coerce.number().int().positive();
const positiveFloat = z.coerce.number().positive();
const monthStr      = z.string().regex(/^\d{4}-\d{2}$/, 'Must be YYYY-MM format (e.g. 2026-09)');
const passwordStr   = z.string().min(6, 'Password must be at least 6 characters').max(128);
const nonEmptyStr   = z.string().min(1, 'This field is required').max(500);
const optionalStr   = z.string().max(500).optional();
const safeNotes     = z.string().max(1000).optional();
const emailStr      = z.string().email('Must be a valid email address').max(255);

// ─────────────────────────────────────────────────────────────────────────────
// URL param schemas (used with validate(schema, 'params'))
// ─────────────────────────────────────────────────────────────────────────────

const idParamSchema = z.object({
  id: positiveInt,
});

const userIdParamSchema = z.object({
  userId: positiveInt,
});

const staffIdParamSchema = z.object({
  staffId: positiveInt,
});

// ─────────────────────────────────────────────────────────────────────────────
// Auth
// ─────────────────────────────────────────────────────────────────────────────

const authLoginSchema = z.object({
  email:    z.string().min(1, 'Email or Welfare ID is required').max(255),
  password: z.string().min(1, 'Password is required').max(128),
});

const authAdminLoginSchema = z.object({
  username: z.string().min(1, 'Username is required').max(100).trim(),
  password: z.string().min(1, 'Password is required').max(128),
});

const authChangePasswordSchema = z.object({
  current_password: z.string().min(1, 'Current password is required').max(128),
  new_password:     passwordStr,
});

const authSendOtpSchema = z.object({
  email:    emailStr,
  staffId:  z.string().min(1).max(100),
  welfareId: z.string().min(1).max(100),
});

const authResetPasswordSchema = z.object({
  email:       emailStr,
  otp:         z.string().regex(/^\d{6}$/, 'OTP must be exactly 6 digits'),
  newPassword: passwordStr,
});

// ─────────────────────────────────────────────────────────────────────────────
// Profile
// ─────────────────────────────────────────────────────────────────────────────

const beneficiarySchema = z.object({
  full_name:    z.string().min(1).max(255),
  relationship: z.string().max(100).optional(),
  phone:        z.string().max(30).optional(),
  share_percent: z.coerce.number().min(0).max(100),
});

const profileUpdateSchema = z.object({
  first_name:          z.string().max(100).optional(),
  surname:             z.string().min(1).max(100),
  other_names:         z.string().min(1).max(100),
  phone:               z.string().max(30).optional(),
  next_of_kin:         z.string().max(255).optional(),
  next_of_kin_contact: z.string().max(30).optional(),
  beneficiaries:       z.array(beneficiarySchema).max(4).optional(),
});

// ─────────────────────────────────────────────────────────────────────────────
// Contributions
// ─────────────────────────────────────────────────────────────────────────────

const contributionCreateSchema = z.object({
  user_id: positiveInt,
  amount:  positiveFloat,
  month:   monthStr,
  notes:   safeNotes,
});

// ─────────────────────────────────────────────────────────────────────────────
// Loans
// ─────────────────────────────────────────────────────────────────────────────

const loanCreateSchema = z.object({
  user_id:           positiveInt,
  category_id:       positiveInt,
  amount_disbursed:  z.coerce.number().min(0.01, 'Amount must be greater than 0'),
  interest_rate:     z.coerce.number().min(0).max(100).optional(),
  loan_term_months:  z.coerce.number().int().min(1, 'Loan term must be at least 1 month').max(360),
  notes:             safeNotes,
});

const loanApproveSchema = z.object({
  interest_rate: z.coerce.number().min(0).max(100),
});

const loanRepaymentSchema = z.object({
  amount: z.coerce.number().min(0.01, 'Amount must be greater than 0'),
  type:   z.enum(['recovery', 'refund']),
  month:  monthStr,
  notes:  safeNotes,
});

const loanEditSchema = z.object({
  category_id:       z.coerce.number().int().min(1).optional(),
  amount_disbursed:  z.coerce.number().min(0.01),
  interest_rate:     z.coerce.number().min(0).max(100),
  loan_term_months:  z.coerce.number().int().min(1).max(360),
  disbursement_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Disbursement date must be YYYY-MM-DD').optional(),
});

// ─────────────────────────────────────────────────────────────────────────────
// Benefits
// ─────────────────────────────────────────────────────────────────────────────

const benefitWithdrawSchema = z.object({
  user_id: positiveInt,
  amount:  z.coerce.number().min(0.01),
  month:   monthStr,
  notes:   safeNotes,
});

const benefitRequestSchema = z.object({
  amount: z.coerce.number().min(0.01, 'Amount must be greater than 0'),
  reason: z.string().min(1, 'Reason is required').max(1000).trim(),
});

const benefitReviewSchema = z.object({
  action:      z.enum(['approve', 'reject']),
  admin_notes: z.string().max(1000).optional(),
});

// ─────────────────────────────────────────────────────────────────────────────
// Overheads
// ─────────────────────────────────────────────────────────────────────────────

const overheadCreateSchema = z.object({
  user_id:     positiveInt,
  scope:       z.enum(['individual', 'group']),
  type:        z.enum(['purchases', 'donations', 'loss']),
  amount:      z.coerce.number().min(0.01),
  month:       monthStr,
  description: safeNotes,
});

// ─────────────────────────────────────────────────────────────────────────────
// Admin — staff management
// ─────────────────────────────────────────────────────────────────────────────

const staffCreateSchema = z.object({
  staff_number:          z.string().min(1).max(50),
  email:                 emailStr,
  surname:               z.string().min(1).max(100),
  other_names:           z.string().min(1).max(100),
  first_name:            z.string().max(100).optional(),
  staff_school_id:       z.string().max(50).optional(),
  phone:                 z.string().max(30).optional(),
  next_of_kin:           z.string().max(255).optional(),
  next_of_kin_contact:   z.string().max(30).optional(),
  monthly_contribution:  z.coerce.number().min(0).optional(),
  deduction_start_month: monthStr.optional(),
});

const staffUpdateSchema = z.object({
  staff_number:          z.string().max(50).optional(),
  email:                 emailStr.optional(),
  surname:               z.string().max(100).optional(),
  other_names:           z.string().max(100).optional(),
  first_name:            z.string().max(100).optional(),
  staff_school_id:       z.string().max(50).optional(),
  phone:                 z.string().max(30).optional(),
  account_number:        z.string().max(50).optional(),
  next_of_kin:           z.string().max(255).optional(),
  next_of_kin_contact:   z.string().max(30).optional(),
  monthly_contribution:  z.coerce.number().min(0).nullable().optional(),
  deduction_start_month: monthStr.nullable().optional(),
});

const staffResetPasswordSchema = z.object({
  new_password: passwordStr,
});

const staffChangeRoleSchema = z.object({
  new_role: z.enum(['admin', 'staff']),
});

// ─────────────────────────────────────────────────────────────────────────────
// Admin — admin account management
// ─────────────────────────────────────────────────────────────────────────────

const adminCreateSchema = z.object({
  username:                z.string().min(3).max(50).trim(),
  email:                   emailStr,
  full_name:               z.string().min(1).max(255).trim(),
  password:                passwordStr,
  linked_staff_id:         positiveInt.optional(),
  require_password_change: z.boolean().optional(),
});

const adminFromStaffSchema = z.object({
  username: z.string().min(3).max(50).trim(),
  password: passwordStr,
});

const adminProfileUpdateSchema = z.object({
  current_password: z.string().min(1, 'Current password is required').max(128),
  new_email:        emailStr.optional(),
  new_password:     passwordStr.optional(),
}).refine(
  data => data.new_email || data.new_password,
  { message: 'Provide a new email or new password to update', path: ['new_email'] }
);

const adminSettingSchema = z.object({
  value: nonEmptyStr,
});

// ─────────────────────────────────────────────────────────────────────────────
// Admin — interest distribution
// ─────────────────────────────────────────────────────────────────────────────

const distributeInterestSchema = z.object({
  period: monthStr.optional(),
});

const interestAllocationsQuerySchema = z.object({
  period: monthStr.optional(),
  search: z.string().max(200).optional(),
});

// ─────────────────────────────────────────────────────────────────────────────
// Applications (public membership form)
// ─────────────────────────────────────────────────────────────────────────────

const applicationCreateSchema = z.object({
  surname:              z.string().min(1).max(100),
  otherNames:           z.string().min(1).max(100),
  dob:                  z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must be YYYY-MM-DD'),
  gender:               z.enum(['Male', 'Female', 'Other', 'Prefer not to say']),
  phone:                z.string().min(7).max(30),
  email:                emailStr,
  nokName:              z.string().min(1).max(255),
  nokPhone:             z.string().min(7).max(30),
  nokRelationship:      z.string().min(1).max(100),
  employeeId:           z.string().min(1).max(100),
  department:           z.string().min(1).max(100),
  jobTitle:             z.string().min(1).max(100),
  employmentType:       z.enum(['Full-time', 'Part-time', 'Contract', 'Temporary', 'Full-Time Permanent', 'Part-Time', 'Contract (12+ months)']),
  employmentDate:       z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Employment date must be YYYY-MM-DD'),
  supervisorName:       z.string().max(255).optional(),
  supervisorEmail:      emailStr.optional().or(z.literal('')),
  monthlyContribution:  z.coerce.number().min(1, 'Monthly contribution must be greater than 0'),
  deductionStartMonth:  monthStr,
});

// ─────────────────────────────────────────────────────────────────────────────
// Admin — application management
// ─────────────────────────────────────────────────────────────────────────────

const applicationRejectSchema = z.object({
  rejection_reason: z.string().min(1).max(1000).trim(),
});

const applicationQuerySchema = z.object({
  status: z.enum(['all', 'pending', 'approved', 'rejected']).optional(),
});

// ─────────────────────────────────────────────────────────────────────────────
// Contact
// ─────────────────────────────────────────────────────────────────────────────

const contactSubmitSchema = z.object({
  fullName: z.string().min(1).max(255).trim(),
  email:    emailStr,
  phone:    z.string().max(30).optional(),
  subject:  z.string().min(1).max(255).trim(),
  message:  z.string().min(1, 'Message is required').max(5000).trim(),
});

const contactUpdateStatusSchema = z.object({
  status:     z.enum(['unread', 'read', 'replied', 'archived']),
  adminNotes: z.string().max(2000).optional(),
});

// ─────────────────────────────────────────────────────────────────────────────
// Admin — breakdown query
// ─────────────────────────────────────────────────────────────────────────────

const breakdownQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
});

module.exports = {
  // Shared params
  idParamSchema,
  userIdParamSchema,
  staffIdParamSchema,

  // Auth
  authLoginSchema,
  authAdminLoginSchema,
  authChangePasswordSchema,
  authSendOtpSchema,
  authResetPasswordSchema,

  // Profile
  profileUpdateSchema,

  // Contributions
  contributionCreateSchema,

  // Loans
  loanCreateSchema,
  loanApproveSchema,
  loanRepaymentSchema,
  loanEditSchema,

  // Benefits
  benefitWithdrawSchema,
  benefitRequestSchema,
  benefitReviewSchema,

  // Overheads
  overheadCreateSchema,

  // Admin — staff
  staffCreateSchema,
  staffUpdateSchema,
  staffResetPasswordSchema,
  staffChangeRoleSchema,

  // Admin — admins
  adminCreateSchema,
  adminFromStaffSchema,
  adminProfileUpdateSchema,
  adminSettingSchema,

  // Admin — interest
  distributeInterestSchema,
  interestAllocationsQuerySchema,

  // Applications
  applicationCreateSchema,
  applicationRejectSchema,
  applicationQuerySchema,

  // Contact
  contactSubmitSchema,
  contactUpdateStatusSchema,

  // Breakdown
  breakdownQuerySchema,
};
