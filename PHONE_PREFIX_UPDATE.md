# Phone Number Prefix Update

## Summary
All phone number input fields across the application now automatically include the Ghana country code prefix "+233 " and prevent users from deleting it.

## Changes Made

### 1. HTML Updates
Added `value="+233 "` and `data-type="phone"` attributes to all phone number input fields in:
- **apply.html** - Application form (2 fields: phone, next of kin phone)
- **enquiries.html** - Contact/enquiries form (1 field)
- **admin.html** - Admin create staff form (2 fields: phone, next of kin contact)
- **staff.html** - Staff portal profile (3 fields: phone, next of kin contact, beneficiary phone)

### 2. JavaScript Updates

#### forms.js
Added new `initPhonePrefix()` function that:
- Initializes phone fields with "+233 " prefix
- Prevents deletion of the prefix
- Moves cursor after prefix on focus
- Prevents backspace/delete from removing prefix characters
- Ensures cursor stays after prefix when clicking

#### admin.html
Added inline phone prefix handler to work with dynamically created staff forms.

#### staff.html
Added inline phone prefix handler with MutationObserver to handle:
- Profile phone fields
- Dynamically added beneficiary phone fields
- Re-applies handlers when DOM changes

## Features

### User Experience
✅ Phone fields automatically show "+233 " when empty  
✅ Users can't accidentally delete the country code  
✅ Cursor automatically positioned after prefix  
✅ Clean, intuitive data entry  
✅ Works with dynamically added fields (beneficiaries)  

### Technical Implementation
- Uses native JavaScript event handlers
- No additional libraries required
- Works across all modern browsers
- MutationObserver for dynamic content in staff portal
- Validates prefix on every input event

## Behavior

### On Page Load
- All phone fields display "+233 " prefix
- Existing phone numbers retain their values
- Empty fields show the prefix

### During Input
1. User focuses on phone field
2. Cursor automatically moves after "+233 "
3. User types their phone number
4. Prefix cannot be deleted (backspace/delete blocked at prefix boundary)
5. Clicking before prefix moves cursor after it

### Example
- **Before**: User sees empty field or placeholder
- **After**: User sees "+233 " ready for input
- **User types**: "244 123 456"
- **Final value**: "+233 244 123 456"

## Forms Affected

1. **Public Application Form** (`/apply`)
   - Personal phone number
   - Next of kin phone number

2. **Enquiries Form** (`/enquiries`)
   - Contact phone number

3. **Admin Portal** (`/admin`)
   - Create staff phone number
   - Create staff next of kin contact

4. **Staff Portal** (`/staff`)
   - Profile phone number
   - Next of kin contact
   - Beneficiary phone numbers (up to 4)

## Testing

To test the phone prefix functionality:
1. Visit any form with a phone field
2. Click on the phone input - verify "+233 " appears
3. Try to delete the prefix - verify it cannot be deleted
4. Enter a phone number after the prefix
5. Click before the prefix - verify cursor moves to after "+233 "
6. In staff portal, add beneficiaries - verify new phone fields also have prefix

## Browser Compatibility
Works in all modern browsers supporting:
- ES6 JavaScript
- addEventListener API
- input.setSelectionRange()
- MutationObserver (for staff portal)

No polyfills required for modern browsers (Chrome, Firefox, Safari, Edge).
