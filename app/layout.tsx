import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Hinglish Script Agent',
  description: 'AI chat agent for Hinglish YouTube scripting',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
