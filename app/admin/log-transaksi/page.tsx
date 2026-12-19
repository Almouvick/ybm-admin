// app/admin/log-transaksi/page.tsx
'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useAdminData } from '@/context/AdminDataContext';

interface LogTransaksiRow {
  id: string;
  no_urut: number;
  versi_hash: number;
  tipe_data: 'donasi' | 'pembayaran';
  data_id: string;
  aksi: string;
  teks_data: string;
  hash_sebelumnya: string;
  hash_sekarang: string;
  dicatat_pada: string;
}

interface EnrichedLogTransaksi extends LogTransaksiRow {
  nama_donatur: string;
  anonim: boolean;
  kode_ref: string;
  kampanye_judul: string;
  nominal: number;
  metode_bayar?: string;
}

interface CekHashRow {
  id: string;
  mulai_urut: number;
  akhir_urut: number;
  hash_acuan: string | null;
  hash_hitung: string | null;
  rusak_di_urut: number | null;
  status: 'AMAN' | 'TIDAK_COCOK';
  dicek_pada: string;
}

interface LogAdminRow {
  id: string;
  admin_id: string;
  admin_nama: string;
  aksi: string;
  tipe_data: string;
  data_id: string | null;
  dilakukan_pada: string;
}

function formatAdminAksiLabel(aksi: string) {
  if (aksi === 'pembayaran.verifikasi') return 'Verifikasi Donasi Lunas';
  if (aksi === 'pembayaran.tolak') return 'Tolak Pembayaran Donasi';
  return aksi;
}

function getAdminAksiBadgeClass(aksi: string) {
  if (aksi === 'pembayaran.verifikasi') return 'bg-emerald-50 text-emerald-700';
  if (aksi === 'pembayaran.tolak') return 'bg-red-50 text-red-700';
  return 'bg-blue-50 text-[#1E52A8]';
}

function formatWibDateTime(value?: string | null) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date) + ' WIB';
}

function formatRupiah(amount: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function shortHash(hash?: string | null) {
  if (!hash) return '-';
  if (hash.length <= 18) return hash;
  return `${hash.slice(0, 10)}…${hash.slice(-6)}`;
}

function formatAksiLabel(aksi: string) {
  switch (aksi) {
    case 'donasi_dibuat':
      return 'Donasi Dibuat';
    case 'pembayaran_dibuat':
      return 'Pembayaran Dibuat';
    case 'pembayaran_berhasil':
      return 'Pembayaran Berhasil';
    case 'pembayaran_gagal':
      return 'Pembayaran Gagal';
    case 'pembayaran_kedaluwarsa':
      return 'Pembayaran Kedaluwarsa';
    default:
      return aksi;
  }
}

function getAksiBadgeClass(aksi: string) {
  switch (aksi) {
    case 'pembayaran_berhasil':
      return 'bg-emerald-50 text-emerald-700';
    case 'pembayaran_dibuat':
      return 'bg-amber-50 text-amber-700';
    case 'donasi_dibuat':
      return 'bg-blue-50 text-[#1E52A8]';
    case 'pembayaran_gagal':
    case 'pembayaran_kedaluwarsa':
      return 'bg-red-50 text-red-700';
    default:
      return 'bg-gray-100 text-gray-700';
  }
}

function parseFallbackFromTeksData(row: LogTransaksiRow): { kode: string; nominal: number } {
  const parts = row.teks_data.split('|');
  if (row.tipe_data === 'donasi') {
    return {
      kode: parts[3] || '-',
      nominal: Number(parts[5]) || 0,
    };
  }
  return {
    kode: parts[4] || '-',
    nominal: Number(parts[5]) || 0,
  };
}

export default function LogTransaksiPage() {
  const { globalSearch, setGlobalSearch } = useAdminData();
  const [logs, setLogs] = useState<EnrichedLogTransaksi[]>([]);
  const [hashChecks, setHashChecks] = useState<CekHashRow[]>([]);
  const [adminLogs, setAdminLogs] = useState<LogAdminRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [filterTipe, setFilterTipe] = useState('Semua');
  const [filterAksi, setFilterAksi] = useState('Semua');
  const [copiedHash, setCopiedHash] = useState<string | null>(null);
  const [showAllHashChecks, setShowAllHashChecks] = useState(false);
  const [showAllAdminLogs, setShowAllAdminLogs] = useState(false);

  const loadData = useCallback(async () => {
    const supabase = createClient();
    setIsLoading(true);
    setErrorMsg('');

    try {
      const [logRes, cekHashRes, donasiRes, pembayaranRes, kampanyeRes, logAdminRes, adminRes] =
        await Promise.all([
          supabase
            .from('log_transaksi')
            .select(
              'id, no_urut, versi_hash, tipe_data, data_id, aksi, teks_data, hash_sebelumnya, hash_sekarang, dicatat_pada'
            )
            .order('no_urut', { ascending: false }),
          supabase
            .from('cek_hash')
            .select(
              'id, mulai_urut, akhir_urut, hash_acuan, hash_hitung, rusak_di_urut, status, dicek_pada'
            )
            .order('dicek_pada', { ascending: false }),
          supabase
            .from('donasi')
            .select('id, kode_donasi, kampanye_id, nama_donatur, nominal, anonim'),
          supabase
            .from('pembayaran')
            .select('id, donasi_id, no_pesanan, nominal, metode_bayar'),
          supabase.from('kampanye').select('id, judul'),
          supabase
            .from('log_admin')
            .select('id, admin_id, aksi, tipe_data, data_id, dilakukan_pada')
            .order('dilakukan_pada', { ascending: false }),
          supabase.from('admin').select('id, nama_lengkap'),
        ]);

      if (logRes.error) throw new Error(logRes.error.message);
      if (cekHashRes.error) throw new Error(cekHashRes.error.message);

      const adminNameMap = new Map<string, string>();
      (adminRes.data || []).forEach((a) => adminNameMap.set(a.id, a.nama_lengkap));

      setAdminLogs(
        (logAdminRes.data || []).map((row) => ({
          ...row,
          admin_nama: adminNameMap.get(row.admin_id) || row.admin_id.slice(0, 8),
        }))
      );

      const kampanyeMap = new Map<string, string>();
      (kampanyeRes.data || []).forEach((k) => kampanyeMap.set(k.id, k.judul));

      const donasiMap = new Map<
        string,
        { kode_donasi: string; kampanye_id: string; nama_donatur: string; nominal: number; anonim: boolean }
      >();
      (donasiRes.data || []).forEach((d) =>
        donasiMap.set(d.id, {
          kode_donasi: d.kode_donasi,
          kampanye_id: d.kampanye_id,
          nama_donatur: d.nama_donatur,
          nominal: Number(d.nominal),
          anonim: Boolean(d.anonim),
        })
      );

      const pembayaranMap = new Map<
        string,
        { donasi_id: string; no_pesanan: string; nominal: number; metode_bayar: string }
      >();
      (pembayaranRes.data || []).forEach((p) =>
        pembayaranMap.set(p.id, {
          donasi_id: p.donasi_id,
          no_pesanan: p.no_pesanan,
          nominal: Number(p.nominal),
          metode_bayar: p.metode_bayar,
        })
      );

      const enriched: EnrichedLogTransaksi[] = ((logRes.data || []) as LogTransaksiRow[]).map((row) => {
        const fallback = parseFallbackFromTeksData(row);
        if (row.tipe_data === 'donasi') {
          const donasi = donasiMap.get(row.data_id);
          return {
            ...row,
            nama_donatur: donasi?.nama_donatur?.trim() || 'Hamba Allah',
            anonim: donasi?.anonim ?? false,
            kode_ref: donasi?.kode_donasi || fallback.kode,
            kampanye_judul: donasi ? kampanyeMap.get(donasi.kampanye_id) || '-' : '-',
            nominal: donasi?.nominal ?? fallback.nominal,
          };
        }

        const pembayaran = pembayaranMap.get(row.data_id);
        const donasi = pembayaran ? donasiMap.get(pembayaran.donasi_id) : undefined;
        return {
          ...row,
          nama_donatur: donasi?.nama_donatur?.trim() || 'Hamba Allah',
          anonim: donasi?.anonim ?? false,
          kode_ref: pembayaran?.no_pesanan || fallback.kode,
          kampanye_judul: donasi ? kampanyeMap.get(donasi.kampanye_id) || '-' : '-',
          nominal: pembayaran?.nominal ?? donasi?.nominal ?? fallback.nominal,
          metode_bayar: pembayaran?.metode_bayar,
        };
      });

      setLogs(enriched);
      setHashChecks((cekHashRes.data || []) as CekHashRow[]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat data log transaksi.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCopyHash = async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedHash(hash);
      setTimeout(() => setCopiedHash(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const searchQuery = globalSearch.trim().toLowerCase();
  const filteredLogs = logs.filter((item) => {
    const matchTipe = filterTipe === 'Semua' || item.tipe_data === filterTipe;
    const matchAksi = filterAksi === 'Semua' || item.aksi === filterAksi;
    const matchSearch =
      !searchQuery ||
      item.nama_donatur.toLowerCase().includes(searchQuery) ||
      item.kode_ref.toLowerCase().includes(searchQuery) ||
      item.kampanye_judul.toLowerCase().includes(searchQuery) ||
      item.hash_sekarang.toLowerCase().includes(searchQuery) ||
      String(item.nominal).includes(searchQuery.replace(/\D/g, '') || '__none__') ||
      String(item.no_urut).includes(searchQuery);
    return matchTipe && matchAksi && matchSearch;
  });

  const paidLogs = logs.filter((l) => l.aksi === 'pembayaran_berhasil');
  const totalNominalBerhasil = paidLogs.reduce((sum, item) => sum + item.nominal, 0);
  const latestCheck = hashChecks[0] || null;
  const latestUrut = logs[0]?.no_urut ?? 0;
  const visibleHashChecks = showAllHashChecks ? hashChecks : hashChecks.slice(0, 5);
  const visibleAdminLogs = showAllAdminLogs ? adminLogs : adminLogs.slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E52A8]">
            Audit & Integritas Data
          </span>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Log Transaksi</h1>
          <p className="text-xs text-gray-500">
            Catatan transaksi donasi & pembayaran beserta verifikasi integritas rantai hash SHA-256.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            disabled={isLoading}
            className="px-4 py-2 bg-[#1E52A8] hover:bg-[#174188] text-white font-semibold rounded-lg text-xs transition-colors disabled:opacity-60"
          >
            {isLoading ? 'Memuat...' : 'Muat Ulang'}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      {/* 4 Kartu Statistik */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-white font-semibold">Total Log Tercatat</span>
            <div className="px-2 py-1 bg-white/15 text-white rounded-md text-xs font-bold">#</div>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xl font-bold text-gray-900">{logs.length} Baris</p>
            <p className="text-[11px] text-gray-500 mt-2">Urutan terbaru: #{latestUrut}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-white font-semibold">Pembayaran Berhasil</span>
            <div className="px-2 py-1 bg-white/15 text-white rounded-md text-xs font-bold">Rp</div>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xl font-bold text-gray-900">{formatRupiah(totalNominalBerhasil)}</p>
            <p className="text-[11px] text-gray-500 mt-2">{paidLogs.length} transaksi selesai</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-white font-semibold">Status Cek Hash Terakhir</span>
            <div className="px-2 py-1 bg-white/15 text-white rounded-md text-xs font-bold">🛡</div>
          </div>
          <div className="p-4 sm:p-5">
            <p
              className={`text-xl font-bold ${
                latestCheck?.status === 'AMAN'
                  ? 'text-emerald-600'
                  : latestCheck?.status === 'TIDAK_COCOK'
                    ? 'text-red-600'
                    : 'text-gray-700'
              }`}
            >
              {latestCheck?.status ?? 'Belum Dicek'}
            </p>
            <p className="text-[11px] text-gray-500 mt-2">
              {latestCheck ? formatWibDateTime(latestCheck.dicek_pada) : 'Belum ada riwayat cek'}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-white font-semibold">Riwayat Cek Hash</span>
            <div className="px-2 py-1 bg-white/15 text-white rounded-md text-xs font-bold">✓</div>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xl font-bold text-gray-900">{hashChecks.length} Kali</p>
            <p className="text-[11px] text-gray-500 mt-2">
              {latestCheck
                ? `Rentang terakhir: #${latestCheck.mulai_urut} – #${latestCheck.akhir_urut}`
                : 'Cron otomatis harian'}
            </p>
          </div>
        </div>
      </div>

      {/* Box 1: Hasil Cek Hashing (cek_hash) */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
        <div className="bg-[#1E52A8] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white">Hasil Cek Hashing</h2>
            <p className="text-xs text-blue-100">
              Riwayat pemeriksaan integritas rantai hash transaksi harian & manual
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-1 bg-white/15 text-white rounded-full text-xs font-medium">
              {hashChecks.length} Riwayat
            </span>
            {hashChecks.length > 5 && (
              <button
                type="button"
                onClick={() => setShowAllHashChecks((prev) => !prev)}
                className="text-xs font-semibold text-blue-100 hover:text-white hover:underline transition-colors"
              >
                {showAllHashChecks ? 'Lihat Lebih Sedikit' : 'Lihat Semua →'}
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 text-[11px] font-semibold text-gray-500 uppercase border-b border-gray-100">
                <th className="py-3 px-4">No</th>
                <th className="py-3 px-4">Waktu Cek (WIB)</th>
                <th className="py-3 px-4">Rentang Urut</th>
                <th className="py-3 px-4">Hash Acuan</th>
                <th className="py-3 px-4">Hash Hitung</th>
                <th className="py-3 px-4">Rusak di Urut</th>
                <th className="py-3 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {visibleHashChecks.map((item, idx) => (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="py-3 px-4 text-gray-500">{idx + 1}</td>
                  <td className="py-3 px-4 text-gray-700 font-medium">
                    {formatWibDateTime(item.dicek_pada)}
                  </td>
                  <td className="py-3 px-4 font-mono text-gray-700">
                    #{item.mulai_urut} – #{item.akhir_urut}
                  </td>
                  <td className="py-3 px-4 font-mono text-gray-600" title={item.hash_acuan || '-'}>
                    {shortHash(item.hash_acuan)}
                  </td>
                  <td className="py-3 px-4 font-mono text-gray-600" title={item.hash_hitung || '-'}>
                    {shortHash(item.hash_hitung)}
                  </td>
                  <td className="py-3 px-4 text-gray-600">
                    {item.rusak_di_urut !== null ? `#${item.rusak_di_urut}` : '-'}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        item.status === 'AMAN'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-red-50 text-red-700'
                      }`}
                    >
                      ● {item.status}
                    </span>
                  </td>
                </tr>
              ))}
              {!isLoading && hashChecks.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-gray-400">
                    Belum ada riwayat hasil cek hash.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Box 2: Daftar Log Transaksi (log_transaksi) */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
        <div className="bg-[#1E52A8] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white">Daftar Log Transaksi</h2>
            <p className="text-xs text-blue-100">
              Jejak audit immutable untuk setiap donasi dan status pembayaran
            </p>
          </div>
          <span className="px-2.5 py-1 bg-white/15 text-white rounded-full text-xs font-medium">
            {filteredLogs.length} Log
          </span>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          {/* Filter */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Tipe Data</label>
              <select
                value={filterTipe}
                onChange={(e) => setFilterTipe(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs text-black bg-white"
              >
                <option value="Semua">Semua tipe</option>
                <option value="donasi">Donasi</option>
                <option value="pembayaran">Pembayaran</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-gray-500 mb-1">Aksi</label>
              <select
                value={filterAksi}
                onChange={(e) => setFilterAksi(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs text-black bg-white"
              >
                <option value="Semua">Semua aksi</option>
                <option value="donasi_dibuat">Donasi Dibuat</option>
                <option value="pembayaran_dibuat">Pembayaran Dibuat</option>
                <option value="pembayaran_berhasil">Pembayaran Berhasil</option>
                <option value="pembayaran_gagal">Pembayaran Gagal</option>
                <option value="pembayaran_kedaluwarsa">Pembayaran Kedaluwarsa</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-gray-500 mb-1">Pencarian</label>
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Cari nama, kode, kampanye, atau hash..."
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs text-black"
              />
            </div>
          </div>

          {/* Tabel Log Transaksi */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 text-[11px] font-semibold text-gray-500 uppercase border-y border-gray-100">
                  <th className="py-3 px-4">Urut</th>
                  <th className="py-3 px-4">Tanggal (WIB)</th>
                  <th className="py-3 px-4">Nama Donatur</th>
                  <th className="py-3 px-4">Kode / Ref</th>
                  <th className="py-3 px-4">Kampanye</th>
                  <th className="py-3 px-4">Nominal</th>
                  <th className="py-3 px-4">Aksi</th>
                  <th className="py-3 px-4">Hash Sekarang</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {filteredLogs.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="py-3.5 px-4 font-mono font-semibold text-gray-700">
                      #{item.no_urut}
                    </td>
                    <td className="py-3.5 px-4 text-gray-600 whitespace-nowrap">
                      {formatWibDateTime(item.dicatat_pada)}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-gray-800">{item.nama_donatur}</div>
                      {item.anonim && (
                        <span className="inline-block mt-0.5 text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-500">
                          Anonim (Hamba Allah)
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-gray-700">
                      <div>{item.kode_ref}</div>
                      {item.metode_bayar && (
                        <div className="text-[10px] uppercase text-gray-400">{item.metode_bayar}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-gray-600 max-w-[220px] truncate" title={item.kampanye_judul}>
                      {item.kampanye_judul}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-gray-900 whitespace-nowrap">
                      {formatRupiah(item.nominal)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium ${getAksiBadgeClass(
                          item.aksi
                        )}`}
                      >
                        {formatAksiLabel(item.aksi)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-gray-600 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleCopyHash(item.hash_sekarang)}
                        title={`Klik untuk salin hash lengkap: ${item.hash_sekarang}`}
                        className="hover:text-[#1E52A8] transition-colors"
                      >
                        {copiedHash === item.hash_sekarang
                          ? '✓ Disalin'
                          : shortHash(item.hash_sekarang)}
                      </button>
                    </td>
                  </tr>
                ))}
                {!isLoading && filteredLogs.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-gray-400">
                      Tidak ada log transaksi yang sesuai filter.
                    </td>
                  </tr>
                )}
                {isLoading && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-gray-400">
                      Memuat data log transaksi...
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Box 3: Log Aktivitas Admin (log_admin) */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
        <div className="bg-[#1E52A8] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white">Log Aktivitas Admin (log_admin)</h2>
            <p className="text-xs text-blue-100">
              Jejak audit verifikasi &amp; penolakan pembayaran manual oleh admin
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-1 bg-white/15 text-white rounded-full text-xs font-medium">
              {adminLogs.length} Aktivitas
            </span>
            {adminLogs.length > 5 && (
              <button
                type="button"
                onClick={() => setShowAllAdminLogs((prev) => !prev)}
                className="text-xs font-semibold text-blue-100 hover:text-white hover:underline transition-colors"
              >
                {showAllAdminLogs ? 'Tampilkan 5 Terbaru' : 'Lihat Semua →'}
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 text-[11px] font-semibold text-gray-500 uppercase border-b border-gray-100">
                <th className="py-3 px-4">No</th>
                <th className="py-3 px-4">Waktu (WIB)</th>
                <th className="py-3 px-4">Admin</th>
                <th className="py-3 px-4">Aksi</th>
                <th className="py-3 px-4">Tipe Data</th>
                <th className="py-3 px-4">ID Data</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {visibleAdminLogs.map((item, idx) => (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="py-3 px-4 text-gray-500">{idx + 1}</td>
                  <td className="py-3 px-4 text-gray-600 whitespace-nowrap">
                    {formatWibDateTime(item.dilakukan_pada)}
                  </td>
                  <td className="py-3 px-4 font-semibold text-gray-800">{item.admin_nama}</td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium ${getAdminAksiBadgeClass(
                        item.aksi
                      )}`}
                    >
                      {formatAdminAksiLabel(item.aksi)}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-gray-600">{item.tipe_data}</td>
                  <td className="py-3 px-4 font-mono text-gray-500" title={item.data_id || '-'}>
                    {item.data_id ? `${item.data_id.slice(0, 8)}…` : '-'}
                  </td>
                </tr>
              ))}
              {!isLoading && adminLogs.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-gray-400">
                    Belum ada aktivitas verifikasi admin yang tercatat.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
