// app/admin/verifikasi-pembayaran/page.tsx
'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { getActiveAdminProfile, type AdminProfile } from '@/lib/admin-auth';
import { useAdminData } from '@/context/AdminDataContext';

type PaymentStatus = 'menunggu' | 'berhasil' | 'gagal' | 'kedaluwarsa';

interface PaymentVerificationRow {
  id: string;
  donasi_id: string;
  no_pesanan: string;
  nominal: number;
  kode_unik: number;
  periode_minggu: string | null;
  status: PaymentStatus;
  metode_bayar: string;
  kedaluwarsa_pada: string | null;
  dibayar_pada: string | null;
  dibuat_pada: string;
  diverifikasi_oleh: string | null;
  catatan_verifikasi: string | null;
  ref_mutasi: string | null;
  kode_donasi: string;
  nama_donatur: string;
  anonim: boolean;
  kampanye_judul: string;
  verifikator_nama: string | null;
}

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

function formatWibDateTime(value?: string | null) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return (
    new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date) + ' WIB'
  );
}

function formatRupiah(amount: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function renderHighlightedNominal(nominal: number, metodeBayar: string, kodeUnik: number) {
  const formatted = nominal.toLocaleString('id-ID');
  const shouldHighlight = metodeBayar === 'qris_statis' || kodeUnik > 0;

  if (!shouldHighlight || formatted.length <= 3) {
    return <span className="font-semibold text-gray-900">Rp {formatted}</span>;
  }

  const prefix = formatted.slice(0, -3);
  const lastThree = formatted.slice(-3);

  return (
    <span className="font-mono font-semibold text-gray-900 whitespace-nowrap">
      Rp {prefix}
      <span className="rounded bg-blue-100 px-1 py-0.5 font-extrabold text-[#1E52A8]">
        {lastThree}
      </span>
    </span>
  );
}

function getStatusBadge(status: PaymentStatus) {
  switch (status) {
    case 'menunggu':
      return { label: 'Menunggu', cls: 'bg-amber-50 text-amber-700' };
    case 'berhasil':
      return { label: 'Berhasil', cls: 'bg-emerald-50 text-emerald-700' };
    case 'gagal':
      return { label: 'Gagal / Ditolak', cls: 'bg-red-50 text-red-700' };
    case 'kedaluwarsa':
      return { label: 'Kedaluwarsa', cls: 'bg-gray-100 text-gray-600' };
  }
}

function csvEscape(value: string | number | null | undefined) {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function VerifikasiPembayaranPage() {
  const { globalSearch } = useAdminData();
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);
  const [payments, setPayments] = useState<PaymentVerificationRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successToast, setSuccessToast] = useState('');

  // Tabs & local search
  const [activeTab, setActiveTab] = useState<PaymentStatus>('menunggu');
  const [localSearch, setLocalSearch] = useState('');

  // Rekonsiliasi filters
  const now = new Date();
  const [rekonMonth, setRekonMonth] = useState<number>(now.getMonth());
  const [rekonYear, setRekonYear] = useState<number>(now.getFullYear());

  // Modal Terima / Verifikasi Lunas
  const [approveTarget, setApproveTarget] = useState<PaymentVerificationRow | null>(null);
  const [refMutasi, setRefMutasi] = useState('');
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);
  const [modalError, setModalError] = useState('');

  // Modal Tolak
  const [rejectTarget, setRejectTarget] = useState<PaymentVerificationRow | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const canVerify =
    adminProfile?.peran === 'super_admin' || adminProfile?.peran === 'keuangan';

  const loadData = useCallback(async () => {
    const supabase = createClient();
    setIsLoading(true);
    setErrorMsg('');

    try {
      const [profile, payRes, donasiRes, kampanyeRes, adminRes] = await Promise.all([
        getActiveAdminProfile(),
        supabase
          .from('pembayaran')
          .select(
            'id, donasi_id, no_pesanan, nominal, kode_unik, periode_minggu, status, metode_bayar, kedaluwarsa_pada, dibayar_pada, dibuat_pada, diverifikasi_oleh, catatan_verifikasi, ref_mutasi'
          )
          .order('dibuat_pada', { ascending: false }),
        supabase
          .from('donasi')
          .select('id, kode_donasi, kampanye_id, nama_donatur, anonim'),
        supabase.from('kampanye').select('id, judul'),
        supabase.from('admin').select('id, nama_lengkap'),
      ]);

      setAdminProfile(profile);

      if (payRes.error) throw new Error(payRes.error.message);

      const kampanyeMap = new Map<string, string>();
      (kampanyeRes.data || []).forEach((k) => kampanyeMap.set(k.id, k.judul));

      const donasiMap = new Map<
        string,
        { kode_donasi: string; kampanye_id: string; nama_donatur: string; anonim: boolean }
      >();
      (donasiRes.data || []).forEach((d) =>
        donasiMap.set(d.id, {
          kode_donasi: d.kode_donasi,
          kampanye_id: d.kampanye_id,
          nama_donatur: d.nama_donatur,
          anonim: Boolean(d.anonim),
        })
      );

      const adminMap = new Map<string, string>();
      (adminRes.data || []).forEach((a) => adminMap.set(a.id, a.nama_lengkap));

      const rows: PaymentVerificationRow[] = (payRes.data || []).map((row) => {
        const donasi = donasiMap.get(row.donasi_id);
        return {
          id: row.id,
          donasi_id: row.donasi_id,
          no_pesanan: row.no_pesanan,
          nominal: Number(row.nominal),
          kode_unik: Number(row.kode_unik ?? 0),
          periode_minggu: row.periode_minggu || null,
          status: row.status as PaymentStatus,
          metode_bayar: row.metode_bayar,
          kedaluwarsa_pada: row.kedaluwarsa_pada || null,
          dibayar_pada: row.dibayar_pada || null,
          dibuat_pada: row.dibuat_pada,
          diverifikasi_oleh: row.diverifikasi_oleh || null,
          catatan_verifikasi: row.catatan_verifikasi || null,
          ref_mutasi: row.ref_mutasi || null,
          kode_donasi: donasi?.kode_donasi || '-',
          nama_donatur: donasi?.nama_donatur?.trim() || 'Hamba Allah',
          anonim: donasi?.anonim ?? false,
          kampanye_judul: donasi ? kampanyeMap.get(donasi.kampanye_id) || '-' : '-',
          verifikator_nama: row.diverifikasi_oleh
            ? adminMap.get(row.diverifikasi_oleh) || row.diverifikasi_oleh.slice(0, 8)
            : null,
        };
      });

      setPayments(rows);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat antrean verifikasi pembayaran.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const showToast = (msg: string) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(''), 5000);
  };

  const handleApproveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveTarget) return;
    setModalError('');

    if (!confirmChecked) {
      setModalError('Centang kotak konfirmasi dana masuk terlebih dahulu.');
      return;
    }

    setIsSubmittingAction(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc('verifikasi_pembayaran_manual', {
        p_no_pesanan: approveTarget.no_pesanan,
        p_keputusan: 'berhasil',
        p_catatan: null,
        p_ref_mutasi: refMutasi.trim() || null,
      });

      if (error) throw new Error(error.message);

      const res = Array.isArray(data) ? data[0] : data;
      const urutInfo = res?.no_urut ? ` (Hash Chain #${res.no_urut})` : '';
      showToast(
        `Pembayaran ${approveTarget.kode_donasi} sebesar ${formatRupiah(
          approveTarget.nominal
        )} berhasil diverifikasi lunas${urutInfo}.`
      );
      setApproveTarget(null);
      setRefMutasi('');
      setConfirmChecked(false);
      await loadData();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Gagal memverifikasi pembayaran.');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setModalError('');

    if (rejectReason.trim().length < 5) {
      setModalError('Alasan penolakan wajib diisi minimal 5 karakter.');
      return;
    }

    setIsSubmittingAction(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc('verifikasi_pembayaran_manual', {
        p_no_pesanan: rejectTarget.no_pesanan,
        p_keputusan: 'gagal',
        p_catatan: rejectReason.trim(),
        p_ref_mutasi: null,
      });

      if (error) throw new Error(error.message);

      showToast(`Pembayaran ${rejectTarget.kode_donasi} telah ditolak dan tercatat di log audit.`);
      setRejectTarget(null);
      setRejectReason('');
      await loadData();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Gagal menolak pembayaran.');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  // Counts per status
  const statusCounts = useMemo(() => {
    const counts: Record<PaymentStatus, number> = {
      menunggu: 0,
      berhasil: 0,
      gagal: 0,
      kedaluwarsa: 0,
    };
    payments.forEach((p) => {
      if (counts[p.status] !== undefined) counts[p.status] += 1;
    });
    return counts;
  }, [payments]);

  const totalPendingAmount = useMemo(
    () => payments.filter((p) => p.status === 'menunggu').reduce((s, p) => s + p.nominal, 0),
    [payments]
  );

  const totalVerifiedAmount = useMemo(
    () => payments.filter((p) => p.status === 'berhasil').reduce((s, p) => s + p.nominal, 0),
    [payments]
  );

  // Filtered table rows
  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();
  const numericSearch = effectiveSearch.replace(/\D/g, '');

  const filteredPayments = useMemo(() => {
    return payments.filter((item) => {
      if (item.status !== activeTab) return false;
      if (!effectiveSearch) return true;

      const nominalStr = String(item.nominal);
      const kodeUnikPadded = String(item.kode_unik).padStart(3, '0');
      const matchNominal =
        numericSearch.length > 0 &&
        (nominalStr.includes(numericSearch) ||
          nominalStr.endsWith(numericSearch) ||
          kodeUnikPadded.includes(numericSearch));

      return (
        matchNominal ||
        item.kode_donasi.toLowerCase().includes(effectiveSearch) ||
        item.no_pesanan.toLowerCase().includes(effectiveSearch) ||
        item.nama_donatur.toLowerCase().includes(effectiveSearch) ||
        item.kampanye_judul.toLowerCase().includes(effectiveSearch) ||
        (item.ref_mutasi && item.ref_mutasi.toLowerCase().includes(effectiveSearch))
      );
    });
  }, [payments, activeTab, effectiveSearch, numericSearch]);

  // Monthly reconciliation (status = 'berhasil' & metode_bayar = 'qris_statis')
  const availableRekonYears = useMemo(() => {
    const years = new Set<number>([now.getFullYear()]);
    payments.forEach((p) => {
      const refDate = p.dibayar_pada || p.dibuat_pada;
      const d = new Date(refDate);
      if (!Number.isNaN(d.getTime())) years.add(d.getFullYear());
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [payments, now]);

  const rekonRows = useMemo(() => {
    return payments.filter((p) => {
      if (p.status !== 'berhasil' || p.metode_bayar !== 'qris_statis') return false;
      const dateStr = p.dibayar_pada || p.dibuat_pada;
      const d = new Date(dateStr);
      if (Number.isNaN(d.getTime())) return false;
      return d.getFullYear() === rekonYear && d.getMonth() === rekonMonth;
    });
  }, [payments, rekonMonth, rekonYear]);

  const rekonTotalNominal = useMemo(
    () => rekonRows.reduce((s, r) => s + r.nominal, 0),
    [rekonRows]
  );

  const handleExportCsv = () => {
    const headers = [
      'dibayar_pada',
      'kode_donasi',
      'no_pesanan',
      'nominal',
      'kode_unik',
      'ref_mutasi',
      'diverifikasi_oleh',
    ];
    const lines = [
      headers.join(','),
      ...rekonRows.map((row) =>
        [
          csvEscape(row.dibayar_pada || ''),
          csvEscape(row.kode_donasi),
          csvEscape(row.no_pesanan),
          csvEscape(row.nominal),
          csvEscape(row.kode_unik),
          csvEscape(row.ref_mutasi || ''),
          csvEscape(row.verifikator_nama || row.diverifikasi_oleh || ''),
        ].join(',')
      ),
    ];

    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const monthStr = String(rekonMonth + 1).padStart(2, '0');
    link.href = url;
    link.download = `rekonsiliasi-qris-statis-${rekonYear}-${monthStr}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E52A8]">
            QRIS Statis &amp; Kode Unik Mingguan
          </span>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Verifikasi Pembayaran</h1>
          <p className="text-xs text-gray-500">
            Cocokkan 3 digit kode unik pada mutasi rekening BRI, lalu verifikasi lunas atau tolak
            melalui RPC terproteksi.
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={isLoading}
          className="w-full sm:w-auto px-4 py-2 bg-[#1E52A8] hover:bg-[#174188] text-white font-semibold rounded-lg text-xs transition-colors disabled:opacity-60"
        >
          {isLoading ? 'Memuat...' : 'Muat Ulang Antrean'}
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      {successToast && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          ✓ {successToast}
        </div>
      )}

      {/* 4 Kartu Statistik */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-white font-semibold">Menunggu Verifikasi</span>
            <div className="px-2 py-1 bg-white/15 text-white rounded-md text-xs font-bold">⏳</div>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xl font-bold text-gray-900">{statusCounts.menunggu} Transaksi</p>
            <p className="text-[11px] text-gray-500 mt-2">Total {formatRupiah(totalPendingAmount)}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-white font-semibold">Terverifikasi Lunas</span>
            <div className="px-2 py-1 bg-white/15 text-white rounded-md text-xs font-bold">✓</div>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xl font-bold text-gray-900">{formatRupiah(totalVerifiedAmount)}</p>
            <p className="text-[11px] text-gray-500 mt-2">{statusCounts.berhasil} transaksi berhasil</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-white font-semibold">Gagal / Ditolak</span>
            <div className="px-2 py-1 bg-white/15 text-white rounded-md text-xs font-bold">✕</div>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xl font-bold text-gray-900">{statusCounts.gagal} Transaksi</p>
            <p className="text-[11px] text-gray-500 mt-2">Tidak masuk ke saldo crowdfunding</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-white font-semibold">Kedaluwarsa (24 Jam)</span>
            <div className="px-2 py-1 bg-white/15 text-white rounded-md text-xs font-bold">🕒</div>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xl font-bold text-gray-900">{statusCounts.kedaluwarsa} Transaksi</p>
            <p className="text-[11px] text-gray-500 mt-2">Melewati batas pembayaran otomatis</p>
          </div>
        </div>
      </div>

      {/* Box 1: Antrean & Daftar Pembayaran */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
        <div className="bg-[#1E52A8] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white">Daftar Pembayaran Donasi</h2>
            <p className="text-xs text-blue-100">
              Nominal terkunci (anti-manipulasi) — verifikasi hanya melalui RPC resmi
            </p>
          </div>
          <span className="px-2.5 py-1 bg-white/15 text-white rounded-full text-xs font-medium">
            {filteredPayments.length} Data
          </span>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          {/* Tab Filter Status + Search Cepat Kode Unik */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { key: 'menunggu', label: 'Menunggu' },
                  { key: 'berhasil', label: 'Berhasil' },
                  { key: 'gagal', label: 'Gagal / Ditolak' },
                  { key: 'kedaluwarsa', label: 'Kedaluwarsa' },
                ] as { key: PaymentStatus; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    activeTab === tab.key
                      ? 'bg-[#1E52A8] text-white'
                      : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  {tab.label} ({statusCounts[tab.key]})
                </button>
              ))}
            </div>

            <div className="w-full lg:w-80">
              <input
                type="text"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="Cari kode unik (mis. 50001 / 001), DON-..., TRX-..."
                className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black focus:border-[#1E52A8] focus:outline-none focus:ring-2 focus:ring-[#1E52A8]/20"
              />
            </div>
          </div>

          {/* Tabel Pembayaran */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 text-[11px] font-semibold text-gray-500 uppercase border-y border-gray-100">
                  <th className="py-3 px-4">Kode Donasi &amp; No. Pesanan</th>
                  <th className="py-3 px-4">Nominal (Kode Unik)</th>
                  <th className="py-3 px-4">Kampanye &amp; Donatur</th>
                  <th className="py-3 px-4">Dibuat &amp; Kedaluwarsa</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Verifikator / Catatan</th>
                  {activeTab === 'menunggu' && canVerify && (
                    <th className="py-3 px-4 text-right">Aksi</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {filteredPayments.map((item) => {
                  const badge = getStatusBadge(item.status);
                  const canActOnRow =
                    canVerify && item.status === 'menunggu' && item.metode_bayar === 'qris_statis';

                  return (
                    <tr key={item.id} className="hover:bg-gray-50">
                      <td className="py-3.5 px-4 font-mono">
                        <div className="font-semibold text-gray-900">{item.kode_donasi}</div>
                        <div className="text-[11px] text-gray-500">{item.no_pesanan}</div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[10px]">
                          <span className="px-1.5 py-0.5 rounded bg-blue-50 text-[#1E52A8] font-semibold uppercase">
                            {item.metode_bayar === 'qris_statis' ? 'QRIS Statis' : item.metode_bayar}
                          </span>
                          {item.periode_minggu && (
                            <span className="text-gray-400">{item.periode_minggu}</span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        {renderHighlightedNominal(item.nominal, item.metode_bayar, item.kode_unik)}
                        {item.kode_unik > 0 && (
                          <div className="text-[10px] text-gray-500 mt-0.5">
                            Kode unik: +{String(item.kode_unik).padStart(3, '0')}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 max-w-[240px]">
                        <div
                          className="font-semibold text-gray-800 truncate"
                          title={item.kampanye_judul}
                        >
                          {item.kampanye_judul}
                        </div>
                        <div className="text-[11px] text-gray-500 mt-0.5">
                          {item.nama_donatur}
                          {item.anonim ? ' (Anonim)' : ''}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-gray-600">
                        <div>{formatWibDateTime(item.dibuat_pada)}</div>
                        <div className="text-[11px] text-gray-400 mt-0.5">
                          Batas: {formatWibDateTime(item.kedaluwarsa_pada)}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${badge.cls}`}
                        >
                          ● {badge.label}
                        </span>
                        {item.dibayar_pada && (
                          <div className="text-[10px] text-gray-400 mt-0.5">
                            Lunas: {formatWibDateTime(item.dibayar_pada)}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 max-w-[200px]">
                        {item.verifikator_nama ? (
                          <div className="font-medium text-gray-800">{item.verifikator_nama}</div>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                        {item.ref_mutasi && (
                          <div className="font-mono text-[10px] text-[#1E52A8] mt-0.5">
                            Ref: {item.ref_mutasi}
                          </div>
                        )}
                        {item.catatan_verifikasi && (
                          <div
                            className="text-[11px] text-red-600 mt-0.5 line-clamp-2"
                            title={item.catatan_verifikasi}
                          >
                            {item.catatan_verifikasi}
                          </div>
                        )}
                      </td>

                      {activeTab === 'menunggu' && canVerify && (
                        <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2">
                          {canActOnRow ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setModalError('');
                                  setRefMutasi('');
                                  setConfirmChecked(false);
                                  setApproveTarget(item);
                                }}
                                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-[11px] font-semibold transition-colors"
                              >
                                ✓ Terima
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setModalError('');
                                  setRejectReason('');
                                  setRejectTarget(item);
                                }}
                                className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-md text-[11px] font-semibold transition-colors"
                              >
                                ✕ Tolak
                              </button>
                            </>
                          ) : (
                            <span className="text-[11px] text-gray-400">Non QRIS Statis</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
                {!isLoading && filteredPayments.length === 0 && (
                  <tr>
                    <td
                      colSpan={activeTab === 'menunggu' && canVerify ? 7 : 6}
                      className="py-8 text-center text-gray-400"
                    >
                      Tidak ada pembayaran pada tab &ldquo;{getStatusBadge(activeTab).label}&rdquo;.
                    </td>
                  </tr>
                )}
                {isLoading && (
                  <tr>
                    <td
                      colSpan={activeTab === 'menunggu' && canVerify ? 7 : 6}
                      className="py-8 text-center text-gray-400"
                    >
                      Memuat antrean verifikasi pembayaran...
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Box 2: Rekonsiliasi Bulanan & Export CSV */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
        <div className="bg-[#1E52A8] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-white">
              Rekonsiliasi Bulanan QRIS Statis (Audit Rekening Koran BRI)
            </h2>
            <p className="text-xs text-blue-100">
              Total pembayaran QRIS Statis berstatus berhasil sesuai bulan &amp; tahun terpilih
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={rekonRows.length === 0}
            className="px-3.5 py-1.5 bg-white text-[#1E52A8] hover:bg-blue-50 font-semibold rounded-lg text-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            ⬇ Export CSV ({rekonRows.length})
          </button>
        </div>

        <div className="p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="block text-[11px] text-gray-500 mb-1">Bulan</label>
              <select
                value={rekonMonth}
                onChange={(e) => setRekonMonth(Number(e.target.value))}
                className="px-3 py-2 border border-gray-400 rounded-lg text-xs text-black bg-white focus:border-[#1E52A8] focus:outline-none"
              >
                {monthNames.map((m, idx) => (
                  <option key={m} value={idx}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-gray-500 mb-1">Tahun</label>
              <select
                value={rekonYear}
                onChange={(e) => setRekonYear(Number(e.target.value))}
                className="px-3 py-2 border border-gray-400 rounded-lg text-xs text-black bg-white focus:border-[#1E52A8] focus:outline-none"
              >
                {availableRekonYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 md:max-w-lg">
            <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3">
              <p className="text-[11px] text-gray-500 uppercase font-medium">
                Total Dana Terverifikasi ({monthNames[rekonMonth]} {rekonYear})
              </p>
              <p className="mt-1 text-lg font-bold text-emerald-700">
                {formatRupiah(rekonTotalNominal)}
              </p>
            </div>
            <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3">
              <p className="text-[11px] text-gray-500 uppercase font-medium">Jumlah Transaksi</p>
              <p className="mt-1 text-lg font-bold text-gray-900">{rekonRows.length} Transaksi</p>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL 1: TERIMA / VERIFIKASI LUNAS */}
      {approveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white shadow-[0_10px_26px_rgba(0,0,0,0.35)] overflow-hidden">
            <div className="bg-[#1E52A8] px-5 py-3.5 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Konfirmasi Verifikasi Lunas</h3>
              <button
                type="button"
                onClick={() => setApproveTarget(null)}
                className="text-blue-100 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleApproveSubmit} className="p-5 space-y-4">
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-3.5 text-xs space-y-1.5">
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500">Kode Donasi:</span>
                  <span className="font-mono font-semibold text-gray-900">
                    {approveTarget.kode_donasi}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500">No. Pesanan:</span>
                  <span className="font-mono text-gray-700">{approveTarget.no_pesanan}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500">Kampanye:</span>
                  <span className="font-medium text-gray-800 text-right">
                    {approveTarget.kampanye_judul}
                  </span>
                </div>
                <div className="flex justify-between gap-2 pt-1.5 border-t border-gray-200">
                  <span className="text-gray-600 font-semibold">Nominal Terkunci:</span>
                  <span className="text-sm">
                    {renderHighlightedNominal(
                      approveTarget.nominal,
                      approveTarget.metode_bayar,
                      approveTarget.kode_unik
                    )}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Referensi / Jam Mutasi Bank{' '}
                  <span className="text-gray-400 font-normal">(opsional)</span>
                </label>
                <input
                  type="text"
                  value={refMutasi}
                  onChange={(e) => setRefMutasi(e.target.value)}
                  placeholder="Contoh: MUTASI-1435 atau BRI-1912-001"
                  className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black focus:border-[#1E52A8] focus:outline-none focus:ring-2 focus:ring-[#1E52A8]/20"
                />
              </div>

              <label className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmChecked}
                  onChange={(e) => setConfirmChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-gray-400 text-emerald-600 focus:ring-emerald-600"
                />
                <span className="text-gray-800">
                  Saya sudah memastikan dana sebesar{' '}
                  <strong>{formatRupiah(approveTarget.nominal)}</strong> benar-benar masuk ke
                  rekening resmi YBM.
                </span>
              </label>

              {modalError && <p className="text-xs text-red-600">{modalError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setApproveTarget(null)}
                  className="px-4 py-2 border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 rounded-lg text-xs font-medium"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAction || !confirmChecked}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold disabled:opacity-50"
                >
                  {isSubmittingAction ? 'Memverifikasi...' : '✓ Verifikasi Lunas'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: TOLAK PEMBAYARAN */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white shadow-[0_10px_26px_rgba(0,0,0,0.35)] overflow-hidden">
            <div className="bg-[#1E52A8] px-5 py-3.5 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Tolak Pembayaran Donasi</h3>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="text-blue-100 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleRejectSubmit} className="p-5 space-y-4">
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-3.5 text-xs space-y-1">
                <p className="font-mono font-semibold text-gray-900">
                  {rejectTarget.kode_donasi} — {rejectTarget.no_pesanan}
                </p>
                <p className="text-gray-600">{rejectTarget.kampanye_judul}</p>
                <p className="font-semibold text-gray-900">
                  Nominal: {formatRupiah(rejectTarget.nominal)}
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Alasan Penolakan * (min. 5 karakter)
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={5}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Contoh: Dana tidak ditemukan di mutasi rekening hingga batas waktu."
                  className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black focus:border-[#1E52A8] focus:outline-none focus:ring-2 focus:ring-[#1E52A8]/20"
                />
              </div>

              {modalError && <p className="text-xs text-red-600">{modalError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="px-4 py-2 border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 rounded-lg text-xs font-medium"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAction}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold disabled:opacity-50"
                >
                  {isSubmittingAction ? 'Memproses...' : '✕ Tolak Pembayaran'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
