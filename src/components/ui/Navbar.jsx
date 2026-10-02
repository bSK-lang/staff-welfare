'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';

const LINKS = [
  { href: '/',          label: 'Home' },
  { href: '/about',     label: 'About' },
  { href: '/benefits',  label: 'Benefits' },
  { href: '/apply',     label: 'Apply' },
  { href: '/faq',       label: 'FAQs' },
  { href: '/enquiries', label: 'Enquiries' },
];

export default function Navbar({ activePath = '/' }) {
  const [scrolled, setScrolled]   = useState(false);
  const [menuOpen, setMenuOpen]   = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close menu on outside click
  useEffect(() => {
    if (!menuOpen) return;
    const handler = e => {
      if (!e.target.closest('.navbar')) setMenuOpen(false);
    };
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, [menuOpen]);

  // Prevent body scroll when menu is open
  useEffect(() => {
    document.body.classList.toggle('nav-open', menuOpen);
    return () => document.body.classList.remove('nav-open');
  }, [menuOpen]);

  return (
    <>
      <div
        className={`nav-overlay${menuOpen ? ' open' : ''}`}
        aria-hidden="true"
        onClick={() => setMenuOpen(false)}
      />
      <nav className={`navbar${scrolled ? ' scrolled' : ''}`} role="navigation" aria-label="Main navigation">
        <div className="container">
          <Link href="/" className="nav-logo" aria-label="RMU Staff Welfare Fund Home">
            <div className="nav-logo-icon">
              <Image src="/images/logo.png" alt="RSWF Logo" width={44} height={44} />
            </div>
            <div className="nav-logo-text">
              <span className="nav-logo-title">RMU Staff Welfare Fund</span>
              <span className="nav-logo-sub">Member Services Portal</span>
            </div>
          </Link>

          <ul className={`nav-links${menuOpen ? ' open' : ''}`} role="list">
            {LINKS.map(l => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className={activePath === l.href ? 'active' : ''}
                  onClick={() => setMenuOpen(false)}
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>

          <div className="nav-actions">
            <Link href="/login" className="btn btn-outline btn-sm">Member Login</Link>
            <Link href="/apply" className="btn btn-primary btn-sm">Apply Now</Link>
          </div>

          <button
            className={`hamburger${menuOpen ? ' open' : ''}`}
            aria-label="Toggle navigation"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(o => !o)}
          >
            <span /><span /><span />
          </button>
        </div>
      </nav>
    </>
  );
}
