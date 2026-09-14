# Multi-Step Form Update

## Summary
Updated the application form to display only one section at a time, with navigation via "Next" and "Previous" buttons.

## Changes Made

### 1. CSS Updates (`public/css/landing.css`)
Added visibility rules for form steps:

```css
.form-card[data-step] {
  display: none;
  animation: fadeSlideIn 0.4s cubic-bezier(0.4, 0, 0.2, 1);
}

.form-card[data-step].active {
  display: block;
}
```

**Effect**: Only the form section with the `active` class is visible. All other sections are hidden.

## How It Works

### Step Navigation
1. **Initial Load**: Step 1 (Personal Information) is displayed by default
2. **Next Button**: Clicking "Next" validates the current step and shows the next section
3. **Previous Button**: Clicking "Previous" returns to the previous section
4. **Progress Indicators**: Visual indicators at the top show which step you're on

### Four-Step Process
1. **Step 1 - Personal Information**: Name, DOB, contact details, next of kin
2. **Step 2 - Employment Details**: Staff ID, department, job title, employment type
3. **Step 3 - Contributions**: Monthly contribution amount, deduction start date
4. **Step 4 - Documents & Review**: Upload documents, review application summary

### Validation
- Each step validates required fields before allowing navigation to the next step
- Error messages display below invalid fields
- The form prevents submission until all required fields are completed

## Technical Details

### JavaScript (forms.js)
The existing multi-step functionality was already in place:
- `showStep(n)` - Displays step n and hides all others
- `validateCurrentStep()` - Validates all required fields in the current step
- Step navigation buttons trigger validation before proceeding

### HTML Structure (apply.html)
Each form section has:
- `data-step` attribute (1-4)
- `active` class added dynamically by JavaScript
- Navigation buttons with `data-next-step` and `data-prev-step` attributes

### Visual Features
- Smooth fade-in animation when switching between steps
- Progress bar fills as you advance through steps
- Step indicators show completion status (checkmark for completed steps)
- Scroll to top of form when changing steps

## Testing
To test the multi-step form:
1. Navigate to `/apply` or `apply.html`
2. Verify only Step 1 is visible initially
3. Click "Next" - Step 2 should appear, Step 1 should disappear
4. Try clicking "Next" without filling required fields - validation errors should appear
5. Fill required fields and navigate through all 4 steps
6. Submit the form on the final step

## Browser Support
Works in all modern browsers that support:
- CSS `display: none` / `display: block`
- JavaScript classList API
- CSS animations

No additional dependencies required.
