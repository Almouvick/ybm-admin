// app/admin/dashboard/page.tsx
'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAdminData } from '@/context/AdminDataContext';
import { getActiveAdminProfile, type AdminProfile } from '@/lib/admin-auth';
import type { PillarName } from '@/types';

function formatRoleLabel(role: AdminProfile['peran']): string {
  switch (role) {
    case 'super_admin':
      return 'Super Admin';
    case 'keuangan':
      return 'Keuangan';
    case 'petugas_lapangan':
      return 'Petugas Lapangan';
    case 'auditor':
      return 'Auditor';
  }
}

function getWibGreeting(): string {
  const hourStr = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    hour: 'numeric',
    hour12: false,
  }).format(new Date());
  const hour = Number(hourStr) % 24;

  if (hour >= 4 && hour < 11) return 'Selamat pagi';
  if (hour >= 11 && hour < 15) return 'Selamat siang';
  if (hour >= 15 && hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}

const monthIndexes: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  mei: 4,
  may: 4,
  jun: 5,
  jul: 6,
  agu: 7,
  agt: 7,
  aug: 7,
  sep: 8,
  okt: 9,
  oct: 9,
  nov: 10,
  des: 11,
  dec: 11,
};

const monthNames = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const shortMonthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const pillarColors: { name: PillarName; color: string }[] = [
  { name: 'Pendidikan', color: '#2563EB' },
  { name: 'Ekonomi', color: '#EAB308' },
  { name: 'Kesehatan', color: '#14B8A6' },
  { name: 'Dakwah', color: '#E11D48' },
  { name: 'Sosial Kemanusiaan', color: '#8B5CF6' },
];

function parseDisbursementDate(value: string): Date | null {
  const isoDate = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoDate) {
    const [, year, month, day] = isoDate;
    const date = new Date(Number(year), Number(month) - 1, Number(day));
    return date.getFullYear() === Number(year) &&
      date.getMonth() === Number(month) - 1 &&
      date.getDate() === Number(day)
      ? date
      : null;
  }

  const localizedDate = value.trim().match(/^(\d{1,2})\s+([a-zA-Z.]+)\s+(\d{4})$/);
  if (!localizedDate) return null;

  const [, day, monthName, year] = localizedDate;
  const month = monthIndexes[monthName.toLowerCase().replaceAll('.', '').slice(0, 3)];
  if (month === undefined) return null;

  return new Date(Number(year), month, Number(day));
}

export default function DashboardPage() {
  const { disbursements } = useAdminData();
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [startMonth, setStartMonth] = useState(0);
  const [endMonth, setEndMonth] = useState(11);
  const [greeting, setGreeting] = useState('Selamat datang');
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);

  useEffect(() => {
    const updateGreeting = () => setGreeting(getWibGreeting());
    updateGreeting();
    const timer = setInterval(updateGreeting, 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    getActiveAdminProfile().then((profile) => {
      if (active) setAdminProfile(profile);
    });
    return () => {
      active = false;
    };
  }, []);

  const datedDisbursements = disbursements.filter((item) => item.status === 'Tersalur').flatMap((item) => {
    const date = parseDisbursementDate(item.disbursed_at);
    return date ? [{ item, date }] : [];
  });
  const availableYears = Array.from(
    new Set(datedDisbursements.map(({ date }) => date.getFullYear()))
  ).sort((first, second) => second - first);
  const activeYear = selectedYear !== null && availableYears.includes(selectedYear)
    ? selectedYear
    : availableYears[0] ?? null;
  const selectedDatedDisbursements = datedDisbursements.filter(
    ({ date }) =>
      activeYear !== null &&
      date.getFullYear() === activeYear &&
      date.getMonth() >= startMonth &&
      date.getMonth() <= endMonth
  );
  const filteredDisbursements = selectedDatedDisbursements.map(({ item }) => item);
  const totalDana = filteredDisbursements.reduce((sum, item) => sum + item.amount, 0);
  const totalPenerima = filteredDisbursements.reduce(
    (sum, item) => sum + item.beneficiary_count,
    0
  );
  const totalProgram = new Set(filteredDisbursements.map((item) => item.program_id)).size;
  const totalWilayah = new Set(filteredDisbursements.map((item) => item.location_name)).size;
  const monthlyTotals = Array.from({ length: endMonth - startMonth + 1 }, (_, index) => {
    const month = startMonth + index;
    const amount = selectedDatedDisbursements.reduce(
      (sum, entry) => (entry.date.getMonth() === month ? sum + entry.item.amount : sum),
      0
    );

    return { month, amount, label: shortMonthNames[month] };
  });
  const nonZeroMonthlyAmounts = monthlyTotals
    .map((month) => month.amount)
    .filter((amount) => amount > 0);
  const maxMonthlyAmount = Math.max(1, ...nonZeroMonthlyAmounts);
  const minNonZeroMonthlyAmount =
    nonZeroMonthlyAmounts.length > 0 ? Math.min(...nonZeroMonthlyAmounts) : 1;
  const hasExtremeMonthlyOutlier =
    nonZeroMonthlyAmounts.length > 1 && maxMonthlyAmount / minNonZeroMonthlyAmount > 15;

  const chartPoints = monthlyTotals.map((month, index) => {
    let normalized = 0;
    if (month.amount > 0) {
      const ratio = month.amount / maxMonthlyAmount;
      normalized = hasExtremeMonthlyOutlier
        ? Math.max(0.15, Math.pow(ratio, 0.3))
        : Math.max(0.08, ratio);
    }
    return {
      ...month,
      x: monthlyTotals.length === 1 ? 304 : 24 + index * (560 / (monthlyTotals.length - 1)),
      y: 150 - normalized * 112,
    };
  });
  const chartLinePath = chartPoints
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
    .join(' ');
  const firstChartPoint = chartPoints[0];
  const lastChartPoint = chartPoints[chartPoints.length - 1];
  const chartAreaPath = `${chartLinePath} L ${lastChartPoint.x} 150 L ${firstChartPoint.x} 150 Z`;
  const recentDisbursements = [...selectedDatedDisbursements]
    .sort((first, second) => second.date.getTime() - first.date.getTime())
    .slice(0, 5)
    .map(({ item }) => item);

  const pillarTotals = pillarColors.map((pillar) => {
    const matchingItems = filteredDisbursements.filter((item) => item.pillar_name === pillar.name);
    return {
      ...pillar,
      count: matchingItems.length,
      amount: matchingItems.reduce((sum, item) => sum + item.amount, 0),
    };
  });
  const totalPillarAmount = pillarTotals.reduce((sum, pillar) => sum + pillar.amount, 0);
  const donutCircumference = 2 * Math.PI * 46;
  const visualWeights = pillarTotals.map((pillar) => {
    if (totalPillarAmount <= 0 || pillar.amount <= 0) return 0;
    const rawFraction = pillar.amount / totalPillarAmount;
    return Math.max(0.04, rawFraction);
  });
  const totalVisualWeight = visualWeights.reduce((sum, weight) => sum + weight, 0);

  const pillarShares = pillarTotals.map((pillar, index) => {
    const fraction = totalPillarAmount > 0 ? pillar.amount / totalPillarAmount : 0;
    const rawPct = fraction * 100;
    const percentageLabel =
      pillar.amount === 0
        ? '0%'
        : rawPct < 0.1
          ? '<0,1%'
          : rawPct < 1 || (rawPct > 99 && rawPct < 100)
            ? `${rawPct.toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`
            : `${Math.round(rawPct)}%`;

    const visualFraction = totalVisualWeight > 0 ? visualWeights[index] / totalVisualWeight : 0;
    const previousVisualFraction =
      totalVisualWeight > 0
        ? visualWeights.slice(0, index).reduce((sum, w) => sum + w, 0) / totalVisualWeight
        : 0;

    return {
      ...pillar,
      percentage: Math.round(rawPct),
      percentageLabel,
      dash: visualFraction * donutCircumference,
      offset: -previousVisualFraction * donutCircumference,
    };
  });

  const formatRupiah = (angka: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(angka);
  };

  const rangePeriodText =
    activeYear === null
      ? 'Belum ada data penyaluran'
      : startMonth === endMonth
        ? `${monthNames[startMonth]} ${activeYear}`
        : `${monthNames[startMonth]} - ${monthNames[endMonth]} ${activeYear}`;

  const cardRangeLabel =
    activeYear === null ? 'Belum ada data' : `pada ${rangePeriodText}`;

  return (
    <div className="space-y-6">
      {/* Header Sambutan */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E52A8]">
            Ringkasan
          </span>
          <h1 className="text-2xl font-bold text-gray-900 mt-0.5">
            {greeting},{' '}
            {adminProfile
              ? `${adminProfile.nama_lengkap} (${formatRoleLabel(adminProfile.peran)})`
              : 'Admin'}
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Berikut laporan aktivitas penyaluran dana YBM BRILiaN Regional Office Bandung.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs font-medium text-gray-700 shadow-2xs">
          <label className="flex items-center gap-1.5">
            <span>Tahun</span>
            <select
              aria-label="Pilih tahun"
              value={activeYear ?? ''}
              disabled={availableYears.length === 0}
              onChange={(event) => setSelectedYear(Number(event.target.value))}
              className="bg-transparent font-semibold text-gray-900 focus:outline-none"
            >
              {availableYears.length === 0 && <option value="">Belum ada data</option>}
              {availableYears.map((year) => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5">
            <span>Dari</span>
            <select
              aria-label="Bulan mulai"
              value={startMonth}
              onChange={(event) => {
                const month = Number(event.target.value);
                setStartMonth(month);
                if (month > endMonth) setEndMonth(month);
              }}
              className="bg-transparent font-semibold text-gray-900 focus:outline-none"
            >
              {monthNames.map((month, index) => (
                <option key={index} value={index}>{month}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5">
            <span>Sampai</span>
            <select
              aria-label="Bulan akhir"
              value={endMonth}
              onChange={(event) => {
                const month = Number(event.target.value);
                setEndMonth(month);
                if (month < startMonth) setStartMonth(month);
              }}
              className="bg-transparent font-semibold text-gray-900 focus:outline-none"
            >
              {monthNames.map((month, index) => (
                <option key={index} value={index}>{month}</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* 4 Kartu Statistik */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Penyaluran */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-white font-semibold">Total Penyaluran</span>
            <div className="px-2 py-1 bg-white/15 text-white rounded-md text-xs font-bold">Rp</div>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xl font-bold text-gray-900">{formatRupiah(totalDana)}</p>
            <p className="text-[11px] text-gray-500 font-normal mt-2">{cardRangeLabel}</p>
          </div>
        </div>

        {/* Card 2: Total Penerima */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-white font-semibold">Total Penerima</span>
            <div className="px-2 py-1 bg-white/15 text-white rounded-md text-xs font-bold">👥</div>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xl font-bold text-gray-900">
              {totalPenerima.toLocaleString('id-ID')}{' '}
              <span className="text-xs font-normal text-gray-500">Jiwa</span>
            </p>
            <p className="text-[11px] text-gray-500 font-normal mt-2">{cardRangeLabel}</p>
          </div>
        </div>

        {/* Card 3: Total Program */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-white font-semibold">Total Program</span>
            <div className="px-2 py-1 bg-white/15 text-white rounded-md text-xs font-bold">📋</div>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xl font-bold text-gray-900">{totalProgram}</p>
            <p className="text-[11px] text-gray-500 font-normal mt-2">{cardRangeLabel}</p>
          </div>
        </div>

        {/* Card 4: Wilayah Terjangkau */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-white font-semibold">Wilayah Terjangkau</span>
            <div className="px-2 py-1 bg-white/15 text-white rounded-md text-xs font-bold">📍</div>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xl font-bold text-gray-900">{totalWilayah} Kab/Kota</p>
            <p className="text-[11px] text-gray-500 font-normal mt-2">{cardRangeLabel}</p>
          </div>
        </div>
      </div>

      {/* Grafik Tren & Proporsi Pilar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Grafik Tren Penyaluran Bulanan */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">Tren Penyaluran Dana</h3>
              <p className="text-xs text-blue-100">{rangePeriodText}</p>
            </div>
            <span className="text-xs text-white font-medium">● Dana Tersalur</span>
          </div>

          <div className="p-4 sm:p-6">
          {/* Tren dana dihitung dari tanggal dan nominal penyaluran */}
          <div className="h-52 w-full pt-4">
            <svg
              viewBox="0 0 608 190"
              className="w-full h-full overflow-visible"
              role="img"
              aria-label="Tren dana penyaluran per bulan"
            >
              <defs>
                <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1E52A8" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#1E52A8" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              {/* Garis Bantu Horizontal */}
              {[30, 70, 110, 150].map((y) => (
                <line key={y} x1="0" y1={y} x2="608" y2={y} stroke="#F1F5F9" strokeWidth="1" />
              ))}

              {/* Area Bawah Kurva */}
              {selectedDatedDisbursements.length > 0 && (
                <path d={chartAreaPath} fill="url(#chartGrad)" />
              )}
              {/* Garis Utama */}
              {selectedDatedDisbursements.length > 0 && (
                <path d={chartLinePath} fill="none" stroke="#1E52A8" strokeWidth="2.5" />
              )}
              {/* Titik Data */}
              {chartPoints.map((point) => (
                <g key={`${activeYear ?? 'empty'}-${point.month}`}>
                  <title>
                    {`${point.label} ${activeYear ?? ''}: ${formatRupiah(point.amount)}`}
                  </title>
                  {selectedDatedDisbursements.length > 0 && (
                    <>
                      <circle cx={point.x} cy={point.y} r="4" fill="#1E52A8" />
                      {point.amount > 0 && (
                        <text
                          x={point.x}
                          y={Math.max(14, point.y - 8)}
                          textAnchor="middle"
                          className="text-[9px] font-semibold fill-[#1E52A8]"
                        >
                          {new Intl.NumberFormat('id-ID', {
                            notation: 'compact',
                            maximumFractionDigits: 1,
                          }).format(point.amount)}
                        </text>
                      )}
                    </>
                  )}
                  <text
                    x={point.x}
                    y="175"
                    textAnchor="middle"
                    className="text-[11px] fill-gray-400"
                  >
                    {point.label}
                  </text>
                </g>
              ))}
            </svg>
            {selectedDatedDisbursements.length === 0 && (
              <p className="-mt-24 text-center text-xs text-gray-400">
                Belum ada data penyaluran.
              </p>
            )}
          </div>
          </div>
        </div>

        {/* Penyaluran per Pilar (5 Pilar) */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-5 py-3.5">
            <h3 className="text-sm font-bold text-white">Penyaluran per Pilar</h3>
            <p className="text-xs text-blue-100">Persentase dana dari setiap pilar</p>
          </div>

          <div className="p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-6">
            <div className="relative w-28 h-28 shrink-0">
              <svg viewBox="0 0 120 120" className="w-full h-full" role="img" aria-label="Persentase dana per pilar">
                <circle cx="60" cy="60" r="46" fill="none" stroke="#E5E7EB" strokeWidth="12" />
                {pillarShares.map((pillar) => (
                  <circle
                    key={pillar.name}
                    cx="60"
                    cy="60"
                    r="46"
                    fill="none"
                    stroke={pillar.color}
                    strokeWidth="12"
                    strokeDasharray={`${pillar.dash} ${donutCircumference - pillar.dash}`}
                    strokeDashoffset={pillar.offset}
                    transform="rotate(-90 60 60)"
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-sm font-bold text-gray-900">
                  {new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 })
                    .format(totalPillarAmount)}
                </span>
                <span className="text-[10px] text-gray-400">Total dana</span>
              </div>
            </div>

            {/* Legenda Pilar */}
            <div className="min-w-0 flex-1 space-y-2.5 text-xs">
              {pillarShares.map((pillar) => (
                <div
                  key={pillar.name}
                  className="flex items-center justify-between gap-2"
                  title={`${pillar.name}: ${formatRupiah(pillar.amount)} (${pillar.count} penyaluran)`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: pillar.color }}
                    />
                    <div className="min-w-0">
                      <span className="block text-gray-600 truncate max-w-[115px]">{pillar.name}</span>
                      <span className="block text-[10px] text-gray-400">
                        {new Intl.NumberFormat('id-ID', {
                          notation: 'compact',
                          maximumFractionDigits: 1,
                        }).format(pillar.amount)}{' '}
                        ({pillar.count}x)
                      </span>
                    </div>
                  </div>
                  <span className="font-semibold text-gray-800 shrink-0">{pillar.percentageLabel}</span>
                </div>
              ))}
            </div>
          </div>
          </div>
        </div>
      </div>

      {/* Tabel Penyaluran Terkini */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
        <div className="bg-[#1E52A8] px-6 py-3.5 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">Penyaluran Terkini</h3>
          </div>
          <Link
            href="/admin/penyaluran"
            className="text-xs font-semibold text-blue-100 hover:text-white hover:underline flex items-center gap-1"
          >
            <span>Lihat semua</span>
            <span>→</span>
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/70 text-[11px] font-semibold text-gray-500 uppercase border-b border-gray-100">
                <th className="py-3 px-6">Program</th>
                <th className="py-3 px-4">Kategori</th>
                <th className="py-3 px-4">Lokasi</th>
                <th className="py-3 px-4">Tanggal</th>
                <th className="py-3 px-4">Dana</th>
                <th className="py-3 px-4">Penerima</th>
                <th className="py-3 px-6">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {recentDisbursements.map((item) => (
                <tr key={item.disbursement_id} className="hover:bg-gray-50/60">
                  <td className="py-3.5 px-6 font-semibold text-gray-800">
                    {item.program_name}
                  </td>
                  <td className="py-3.5 px-4 text-gray-600">{item.pillar_name}</td>
                  <td className="py-3.5 px-4 text-gray-600">{item.location_name}</td>
                  <td className="py-3.5 px-4 text-gray-500">{item.disbursed_at}</td>
                  <td className="py-3.5 px-4 font-semibold text-gray-800">
                    {formatRupiah(item.amount)}
                  </td>
                  <td className="py-3.5 px-4 text-gray-600">{item.beneficiary_count} Jiwa</td>
                  <td className="py-3.5 px-6">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700">
                      ● {item.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}