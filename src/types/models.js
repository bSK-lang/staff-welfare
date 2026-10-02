/**
 * JSDoc type definitions for core models.
 * Used for editor autocomplete — no runtime impact.
 *
 * @typedef {Object} User
 * @property {number} id
 * @property {string} staff_number
 * @property {string} email
 * @property {'staff'|'admin'} role
 * @property {0|1} is_active
 * @property {0|1} must_change_password
 *
 * @typedef {Object} SessionUser
 * @property {number} id
 * @property {'staff'|'admin'} type
 * @property {string} name
 * @property {string} email
 * @property {string} [staff_number]
 * @property {string} [username]
 *
 * @typedef {Object} LoginResponse
 * @property {string} token
 * @property {boolean} must_change_password
 * @property {SessionUser} user
 *
 * @typedef {Object} Loan
 * @property {number} id
 * @property {number} user_id
 * @property {number} category_id
 * @property {string} category_name
 * @property {number} amount_disbursed
 * @property {number} interest_rate
 * @property {number} loan_term_months
 * @property {number} amount_received
 * @property {'pending'|'active'|'closed'|'rejected'} status
 * @property {number} loan_balance
 * @property {number} total_recovered
 *
 * @typedef {Object} Contribution
 * @property {number} id
 * @property {number} user_id
 * @property {number} amount
 * @property {string} month
 * @property {string|null} notes
 *
 * @typedef {Object} BenefitRequest
 * @property {number} id
 * @property {number} user_id
 * @property {number} amount
 * @property {string} reason
 * @property {'pending'|'approved'|'rejected'} status
 * @property {string|null} admin_notes
 *
 * @typedef {Object} MembershipApplication
 * @property {number} id
 * @property {string} reference_number
 * @property {'pending'|'approved'|'rejected'} status
 * @property {string} full_name
 * @property {string} email
 * @property {string} phone
 * @property {string} employee_id
 * @property {string} department
 * @property {string} job_title
 * @property {number} monthly_contribution
 */

export default {};
