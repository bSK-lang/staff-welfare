'use client';

import { useEffect } from 'react';

/**
 * Cycles through .hero-slide elements every 5 seconds.
 * Replaces the slideshow logic from landing.js.
 */
export function useHeroSlideshow(intervalMs = 5000) {
  useEffect(() => {
    const slides = Array.from(document.querySelectorAll('.hero-slide'));
    if (slides.length < 2) return;

    let current = 0;
    const timer = setInterval(() => {
      slides[current].classList.remove('active');
      current = (current + 1) % slides.length;
      slides[current].classList.add('active');
    }, intervalMs);

    return () => clearInterval(timer);
  }, [intervalMs]);
}
