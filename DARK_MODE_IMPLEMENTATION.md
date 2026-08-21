# Dark Mode Implementation

## Overview
A complete dark mode theme toggle has been implemented for both the Admin Portal and Staff Portal. Users can switch between light and dark themes, and their preference is saved in localStorage.

## Features

### Theme Toggle Button
- **Location**: 
  - Admin Portal: Top bar next to logout button
  - Staff Portal: Profile header next to logout button
- **Icon**: Sun/rays icon (☀️) that works for both light and dark modes
- **Functionality**: Click to toggle between light and dark themes

### Theme Persistence
- User's theme preference is saved in `localStorage` with key `theme`
- Theme is automatically restored when user returns to the site
- Theme persists across page refreshes and browser sessions

### Visual Design

#### CSS Variables
All colors are defined using CSS variables that change based on the theme:

**Light Mode Variables:**
```css
--primary: #0077be
--bg: #f0f8ff
--card: #ffffff
--border: #d4e9f7
--text: #1a5276
--text-muted: #6b8fa3
```

**Dark Mode Variables:**
```css
--primary: #00a8e8
--bg: #0a1929
--card: #1a2332
--border: #2d3748
--text: #e2e8f0
--text-muted: #94a3b8
```

#### Components Updated
All UI components now use CSS variables instead of hardcoded colors:

1. **Cards & Containers**: Dynamic backgrounds that adapt to theme
2. **Text**: All text colors use theme variables
3. **Form Controls**: Input fields, selects, and textareas adapt to theme
4. **Tables**: Headers and rows change colors appropriately
5. **Buttons**: All button variants work in both themes
6. **Badges**: Status badges remain readable in both modes
7. **Summary Boxes**: Special colored boxes use rgba with opacity for theme compatibility
8. **Modals**: Modal overlays and content adapt to theme

### Implementation Details

#### JavaScript Functions
Both `admin.html` and `staff.html` include:

```javascript
function toggleTheme() {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', newTheme);
  localStorage.setItem('theme', newTheme);
}

// Auto-load saved theme on page load
(function() {
  const savedTheme = localStorage.getItem('theme') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);
})();
```

#### CSS Implementation
Theme switching works via the `data-theme` attribute on the document root:

```css
/* Light mode (default) */
:root {
  --bg: #f0f8ff;
  --text: #1a5276;
  /* ... other variables */
}

/* Dark mode */
[data-theme="dark"] {
  --bg: #0a1929;
  --text: #e2e8f0;
  /* ... other variables */
}
```

### Files Modified

1. **public/css/admin.css**
   - Added dark mode CSS variables
   - Converted hardcoded colors to use variables
   - Added new utility classes for colored summary boxes
   - Fixed table and form styling for dark mode

2. **public/css/main.css**
   - Added dark mode CSS variables
   - Updated all components to use theme variables
   - Improved form and button styling for dark mode

3. **public/admin.html**
   - Added theme toggle button in topbar
   - Converted inline styles to CSS classes
   - Added toggleTheme() function
   - Added theme persistence logic

4. **public/staff.html**
   - Added theme toggle button in profile header
   - Added toggleTheme() function
   - Added theme persistence logic

### Testing

A test page has been created at `/dark-mode-test.html` that demonstrates:
- Theme toggle functionality
- All UI components in both themes
- Summary boxes, cards, tables, forms, buttons, and badges
- Visual consistency across themes

To test:
1. Navigate to `http://localhost:3000/dark-mode-test.html`
2. Click the "Toggle Theme" button
3. Verify all components look good in both modes
4. Refresh the page to verify theme persists
5. Check the actual admin and staff portals

### Browser Compatibility
- Works in all modern browsers (Chrome, Firefox, Edge, Safari)
- Uses localStorage (supported by all browsers since IE8)
- Graceful fallback to light mode if localStorage is not available

### User Experience
- Smooth transition between themes (0.3s ease)
- No flash of unstyled content
- Theme preference persists across sessions
- Accessible in both light and dark modes
- Reduced eye strain in low-light environments with dark mode

## Usage

### For Users
1. Log into either the Admin or Staff portal
2. Look for the sun icon (☀️) button in the header
3. Click it to toggle between light and dark themes
4. Your preference is automatically saved

### For Developers
To add new components that support dark mode:
1. Always use CSS variables for colors (e.g., `var(--text)` instead of `#1a5276`)
2. Test new components in both light and dark modes
3. Avoid hardcoded color values
4. Use the existing color variables: `--primary`, `--bg`, `--card`, `--text`, etc.

## Future Enhancements
- Consider adding an "Auto" mode that follows system theme preference
- Add keyboard shortcut for theme toggle (e.g., Ctrl+Shift+D)
- Add animation to the theme toggle icon
- Consider theme-specific logos or branding elements
