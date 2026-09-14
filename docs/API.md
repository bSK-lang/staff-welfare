# API Documentation

Base URL: `http://localhost:3000/api`

## Authentication

All protected endpoints require a JWT token in the Authorization header:
```
Authorization: Bearer <token>
```

### POST /auth/login
Login to the system

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123",
  "role": "staff" | "admin"
}
```

**Response (200):**
```json
{
  "token": "jwt_token_here",
  "user": {
    "id": 1,
    "staff_number": "STAFF001",
    "email": "user@example.com",
    "role": "staff",
    "name": "John Doe"
  }
}
```

### POST /auth/change-password
Change current user password (Protected)

**Request Body:**
```json
{
  "current_password": "oldpass",
  "new_password": "newpass123"
}
```

---

## Profile Management

### GET /profile/:userId
Get user profile (Protected, Owner or Admin)

**Response (200):**
```json
{
  "id": 1,
  "staff_number": "STAFF001",
  "email": "user@example.com",
  "first_name": "John",
  "surname": "Doe",
  "other_names": "Middle",
  "phone": "08012345678",
  "account_number": "1234567890",
  "next_of_kin": "Jane Doe",
  "beneficiaries": [
    {
      "id": 1,
      "full_name": "Jane Doe",
      "relationship": "Spouse",
      "phone": "08098765432",
      "share_percent": 50
    }
  ]
}
```

### PUT /profile/:userId
Update profile (Protected, Owner or Admin)

**Request Body:**
```json
{
  "first_name": "John",
  "surname": "Doe",
  "other_names": "Middle",
  "phone": "08012345678",
  "account_number": "1234567890",
  "next_of_kin": "Jane Doe",
  "beneficiaries": [
    {
      "full_name": "Jane Doe",
      "relationship": "Spouse",
      "phone": "08098765432",
      "share_percent": 50
    },
    {
      "full_name": "John Jr",
      "relationship": "Son",
      "phone": "",
      "share_percent": 50
    }
  ]
}
```

**Validation:**
- Max 4 beneficiaries
- Beneficiary shares must total 100%

---

## Contributions

### GET /contributions/:userId
Get all contributions for a user (Protected, Owner or Admin)

**Response (200):**
```json
{
  "contributions": [
    {
      "id": 1,
      "user_id": 1,
      "amount": 5000,
      "month": "2024-01",
      "notes": "January contribution",
      "recorded_by_staff": "ADMIN001",
      "created_at": "2024-01-15T10:00:00Z"
    }
  ],
  "total": 5000
}
```

### POST /contributions
Record a contribution (Admin Only)

**Request Body:**
```json
{
  "user_id": 1,
  "amount": 5000,
  "month": "2024-01",
  "notes": "January contribution"
}
```

### DELETE /contributions/:id
Delete a contribution record (Admin Only)

---

## Loans

### GET /loans/:userId
Get all loans for a user with summary (Protected, Owner or Admin)

**Response (200):**
```json
{
  "summary": [
    {
      "category_id": 1,
      "category_name": "Emergency",
      "total_disbursed": 50000,
      "total_received": 55000,
      "total_recovered": 10000,
      "total_refunded": 0,
      "total_balance": 45000,
      "loans": [...]
    }
  ],
  "loans": [
    {
      "id": 1,
      "user_id": 1,
      "category_id": 1,
      "category_name": "Emergency",
      "amount_disbursed": 50000,
      "interest_rate": 10,
      "loan_term_months": 12,
      "amount_received": 55000,
      "total_recovered": 10000,
      "total_refunded": 0,
      "loan_balance": 45000,
      "status": "active",
      "disbursement_date": "2024-01-15",
      "created_at": "2024-01-10T10:00:00Z"
    }
  ]
}
```

### POST /loans
Apply for or disburse a loan (Staff can apply, Admin can disburse directly)

**Request Body:**
```json
{
  "user_id": 1,
  "category_id": 1,
  "amount_disbursed": 50000,
  "interest_rate": 10,
  "loan_term_months": 12,
  "notes": "Emergency medical"
}
```

**Note:** 
- Staff applications go to "pending" status
- Admin creations are automatically "active"

### PUT /loans/:id/approve
Approve a pending loan (Admin Only)

### PUT /loans/:id/reject
Reject a pending loan (Admin Only)

### POST /loans/:id/repayment
Record a loan repayment (Admin Only)

**Request Body:**
```json
{
  "amount": 5000,
  "type": "recovery",
  "month": "2024-02",
  "notes": "February repayment"
}
```

**Type options:**
- `recovery`: Regular loan repayment
- `refund`: Loan refund

### GET /loans/:userId/:loanId/repayments
Get repayment history for a specific loan (Protected, Owner or Admin)

### GET /loans/categories/all
Get all loan categories

**Response (200):**
```json
[
  { "id": 1, "name": "Emergency" },
  { "id": 2, "name": "Long Term" },
  { "id": 3, "name": "Vehicle" }
]
```

---

## Benefits

### GET /benefits/:userId
Get all benefit withdrawals (Protected, Owner or Admin)

**Response (200):**
```json
{
  "withdrawals": [
    {
      "id": 1,
      "user_id": 1,
      "amount": 10000,
      "month": "2024-01",
      "notes": "Partial withdrawal",
      "recorded_by_staff": "ADMIN001",
      "created_at": "2024-01-20T10:00:00Z"
    }
  ],
  "total": 10000
}
```

### POST /benefits
Record a benefit withdrawal (Admin Only)

**Request Body:**
```json
{
  "user_id": 1,
  "amount": 10000,
  "month": "2024-01",
  "notes": "Partial withdrawal"
}
```

### DELETE /benefits/:id
Delete a benefit record (Admin Only)

---

## Overheads

### GET /overheads/:userId
Get all overhead records with summary (Protected, Owner or Admin)

**Response (200):**
```json
{
  "overheads": [
    {
      "id": 1,
      "user_id": 1,
      "scope": "individual",
      "type": "purchases",
      "amount": 2000,
      "month": "2024-01",
      "description": "Office supplies",
      "recorded_by_staff": "ADMIN001",
      "created_at": "2024-01-25T10:00:00Z"
    }
  ],
  "summary": {
    "individual": {
      "purchases": 2000,
      "donations": 500,
      "loss": 0
    },
    "group": {
      "purchases": 1000,
      "donations": 0,
      "loss": 0
    }
  }
}
```

### POST /overheads
Record an overhead (Admin Only)

**Request Body:**
```json
{
  "user_id": 1,
  "scope": "individual",
  "type": "purchases",
  "amount": 2000,
  "month": "2024-01",
  "description": "Office supplies"
}
```

**Scope options:** `individual`, `group`  
**Type options:** `purchases`, `donations`, `loss`

### DELETE /overheads/:id
Delete an overhead record (Admin Only)

---

## Financial Ledger

### GET /ledger/:userId
Get complete financial ledger for a user (Protected, Owner or Admin)

**Response (200):**
```json
{
  "user_id": 1,
  "summary": {
    "monthly_contribution_total": 60000,
    "loan_disbursed": 50000,
    "loan_received": 55000,
    "loan_recovered": 10000,
    "loan_refunded": 0,
    "loan_balance": 45000,
    "benefits_withdrawn": 10000,
    "profit": 5000,
    "dividend": 0.0833,
    "interest": 416.5,
    "accrued_benefit": 60416.5,
    "revised_accrued": 15416.5
  },
  "overhead_summary": {
    "individual": { "purchases": 2000, "donations": 500, "loss": 0 },
    "group": { "purchases": 1000, "donations": 0, "loss": 0 }
  },
  "monthly_contributions": [
    { "month": "2024-01", "amount": 5000 }
  ]
}
```

---

## Admin Endpoints

### GET /admin/staff
Get all staff accounts (Admin Only)

**Response (200):**
```json
[
  {
    "id": 1,
    "staff_number": "STAFF001",
    "email": "user@example.com",
    "is_active": 1,
    "created_at": "2024-01-01T00:00:00Z",
    "first_name": "John",
    "surname": "Doe",
    "phone": "08012345678",
    "account_number": "1234567890"
  }
]
```

### POST /admin/staff
Create a new staff account (Admin Only)

**Request Body:**
```json
{
  "staff_number": "STAFF002",
  "email": "newstaff@example.com",
  "password": "password123",
  "first_name": "Jane",
  "surname": "Smith",
  "other_names": "Middle",
  "phone": "08012345678",
  "account_number": "9876543210",
  "next_of_kin": "John Smith"
}
```

### PUT /admin/staff/:id
Update staff information (Admin Only)

### PUT /admin/staff/:id/toggle
Activate or deactivate staff account (Admin Only)

### PUT /admin/staff/:id/reset-password
Reset staff password (Admin Only)

**Request Body:**
```json
{
  "new_password": "newpassword123"
}
```

### GET /admin/ledger
Get system-wide financial summary (Admin Only)

**Response (200):**
```json
{
  "staff_count": 10,
  "total_contributions": 500000,
  "loan_disbursed": 300000,
  "loan_received": 330000,
  "loan_recovered": 150000,
  "loan_refunded": 5000,
  "benefits_withdrawn": 50000,
  "overhead_summary": {
    "individual": { "purchases": 10000, "donations": 2000, "loss": 500 },
    "group": { "purchases": 5000, "donations": 1000, "loss": 0 }
  },
  "dividend": 0.0833,
  "interest": 2500,
  "profit": 30000,
  "pending_loans": [...]
}
```

### GET /admin/ledger/staff
Get per-staff financial summary (Admin Only)

**Response (200):**
```json
[
  {
    "id": 1,
    "staff_number": "STAFF001",
    "name": "John Doe",
    "contributions": 60000,
    "loan_disbursed": 50000,
    "loan_received": 55000,
    "loan_recovered": 10000,
    "loan_balance": 45000,
    "benefits_withdrawn": 10000,
    "accrued_benefit": 60000,
    "revised_accrued_benefit": 15000
  }
]
```

### GET /admin/settings
Get system settings (Admin Only)

**Response (200):**
```json
[
  {
    "key": "default_interest_rate",
    "value": "10",
    "description": "Default loan interest rate (%)"
  },
  {
    "key": "default_loan_term",
    "value": "12",
    "description": "Default loan term in months"
  }
]
```

### PUT /admin/settings/:key
Update a system setting (Admin Only)

**Request Body:**
```json
{
  "value": "15"
}
```

---

## Error Responses

### 400 Bad Request
```json
{
  "error": "Validation error message"
}
```
or
```json
{
  "errors": [
    { "msg": "Field error", "param": "field_name" }
  ]
}
```

### 401 Unauthorized
```json
{
  "error": "Access token required"
}
```

### 403 Forbidden
```json
{
  "error": "Admin access required"
}
```

### 404 Not Found
```json
{
  "error": "Resource not found"
}
```

### 409 Conflict
```json
{
  "error": "Staff number or email already exists"
}
```

### 500 Internal Server Error
```json
{
  "error": "Internal server error"
}
```

---

## Rate Limiting

Authentication endpoints are rate limited to **20 requests per 15 minutes** per IP address.

---

## Data Types

- **Month format:** `YYYY-MM` (e.g., "2024-01")
- **Date format:** ISO 8601 (e.g., "2024-01-15T10:00:00Z")
- **Currency:** Number (e.g., 5000.50)
- **Percentage:** Number (e.g., 10 for 10%)
- **Boolean (active status):** Integer (1 = true, 0 = false)

---

## Financial Formulas

### Loan Received
```
Loan_Received = Loan_Disbursed × (1 + Interest_Rate / 100)
```

### Loan Balance
```
Loan_Balance = Loan_Received - Loan_Recovered
```

### Dividend
```
Dividend = (Loan_Received_Total - Loan_Disbursed_Total) / (Accrued_Benefit_Total - Benefits_Withdrawn_Total)
```

### Interest
```
Interest = Dividend × Profit
```

### Accrued Benefit
```
Accrued_Benefit = Previous_Accrued + Monthly_Contribution + Interest
```

### Revised Accrued Benefit
```
Revised_Accrued = Accrued_Benefit - Loan_Balance
```

---

## Testing with cURL

### Login
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@welfare.org","password":"Admin@1234","role":"admin"}'
```

### Get Profile (with token)
```bash
curl -X GET http://localhost:3000/api/profile/1 \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Create Staff
```bash
curl -X POST http://localhost:3000/api/admin/staff \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"staff_number":"STAFF002","email":"staff@example.com","password":"pass123","first_name":"John","surname":"Doe"}'
```

---

**API Version:** 1.0.0  
**Last Updated:** 2024
