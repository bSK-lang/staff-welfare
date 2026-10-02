import Link from 'next/link';
import Image from 'next/image';
import Navbar from '@/src/components/ui/Navbar';
import Footer from '@/src/components/ui/Footer';
import LandingClient from './LandingClient';

export const metadata = {
  title: 'RMU Staff Welfare Fund – Supporting You Every Step of the Way',
  description: 'The RMU Staff Welfare Fund (RSWF) provides financial support, assistance, and community for all registered staff members in Ghana.',
};

const LEADERS = [
  { initials: 'GA', name: 'Dr. Gabriel S. Akakpo',  title: 'Chairman',          bio: 'Oversees the strategic direction and governance of the Fund.' },
  { initials: 'MD', name: 'Mr. Michael Dzikunu',    title: 'Secretary',          bio: 'Manages administrative operations and member communications.' },
  { initials: 'SO', name: 'Mr. Samuel Otu-Doku',    title: 'Financial Secretary',bio: 'Oversees financial management and member contributions.' },
  { initials: 'JD', name: 'Mrs. Juliana J.A. Denyo',title: 'Executive Member',   bio: 'Supports welfare operations and member services.' },
  { initials: 'JA', name: 'Mr. Julius Y. Adadey',   title: 'Executive Member',   bio: 'Contributes to strategic planning and member support.' },
];

const BENEFITS = [
  { icon: 'fa-heart-pulse',         title: 'Medical Assistance',   desc: 'Financial support for medical bills, hospitalisation, and treatment costs.' },
  { icon: 'fa-hands-holding-heart', title: 'Bereavement Support',  desc: 'Compassionate grants during times of loss, including immediate family members.' },
  { icon: 'fa-graduation-cap',      title: 'Education Bursary',    desc: "Support for members' children's education and professional development.", accent: false },
  { icon: 'fa-bolt',                title: 'Emergency Loans',      desc: 'Quick-access emergency loans for urgent financial needs.', accent: true },
];

const HERO_SLIDES = [
  '/images/hero/2hero pic1.jpeg',
  '/images/hero/2hero pic2.jpeg',
  '/images/hero/2hero pic 3.jpeg',
  '/images/hero/2hero pic4.jpeg',
];

export default function HomePage() {
  return (
    <>
      <Navbar activePath="/" />

      {/* ── HERO ─────────────────────────────────────────────────────────── */}
      <section className="hero" aria-label="Hero section">
        <div className="hero-slideshow">
          {HERO_SLIDES.map((src, i) => (
            <div
              key={src}
              className={`hero-slide${i === 0 ? ' active' : ''}`}
              style={{ backgroundImage: `url('${src}')` }}
            />
          ))}
        </div>
        <div className="hero-pattern" aria-hidden="true" />
        <div className="container">
          <div className="hero-content animate-slide-up">
            <h1>Supporting You <span>Every Step</span> of the Way</h1>
            <p>A dedicated welfare scheme designed to provide financial support, assistance, and community for all staff members.</p>
            <div className="hero-actions">
              <Link href="/apply" className="btn btn-accent btn-lg">
                <i className="fa-solid fa-user-plus" /> Apply for Membership
              </Link>
              <Link href="/about" className="btn btn-outline-white btn-lg">
                <i className="fa-solid fa-info-circle" /> Learn More
              </Link>
            </div>
          </div>
          <div className="hero-stats" role="region" aria-label="Key statistics">
            {[
              { value: '215',   label: 'Active Members' },
              { value: 'GHC 6M+', label: 'Total Assets' },
              { value: '15+',   label: 'Benefit Categories' },
              { value: '98%',   label: 'Satisfaction Rate' },
            ].map(s => (
              <div key={s.label} className="hero-stat">
                <span className="hero-stat-value">{s.value}</span>
                <span className="hero-stat-label">{s.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── ABOUT SNIPPET ─────────────────────────────────────────────────── */}
      <section className="section bg-lighter" aria-labelledby="about-snippet-heading">
        <div className="container">
          <div className="grid grid-2" style={{ gap: 48, alignItems: 'center' }}>
            <div className="reveal">
              <h2 className="section-title" id="about-snippet-heading">About the RMU Staff Welfare Fund</h2>
              <p style={{ marginBottom: 24 }}>
                The RMU Staff Welfare Fund (RSWF) is a non-profit cooperative welfare initiative established to provide
                structured financial support and assistance to registered staff members. Since our founding, we have been
                committed to ensuring that every member has access to support when they need it most.
              </p>
              <ul style={{ margin: '24px 0', display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[
                  'Registered & governed by a Constitution',
                  'Member contributions managed transparently',
                  'Fair and structured benefit allocations',
                  'Professional administration and governance',
                ].map(item => (
                  <li key={item} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                    <span style={{ color: 'var(--success)', fontSize: '1rem', marginTop: 2 }}>
                      <i className="fa-solid fa-circle-check" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Link href="/about" className="btn btn-primary">
                Learn More About Us <i className="fa-solid fa-arrow-right" />
              </Link>
            </div>
            <div className="reveal reveal-delay-2">
              <div style={{
                background: 'linear-gradient(135deg,var(--primary-dark),var(--primary-light))',
                borderRadius: 'var(--radius-lg)', padding: '48px 32px', textAlign: 'center',
                color: 'white', position: 'relative', overflow: 'hidden',
                minHeight: 320, display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center', gap: 16,
              }}>
                <i className="fa-solid fa-people-group" style={{ fontSize: '4rem', opacity: 0.9, position: 'relative' }} />
                <div style={{ position: 'relative' }}>
                  <div style={{ fontSize: '2rem', fontWeight: 700 }}>12+ Years</div>
                  <div style={{ opacity: 0.8, marginTop: 4 }}>of dedicated service</div>
                </div>
                <div style={{ display: 'flex', gap: 24, position: 'relative', flexWrap: 'wrap', justifyContent: 'center' }}>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '1.375rem', fontWeight: 700 }}>215</div>
                    <div style={{ fontSize: '0.8125rem', opacity: 0.75 }}>Members</div>
                  </div>
                  <div style={{ width: 1, background: 'rgba(255,255,255,0.2)' }} />
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '1.375rem', fontWeight: 700 }}>&#8373;6M+</div>
                    <div style={{ fontSize: '0.8125rem', opacity: 0.75 }}>Total Assets</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── MEMBER PORTAL ─────────────────────────────────────────────────── */}
      <section className="section" aria-labelledby="portals-heading">
        <div className="container">
          <div className="section-header">
            <h2 className="section-title" id="portals-heading">Member Portals</h2>
            <p className="section-subtitle">Everything you need, right at your fingertips.</p>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 40 }}>
            <div className="portal-card" style={{ maxWidth: 500, width: '100%' }}>
              <div className="icon"><i className="fa-solid fa-user-circle" /></div>
              <h3>Member Portal</h3>
              <p>Access your membership account, view contribution history, and track your applications.</p>
              <Link href="/login" className="btn btn-primary" style={{ display: 'inline-flex' }}>Member Login</Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── BENEFITS OVERVIEW ─────────────────────────────────────────────── */}
      <section className="section bg-lighter" aria-labelledby="benefits-heading">
        <div className="container">
          <div className="section-header">
            <h2 className="section-title" id="benefits-heading">Our Welfare Benefits</h2>
            <p className="section-subtitle">Comprehensive support designed around the real needs of our members.</p>
          </div>
          <div className="grid grid-3 reveal">
            {BENEFITS.map((b, i) => (
              <article key={b.title} className={`card${i > 0 ? ' reveal-delay-' + i : ''}`}>
                <div className={`card-icon${b.accent ? ' accent' : ''}`}>
                  <i className={`fa-solid ${b.icon}`} />
                </div>
                <h3>{b.title}</h3>
                <p>{b.desc}</p>
                <Link href="/benefits" className="card-link">
                  Learn More <i className="fa-solid fa-arrow-right" />
                </Link>
              </article>
            ))}
          </div>
          <div className="text-center" style={{ marginTop: 40 }}>
            <Link href="/benefits" className="btn btn-outline">
              <i className="fa-solid fa-list" /> View All Benefits
            </Link>
          </div>
        </div>
      </section>

      {/* ── LEADERSHIP ────────────────────────────────────────────────────── */}
      <section className="section bg-lighter" aria-labelledby="executives-heading">
        <div className="container">
          <div className="section-header">
            <h2 className="section-title" id="executives-heading">Meet Our Executives</h2>
            <p className="section-subtitle">Dedicated leaders committed to serving our members with integrity and excellence.</p>
          </div>
          <div className="grid reveal" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', justifyItems: 'center' }}>
            {LEADERS.map(l => (
              <div key={l.initials} className="leader-card">
                <div className="leader-avatar">{l.initials}</div>
                <div className="leader-name">{l.name}</div>
                <div className="leader-title">{l.title}</div>
                <p className="leader-bio">{l.bio}</p>
              </div>
            ))}
          </div>
          <div className="text-center" style={{ marginTop: 32 }}>
            <Link href="/about" className="btn btn-outline">
              View Full Leadership Team <i className="fa-solid fa-arrow-right" />
            </Link>
          </div>
        </div>
      </section>

      {/* ── CTA ───────────────────────────────────────────────────────────── */}
      <section className="cta-section" aria-label="Call to action">
        <div className="container">
          <h2>Your Welfare Matters.</h2>
          <p>Join the RMU Staff Welfare Fund and become part of a community committed to supporting one another through every season of life.</p>
          <div className="cta-actions">
            <Link href="/apply" className="btn btn-white btn-lg">
              <i className="fa-solid fa-user-plus" /> Apply Now
            </Link>
            <Link href="/login" className="btn btn-outline-white btn-lg">
              <i className="fa-solid fa-right-to-bracket" /> Member Login
            </Link>
          </div>
        </div>
      </section>

      <Footer />

      {/* Client-side interactivity: slideshow + reveal animations */}
      <LandingClient />
    </>
  );
}
