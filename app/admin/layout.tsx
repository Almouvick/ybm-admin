// app/admin/layout.tsx
import React from 'react';
import AdminSessionGuard from '@/components/admin-session-guard';
import AdminShell from '@/components/admin-shell';
import { AdminDataProvider } from '@/context/AdminDataContext';

export const instant = false;

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminSessionGuard>
      <AdminDataProvider>
        <AdminShell>{children}</AdminShell>
      </AdminDataProvider>
    </AdminSessionGuard>
  );
}
