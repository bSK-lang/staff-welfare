import Link from 'next/link';

/**
 * Inner-page hero banner with breadcrumb.
 * Used on About, Benefits, FAQ, Apply, Enquiries, Legal pages.
 */
export default function PageHero({ title, subtitle, breadcrumb = 'Page' }) {
  return (
    <section className="page-hero">
      <div className="container">
        <div className="page-hero-content">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <Link href="/">Home</Link>
            <i className="fa-solid fa-chevron-right" style={{ fontSize: '0.625rem' }} />
            <span>{breadcrumb}</span>
          </nav>
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>
    </section>
  );
}
