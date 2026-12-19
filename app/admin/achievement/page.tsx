// app/admin/achievement/page.tsx
'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { createClient } from '@/lib/supabase/client';
import { useAdminData } from '@/context/AdminDataContext';
import DeleteModal from '@/components/delete-modal';

type PenghargaanStatus = 'draf' | 'terbit';

interface PenghargaanRow {
  id: string;
  judul: string;
  pemberi: string;
  tahun: number;
  tanggal_diraih: string | null;
  deskripsi: string | null;
  foto_url: string | null;
  dokumen_pdf_url: string | null;
  status: PenghargaanStatus;
  urutan: number;
  dibuat_pada: string;
}

const shortMonthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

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

async function uploadToPortalMedia(folder: string, file: File): Promise<string> {
  const supabase = createClient();
  const ext = file.name.split('.').pop()?.toLowerCase() || 'bin';
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from('portal-media').upload(path, file, {
    upsert: false,
    contentType: file.type || undefined,
  });
  if (error) throw new Error(`Gagal mengunggah file: ${error.message}`);
  const { data } = supabase.storage.from('portal-media').getPublicUrl(path);
  return data.publicUrl;
}

export default function AchievementPage() {
  const { globalSearch } = useAdminData();

  const [penghargaanList, setPenghargaanList] = useState<PenghargaanRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Filter status
  const [filterStatusAward, setFilterStatusAward] = useState('Semua');

  // Delete modal
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Modal Tambah Achievement
  const [isAddAwardOpen, setIsAddAwardOpen] = useState(false);
  const [aJudul, setAJudul] = useState('');
  const [aPemberi, setAPemberi] = useState('');
  const [aTahun, setATahun] = useState(String(new Date().getFullYear()));
  const [aTanggalDiraih, setATanggalDiraih] = useState(() => new Date().toISOString().slice(0, 10));
  const [aDeskripsi, setADeskripsi] = useState('');
  const [aStatus, setAStatus] = useState<PenghargaanStatus>('terbit');
  const [aFotoFile, setAFotoFile] = useState<File | undefined>(undefined);
  const [aFotoPreview, setAFotoPreview] = useState('');
  const [aPdfFile, setAPdfFile] = useState<File | undefined>(undefined);
  const [aFormError, setAFormError] = useState('');
  const [isSavingAward, setIsSavingAward] = useState(false);
  const aFotoRef = useRef<HTMLInputElement>(null);
  const aPdfRef = useRef<HTMLInputElement>(null);

  const loadData = useCallback(async () => {
    const supabase = createClient();
    setIsLoading(true);
    setErrorMsg('');
    try {
      const { data, error } = await supabase
        .from('penghargaan')
        .select(
          'id, judul, pemberi, tahun, tanggal_diraih, deskripsi, foto_url, dokumen_pdf_url, status, urutan, dibuat_pada'
        )
        .order('tahun', { ascending: false })
        .order('dibuat_pada', { ascending: false });

      if (error) throw new Error(error.message);
      setPenghargaanList((data || []) as PenghargaanRow[]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat data Achievement.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetAwardForm = () => {
    setAJudul('');
    setAPemberi('');
    setATahun(String(new Date().getFullYear()));
    setATanggalDiraih(new Date().toISOString().slice(0, 10));
    setADeskripsi('');
    setAStatus('terbit');
    setAFotoFile(undefined);
    setAFotoPreview('');
    setAPdfFile(undefined);
    setAFormError('');
    if (aFotoRef.current) aFotoRef.current.value = '';
    if (aPdfRef.current) aPdfRef.current.value = '';
  };

  const handleImagePick = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setAFormError('');
    if (!file) {
      setAFotoFile(undefined);
      setAFotoPreview('');
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setAFormError('Format foto harus JPG, PNG, atau WebP.');
      event.target.value = '';
      return;
    }
    if (file.size > 2_000_000) {
      setAFormError('Ukuran foto maksimal 2 MB.');
      event.target.value = '';
      return;
    }
    setAFotoFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAFotoPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handlePdfPick = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setAFormError('');
    if (!file) {
      setAPdfFile(undefined);
      return;
    }
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setAFormError('File dokumen harus berformat PDF (.pdf).');
      event.target.value = '';
      return;
    }
    if (file.size > 5_000_000) {
      setAFormError('Ukuran file PDF maksimal 5 MB.');
      event.target.value = '';
      return;
    }
    setAPdfFile(file);
  };

  const handleSaveAward = async (e: React.FormEvent) => {
    e.preventDefault();
    setAFormError('');
    const parsedYear = Number(aTahun);
    if (!aJudul.trim() || !aPemberi.trim()) {
      setAFormError('Judul achievement dan instansi pemberi wajib diisi.');
      return;
    }
    if (!parsedYear || parsedYear < 2000 || parsedYear > 2100) {
      setAFormError('Tahun achievement tidak valid (2000–2100).');
      return;
    }
    if (!aTanggalDiraih) {
      setAFormError('Tanggal diraih wajib diisi.');
      return;
    }
    if (!aDeskripsi.trim()) {
      setAFormError('Deskripsi singkat wajib diisi.');
      return;
    }
    if (!aFotoFile) {
      setAFormError('Foto piala / sertifikat achievement wajib diunggah.');
      return;
    }
    if (!aPdfFile) {
      setAFormError('File sertifikat PDF wajib diunggah.');
      return;
    }

    setIsSavingAward(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Sesi admin tidak ditemukan.');

      const fotoUrl = await uploadToPortalMedia('penghargaan-foto', aFotoFile);
      const pdfUrl = await uploadToPortalMedia('penghargaan-pdf', aPdfFile);

      const { error } = await supabase.from('penghargaan').insert({
        judul: aJudul.trim(),
        pemberi: aPemberi.trim(),
        tahun: parsedYear,
        tanggal_diraih: aTanggalDiraih,
        deskripsi: aDeskripsi.trim(),
        foto_url: fotoUrl,
        dokumen_pdf_url: pdfUrl,
        status: aStatus,
        urutan: penghargaanList.length + 1,
        dibuat_oleh: user.id,
      });

      if (error) throw new Error(error.message);

      resetAwardForm();
      setIsAddAwardOpen(false);
      await loadData();
    } catch (err) {
      setAFormError(err instanceof Error ? err.message : 'Gagal menyimpan achievement.');
    } finally {
      setIsSavingAward(false);
    }
  };

  const handleToggleAwardStatus = async (item: PenghargaanRow) => {
    const supabase = createClient();
    const nextStatus: PenghargaanStatus = item.status === 'terbit' ? 'draf' : 'terbit';
    const { error } = await supabase
      .from('penghargaan')
      .update({ status: nextStatus })
      .eq('id', item.id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    await loadData();
  };

  const handleConfirmDelete = async () => {
    if (!deleteId) return;
    const supabase = createClient();
    const { error } = await supabase.from('penghargaan').delete().eq('id', deleteId);
    setDeleteId(null);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    await loadData();
  };

  const searchQuery = globalSearch.trim().toLowerCase();

  const filteredAwards = penghargaanList.filter((item) => {
    const matchStat = filterStatusAward === 'Semua' || item.status === filterStatusAward;
    const matchSearch =
      !searchQuery ||
      item.judul.toLowerCase().includes(searchQuery) ||
      item.pemberi.toLowerCase().includes(searchQuery) ||
      String(item.tahun).includes(searchQuery);
    return matchStat && matchSearch;
  });

  const publishedAwardCount = penghargaanList.filter((a) => a.status === 'terbit').length;
  const draftAwardCount = penghargaanList.filter((a) => a.status === 'draf').length;

  return (
    <div className="space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E52A8]">
            Prestasi Lembaga
          </span>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Achievement</h1>
          <p className="text-xs text-gray-500">
            Kelola daftar penghargaan, piala, dan sertifikat pencapaian YBM BRILiaN RO Bandung.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            resetAwardForm();
            setIsAddAwardOpen(true);
          }}
          className="w-full sm:w-auto px-4 py-2.5 bg-[#1E52A8] hover:bg-[#174188] text-white text-xs font-semibold rounded-lg transition-colors"
        >
          + Tambah Achievement
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      {/* 3 Kartu Ringkasan Achievement */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-white font-semibold">Total Achievement</span>
            <div className="px-2 py-1 bg-white/15 text-white rounded-md text-xs font-bold">🏆</div>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xl font-bold text-gray-900">{penghargaanList.length} Achievement</p>
            <p className="text-[11px] text-gray-500 mt-2">Total penghargaan tercatat di sistem</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-white font-semibold">Achievement Terbit</span>
            <div className="px-2 py-1 bg-white/15 text-white rounded-md text-xs font-bold">✓</div>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xl font-bold text-gray-900">{publishedAwardCount} Terbit</p>
            <p className="text-[11px] text-gray-500 mt-2">Tampil pada halaman publik</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-white font-semibold">Achievement Draf</span>
            <div className="px-2 py-1 bg-white/15 text-white rounded-md text-xs font-bold">📝</div>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xl font-bold text-gray-900">{draftAwardCount} Draf</p>
            <p className="text-[11px] text-gray-500 mt-2">Belum dipublikasikan</p>
          </div>
        </div>
      </div>

      {/* Daftar Achievement */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
        <div className="bg-[#1E52A8] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white">Daftar Achievement</h2>
            <p className="text-xs text-blue-100">
              Pencapaian, piala, dan sertifikat resmi YBM BRILiaN RO Bandung
            </p>
          </div>
          <span className="px-2.5 py-1 bg-white/15 text-white rounded-full text-xs font-medium">
            {filteredAwards.length} Achievement
          </span>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          <div className="max-w-xs">
            <label className="block text-xs text-gray-500 mb-1">Status</label>
            <select
              value={filterStatusAward}
              onChange={(e) => setFilterStatusAward(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs text-black bg-white"
            >
              <option value="Semua">Semua status</option>
              <option value="terbit">Terbit</option>
              <option value="draf">Draf</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[840px] text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 text-[11px] font-semibold text-gray-500 uppercase border-y border-gray-100">
                  <th className="py-3 px-4">No</th>
                  <th className="py-3 px-4">Foto</th>
                  <th className="py-3 px-4">Judul Achievement</th>
                  <th className="py-3 px-4">Pemberi</th>
                  <th className="py-3 px-4">Tanggal / Tahun</th>
                  <th className="py-3 px-4">Sertifikat PDF</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {filteredAwards.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="py-3.5 px-4 text-gray-500">{idx + 1}</td>
                    <td className="py-3.5 px-4">
                      {item.foto_url ? (
                        <Image
                          src={item.foto_url}
                          alt={item.judul}
                          width={64}
                          height={44}
                          unoptimized
                          className="h-11 w-16 rounded-md border border-gray-200 object-cover"
                        />
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 max-w-[260px]">
                      <div className="font-semibold text-gray-800 line-clamp-1">{item.judul}</div>
                      {item.deskripsi && (
                        <div className="text-[11px] text-gray-500 line-clamp-1">{item.deskripsi}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-gray-700 font-medium">{item.pemberi}</td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-semibold text-gray-800">{item.tahun}</div>
                      {item.tanggal_diraih && (
                        <div className="text-[11px] text-gray-500">
                          {formatDisplayDate(item.tanggal_diraih)}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {item.dokumen_pdf_url ? (
                        <a
                          href={item.dokumen_pdf_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 hover:underline font-semibold text-[11px]"
                        >
                          📄 Lihat PDF ↗
                        </a>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          item.status === 'terbit'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        ● {item.status === 'terbit' ? 'Terbit' : 'Draf'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-3">
                      <button
                        type="button"
                        onClick={() => handleToggleAwardStatus(item)}
                        className="text-[#1E52A8] hover:underline font-medium"
                      >
                        {item.status === 'terbit' ? 'Jadikan Draf' : 'Terbitkan'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteId(item.id)}
                        className="text-red-600 hover:underline font-medium"
                      >
                        🗑 Hapus
                      </button>
                    </td>
                  </tr>
                ))}
                {!isLoading && filteredAwards.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-gray-400">
                      Belum ada achievement. Klik &ldquo;+ Tambah Achievement&rdquo; untuk menambahkan.
                    </td>
                  </tr>
                )}
                {isLoading && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-gray-400">
                      Memuat data achievement...
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* MODAL: TAMBAH ACHIEVEMENT */}
      {isAddAwardOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-xl rounded-xl border border-gray-200 bg-white shadow-[0_10px_26px_rgba(0,0,0,0.35)] overflow-hidden my-auto">
            <div className="bg-[#1E52A8] px-5 py-3.5 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Tambah Achievement</h3>
                <p className="text-[11px] text-blue-100">
                  Unggah foto piala/sertifikat dan detail pencapaian lembaga
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddAwardOpen(false)}
                className="text-blue-100 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveAward} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Judul Achievement *
                </label>
                <input
                  type="text"
                  required
                  value={aJudul}
                  onChange={(e) => setAJudul(e.target.value)}
                  placeholder="Contoh: BAZNAS Award 2026 — Pengelolaan ZIS Terbaik"
                  className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black focus:border-[#1E52A8] focus:outline-none focus:ring-2 focus:ring-[#1E52A8]/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Instansi Pemberi *
                  </label>
                  <input
                    type="text"
                    required
                    value={aPemberi}
                    onChange={(e) => setAPemberi(e.target.value)}
                    placeholder="Contoh: YBM BRILiaN Pusat / BAZNAS RI"
                    className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black focus:border-[#1E52A8] focus:outline-none focus:ring-2 focus:ring-[#1E52A8]/20"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Tahun *</label>
                    <input
                      type="number"
                      min={2000}
                      max={2100}
                      required
                      value={aTahun}
                      onChange={(e) => setATahun(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-400 rounded-lg text-xs text-black focus:border-[#1E52A8] focus:outline-none focus:ring-2 focus:ring-[#1E52A8]/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Status *</label>
                    <select
                      required
                      value={aStatus}
                      onChange={(e) => setAStatus(e.target.value as PenghargaanStatus)}
                      className="w-full px-2.5 py-2 border border-gray-400 rounded-lg text-xs text-black bg-white focus:border-[#1E52A8] focus:outline-none focus:ring-2 focus:ring-[#1E52A8]/20"
                    >
                      <option value="terbit">Terbit</option>
                      <option value="draf">Draf</option>
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Tanggal Diraih *
                </label>
                <input
                  type="date"
                  required
                  value={aTanggalDiraih}
                  onChange={(e) => setATanggalDiraih(e.target.value)}
                  className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black focus:border-[#1E52A8] focus:outline-none focus:ring-2 focus:ring-[#1E52A8]/20"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Deskripsi Singkat *
                </label>
                <textarea
                  rows={3}
                  required
                  value={aDeskripsi}
                  onChange={(e) => setADeskripsi(e.target.value)}
                  placeholder="Ceritakan singkat pencapaian atau kategori penghargaan yang diraih..."
                  className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black focus:border-[#1E52A8] focus:outline-none focus:ring-2 focus:ring-[#1E52A8]/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Foto Piala / Sertifikat * (maks 2 MB)
                  </label>
                  <input
                    ref={aFotoRef}
                    type="file"
                    required
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImagePick}
                    className="w-full rounded-lg border border-gray-400 px-3 py-2 text-xs text-black file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[#1E52A8] focus:border-[#1E52A8] focus:outline-none"
                  />
                  {aFotoPreview && (
                    <div className="relative mt-2 aspect-video overflow-hidden rounded-lg border border-gray-300">
                      <Image
                        src={aFotoPreview}
                        alt="Pratinjau foto achievement"
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Sertifikat PDF * (maks 5 MB)
                  </label>
                  <input
                    ref={aPdfRef}
                    type="file"
                    required
                    accept="application/pdf,.pdf"
                    onChange={handlePdfPick}
                    className="w-full rounded-lg border border-gray-400 px-3 py-2 text-xs text-black file:mr-3 file:rounded-md file:border-0 file:bg-emerald-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-emerald-700 focus:border-[#1E52A8] focus:outline-none"
                  />
                  {aPdfFile && (
                    <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-800">
                      📄 <strong>{aPdfFile.name}</strong> ({(aPdfFile.size / 1024).toFixed(0)} KB)
                    </div>
                  )}
                </div>
              </div>

              {aFormError && <p className="text-xs text-red-600">{aFormError}</p>}

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsAddAwardOpen(false)}
                  className="w-full sm:w-auto px-4 py-2 border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 rounded-lg text-xs font-medium"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingAward}
                  className="w-full sm:w-auto px-5 py-2 bg-[#1E52A8] hover:bg-[#174188] text-white rounded-lg text-xs font-semibold disabled:opacity-60"
                >
                  {isSavingAward ? 'Menyimpan...' : 'Simpan Achievement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DeleteModal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
