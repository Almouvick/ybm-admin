'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { getActiveAdminProfile } from '@/lib/admin-auth';

export default function AdminSessionGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [status, setStatus] = useState<'checking' | 'authenticated' | 'unauthenticated'>('checking');

  useEffect(() => {
    let mounted = true;
    const supabase = createClient();

    async function verifySession() {
      const profile = await getActiveAdminProfile();
      if (!mounted) return;
      if (profile) {
        setStatus('authenticated');
      } else {
        setStatus('unauthenticated');
        router.replace('/auth/login');
      }
    }

    verifySession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || (event !== 'INITIAL_SESSION' && !session)) {
        setStatus('unauthenticated');
        router.replace('/auth/login');
      } else if (event === 'SIGNED_IN' && session) {
        verifySession();
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [router]);

  if (status !== 'authenticated') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-gray-500">
        Memeriksa sesi admin...
      </div>
    );
  }

  return <>{children}</>;
}
