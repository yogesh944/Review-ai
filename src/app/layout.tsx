import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'ReviewHelper',
  description: 'Simple QR-powered review drafting assistant for local businesses.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased bg-[#FAFAFA] text-[#1F2937] min-h-dvh">
        {children}
      </body>
    </html>
  );
}
