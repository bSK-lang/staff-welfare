'use client';
// Thin client component — just activates the JS animations on the landing page.
// Keeps the main page.jsx a pure Server Component for optimal static generation.
import { useReveal }         from '@/src/hooks/useReveal';
import { useHeroSlideshow }  from '@/src/hooks/useHeroSlideshow';

export default function LandingClient() {
  useReveal();
  useHeroSlideshow(5000);
  return null;
}
