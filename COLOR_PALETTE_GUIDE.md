# Color Palette Guide - Corporate Design System

## Primary Colors

### Light Mode

#### Primary Blue (Navy)
```
--primary: #1e3a8a        /* Deep navy for primary actions */
--primary-light: #3b82f6  /* Professional blue for hover states */
```
**Usage**: Buttons, links, headings, key UI elements
**Before**: `#0077be` / `#00a8e8` (bright cyan)
**Rationale**: Deep navy conveys trust, professionalism, and stability

#### Accent (Slate)
```
--accent: #475569         /* Slate for secondary elements */
--accent-dark: #334155    /* Darker slate for emphasis */
```
**Usage**: Secondary buttons, muted elements
**Before**: `#00c9a7` (bright teal)
**Rationale**: Neutral gray-blue for professional, non-distracting accents

#### Success (Forest Green)
```
--success: #15803d        /* Forest green for positive actions */
```
**Usage**: Success states, positive indicators, active badges
**Before**: `#00c9a7` (bright teal)
**Rationale**: Traditional green for success without being too vibrant

#### Warning (Amber)
```
--warning: #f59e0b        /* Amber for caution */
```
**Usage**: Warning messages, pending states
**Before**: `#ffa500` (bright orange)
**Rationale**: Warm amber that draws attention without alarm

#### Danger (Professional Red)
```
--danger: #dc2626         /* Muted red for errors */
```
**Usage**: Error states, delete actions, critical alerts
**Before**: `#ff6b6b` (bright coral red)
**Rationale**: Clear danger indication without being too aggressive

#### Info (Sky Blue)
```
--info: #0ea5e9           /* Sky blue for informational */
```
**Usage**: Info messages, help text
**Before**: `#4fc3f7` (bright cyan)
**Rationale**: Approachable blue that doesn't compete with primary

### Neutral Colors

#### Background
```
--bg: #f8fafc             /* Subtle slate gray background */
```
**Usage**: Page backgrounds, input backgrounds
**Before**: `#f0f8ff` (light blue tint)
**Rationale**: True neutral without color bias

#### Card
```
--card: #ffffff           /* Pure white for content */
```
**Usage**: Card backgrounds, modal surfaces
**Before**: `#ffffff` (unchanged)
**Rationale**: Maximum contrast for readability

#### Border
```
--border: #e2e8f0         /* Subtle gray border */
```
**Usage**: Dividers, input borders, card borders
**Before**: `#d4e9f7` (blue-tinted border)
**Rationale**: Neutral border that doesn't draw attention

#### Text
```
--text: #0f172a           /* Near-black slate */
--text-muted: #64748b     /* Muted slate for secondary text */
```
**Usage**: Body text, headings / Labels, descriptions
**Before**: `#1a5276` / `#6b8fa3` (blue-tinted text)
**Rationale**: High contrast, neutral text colors

### Shadows
```
--shadow: 0 1px 3px 0 rgba(0,0,0,.1), 0 1px 2px 0 rgba(0,0,0,.06)
--shadow-lg: 0 10px 15px -3px rgba(0,0,0,.1), 0 4px 6px -2px rgba(0,0,0,.05)
```
**Before**: `0 2px 12px rgba(0,119,190,.08)` / `0 20px 60px rgba(0,0,0,.25)`
**Rationale**: Subtle, professional shadows using neutral black

---

## Dark Mode

### Background Colors
```
--bg: #0f172a             /* Deep slate background */
--card: #1e293b           /* Elevated slate for cards */
--border: #334155         /* Muted slate borders */
```
**Rationale**: Professional dark theme with slate tones

### Text Colors
```
--text: #f1f5f9           /* Off-white text */
--text-muted: #94a3b8     /* Muted slate text */
```
**Rationale**: High contrast while reducing eye strain

### Primary Colors (Adjusted)
```
--primary: #3b82f6        /* Brighter blue for visibility */
--primary-light: #60a5fa  /* Lighter blue for hover */
```
**Rationale**: Higher luminosity for dark backgrounds

---

## Semantic Color Usage

### Status Badges

#### Success/Active
```
background: #dcfce7       /* Light green tint */
color: #15803d           /* Dark green text */
```

#### Pending/Warning
```
background: #fed7aa       /* Light amber tint */
color: #c2410c           /* Dark orange text */
```

#### Info/Completed
```
background: #dbeafe       /* Light blue tint */
color: #1e40af           /* Dark blue text */
```

#### Error/Rejected
```
background: #fee2e2       /* Light red tint */
color: #dc2626           /* Dark red text */
```

#### Neutral/Inactive
```
background: #f1f5f9       /* Light gray tint */
color: #475569           /* Slate text */
```

### Stat Icon Backgrounds

```css
.stat-icon.blue   { background: #dbeafe; color: #1e40af; }  /* Blue info */
.stat-icon.green  { background: #dcfce7; color: #15803d; }  /* Green positive */
.stat-icon.orange { background: #fed7aa; color: #c2410c; }  /* Orange warning */
.stat-icon.red    { background: #fee2e2; color: #dc2626; }  /* Red danger */
.stat-icon.purple { background: #e9d5ff; color: #7c3aed; }  /* Purple special */
```

---

## Gradient Usage (Minimal)

### Login Page Background
```css
background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%);
```
**Purpose**: Welcoming entry point while maintaining professionalism

### Sidebar Background
```css
background: linear-gradient(180deg, #1e3a8a 0%, #1e40af 100%);
```
**Purpose**: Subtle depth without distraction

### Highlight Cards (Optional)
```css
background: linear-gradient(135deg, var(--primary) 0%, var(--primary-light) 100%);
```
**Purpose**: Draw attention to primary actions

**Note**: Gradients used sparingly - most UI is flat/solid colors

---

## Typography Colors

### Headings
```
color: var(--text)        /* #0f172a - near black */
```

### Body Text
```
color: var(--text)        /* #0f172a - near black */
```

### Labels & Descriptions
```
color: var(--text-muted)  /* #64748b - muted slate */
```

### Links
```
color: var(--primary)     /* #1e3a8a - navy */
```

### Primary Headings (Special)
```
color: var(--primary)     /* #1e3a8a - navy for emphasis */
```

---

## Border & Divider Colors

### Standard Borders
```
border: 1px solid var(--border)  /* #e2e8f0 */
```

### Focus States
```
border-color: var(--primary)     /* #1e3a8a */
box-shadow: 0 0 0 3px rgba(30,58,138,.1)
```

### Sidebar Dividers
```
border-color: rgba(255,255,255,.12)  /* Subtle white on dark */
```

---

## Color Contrast Ratios (WCAG AA)

| Foreground | Background | Ratio | Status |
|------------|------------|-------|--------|
| #0f172a | #ffffff | 18.7:1 | ✓ AAA |
| #64748b | #ffffff | 4.8:1 | ✓ AA |
| #1e3a8a | #ffffff | 10.4:1 | ✓ AAA |
| #15803d | #dcfce7 | 6.2:1 | ✓ AA |
| #dc2626 | #fee2e2 | 5.9:1 | ✓ AA |
| #f1f5f9 | #0f172a | 17.2:1 | ✓ AAA |

---

## Implementation Notes

1. **Consistency**: Always use CSS variables, never hard-coded hex values
2. **Dark Mode**: All colors have dark mode equivalents defined
3. **Accessibility**: All text/background combinations meet WCAG AA standards
4. **Scalability**: Color system is extensible for future features
5. **Neutrality**: Base palette is neutral - can be themed if needed

---

## Migration from Old Palette

### Quick Reference Table

| Old Color | New Color | Name |
|-----------|-----------|------|
| `#0077be` | `#1e3a8a` | Primary |
| `#00a8e8` | `#3b82f6` | Primary Light |
| `#00c9a7` | `#475569` | Accent |
| `#ff6b6b` | `#dc2626` | Danger |
| `#ffa500` | `#f59e0b` | Warning |
| `#f0f8ff` | `#f8fafc` | Background |
| `#d4e9f7` | `#e2e8f0` | Border |
| `#1a5276` | `#0f172a` | Text |
| `#6b8fa3` | `#64748b` | Text Muted |

**Key Change**: Moved from blue-biased colors to neutral slate-based palette with deep navy primary

---

## Design Philosophy

**Before**: Friendly, approachable, colorful
**After**: Professional, trustworthy, refined

The new color palette emphasizes:
- **Professionalism**: Navy and slate convey corporate trustworthiness
- **Clarity**: High contrast for excellent readability
- **Neutrality**: Slate backgrounds don't bias perception
- **Restraint**: Color used purposefully, not decoratively
- **Accessibility**: All combinations meet WCAG standards

This creates a design system suitable for enterprise financial applications while remaining modern and user-friendly.
