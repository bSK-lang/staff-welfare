# Email Design Guide
## Minimalist Executive Corporate Aesthetic

This document outlines the design principles and specifications for all outgoing email templates in the RMU Staff Welfare Fund system.

---

## Design Philosophy

**Zero Visual Distractions**
- No emojis in any part of the email
- No bright or vibrant colors
- No gradients or rainbow accents
- Executive-level professionalism
- Corporate trust and authority

**Information Hierarchy**
- Scannable content structure
- Clear visual separation
- Generous whitespace
- Structured data presentation

---

## Color Palette

### Primary Colors
```
Navy Blue (Headers, CTA Buttons)
- Primary: #1E3A8A
- Border accent: #1E40AF
- Light tint: #DBEAFE

Dark Charcoal (Admin variant)
- Primary: #2D3748
- Border accent: #4A5568
- Light tint: #CBD5E0
```

### Text Colors
```
Dark Text
- Primary: #1A1A1A
- Secondary: #2D3748
- Tertiary: #4A5568

Light Text
- Primary: #718096
- Secondary: #A0AEC0
```

### Background Colors
```
Backgrounds
- Main: #FFFFFF (crisp white)
- Container: #F7FAFC (light gray)
- Borders: #E2E8F0 (subtle gray)
```

### Usage Rules
- Headers: Deep navy #1E3A8A (loan/general), Dark charcoal #2D3748 (admin/security)
- Body text: #1A1A1A for primary content, #2D3748 for paragraphs
- Labels: #4A5568 for field labels and secondary info
- Subtle text: #718096 for helper text and footers
- Muted text: #A0AEC0 for disclaimers

---

## Typography

### Font Family
```css
font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
```

### Font Sizes
```
Headers (H1): 24px, weight 600
Subheaders (H2): 16px, weight 600, uppercase, letter-spacing 0.5px
Subheaders (H3): 15px, weight 600
Body text: 15px, line-height 1.7
Secondary text: 14px, line-height 1.7
Small text: 13px, line-height 1.6
Tiny text (footer): 11-12px
Values (emphasized): 18px, weight 700
Credentials/codes: 14-36px, weight 700, letter-spacing increased
```

### Letter Spacing
```
Headers: -0.3px (tighter)
Uppercase labels: +0.5px (looser)
Credentials: +1px to +4px (much looser)
Body text: normal (0px)
```

### Font Weights
```
Normal: 400
Medium: 500
Semibold: 600
Bold: 700
```

---

## Layout Structure

### Email Container
```
Width: 600px max-width
Background: #F7FAFC
Padding: 40px 20px (outer)
Border-radius: 2px (minimal)
Box-shadow: 0 1px 3px rgba(0,0,0,0.08) (subtle)
```

### Header Section
```
Background: #1E3A8A or #2D3748
Padding: 40px 32px
Border-bottom: 1px solid #1E40AF or #4A5568
Text-align: center for title, left for content
Title color: #FFFFFF
Subtitle color: #DBEAFE or #CBD5E0
```

### Body Section
```
Background: #FFFFFF
Padding: 48px 32px
Line-height: 1.7
Text-color: #2D3748
```

### Content Boxes
```
Background: #F7FAFC
Border: 1px solid #E2E8F0
Border-left: 3px solid #4A5568 (for notices)
Padding: 24px (data boxes), 16px 20px (notices)
Margin-bottom: 32px
```

### Footer Section
```
Background: #F7FAFC
Padding: 24px 32px
Border-top: 1px solid #E2E8F0
Text-align: center
Text-color: #718096 (primary), #A0AEC0 (secondary)
Font-size: 11-12px
```

---

## Component Specifications

### Call-to-Action Buttons
```css
display: inline-block;
background-color: #1E3A8A or #2D3748;
color: #FFFFFF;
text-decoration: none;
padding: 14px 40px;
border-radius: 2px;
font-weight: 500;
font-size: 14px;
letter-spacing: 0.3px;
```

**No hover states** (email clients don't support reliably)

### Data Tables
```
Structure:
- Label (left): color #4A5568, size 14px, weight 400
- Value (right): color #1A1A1A, size 14-18px, weight 500-700
- Padding: 10px 0 per row
- Separator: border-top 2px solid #1E3A8A (for totals)

Emphasized row (totals):
- Label color: #1E3A8A, weight 600
- Value color: #1E3A8A, size 18px, weight 700
```

### Information Boxes

**Notice Box:**
```css
background-color: #F7FAFC;
border-left: 3px solid #4A5568;
padding: 16px 20px;
font-size: 13px;
line-height: 1.6;
color: #2D3748;
```

**Data Summary Box:**
```css
background-color: #F7FAFC;
border: 1px solid #E2E8F0;
padding: 24px;
```

**Code Display:**
```css
background-color: #F7FAFC;
border: 1px solid #E2E8F0;
padding: 32px;
text-align: center;

Code value:
- font-size: 36px
- font-weight: 700
- letter-spacing: 4px
- color: #1A1A1A
```

---

## Email Templates

### 1. Application Confirmation
**Purpose:** Confirm receipt of membership application  
**Header Color:** #1E3A8A (navy)  
**Key Elements:**
- Reference number in prominent box
- Next steps section
- Timeline (3-5 business days)

### 2. Application Approval
**Purpose:** Deliver login credentials to approved members  
**Header Color:** #1E3A8A (navy)  
**Key Elements:**
- Login credentials table
- Security notice box
- CTA button to Member Portal

### 3. Password Reset OTP
**Purpose:** Deliver one-time password for password reset  
**Header Color:** #1E3A8A (navy)  
**Key Elements:**
- Large centered OTP code (36px)
- Validity timer (10 minutes)
- Security notice

### 4. Password Reset Confirmation
**Purpose:** Confirm successful password change  
**Header Color:** #1E3A8A (navy)  
**Key Elements:**
- Confirmation message
- Security alert notice
- CTA button to login

### 5. Loan Approval
**Purpose:** Notify staff of approved loan application  
**Header Color:** #1E3A8A (navy)  
**Key Elements:**
- Comprehensive loan summary table
- Monthly deduction (emphasized, 18px)
- Total repayment (secondary, 13px)
- Disbursement timeline
- Important notice box

### 6. Admin Privileges Granted
**Purpose:** Deliver admin credentials to staff  
**Header Color:** #2D3748 (charcoal - admin theme)  
**Key Elements:**
- Admin credentials table
- Password change requirement notice
- Administrative responsibilities list
- CTA button to Admin Dashboard

---

## Spacing System

### Margins
```
Between sections: 32px
Between paragraphs: 24px
Between elements: 16px
Between lines (line-height): 1.6-1.7
```

### Padding
```
Email body: 48px 32px
Content boxes: 24px
Notice boxes: 16px 20px
Header/footer: 24-40px 32px
Buttons: 14px 40px
Table cells: 10px 0
```

---

## Accessibility

### Contrast Ratios
All color combinations meet WCAG AA standards:
- #1A1A1A on #FFFFFF: 16.7:1 (AAA)
- #2D3748 on #FFFFFF: 12.3:1 (AAA)
- #1E3A8A on #FFFFFF: 8.6:1 (AAA)
- #FFFFFF on #1E3A8A: 8.6:1 (AAA)
- #FFFFFF on #2D3748: 12.3:1 (AAA)

### Semantic HTML
- Proper heading hierarchy (H1 → H2 → H3)
- Table structure for tabular data
- Alt text for any images (if added)
- Clear link text

---

## Email Client Compatibility

### Tested Clients
- Gmail (web, iOS, Android)
- Outlook (desktop, web)
- Apple Mail (macOS, iOS)
- Yahoo Mail
- ProtonMail

### Best Practices Applied
- Inline CSS only (no external stylesheets)
- Table-based layout (widely supported)
- No JavaScript
- No CSS animations
- No background images
- System fonts only
- Minimal border-radius (2px)

---

## Content Guidelines

### Subject Lines
```
Format: [Action] - [Entity]
Examples:
- "Application Received - RMU Staff Welfare Fund"
- "Loan Application Approved - RMU Staff Welfare Fund"
- "Admin Privileges Granted - RMU Staff Welfare Fund"
- "Password Reset Code - RMU Staff Welfare Fund"

Rules:
- No emojis
- Professional language
- Clear action/status
- Organization name included
- Maximum 60 characters
```

### Greeting
```
Format: Dear [Full Name],
- Always formal
- Use full name (not first name only)
- Include comma
```

### Body Content
```
Structure:
1. Opening statement (what happened)
2. Key information (credentials, details, timeline)
3. Next steps or instructions
4. Important notices
5. Call-to-action (if applicable)
6. Support contact

Tone:
- Professional and formal
- Clear and concise
- Action-oriented
- Avoid exclamation marks (except "Important:")
- No emojis or casual language
```

### Footer
```
Line 1: RMU STAFF WELFARE FUND (uppercase, #718096)
Line 2: Automated message notice (#A0AEC0)

Text: "This is an automated notification. Please do not reply to this email."
```

---

## Implementation Notes

### HTML Email Structure
```html
<body style="margin:0;padding:0;font-family:'Segoe UI',Arial,Helvetica,sans-serif;background-color:#F7FAFC;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F7FAFC;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" border="0" style="background-color:#FFFFFF;max-width:600px;">
          <!-- Header -->
          <!-- Body -->
          <!-- Footer -->
        </table>
      </td>
    </tr>
  </table>
</body>
```

### Responsive Considerations
- Max-width: 600px (optimal for all devices)
- Single column layout (no side-by-side content)
- Font sizes readable on mobile (14px minimum)
- Touch-friendly buttons (44px minimum height)
- No horizontal scrolling required

---

## Quality Checklist

Before deploying any email template:

**Visual**
- [ ] Zero emojis present
- [ ] Only approved colors used (#1E3A8A, #2D3748, #1A1A1A, #4A5568, #718096, #A0AEC0)
- [ ] Minimal border-radius (2px)
- [ ] Clean, professional appearance

**Typography**
- [ ] Segoe UI font family
- [ ] Appropriate font sizes (14-24px)
- [ ] Proper letter-spacing on labels
- [ ] Consistent font weights

**Layout**
- [ ] Generous padding (48px body, 24px boxes)
- [ ] 32px spacing between sections
- [ ] Table-based structure
- [ ] Single column layout

**Content**
- [ ] Professional subject line (no emojis)
- [ ] Formal greeting with full name
- [ ] Clear call-to-action
- [ ] Support contact information
- [ ] Automated notice in footer

**Accessibility**
- [ ] Sufficient color contrast (WCAG AA)
- [ ] Semantic HTML structure
- [ ] Clear link text
- [ ] Readable font sizes

**Technical**
- [ ] Inline CSS only
- [ ] No external resources
- [ ] Proper HTML structure
- [ ] Tested in major email clients

---

## Maintenance

### When to Update
- Adding new email types: Follow this guide exactly
- Changing brand colors: Update palette section and all templates
- Updating content: Maintain professional tone and structure
- Fixing bugs: Ensure changes don't break design consistency

### Version Control
All email templates are version controlled in:
```
services/emailService.js
```

Changes should be:
1. Tested locally
2. Reviewed for design consistency
3. Committed with descriptive messages
4. Deployed to staging first

---

**Last Updated:** 2026-09-01  
**Version:** 1.0.0  
**Design System:** Minimalist Executive Corporate
