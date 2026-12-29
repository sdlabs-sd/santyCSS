import './globals.css';

export const metadata = { title: 'SantyCSS + Next.js' };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
