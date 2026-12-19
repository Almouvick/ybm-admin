// app/admin/rekening/page.tsx
'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useAdminData } from '@/context/AdminDataContext';
import type { Disbursement } from '@/types';

interface RegularIncomeRow {
  id: string;
  judul: string;
  sumber: string;
  nominal: number;
  tanggal_masuk: string;
  no_referensi: string | null;
  catatan: string | null;
}

interface CrowdfundingPaymentRow {
  id: string;
  nominal: number;
  dibayar_pada: string | null;
  dibuat_pada: string;
}

interface TargetPenghimpunanRow {
  id: string;
  tahun: number;
  target_reguler: number;
  target_crowdfunding: number;
  catatan: string | null;
}

const shortMonthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function formatRupiah(amount: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatRupiahDigits(value: string) {
  const digits = value.replace(/\D/g, '');
  if (!digits) return '';
  return Number(digits).toLocaleString('id-ID');
}

function parseRupiahDigits(value: string) {
  const digits = value.replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

function formatDisplayDate(value?: string | null) {
  if (!value) return '-';
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const [, year, month, day] = match;
    return `${Number(day)} ${shortMonthNames[Number(month) - 1]} ${year}`;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${date.getDate()} ${shortMonthNames[date.getMonth()]} ${date.getFullYear()}`;
}

function getYearAndMonth(value?: string | null): { year: number; month: number } | null {
  if (!value) return null;
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    return { year: Number(iso[1]), month: Number(iso[2]) - 1 };
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return { year: date.getFullYear(), month: date.getMonth() };
}

function buildMonthlyChart(monthlyAmounts: number[]) {
  const nonZero = monthlyAmounts.filter((v) => v > 0);
  const maxVal = Math.max(1, ...nonZero);
  const minNonZero = nonZero.length > 0 ? Math.min(...nonZero) : 1;
  const hasOutlier = nonZero.length > 1 && maxVal / minNonZero > 15;

  const points = monthlyAmounts.map((amount, index) => {
    let normalized = 0;
    if (amount > 0) {
      const ratio = amount / maxVal;
      normalized = hasOutlier ? Math.max(0.15, Math.pow(ratio, 0.3)) : Math.max(0.08, ratio);
    }
    return {
      month: index,
      label: shortMonthNames[index],
      amount,
      x: 24 + index * (560 / 11),
      y: 150 - normalized * 112,
    };
  });

  const linePath = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x} 150 L ${points[0].x} 150 Z`;
  return { points, linePath, areaPath, hasData: nonZero.length > 0 };
}

export default function RekeningPage() {
  const {
    disbursements,
    globalSearch,
    updateDisbursementReportedAmount,
    refreshData: refreshAdminContext,
  } = useAdminData();

  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [regularIncomes, setRegularIncomes] = useState<RegularIncomeRow[]>([]);
  const [cfPayments, setCfPayments] = useState<CrowdfundingPaymentRow[]>([]);
  const [targets, setTargets] = useState<TargetPenghimpunanRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Balance control detail toggle, search & regular income list toggle
  const [showBalanceDetail, setShowBalanceDetail] = useState(false);
  const [lpjSearch, setLpjSearch] = useState('');
  const [lpjStatusFilter, setLpjStatusFilter] = useState<'Semua' | 'balance' | 'belum_balance' | 'reimburse'>('Semua');
  const [showAllRegularIncomes, setShowAllRegularIncomes] = useState(false);

  // Modal: Tambah Pemasukan Reguler
  const [isAddIncomeOpen, setIsAddIncomeOpen] = useState(false);
  const [incTitle, setIncTitle] = useState('');
  const [incSource, setIncSource] = useState('ZIS Reguler');
  const [incNominal, setIncNominal] = useState('');
  const [incDate, setIncDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [incRef, setIncRef] = useState('');
  const [incNotes, setIncNotes] = useState('');
  const [isSavingIncome, setIsSavingIncome] = useState(false);

  // Modal: Atur Target Penghimpunan
  const [isTargetOpen, setIsTargetOpen] = useState(false);
  const [targetRegInput, setTargetRegInput] = useState('');
  const [targetCfInput, setTargetCfInput] = useState('');
  const [isSavingTarget, setIsSavingTarget] = useState(false);

  // Modal: Update LPJ
  const [editingLpj, setEditingLpj] = useState<Disbursement | null>(null);
  const [lpjAmountInput, setLpjAmountInput] = useState('');
  const [settleWithWallet, setSettleWithWallet] = useState(false);
  const [isSavingLpj, setIsSavingLpj] = useState(false);

  const loadFinancialData = useCallback(async () => {
    const supabase = createClient();
    setIsLoading(true);
    setErrorMsg('');
    try {
      const [regRes, payRes, targetRes] = await Promise.all([
        supabase
          .from('pemasukan_reguler')
          .select('id, judul, sumber, nominal, tanggal_masuk, no_referensi, catatan')
          .order('tanggal_masuk', { ascending: false }),
        supabase
          .from('pembayaran')
          .select('id, nominal, dibayar_pada, dibuat_pada')
          .eq('status', 'berhasil'),
        supabase
          .from('target_penghimpunan')
          .select('id, tahun, target_reguler, target_crowdfunding, catatan')
          .order('tahun', { ascending: false }),
      ]);

      if (regRes.error) throw new Error(regRes.error.message);
      if (payRes.error) throw new Error(payRes.error.message);
      if (targetRes.error) throw new Error(targetRes.error.message);

      setRegularIncomes(
        (regRes.data || []).map((r) => ({ ...r, nominal: Number(r.nominal) }))
      );
      setCfPayments(
        (payRes.data || []).map((p) => ({ ...p, nominal: Number(p.nominal) }))
      );
      setTargets(
        (targetRes.data || []).map((t) => ({
          ...t,
          target_reguler: Number(t.target_reguler),
          target_crowdfunding: Number(t.target_crowdfunding),
        }))
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat data rekening.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFinancialData();
  }, [loadFinancialData]);

  // Available years
  const availableYears = useMemo(() => {
    const set = new Set<number>([currentYear]);
    regularIncomes.forEach((r) => {
      const ym = getYearAndMonth(r.tanggal_masuk);
      if (ym) set.add(ym.year);
    });
    cfPayments.forEach((p) => {
      const ym = getYearAndMonth(p.dibayar_pada || p.dibuat_pada);
      if (ym) set.add(ym.year);
    });
    targets.forEach((t) => set.add(t.tahun));
    return Array.from(set).sort((a, b) => b - a);
  }, [currentYear, regularIncomes, cfPayments, targets]);

  // Cumulative wallet balances (all-time)
  const totalInRegulerAll = regularIncomes.reduce((s, r) => s + r.nominal, 0);
  const totalInCrowdfundingAll = cfPayments.reduce((s, p) => s + p.nominal, 0);

  const totalOutRegulerAll = disbursements
    .filter((d) => (d.source_wallet || 'reguler') === 'reguler')
    .reduce((s, d) => s + d.amount, 0);
  const totalOutCrowdfundingAll = disbursements
    .filter((d) => d.source_wallet === 'crowdfunding')
    .reduce((s, d) => s + d.amount, 0);

  const saldoReguler = totalInRegulerAll - totalOutRegulerAll;
  const saldoCrowdfunding = totalInCrowdfundingAll - totalOutCrowdfundingAll;
  const totalSaldo = saldoReguler + saldoCrowdfunding;

  // Yearly income & achievement
  const monthlyReguler = useMemo(() => {
    const totals = Array(12).fill(0);
    regularIncomes.forEach((r) => {
      const ym = getYearAndMonth(r.tanggal_masuk);
      if (ym && ym.year === selectedYear) totals[ym.month] += r.nominal;
    });
    return totals;
  }, [regularIncomes, selectedYear]);

  const monthlyCrowdfunding = useMemo(() => {
    const totals = Array(12).fill(0);
    cfPayments.forEach((p) => {
      const ym = getYearAndMonth(p.dibayar_pada || p.dibuat_pada);
      if (ym && ym.year === selectedYear) totals[ym.month] += p.nominal;
    });
    return totals;
  }, [cfPayments, selectedYear]);

  const regChart = useMemo(() => buildMonthlyChart(monthlyReguler), [monthlyReguler]);
  const cfChart = useMemo(() => buildMonthlyChart(monthlyCrowdfunding), [monthlyCrowdfunding]);

  const yearInReguler = monthlyReguler.reduce((a, b) => a + b, 0);
  const yearInCrowdfunding = monthlyCrowdfunding.reduce((a, b) => a + b, 0);
  const yearTotalIn = yearInReguler + yearInCrowdfunding;

  const activeTarget = targets.find((t) => t.tahun === selectedYear);
  const totalTargetYear =
    (activeTarget?.target_reguler ?? 0) + (activeTarget?.target_crowdfunding ?? 0);
  const achievementPct =
    totalTargetYear > 0 ? Math.min(999, Math.round((yearTotalIn / totalTargetYear) * 100)) : 0;

  // Balance Control / Piutang summary
  const totalDanaKeluar = disbursements.reduce((s, d) => s + d.amount, 0);
  const totalDanaDilaporkan = disbursements.reduce((s, d) => s + (d.reported_amount ?? 0), 0);
  const totalPiutang = totalDanaKeluar - totalDanaDilaporkan;
  const isAllBalanced = totalPiutang === 0 && disbursements.length > 0;
  const unbalancedCount = disbursements.filter(
    (d) => d.amount - (d.reported_amount ?? 0) !== 0
  ).length;

  // Search filter
  const searchQuery = globalSearch.trim().toLowerCase();
  const filteredRegularIncomes = regularIncomes.filter(
    (r) =>
      !searchQuery ||
      r.judul.toLowerCase().includes(searchQuery) ||
      r.sumber.toLowerCase().includes(searchQuery) ||
      (r.no_referensi && r.no_referensi.toLowerCase().includes(searchQuery))
  );
  const visibleRegularIncomes = showAllRegularIncomes
    ? filteredRegularIncomes
    : filteredRegularIncomes.slice(0, 5);

  const lpjQuery = lpjSearch.trim().toLowerCase();
  const filteredBalanceDisbursements = useMemo(() => {
    return disbursements.filter((item) => {
      const reported = item.reported_amount ?? 0;
      const piutang = item.amount - reported;
      const matchStatus =
        lpjStatusFilter === 'Semua' ||
        (lpjStatusFilter === 'balance' && piutang === 0) ||
        (lpjStatusFilter === 'belum_balance' && piutang > 0) ||
        (lpjStatusFilter === 'reimburse' && piutang < 0);

      const searchableText = [
        item.title || '',
        item.program_name || '',
        item.no_berita_acara || '',
        item.location_name || '',
        item.disbursed_at || '',
        item.source_wallet === 'crowdfunding' ? 'crowdfunding' : 'reguler',
      ]
        .join(' ')
        .toLowerCase();

      const matchGlobal = !searchQuery || searchableText.includes(searchQuery);
      const matchLocal = !lpjQuery || searchableText.includes(lpjQuery);

      return matchStatus && matchGlobal && matchLocal;
    });
  }, [disbursements, lpjStatusFilter, lpjQuery, searchQuery]);

  // Handlers
  const handleAddRegularIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    const nominal = parseRupiahDigits(incNominal);
    if (nominal <= 0) {
      setErrorMsg('Nominal pemasukan harus lebih dari Rp 0.');
      return;
    }

    setIsSavingIncome(true);
    setErrorMsg('');
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Sesi admin tidak ditemukan.');

      const { error } = await supabase.from('pemasukan_reguler').insert({
        judul: incTitle.trim(),
        sumber: incSource,
        nominal,
        tanggal_masuk: incDate,
        no_referensi: incRef.trim() || null,
        catatan: incNotes.trim() || null,
        dibuat_oleh: user.id,
      });

      if (error) throw new Error(error.message);

      setIncTitle('');
      setIncSource('ZIS Reguler');
      setIncNominal('');
      setIncDate(new Date().toISOString().slice(0, 10));
      setIncRef('');
      setIncNotes('');
      setIsAddIncomeOpen(false);
      await loadFinancialData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menambahkan pemasukan reguler.');
    } finally {
      setIsSavingIncome(false);
    }
  };

  const handleDeleteRegularIncome = async (id: string) => {
    const supabase = createClient();
    const { error } = await supabase.from('pemasukan_reguler').delete().eq('id', id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    await loadFinancialData();
  };

  const openTargetModal = () => {
    setTargetRegInput(
      activeTarget?.target_reguler ? activeTarget.target_reguler.toLocaleString('id-ID') : ''
    );
    setTargetCfInput(
      activeTarget?.target_crowdfunding
        ? activeTarget.target_crowdfunding.toLocaleString('id-ID')
        : ''
    );
    setIsTargetOpen(true);
  };

  const handleSaveTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingTarget(true);
    setErrorMsg('');
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { error } = await supabase.from('target_penghimpunan').upsert(
        {
          tahun: selectedYear,
          target_reguler: parseRupiahDigits(targetRegInput),
          target_crowdfunding: parseRupiahDigits(targetCfInput),
          dibuat_oleh: user?.id || null,
          diubah_pada: new Date().toISOString(),
        },
        { onConflict: 'tahun' }
      );

      if (error) throw new Error(error.message);
      setIsTargetOpen(false);
      await loadFinancialData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan target penghimpunan.');
    } finally {
      setIsSavingTarget(false);
    }
  };

  const openLpjModal = (item: Disbursement) => {
    setEditingLpj(item);
    setLpjAmountInput(
      item.reported_amount ? item.reported_amount.toLocaleString('id-ID') : ''
    );
    setSettleWithWallet(false);
  };

  const handleSaveLpj = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLpj) return;
    setIsSavingLpj(true);
    setErrorMsg('');
    try {
      const cleanReported = parseRupiahDigits(lpjAmountInput);
      const diff = editingLpj.amount - cleanReported;
      const shouldSettle = settleWithWallet && diff !== 0 && cleanReported > 0;
      const walletLabel =
        editingLpj.source_wallet === 'crowdfunding' ? 'Dompet Crowdfunding' : 'Dompet Reguler';
      const settleNote = shouldSettle
        ? [
            editingLpj.notes?.trim(),
            diff > 0
              ? `[LPJ] Sisa dana ${formatRupiah(diff)} dikembalikan ke ${walletLabel}.`
              : `[LPJ] Reimburse ${formatRupiah(Math.abs(diff))} ditarik dari ${walletLabel}.`,
          ]
            .filter(Boolean)
            .join(' | ')
        : undefined;

      await updateDisbursementReportedAmount(editingLpj.disbursement_id, cleanReported, {
        returnRemainder: shouldSettle,
        note: settleNote,
      });
      setEditingLpj(null);
      setLpjAmountInput('');
      setSettleWithWallet(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui dana dilaporkan (LPJ).');
    } finally {
      setIsSavingLpj(false);
    }
  };

  const previewLpjAmount = parseRupiahDigits(lpjAmountInput);
  const previewLpjDiff = editingLpj ? editingLpj.amount - previewLpjAmount : 0;

  return (
    <div className="space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E52A8]">
            Keuangan & Penghimpunan
          </span>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 mt-0.5">Rekening</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Saldo dompet lembaga & crowdfunding, target penghimpunan, dan kontrol piutang LPJ.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs font-medium text-gray-700">
            <span>Tahun</span>
            <select
              aria-label="Pilih tahun rekening"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="bg-transparent font-semibold text-gray-900 focus:outline-none"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => setIsAddIncomeOpen(true)}
            className="px-4 py-2 bg-[#1E52A8] hover:bg-[#174188] text-white font-semibold rounded-lg text-xs transition-colors"
          >
            + Pemasukan Reguler
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      {/* 3 Kartu Ringkasan Saldo */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: Saldo Reguler */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-white font-semibold">Saldo Reguler</span>
            <div className="px-2 py-1 bg-white/15 text-white rounded-md text-xs font-bold">🏦</div>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xl font-bold text-gray-900">{formatRupiah(saldoReguler)}</p>
            <p className="text-[11px] text-gray-500 mt-2">
              Masuk {formatRupiah(totalInRegulerAll)} / Keluar {formatRupiah(totalOutRegulerAll)}
            </p>
          </div>
        </div>

        {/* Card 2: Saldo Dompet Crowdfunding */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-white font-semibold">Saldo Crowdfunding</span>
            <div className="px-2 py-1 bg-white/15 text-white rounded-md text-xs font-bold">🤝</div>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xl font-bold text-gray-900">{formatRupiah(saldoCrowdfunding)}</p>
            <p className="text-[11px] text-gray-500 mt-2">
              Masuk {formatRupiah(totalInCrowdfundingAll)} / Keluar{' '}
              {formatRupiah(totalOutCrowdfundingAll)}
            </p>
          </div>
        </div>

        {/* Card 3: Total Saldo Rekening */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-white font-semibold">Total Saldo Rekening</span>
            <div className="px-2 py-1 bg-white/15 text-white rounded-md text-xs font-bold">Rp</div>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xl font-bold text-gray-900">{formatRupiah(totalSaldo)}</p>
            <p className="text-[11px] text-gray-500 mt-2">Gabungan Reguler + Crowdfunding</p>
          </div>
        </div>
      </div>

      {/* Box Horizontal: Target Penghimpunan */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
        <div className="bg-[#1E52A8] px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 bg-white/15 text-white rounded-md text-xs font-bold">🎯</span>
            <h2 className="text-xs sm:text-sm font-bold text-white">
              Target Penghimpunan {selectedYear}
            </h2>
          </div>
          <button
            type="button"
            onClick={openTargetModal}
            className="px-3.5 py-1.5 bg-white text-[#1E52A8] hover:bg-blue-50 font-semibold rounded-lg text-xs transition-colors"
          >
            Atur Target
          </button>
        </div>

        <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
          <div className="shrink-0">
            <p className="text-2xl font-bold text-gray-900 leading-none">
              {totalTargetYear > 0 ? `${achievementPct}%` : 'Belum Diatur'}
            </p>
            <p className="text-[11px] text-gray-500 mt-1">Pencapaian {selectedYear}</p>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs mb-1.5">
              <span className="font-semibold text-[#1E52A8]">
                Terkumpul {formatRupiah(yearTotalIn)}
              </span>
              <span className="text-gray-500">
                {totalTargetYear > 0
                  ? `dari target ${formatRupiah(totalTargetYear)}`
                  : '— klik "Atur Target" untuk menetapkan target'}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-gray-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#1E52A8] transition-all"
                style={{ width: `${Math.min(100, achievementPct)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2 Grafik Penerimaan Bulanan (Crowdfunding & Reguler) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Grafik 1: Penerimaan Crowdfunding */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">Penerimaan Dana Crowdfunding</h2>
              <p className="text-xs text-blue-100">
                Otomatis dari pembayaran Berhasil - Tahun {selectedYear}
              </p>
            </div>
            <span className="px-2.5 py-1 bg-white/15 text-white rounded-full text-xs font-medium">
              {formatRupiah(yearInCrowdfunding)}
            </span>
          </div>

          <div className="p-4 sm:p-6">
            <div className="h-52 w-full pt-4">
              <svg
                viewBox="0 0 608 190"
                className="w-full h-full overflow-visible"
                role="img"
                aria-label="Grafik penerimaan crowdfunding per bulan"
              >
                <defs>
                  <linearGradient id="cfGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10B981" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#10B981" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                {[30, 70, 110, 150].map((y) => (
                  <line key={y} x1="0" y1={y} x2="608" y2={y} stroke="#F1F5F9" strokeWidth="1" />
                ))}
                {cfChart.hasData && <path d={cfChart.areaPath} fill="url(#cfGrad)" />}
                {cfChart.hasData && (
                  <path d={cfChart.linePath} fill="none" stroke="#10B981" strokeWidth="2.5" />
                )}
                {cfChart.points.map((pt) => (
                  <g key={`cf-${pt.month}`}>
                    <title>{`${pt.label} ${selectedYear}: ${formatRupiah(pt.amount)}`}</title>
                    {cfChart.hasData && (
                      <>
                        <circle cx={pt.x} cy={pt.y} r="4" fill="#10B981" />
                        {pt.amount > 0 && (
                          <text
                            x={pt.x}
                            y={Math.max(14, pt.y - 8)}
                            textAnchor="middle"
                            className="text-[9px] font-semibold fill-emerald-600"
                          >
                            {new Intl.NumberFormat('id-ID', {
                              notation: 'compact',
                              maximumFractionDigits: 1,
                            }).format(pt.amount)}
                          </text>
                        )}
                      </>
                    )}
                    <text
                      x={pt.x}
                      y="175"
                      textAnchor="middle"
                      className="text-[11px] fill-gray-400"
                    >
                      {pt.label}
                    </text>
                  </g>
                ))}
              </svg>
              {!cfChart.hasData && (
                <p className="-mt-24 text-center text-xs text-gray-400">
                  Belum ada penerimaan crowdfunding di tahun {selectedYear}.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Grafik 2: Penerimaan Dompet Reguler */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">Penerimaan Dana Reguler</h2>
              <p className="text-xs text-blue-100">
                Dana Reguler - Tahun {selectedYear}
              </p>
            </div>
            <span className="px-2.5 py-1 bg-white/15 text-white rounded-full text-xs font-medium">
              {formatRupiah(yearInReguler)}
            </span>
          </div>

          <div className="p-4 sm:p-6">
            <div className="h-52 w-full pt-4">
              <svg
                viewBox="0 0 608 190"
                className="w-full h-full overflow-visible"
                role="img"
                aria-label="Grafik penerimaan dompet reguler per bulan"
              >
                <defs>
                  <linearGradient id="regGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1E52A8" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#1E52A8" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                {[30, 70, 110, 150].map((y) => (
                  <line key={y} x1="0" y1={y} x2="608" y2={y} stroke="#F1F5F9" strokeWidth="1" />
                ))}
                {regChart.hasData && <path d={regChart.areaPath} fill="url(#regGrad)" />}
                {regChart.hasData && (
                  <path d={regChart.linePath} fill="none" stroke="#1E52A8" strokeWidth="2.5" />
                )}
                {regChart.points.map((pt) => (
                  <g key={`reg-${pt.month}`}>
                    <title>{`${pt.label} ${selectedYear}: ${formatRupiah(pt.amount)}`}</title>
                    {regChart.hasData && (
                      <>
                        <circle cx={pt.x} cy={pt.y} r="4" fill="#1E52A8" />
                        {pt.amount > 0 && (
                          <text
                            x={pt.x}
                            y={Math.max(14, pt.y - 8)}
                            textAnchor="middle"
                            className="text-[9px] font-semibold fill-[#1E52A8]"
                          >
                            {new Intl.NumberFormat('id-ID', {
                              notation: 'compact',
                              maximumFractionDigits: 1,
                            }).format(pt.amount)}
                          </text>
                        )}
                      </>
                    )}
                    <text
                      x={pt.x}
                      y="175"
                      textAnchor="middle"
                      className="text-[11px] fill-gray-400"
                    >
                      {pt.label}
                    </text>
                  </g>
                ))}
              </svg>
              {!regChart.hasData && (
                <p className="-mt-24 text-center text-xs text-gray-400">
                  Belum ada pemasukan reguler di tahun {selectedYear}.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Box Riwayat Pemasukan Dompet Reguler */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
        <div className="bg-[#1E52A8] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white">Riwayat Pemasukan Dompet Reguler</h2>
            <p className="text-xs text-blue-100">
              Catatan dana masuk dari lembaga induk
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-1 bg-white/15 text-white rounded-full text-xs font-medium">
              {filteredRegularIncomes.length} Catatan
            </span>
            {filteredRegularIncomes.length > 5 && (
              <button
                type="button"
                onClick={() => setShowAllRegularIncomes((prev) => !prev)}
                className="text-xs font-semibold text-blue-100 hover:text-white hover:underline transition-colors"
              >
                {showAllRegularIncomes ? 'Lihat Lebih Sedikit' : 'Lihat Semua →'}
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 text-[11px] font-semibold text-gray-500 uppercase border-b border-gray-100">
                <th className="py-3 px-4">No</th>
                <th className="py-3 px-4">Tanggal</th>
                <th className="py-3 px-4">Keterangan</th>
                <th className="py-3 px-4">Sumber</th>
                <th className="py-3 px-4">No. Referensi</th>
                <th className="py-3 px-4">Nominal</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {visibleRegularIncomes.map((item, idx) => (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="py-3 px-4 text-gray-500">{idx + 1}</td>
                  <td className="py-3 px-4 text-gray-600 whitespace-nowrap">
                    {formatDisplayDate(item.tanggal_masuk)}
                  </td>
                  <td className="py-3 px-4 font-semibold text-gray-800">{item.judul}</td>
                  <td className="py-3 px-4">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] bg-blue-50 text-[#1E52A8] font-medium">
                      {item.sumber}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-gray-600">{item.no_referensi || '-'}</td>
                  <td className="py-3 px-4 font-semibold text-gray-900 whitespace-nowrap">
                    {formatRupiah(item.nominal)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleDeleteRegularIncome(item.id)}
                      className="text-red-600 hover:underline font-medium"
                    >
                      🗑 Hapus
                    </button>
                  </td>
                </tr>
              ))}
              {!isLoading && filteredRegularIncomes.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-gray-400">
                    Belum ada pemasukan dompet reguler. Klik &ldquo;+ Pemasukan Reguler&rdquo; untuk
                    menambahkan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Box Paling Bawah: Kontrol Piutang & Balance */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
        <div className="bg-[#1E52A8] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-white">Kontrol Piutang &amp; Balance (LPJ)</h2>
            <p className="text-xs text-blue-100">
              Perbandingan dana keluar penyaluran dengan dana yang dilaporkan (LPJ)
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowBalanceDetail((prev) => !prev);
              refreshAdminContext();
            }}
            className="px-3.5 py-1.5 bg-white text-[#1E52A8] hover:bg-blue-50 font-semibold rounded-lg text-xs transition-colors"
          >
            {showBalanceDetail ? 'Sembunyikan Detail ▲' : 'Lihat Detail ▼'}
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          {/* 4 Ringkasan Balance */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
              <p className="text-[11px] font-medium text-gray-500 uppercase">Total Dana Keluar</p>
              <p className="mt-1 text-lg font-bold text-gray-900">{formatRupiah(totalDanaKeluar)}</p>
              <p className="mt-1 text-[11px] text-gray-500">{disbursements.length} penyaluran</p>
            </div>

            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
              <p className="text-[11px] font-medium text-gray-500 uppercase">
                Total Dana Dilaporkan (LPJ)
              </p>
              <p className="mt-1 text-lg font-bold text-gray-900">
                {formatRupiah(totalDanaDilaporkan)}
              </p>
              <p className="mt-1 text-[11px] text-gray-500">Realisasi kuitansi tercatat</p>
            </div>

            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
              <p className="text-[11px] font-medium text-gray-500 uppercase">
                Total Piutang / Selisih
              </p>
              <p
                className={`mt-1 text-lg font-bold ${
                  totalPiutang === 0 ? 'text-emerald-600' : 'text-amber-600'
                }`}
              >
                {formatRupiah(totalPiutang)}
              </p>
              <p className="mt-1 text-[11px] text-gray-500">
                {unbalancedCount} penyaluran belum balance
              </p>
            </div>

            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 flex flex-col justify-between">
              <p className="text-[11px] font-medium text-gray-500 uppercase">Status Keseluruhan</p>
              <div className="mt-2">
                <span
                  className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold ${
                    isAllBalanced
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  ● {isAllBalanced ? 'Balance' : 'Belum Balance'}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-gray-500">
                Klik &ldquo;Lihat Detail&rdquo; untuk update LPJ
              </p>
            </div>
          </div>

          {/* Detail Tabel Penyaluran & Balance */}
          {showBalanceDetail && (
            <div className="space-y-3">
              {/* Bar Pencarian & Filter Kontrol Piutang */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <input
                    type="text"
                    value={lpjSearch}
                    onChange={(e) => setLpjSearch(e.target.value)}
                    placeholder="Cari penyaluran, kodifikasi, program, atau lokasi..."
                    aria-label="Cari penyaluran di tabel kontrol piutang"
                    className="w-full pl-9 pr-8 py-2 border border-gray-400 rounded-lg text-xs text-black bg-white focus:border-[#1E52A8] focus:outline-none focus:ring-2 focus:ring-[#1E52A8]/20"
                  />
                  <svg
                    className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                  {lpjSearch && (
                    <button
                      type="button"
                      onClick={() => setLpjSearch('')}
                      aria-label="Hapus pencarian kontrol piutang"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 hover:text-gray-600"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    aria-label="Filter status balance LPJ"
                    value={lpjStatusFilter}
                    onChange={(e) =>
                      setLpjStatusFilter(
                        e.target.value as 'Semua' | 'balance' | 'belum_balance' | 'reimburse'
                      )
                    }
                    className="px-3 py-2 border border-gray-400 rounded-lg text-xs text-black bg-white focus:border-[#1E52A8] focus:outline-none"
                  >
                    <option value="Semua">Semua Status LPJ</option>
                    <option value="belum_balance">Belum Balance</option>
                    <option value="reimburse">Perlu Reimburse</option>
                    <option value="balance">Sudah Balance</option>
                  </select>

                  <span className="text-[11px] font-medium text-gray-500">
                    Menampilkan{' '}
                    <strong className="text-gray-800">{filteredBalanceDisbursements.length}</strong>{' '}
                    dari {disbursements.length} penyaluran
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-gray-300">
                <table className="w-full min-w-[820px] text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 text-[11px] font-semibold text-gray-500 uppercase border-b border-gray-200">
                      <th className="py-3 px-4">No</th>
                      <th className="py-3 px-4">Nama Penyaluran / Program</th>
                      <th className="py-3 px-4">Dompet</th>
                      <th className="py-3 px-4">Dana Keluar</th>
                      <th className="py-3 px-4">Dana Dilaporkan</th>
                      <th className="py-3 px-4">Piutang / Selisih</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 text-xs">
                    {filteredBalanceDisbursements.map((item, idx) => {
                      const reported = item.reported_amount ?? 0;
                      const piutang = item.amount - reported;
                      const balanced = piutang === 0;
                      return (
                        <tr key={item.disbursement_id} className="hover:bg-gray-50">
                          <td className="py-3 px-4 text-gray-500">{idx + 1}</td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-gray-800">
                              {item.title || item.program_name}
                            </div>
                            {item.no_berita_acara && (
                              <div className="font-mono text-[10px] text-gray-500 mt-0.5">
                                {item.no_berita_acara}
                              </div>
                            )}
                            <div className="text-[11px] text-gray-500">
                              {item.location_name} / {item.disbursed_at}
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                                item.source_wallet === 'crowdfunding'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-blue-50 text-[#1E52A8]'
                              }`}
                            >
                              {item.source_wallet === 'crowdfunding' ? 'Crowdfunding' : 'Reguler'}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-semibold text-gray-900 whitespace-nowrap">
                            {formatRupiah(item.amount)}
                          </td>
                          <td className="py-3 px-4 font-semibold text-gray-800 whitespace-nowrap">
                            {formatRupiah(reported)}
                          </td>
                          <td
                            className={`py-3 px-4 font-semibold whitespace-nowrap ${
                              balanced
                                ? 'text-emerald-600'
                                : piutang < 0
                                  ? 'text-red-600'
                                  : 'text-amber-600'
                            }`}
                          >
                            {piutang < 0
                              ? `Reimburse ${formatRupiah(Math.abs(piutang))}`
                              : formatRupiah(piutang)}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                balanced
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : piutang < 0
                                    ? 'bg-red-50 text-red-700'
                                    : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              ● {balanced ? 'Balance' : piutang < 0 ? 'Perlu Reimburse' : 'Belum Balance'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openLpjModal(item)}
                              className="px-3 py-1.5 bg-[#1E52A8] hover:bg-[#174188] text-white rounded-md text-[11px] font-semibold transition-colors"
                            >
                              Update LPJ
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredBalanceDisbursements.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-gray-400">
                          {disbursements.length === 0
                            ? 'Belum ada data penyaluran.'
                            : 'Tidak ada penyaluran yang cocok dengan pencarian / filter.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal 1: Tambah Pemasukan Dompet Reguler */}
      {isAddIncomeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white shadow-[0_10px_26px_rgba(0,0,0,0.35)] overflow-hidden">
            <div className="bg-[#1E52A8] px-5 py-3.5 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Tambah Pemasukan Dompet Reguler</h3>
              <button
                type="button"
                onClick={() => setIsAddIncomeOpen(false)}
                className="text-blue-100 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleAddRegularIncome} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Keterangan / Judul Pemasukan *
                </label>
                <input
                  type="text"
                  required
                  value={incTitle}
                  onChange={(e) => setIncTitle(e.target.value)}
                  placeholder="Contoh: Dropping dana dari YBM pusat"
                  className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Sumber Dana *</label>
                  <select
                    value={incSource}
                    onChange={(e) => setIncSource(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-400 rounded-lg text-xs text-black bg-white"
                  >
                    <option value="Dropping YBM Pusat">Dropping YBM Pusat</option>
                    <option value="Infaq / Sedekah">Infaq / Sedekah</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Tanggal Masuk *</label>
                  <input
                    type="date"
                    required
                    value={incDate}
                    onChange={(e) => setIncDate(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-400 rounded-lg text-xs text-black"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Nominal (Rp) *</label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-xs font-medium text-gray-500">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={incNominal}
                    onChange={(e) => setIncNominal(formatRupiahDigits(e.target.value))}
                    placeholder="100.000.000"
                    className="w-full pl-9 pr-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  No. Referensi / Bukti Transfer
                </label>
                <input
                  type="text"
                  value={incRef}
                  onChange={(e) => setIncRef(e.target.value)}
                  placeholder="Opsional"
                  className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Catatan</label>
                <textarea
                  rows={2}
                  value={incNotes}
                  onChange={(e) => setIncNotes(e.target.value)}
                  placeholder="Opsional"
                  className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddIncomeOpen(false)}
                  className="px-4 py-2 border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 rounded-lg text-xs font-medium"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingIncome}
                  className="px-4 py-2 bg-[#1E52A8] hover:bg-[#174188] text-white rounded-lg text-xs font-semibold disabled:opacity-60"
                >
                  {isSavingIncome ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Atur Target Penghimpunan */}
      {isTargetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white shadow-[0_10px_26px_rgba(0,0,0,0.35)] overflow-hidden">
            <div className="bg-[#1E52A8] px-5 py-3.5 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                Atur Target Penghimpunan ({selectedYear})
              </h3>
              <button
                type="button"
                onClick={() => setIsTargetOpen(false)}
                className="text-blue-100 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveTarget} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Target Dompet Reguler (Rp)
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-xs font-medium text-gray-500">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={targetRegInput}
                    onChange={(e) => setTargetRegInput(formatRupiahDigits(e.target.value))}
                    placeholder="3.000.000.000"
                    className="w-full pl-9 pr-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Target Dompet Crowdfunding (Rp)
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-xs font-medium text-gray-500">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={targetCfInput}
                    onChange={(e) => setTargetCfInput(formatRupiahDigits(e.target.value))}
                    placeholder="2.000.000.000"
                    className="w-full pl-9 pr-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black"
                  />
                </div>
              </div>

              <div className="rounded-lg bg-blue-50/60 border border-blue-100 px-3.5 py-2.5 text-xs flex items-center justify-between">
                <span className="text-gray-600">Total Target {selectedYear}:</span>
                <span className="font-bold text-[#1E52A8]">
                  {formatRupiah(
                    parseRupiahDigits(targetRegInput) + parseRupiahDigits(targetCfInput)
                  )}
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsTargetOpen(false)}
                  className="px-4 py-2 border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 rounded-lg text-xs font-medium"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingTarget}
                  className="px-4 py-2 bg-[#1E52A8] hover:bg-[#174188] text-white rounded-lg text-xs font-semibold disabled:opacity-60"
                >
                  {isSavingTarget ? 'Menyimpan...' : 'Simpan Target'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 3: Update LPJ / Dana Dilaporkan */}
      {editingLpj && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white shadow-[0_10px_26px_rgba(0,0,0,0.35)] overflow-hidden">
            <div className="bg-[#1E52A8] px-5 py-3.5 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Update Dana Dilaporkan (LPJ)</h3>
              <button
                type="button"
                onClick={() => setEditingLpj(null)}
                className="text-blue-100 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveLpj} className="p-5 space-y-4">
              <div className="rounded-lg bg-gray-50 border border-gray-200 p-3 text-xs space-y-1">
                <p className="font-semibold text-gray-800">
                  {editingLpj.title || editingLpj.program_name}
                </p>
                <p className="text-gray-500">
                  Dana Keluar: <strong className="text-gray-900">{formatRupiah(editingLpj.amount)}</strong> •{' '}
                  <span>
                    {editingLpj.source_wallet === 'crowdfunding'
                      ? 'Dompet Crowdfunding'
                      : 'Dompet Reguler'}
                  </span>
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-gray-700">
                    Dana Dilaporkan / LPJ (Rp) *
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setLpjAmountInput(editingLpj.amount.toLocaleString('id-ID'));
                      setSettleWithWallet(false);
                    }}
                    className="text-[11px] font-semibold text-[#1E52A8] hover:underline"
                  >
                    Samakan dengan Dana Keluar
                  </button>
                </div>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-xs font-medium text-gray-500">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={lpjAmountInput}
                    onChange={(e) => setLpjAmountInput(formatRupiahDigits(e.target.value))}
                    placeholder="0"
                    className="w-full pl-9 pr-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black"
                  />
                </div>
              </div>

              {previewLpjDiff !== 0 && previewLpjAmount > 0 && (
                <label className="flex items-start gap-2.5 rounded-lg border border-blue-100 bg-blue-50/50 p-3 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settleWithWallet}
                    onChange={(e) => setSettleWithWallet(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-gray-300 text-[#1E52A8] focus:ring-[#1E52A8]"
                  />
                  <span className="space-y-0.5">
                    {previewLpjDiff > 0 ? (
                      <>
                        <span className="block font-semibold text-gray-800">
                          Kembalikan sisa {formatRupiah(previewLpjDiff)} ke{' '}
                          {editingLpj.source_wallet === 'crowdfunding'
                            ? 'Dompet Crowdfunding'
                            : 'Dompet Reguler'}
                        </span>
                        <span className="block text-[11px] text-gray-500">
                          Realisasi dana keluar disesuaikan ke angka LPJ, sisa dana otomatis menambah
                          saldo dompet asal, dan status menjadi Balance.
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="block font-semibold text-gray-800">
                          Tarik reimburse {formatRupiah(Math.abs(previewLpjDiff))} dari{' '}
                          {editingLpj.source_wallet === 'crowdfunding'
                            ? 'Dompet Crowdfunding'
                            : 'Dompet Reguler'}
                        </span>
                        <span className="block text-[11px] text-gray-500">
                          Realisasi dana keluar penyaluran otomatis diperbarui ke angka LPJ, selisih
                          ditarik dari saldo dompet terkait, dan status menjadi Balance.
                        </span>
                      </>
                    )}
                  </span>
                </label>
              )}

              <div className="rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs flex items-center justify-between gap-2">
                <span className="text-gray-600">
                  {settleWithWallet && previewLpjDiff > 0 && previewLpjAmount > 0
                    ? 'Kembali ke Dompet:'
                    : settleWithWallet && previewLpjDiff < 0 && previewLpjAmount > 0
                      ? 'Tarik dari Dompet:'
                      : previewLpjDiff < 0
                        ? 'Kekurangan (Reimburse):'
                        : 'Piutang / Selisih:'}
                </span>
                <span
                  className={`font-bold ${
                    previewLpjDiff === 0 || (settleWithWallet && previewLpjAmount > 0)
                      ? 'text-emerald-600'
                      : previewLpjDiff < 0
                        ? 'text-red-600'
                        : 'text-amber-600'
                  }`}
                >
                  {settleWithWallet && previewLpjDiff > 0 && previewLpjAmount > 0
                    ? `+${formatRupiah(previewLpjDiff)} (Balance)`
                    : settleWithWallet && previewLpjDiff < 0 && previewLpjAmount > 0
                      ? `-${formatRupiah(Math.abs(previewLpjDiff))} (Balance)`
                      : previewLpjDiff < 0
                        ? `${formatRupiah(Math.abs(previewLpjDiff))} (Perlu Reimburse)`
                        : `${formatRupiah(previewLpjDiff)} (${
                            previewLpjDiff === 0 ? 'Balance' : 'Belum Balance'
                          })`}
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingLpj(null)}
                  className="px-4 py-2 border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 rounded-lg text-xs font-medium"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingLpj}
                  className="px-4 py-2 bg-[#1E52A8] hover:bg-[#174188] text-white rounded-lg text-xs font-semibold disabled:opacity-60"
                >
                  {isSavingLpj ? 'Menyimpan...' : 'Simpan LPJ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
