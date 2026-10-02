import './globals.css';

export const metadata = {
  title: {
    default: 'RMU Staff Welfare Fund',
    template: '%s | RMU Staff Welfare Fund',
  },
  description: 'The RMU Staff Welfare Fund provides financial support, assistance, and community for all registered staff members in Ghana.',
  keywords: ['staff welfare', 'welfare scheme', 'Ghana', 'employee benefits', 'financial support'],
  openGraph: {
    title: 'RMU Staff Welfare Fund',
    description: 'A dedicated welfare scheme providing financial support and assistance to all staff members.',
    type: 'website',
    url: 'https://rmustaffwelfarefund.com',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        {/* Font Awesome — same CDN as the existing HTML pages */}
        <link
          rel="stylesheet"
          href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css"
          crossOrigin="anonymous"
        />
        <link rel="icon" type="image/svg+xml" href="/images/favicon-simple.svg" />
      </head>
      <body>{children}</body>
    </html>
  );
}
