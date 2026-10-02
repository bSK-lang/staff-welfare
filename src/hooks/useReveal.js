'use client';

import { useEffect } from 'react';

/**
 * Activates the .reveal scroll animation.
 * Replaces the landing.js IntersectionObserver logic.
 * Call once in any page that uses .reveal elements.
 */
export function useReveal() {
  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add('visible');
          observer.unobserve(e.target);
        }
      }),
      { threshold: 0.1 }
    );

    document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, []);
}
