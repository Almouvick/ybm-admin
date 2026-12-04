// app/auth/login/page.tsx
'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { signInAdmin } from '@/lib/admin-auth';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setIsSubmitting(true);

    const { error } = await signInAdmin(email, password);
    if (error) {
      setLoginError(error);
      setIsSubmitting(false);
      return;
    }

    router.replace('/admin/dashboard');
  };

  return (
    <main className="grid min-h-screen bg-[#F3F5F9] lg:grid-cols-2">
      <section className="relative min-h-[260px] overflow-hidden bg-[#1E52A8] p-7 text-white sm:p-10 lg:min-h-screen lg:p-12">
        <Image
          src="/gedung-bri.jpg"
          alt="Gedung Bank Rakyat Indonesia"
          fill
          priority
          sizes="(max-width: 1023px) 100vw, 50vw"
          className="object-cover object-center opacity-45 mix-blend-luminosity"
        />
        <div className="absolute inset-0 bg-[#124F9C]/65" />
        <div className="relative z-10 flex min-h-[206px] flex-col lg:min-h-[calc(100vh-6rem)]">
          <Image
            src="/ybm-logo-bw.png"
            alt="YBM BRILiaN"
            width={140}
            height={48}
            className="object-contain brightness-0 invert"
          />
          <div className="mt-8 max-w-lg space-y-3 sm:mt-10 lg:mt-12">
            <h1 className="text-2xl font-bold leading-snug sm:text-3xl">
              Sistem Informasi Pengelolaan Penyaluran Dana
            </h1>
            <p className="text-xs leading-relaxed text-blue-100 sm:text-sm">
              YBM BRILiaN Regional Office Bandung
            </p>
            <span className="inline-block rounded-full border border-blue-300/40 bg-white/10 px-3 py-1 text-[11px] font-medium text-blue-100">
              Khusus Penggunaan Internal Instansi RO Bandung
            </span>
          </div>
          <div className="mt-auto hidden pt-10 text-xs text-blue-200 lg:block">
            © 2026 YBM BRILiaN Regional Office Bandung
          </div>
        </div>
      </section>

      <section className="flex min-h-[calc(100vh-260px)] items-center justify-center bg-[#F3F5F9] px-6 py-12 sm:px-12 lg:min-h-screen lg:px-16">
        <div className="w-full max-w-md space-y-7">
          <div>
            <h2 className="text-2xl font-bold text-[#26384B]">Masuk ke Akun Admin</h2>
            <p className="mt-1 text-xs text-gray-500">
              Silakan masukkan email dan kata sandi akun admin Supabase Anda
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5" noValidate>
            <div>
              <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-gray-700">
                Email Admin
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setLoginError('');
                }}
                placeholder="admin@ybmbrilian.id"
                className="w-full rounded-md border border-gray-300 bg-white px-3.5 py-3 text-sm text-black outline-none focus:border-[#1E52A8] focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-xs font-medium text-gray-700">
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setLoginError('');
                  }}
                  placeholder="Masukkan kata sandi"
                  className="w-full rounded-md border border-gray-300 bg-white px-3.5 py-3 pr-10 text-sm text-black outline-none focus:border-[#1E52A8] focus:ring-2 focus:ring-blue-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  className="absolute inset-y-0 right-3 flex items-center text-gray-400 hover:text-gray-600"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d={
                        showPassword
                          ? 'M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18'
                          : 'M15 12a3 3 0 11-6 0 3 3 0 016 0zM2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z'
                      }
                    />
                  </svg>
                </button>
              </div>
            </div>

            {loginError && (
              <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-600" role="alert">
                {loginError}
              </p>
            )}

            <div className="flex items-center justify-between text-xs">
              <label className="flex cursor-pointer items-center gap-2 text-gray-600">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(event) => setRemember(event.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-[#1E52A8] focus:ring-[#1E52A8]"
                />
                Ingat saya
              </label>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-md bg-[#1E52A8] py-3 text-sm font-semibold text-white transition hover:bg-[#174188] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? 'Memproses...' : 'Masuk'}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
