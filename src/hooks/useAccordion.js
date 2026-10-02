'use client';

import { useEffect } from 'react';

/**
 * Wires up accordion expand/collapse for .accordion-item elements.
 * Replaces the accordion logic from landing.js.
 */
export function useAccordion() {
  useEffect(() => {
    const headers = document.querySelectorAll('.accordion-header');

    headers.forEach(header => {
      const handler = () => {
        const item   = header.closest('.accordion-item');
        const body   = item.querySelector('.accordion-body');
        const isOpen = header.classList.contains('open');

        // Close all siblings in the same group
        const group = item.closest('[data-accordion-group]');
        if (group) {
          group.querySelectorAll('.accordion-item').forEach(i => {
            i.classList.remove('open');
            i.querySelector('.accordion-header')?.classList.remove('open');
            const b = i.querySelector('.accordion-body');
            if (b) b.classList.remove('open');
          });
        }

        if (!isOpen) {
          item.classList.add('open');
          header.classList.add('open');
          if (body) body.classList.add('open');
        }
      };

      header.addEventListener('click', handler);
      header.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handler(); }
      });
    });
  }, []);
}
