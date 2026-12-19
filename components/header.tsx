// components/header.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useAdminData } from '@/context/AdminDataContext';

const THEME_STORAGE_KEY = 'sigap_admin_theme';

interface HeaderProps {
  onOpenSidebar?: () => void;
}

export default function Header({ onOpenSidebar }: HeaderProps) {
  const pathname = usePathname();
  const { globalSearch, setGlobalSearch } = useAdminData();
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    const shouldBeDark = savedTheme === 'dark';
    setIsDark(shouldBeDark);
    document.documentElement.classList.toggle('dark', shouldBeDark);
  }, []);

  const toggleDarkMode = () => {
    setIsDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      window.localStorage.setItem(THEME_STORAGE_KEY, next ? 'dark' : 'light');
      return next;
    });
  };

  const getPageTitle = () => {
    if (pathname.includes('/dashboard')) return 'Dashboard';
    if (pathname.includes('/rekening')) return 'Rekening';
    if (pathname.includes('/program')) return 'Program';
    if (pathname.includes('/campaign')) return 'Campaign';
    if (pathname.includes('/penyaluran')) return 'Penyaluran';
    if (pathname.includes('/verifikasi-pembayaran')) return 'Verifikasi Pembayaran';
    if (pathname.includes('/log-transaksi')) return 'Log Transaksi';
    if (pathname.includes('/achievement') || pathname.includes('/berita')) return 'Achievement';
    if (pathname.includes('/galeri')) return 'Galeri';
    return 'Dashboard';
  };

  return (
    <header className="h-16 bg-white border-b border-gray-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 sticky top-0 z-20">
      {/* Kiri: Tombol Menu (Mobile/Tablet) & Breadcrumb */}
      <div className="flex items-center gap-2.5 sm:gap-3 text-sm text-gray-500 shrink-0">
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Buka menu navigasi"
          className="lg:hidden rounded-lg p-2 text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        <span className="hidden md:inline">Panel Admin</span>
        <span className="hidden md:inline">/</span>
        <span className="font-semibold text-gray-800">{getPageTitle()}</span>
      </div>

      {/* Pojok Kanan Atas: Search Bar + Switch Dark Mode */}
      <div className="flex flex-1 sm:flex-none min-w-0 items-center justify-end gap-2.5 sm:gap-3">
        <div className="relative block w-full max-w-[200px] sm:max-w-none sm:w-60 md:w-72">
          <input
            type="text"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            placeholder="Cari di halaman ini..."
            className="w-full pl-9 pr-8 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-xs text-black focus:outline-none focus:border-[#1E52A8]"
          />
          <svg
            className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          {globalSearch && (
            <button
              type="button"
              onClick={() => setGlobalSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 hover:text-gray-600"
            >
              ✕
            </button>
          )}
        </div>

        {/* Switch Tema Gelap / Terang */}
        <button
          type="button"
          role="switch"
          aria-checked={isDark}
          aria-label={isDark ? 'Pindah ke mode terang' : 'Pindah ke mode gelap'}
          title={isDark ? 'Mode Gelap aktif — klik untuk mode terang' : 'Mode Terang aktif — klik untuk mode gelap'}
          onClick={toggleDarkMode}
          className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus:outline-none focus:ring-2 focus:ring-[#1E52A8]/40 ${
            isDark
              ? 'bg-[#1E52A8] border-blue-400/40'
              : 'bg-gray-200 border-gray-300'
          }`}
        >
          <span
            className={`flex h-5.5 w-5.5 items-center justify-center rounded-full bg-white shadow-sm transition-transform ${
              isDark ? 'translate-x-6.5 text-[#1E52A8]' : 'translate-x-0.5 text-amber-500'
            }`}
          >
            {isDark ? (
              <svg className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
              </svg>
            ) : (
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
                />
              </svg>
            )}
          </span>
        </button>
      </div>
    </header>
  );
}
