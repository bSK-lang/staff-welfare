# Hero Slideshow Setup Guide

## Overview
The landing page hero section now features an automatic slideshow that cycles through background images every 5 seconds with smooth fade transitions.

## Adding Slideshow Images

### 1. Create the Images Folder
Create a folder at: `public/images/slides/`

### 2. Add Your Images
Place your slideshow images in the `public/images/slides/` folder with the following names:
- `slide1.jpg` - First slide (default shown on page load)
- `slide2.jpg` - Second slide
- `slide3.jpg` - Third slide

### 3. Image Requirements
- **Recommended Size**: 1920x1080 pixels (16:9 aspect ratio) or larger
- **Format**: JPG, PNG, or WebP
- **File Size**: Optimize images to keep under 500KB each for fast loading
- **Content**: Choose images that work well with dark overlay (since text is white)

### 4. Adding More Slides
To add more slides beyond 3, edit `public/index.html`:

Find the slideshow section:
```html
<div class="hero-slideshow">
  <div class="hero-slide active" style="background-image: url('/images/slides/slide1.jpg')"></div>
  <div class="hero-slide" style="background-image: url('/images/slides/slide2.jpg')"></div>
  <div class="hero-slide" style="background-image: url('/images/slides/slide3.jpg')"></div>
  <!-- Add more slides here -->
  <div class="hero-slide" style="background-image: url('/images/slides/slide4.jpg')"></div>
</div>
```

### 5. Changing Transition Speed
To change how long each slide displays, edit `public/js/landing.js`:

Find this line:
```javascript
const slideInterval = 5000; // Change slide every 5 seconds
```

Change `5000` to your desired milliseconds (e.g., `7000` for 7 seconds)

### 6. Temporary Fallback
Until you add your images, the slideshow will fall back to the blue gradient background. The slides are configured but won't be visible until the image files are added.

## Styling Details

### Dark Overlay
The slideshow has an automatic dark overlay applied to ensure white text remains readable:
- Gradient overlay from 85% opacity (dark blue) to 70% opacity (lighter blue)
- This ensures consistent text visibility across all images

### Transition Effect
- **Duration**: 1.5 seconds fade
- **Easing**: Smooth ease-in-out
- Images crossfade seamlessly

## Image Suggestions
Consider using images that show:
- Staff members in professional settings
- University campus scenes
- Community and teamwork
- Professional activities
- Avoid busy backgrounds that compete with hero text

## Testing
After adding images:
1. Refresh the landing page
2. Wait 5 seconds to see the transition to the second image
3. Ensure all images display correctly
4. Check that text remains readable over each image
5. Test on mobile devices to ensure images scale properly
