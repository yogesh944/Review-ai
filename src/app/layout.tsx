import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'BizReviews',
  description: 'Simple QR-powered review drafting assistant and WhatsApp care platform for brands.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${plusJakartaSans.className} antialiased bg-[#FBFAF6] text-[#1C1B18] min-h-dvh`}>
        {children}
      </body>
    </html>
  );
}
