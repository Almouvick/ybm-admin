// app/layout.tsx
import './globals.css';
import React from 'react';

export const metadata = {
  title: 'SIGAP-ZIS | Admin YBM BRILiaN',
  description: 'Sistem Informasi Geografis Transparansi Penyaluran Dana ZIS',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}