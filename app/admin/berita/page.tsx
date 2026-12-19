// app/admin/berita/page.tsx
'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { createClient } from '@/lib/supabase/client';
import { useAdminData } from '@/context/AdminDataContext';
import DeleteModal from '@/components/delete-modal';

type BeritaCategory = 'berita_penyaluran' | 'kegiatan' | 'pengumuman';
type BeritaStatus = 'draf' | 'terbit' | 'arsip';
type PenghargaanStatus = 'draf' | 'terbit';

interface BeritaRow {
  id: string;
  slug: string;
  judul: string;
  kategori: BeritaCategory;
  ringkasan: string | null;
  isi: string;
  foto_url: string | null;
  berita_acara_pdf_url: string | null;
  penulis: string;
  penyaluran_id: string | null;
  status: BeritaStatus;
  terbit_pada: string | null;
  dibuat_pada: string;
}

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

function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || 'berita'}-${suffix}`;
}

function formatCategoryLabel(category: BeritaCategory) {
  if (category === 'berita_penyaluran') return 'Berita Penyaluran';
  if (category === 'kegiatan') return 'Kegiatan';
  return 'Pengumuman';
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

export default function PortalBeritaPage() {
  const { disbursements, globalSearch } = useAdminData();
  const [activeTab, setActiveTab] = useState<'berita' | 'penghargaan'>('berita');

  const [beritaList, setBeritaList] = useState<BeritaRow[]>([]);
  const [penghargaanList, setPenghargaanList] = useState<PenghargaanRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Filters
  const [filterKategori, setFilterKategori] = useState('Semua');
  const [filterStatusBerita, setFilterStatusBerita] = useState('Semua');
  const [filterStatusAward, setFilterStatusAward] = useState('Semua');

  // Delete modal
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'berita' | 'penghargaan'; id: string } | null>(null);

  // Modal Tambah Berita
  const [isAddBeritaOpen, setIsAddBeritaOpen] = useState(false);
  const [bJudul, setBJudul] = useState('');
  const [bKategori, setBKategori] = useState<BeritaCategory>('berita_penyaluran');
  const [bPenyaluranId, setBPenyaluranId] = useState('');
  const [bRingkasan, setBRingkasan] = useState('');
  const [bPenulis, setBPenulis] = useState('Tim YBM RO Bandung');
  const [bTanggalTerbit, setBTanggalTerbit] = useState(() => new Date().toISOString().slice(0, 10));
  const [bStatus, setBStatus] = useState<BeritaStatus>('terbit');
  const [bFotoFile, setBFotoFile] = useState<File | undefined>(undefined);
  const [bFotoPreview, setBFotoPreview] = useState('');
  const [bPdfFile, setBPdfFile] = useState<File | undefined>(undefined);
  const [bFormError, setBFormError] = useState('');
  const [isSavingBerita, setIsSavingBerita] = useState(false);
  const bFotoRef = useRef<HTMLInputElement>(null);
  const bPdfRef = useRef<HTMLInputElement>(null);

  // Modal Tambah Penghargaan / Achievement
  const [isAddAwardOpen, setIsAddAwardOpen] = useState(false);
  const [aJudul, setAJudul] = useState('');
  const [aPemberi, setAPemberi] = useState('');
  const [aTahun, setATahun] = useState(String(new Date().getFullYear()));
  const [aTanggalDiraih, setATanggalDiraih] = useState('');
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
      const [beritaRes, awardRes] = await Promise.all([
        supabase
          .from('berita')
          .select(
            'id, slug, judul, kategori, ringkasan, isi, foto_url, berita_acara_pdf_url, penulis, penyaluran_id, status, terbit_pada, dibuat_pada'
          )
          .order('dibuat_pada', { ascending: false }),
        supabase
          .from('penghargaan')
          .select(
            'id, judul, pemberi, tahun, tanggal_diraih, deskripsi, foto_url, dokumen_pdf_url, status, urutan, dibuat_pada'
          )
          .order('tahun', { ascending: false })
          .order('dibuat_pada', { ascending: false }),
      ]);

      if (beritaRes.error) throw new Error(beritaRes.error.message);
      if (awardRes.error) throw new Error(awardRes.error.message);

      setBeritaList((beritaRes.data || []) as BeritaRow[]);
      setPenghargaanList((awardRes.data || []) as PenghargaanRow[]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat data Portal Berita.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetBeritaForm = () => {
    setBJudul('');
    setBKategori('berita_penyaluran');
    setBPenyaluranId(disbursements[0]?.disbursement_id || '');
    setBRingkasan('');
    setBPenulis('Tim YBM RO Bandung');
    setBTanggalTerbit(new Date().toISOString().slice(0, 10));
    setBStatus('terbit');
    setBFotoFile(undefined);
    setBFotoPreview('');
    setBPdfFile(undefined);
    setBFormError('');
    if (bFotoRef.current) bFotoRef.current.value = '';
    if (bPdfRef.current) bPdfRef.current.value = '';
  };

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

  const handleImagePick = (
    event: React.ChangeEvent<HTMLInputElement>,
    setFile: (file: File | undefined) => void,
    setPreview: (url: string) => void,
    setErr: (msg: string) => void
  ) => {
    const file = event.target.files?.[0];
    setErr('');
    if (!file) {
      setFile(undefined);
      setPreview('');
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErr('Format foto harus JPG, PNG, atau WebP.');
      event.target.value = '';
      return;
    }
    if (file.size > 2_000_000) {
      setErr('Ukuran foto maksimal 2 MB.');
      event.target.value = '';
      return;
    }
    setFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handlePdfPick = (
    event: React.ChangeEvent<HTMLInputElement>,
    setFile: (file: File | undefined) => void,
    setErr: (msg: string) => void
  ) => {
    const file = event.target.files?.[0];
    setErr('');
    if (!file) {
      setFile(undefined);
      return;
    }
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setErr('File dokumen harus berformat PDF (.pdf).');
      event.target.value = '';
      return;
    }
    if (file.size > 5_000_000) {
      setErr('Ukuran file PDF maksimal 5 MB.');
      event.target.value = '';
      return;
    }
    setFile(file);
  };

  const handleSaveBerita = async (e: React.FormEvent) => {
    e.preventDefault();
    setBFormError('');
    if (!bJudul.trim()) {
      setBFormError('Judul berita wajib diisi.');
      return;
    }
    if (!bPenyaluranId) {
      setBFormError('Penyaluran terkait wajib dipilih.');
      return;
    }
    if (!bRingkasan.trim()) {
      setBFormError('Ringkasan singkat wajib diisi.');
      return;
    }
    if (!bPenulis.trim()) {
      setBFormError('Nama penulis wajib diisi.');
      return;
    }
    if (!bTanggalTerbit) {
      setBFormError('Tanggal terbit wajib diisi.');
      return;
    }
    if (!bFotoFile) {
      setBFormError('Foto sampul berita wajib diunggah.');
      return;
    }
    if (!bPdfFile) {
      setBFormError('File Berita Acara (PDF) wajib diunggah.');
      return;
    }

    setIsSavingBerita(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Sesi admin tidak ditemukan.');

      const fotoUrl = await uploadToPortalMedia('berita-foto', bFotoFile);
      const pdfUrl = await uploadToPortalMedia('berita-acara-pdf', bPdfFile);

      const { error } = await supabase.from('berita').insert({
        slug: slugify(bJudul),
        judul: bJudul.trim(),
        kategori: bKategori,
        ringkasan: bRingkasan.trim(),
        isi: bRingkasan.trim(),
        foto_url: fotoUrl,
        berita_acara_pdf_url: pdfUrl,
        penulis: bPenulis.trim(),
        penyaluran_id: bPenyaluranId,
        status: bStatus,
        terbit_pada:
          bStatus === 'terbit'
            ? new Date(`${bTanggalTerbit}T00:00:00Z`).toISOString()
            : null,
        dibuat_oleh: user.id,
      });

      if (error) throw new Error(error.message);

      resetBeritaForm();
      setIsAddBeritaOpen(false);
      await loadData();
    } catch (err) {
      setBFormError(err instanceof Error ? err.message : 'Gagal menyimpan berita.');
    } finally {
      setIsSavingBerita(false);
    }
  };

  const handleSaveAward = async (e: React.FormEvent) => {
    e.preventDefault();
    setAFormError('');
    const parsedYear = Number(aTahun);
    if (!aJudul.trim() || !aPemberi.trim()) {
      setAFormError('Judul penghargaan dan instansi pemberi wajib diisi.');
      return;
    }
    if (!parsedYear || parsedYear < 2000 || parsedYear > 2100) {
      setAFormError('Tahun penghargaan tidak valid (2000–2100).');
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
      setAFormError('Foto piala / sertifikat penghargaan wajib diunggah.');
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
      setAFormError(err instanceof Error ? err.message : 'Gagal menyimpan penghargaan.');
    } finally {
      setIsSavingAward(false);
    }
  };

  const handleToggleBeritaStatus = async (item: BeritaRow) => {
    const supabase = createClient();
    const nextStatus: BeritaStatus = item.status === 'terbit' ? 'draf' : 'terbit';
    const { error } = await supabase
      .from('berita')
      .update({
        status: nextStatus,
        terbit_pada: nextStatus === 'terbit' ? item.terbit_pada || new Date().toISOString() : null,
      })
      .eq('id', item.id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    await loadData();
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
    if (!deleteTarget) return;
    const supabase = createClient();
    const table = deleteTarget.type === 'berita' ? 'berita' : 'penghargaan';
    const { error } = await supabase.from(table).delete().eq('id', deleteTarget.id);
    setDeleteTarget(null);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    await loadData();
  };

  const searchQuery = globalSearch.trim().toLowerCase();

  const filteredBerita = beritaList.filter((item) => {
    const matchKat = filterKategori === 'Semua' || item.kategori === filterKategori;
    const matchStat = filterStatusBerita === 'Semua' || item.status === filterStatusBerita;
    const matchSearch =
      !searchQuery ||
      item.judul.toLowerCase().includes(searchQuery) ||
      (item.ringkasan && item.ringkasan.toLowerCase().includes(searchQuery)) ||
      item.penulis.toLowerCase().includes(searchQuery);
    return matchKat && matchStat && matchSearch;
  });

  const filteredAwards = penghargaanList.filter((item) => {
    const matchStat = filterStatusAward === 'Semua' || item.status === filterStatusAward;
    const matchSearch =
      !searchQuery ||
      item.judul.toLowerCase().includes(searchQuery) ||
      item.pemberi.toLowerCase().includes(searchQuery) ||
      String(item.tahun).includes(searchQuery);
    return matchStat && matchSearch;
  });

  const publishedBeritaCount = beritaList.filter((b) => b.status === 'terbit').length;
  const beritaWithPdfCount = beritaList.filter((b) => Boolean(b.berita_acara_pdf_url)).length;
  const publishedAwardCount = penghargaanList.filter((a) => a.status === 'terbit').length;

  return (
    <div className="space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E52A8]">
            Publikasi &amp; Prestasi
          </span>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Portal Berita</h1>
          <p className="text-xs text-gray-500">
            Kelola berita penyaluran, lampiran PDF Berita Acara, serta penghargaan (achievement) lembaga.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              resetBeritaForm();
              setIsAddBeritaOpen(true);
            }}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
              activeTab === 'berita'
                ? 'bg-[#1E52A8] hover:bg-[#174188] text-white'
                : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            + Tambah Berita / PDF
          </button>
          <button
            type="button"
            onClick={() => {
              resetAwardForm();
              setIsAddAwardOpen(true);
            }}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
              activeTab === 'penghargaan'
                ? 'bg-[#1E52A8] hover:bg-[#174188] text-white'
                : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            + Tambah Achievement
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      {/* 3 Kartu Ringkasan */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-white font-semibold">Berita Terbit</span>
            <div className="px-2 py-1 bg-white/15 text-white rounded-md text-xs font-bold">📰</div>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xl font-bold text-gray-900">{publishedBeritaCount} Berita</p>
            <p className="text-[11px] text-gray-500 mt-2">
              dari total {beritaList.length} berita tersimpan
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-white font-semibold">Berita Acara (PDF)</span>
            <div className="px-2 py-1 bg-white/15 text-white rounded-md text-xs font-bold">📄</div>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xl font-bold text-gray-900">{beritaWithPdfCount} Dokumen</p>
            <p className="text-[11px] text-gray-500 mt-2">Lampiran PDF resmi siap unduh</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-white font-semibold">Penghargaan / Achievement</span>
            <div className="px-2 py-1 bg-white/15 text-white rounded-md text-xs font-bold">🏆</div>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xl font-bold text-gray-900">{publishedAwardCount} Penghargaan</p>
            <p className="text-[11px] text-gray-500 mt-2">
              dari total {penghargaanList.length} achievement tersimpan
            </p>
          </div>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('berita')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            activeTab === 'berita'
              ? 'bg-[#1E52A8] text-white shadow-xs'
              : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
          }`}
        >
          Berita &amp; Berita Acara PDF ({beritaList.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('penghargaan')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            activeTab === 'penghargaan'
              ? 'bg-[#1E52A8] text-white shadow-xs'
              : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
          }`}
        >
          Penghargaan / Achievement ({penghargaanList.length})
        </button>
      </div>

      {/* TAB 1: BERITA & BERITA ACARA PDF */}
      {activeTab === 'berita' && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">Daftar Berita &amp; Berita Acara (PDF)</h2>
              <p className="text-xs text-blue-100">
                Artikel penyaluran dan dokumen PDF berita acara untuk ditampilkan di web publik
              </p>
            </div>
            <span className="px-2.5 py-1 bg-white/15 text-white rounded-full text-xs font-medium">
              {filteredBerita.length} Berita
            </span>
          </div>

          <div className="p-4 sm:p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Kategori</label>
                <select
                  value={filterKategori}
                  onChange={(e) => setFilterKategori(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs text-black bg-white"
                >
                  <option value="Semua">Semua kategori</option>
                  <option value="berita_penyaluran">Berita Penyaluran</option>
                  <option value="kegiatan">Kegiatan</option>
                  <option value="pengumuman">Pengumuman</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Status</label>
                <select
                  value={filterStatusBerita}
                  onChange={(e) => setFilterStatusBerita(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs text-black bg-white"
                >
                  <option value="Semua">Semua status</option>
                  <option value="terbit">Terbit</option>
                  <option value="draf">Draf</option>
                  <option value="arsip">Arsip</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[840px] text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 text-[11px] font-semibold text-gray-500 uppercase border-y border-gray-100">
                    <th className="py-3 px-4">No</th>
                    <th className="py-3 px-4">Foto</th>
                    <th className="py-3 px-4">Judul Berita</th>
                    <th className="py-3 px-4">Kategori</th>
                    <th className="py-3 px-4">Berita Acara PDF</th>
                    <th className="py-3 px-4">Tanggal</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs">
                  {filteredBerita.map((item, idx) => (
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
                        <div className="text-[11px] text-gray-500 line-clamp-1">
                          {item.ringkasan || item.penulis}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] bg-blue-50 text-[#1E52A8] font-medium">
                          {formatCategoryLabel(item.kategori)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {item.berita_acara_pdf_url ? (
                          <a
                            href={item.berita_acara_pdf_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 hover:underline font-semibold text-[11px]"
                          >
                            📄 Lihat PDF ↗
                          </a>
                        ) : (
                          <span className="text-gray-400">Belum ada PDF</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-gray-500 whitespace-nowrap">
                        {formatDisplayDate(item.terbit_pada || item.dibuat_pada)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            item.status === 'terbit'
                              ? 'bg-emerald-50 text-emerald-700'
                              : item.status === 'draf'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          ● {item.status === 'terbit' ? 'Terbit' : item.status === 'draf' ? 'Draf' : 'Arsip'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-3">
                        <button
                          type="button"
                          onClick={() => handleToggleBeritaStatus(item)}
                          className="text-[#1E52A8] hover:underline font-medium"
                        >
                          {item.status === 'terbit' ? 'Jadikan Draf' : 'Terbitkan'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ type: 'berita', id: item.id })}
                          className="text-red-600 hover:underline font-medium"
                        >
                          🗑 Hapus
                        </button>
                      </td>
                    </tr>
                  ))}
                  {!isLoading && filteredBerita.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-gray-400">
                        Belum ada berita. Klik &ldquo;+ Tambah Berita / PDF&rdquo; untuk menambahkan.
                      </td>
                    </tr>
                  )}
                  {isLoading && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-gray-400">
                        Memuat data berita...
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PENGHARGAAN / ACHIEVEMENT */}
      {activeTab === 'penghargaan' && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
          <div className="bg-[#1E52A8] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">Daftar Penghargaan / Achievement</h2>
              <p className="text-xs text-blue-100">
                Pencapaian, piala, dan sertifikat resmi YBM BRILiaN RO Bandung
              </p>
            </div>
            <span className="px-2.5 py-1 bg-white/15 text-white rounded-full text-xs font-medium">
              {filteredAwards.length} Penghargaan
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
              <table className="w-full min-w-[820px] text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 text-[11px] font-semibold text-gray-500 uppercase border-y border-gray-100">
                    <th className="py-3 px-4">No</th>
                    <th className="py-3 px-4">Foto</th>
                    <th className="py-3 px-4">Judul Achievement</th>
                    <th className="py-3 px-4">Pemberi</th>
                    <th className="py-3 px-4">Tahun</th>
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
                      <td className="py-3.5 px-4 font-semibold text-gray-800 whitespace-nowrap">
                        {item.tahun}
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
                          onClick={() => setDeleteTarget({ type: 'penghargaan', id: item.id })}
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
                        Belum ada penghargaan / achievement. Klik &ldquo;+ Tambah Achievement&rdquo; untuk
                        menambahkan.
                      </td>
                    </tr>
                  )}
                  {isLoading && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-gray-400">
                        Memuat data penghargaan...
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: TAMBAH BERITA & BERITA ACARA PDF */}
      {isAddBeritaOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-xl border border-gray-200 bg-white shadow-[0_10px_26px_rgba(0,0,0,0.35)] overflow-hidden my-auto">
            <div className="bg-[#1E52A8] px-5 py-3.5 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Tambah Berita &amp; Berita Acara (PDF)</h3>
                <p className="text-[11px] text-blue-100">
                  Isi berita kegiatan/penyaluran dan unggah dokumen PDF Berita Acara
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddBeritaOpen(false)}
                className="text-blue-100 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveBerita} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Judul Berita *</label>
                <input
                  type="text"
                  required
                  value={bJudul}
                  onChange={(e) => setBJudul(e.target.value)}
                  placeholder="Contoh: Penyaluran Beasiswa Pelajar BRILiaN Tahap II RO Bandung"
                  className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black focus:border-[#1E52A8] focus:outline-none focus:ring-2 focus:ring-[#1E52A8]/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Kategori *</label>
                  <select
                    required
                    value={bKategori}
                    onChange={(e) => setBKategori(e.target.value as BeritaCategory)}
                    className="w-full px-3 py-2 border border-gray-400 rounded-lg text-xs text-black bg-white focus:border-[#1E52A8] focus:outline-none focus:ring-2 focus:ring-[#1E52A8]/20"
                  >
                    <option value="berita_penyaluran">Berita Penyaluran</option>
                    <option value="kegiatan">Kegiatan</option>
                    <option value="pengumuman">Pengumuman</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Penyaluran Terkait *
                  </label>
                  <select
                    required
                    value={bPenyaluranId}
                    onChange={(e) => setBPenyaluranId(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-400 rounded-lg text-xs text-black bg-white focus:border-[#1E52A8] focus:outline-none focus:ring-2 focus:ring-[#1E52A8]/20"
                  >
                    <option value="" disabled>
                      Pilih penyaluran terkait
                    </option>
                    {disbursements.map((d) => (
                      <option key={d.disbursement_id} value={d.disbursement_id}>
                        {d.title || d.program_name} — {d.location_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Ringkasan Singkat *
                </label>
                <textarea
                  rows={3}
                  required
                  value={bRingkasan}
                  onChange={(e) => setBRingkasan(e.target.value)}
                  placeholder="Ringkasan 1–2 kalimat untuk tampilan kartu berita di halaman depan"
                  className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black focus:border-[#1E52A8] focus:outline-none focus:ring-2 focus:ring-[#1E52A8]/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Penulis *</label>
                  <input
                    type="text"
                    required
                    value={bPenulis}
                    onChange={(e) => setBPenulis(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-400 rounded-lg text-xs text-black focus:border-[#1E52A8] focus:outline-none focus:ring-2 focus:ring-[#1E52A8]/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Tanggal Terbit *
                  </label>
                  <input
                    type="date"
                    required
                    value={bTanggalTerbit}
                    onChange={(e) => setBTanggalTerbit(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-400 rounded-lg text-xs text-black focus:border-[#1E52A8] focus:outline-none focus:ring-2 focus:ring-[#1E52A8]/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Status *</label>
                  <select
                    required
                    value={bStatus}
                    onChange={(e) => setBStatus(e.target.value as BeritaStatus)}
                    className="w-full px-3 py-2 border border-gray-400 rounded-lg text-xs text-black bg-white focus:border-[#1E52A8] focus:outline-none focus:ring-2 focus:ring-[#1E52A8]/20"
                  >
                    <option value="terbit">Terbit (Publik)</option>
                    <option value="draf">Draf (Internal)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Foto Sampul * (JPG/PNG/WebP, maks 2 MB)
                  </label>
                  <input
                    ref={bFotoRef}
                    type="file"
                    required
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleImagePick(e, setBFotoFile, setBFotoPreview, setBFormError)}
                    className="w-full rounded-lg border border-gray-400 px-3 py-2 text-xs text-black file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[#1E52A8] focus:border-[#1E52A8] focus:outline-none"
                  />
                  {bFotoPreview && (
                    <div className="relative mt-2 aspect-video overflow-hidden rounded-lg border border-gray-300">
                      <Image src={bFotoPreview} alt="Pratinjau foto berita" fill unoptimized className="object-cover" />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    File Berita Acara (PDF) * (maks 5 MB)
                  </label>
                  <input
                    ref={bPdfRef}
                    type="file"
                    required
                    accept="application/pdf,.pdf"
                    onChange={(e) => handlePdfPick(e, setBPdfFile, setBFormError)}
                    className="w-full rounded-lg border border-gray-400 px-3 py-2 text-xs text-black file:mr-3 file:rounded-md file:border-0 file:bg-emerald-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-emerald-700 focus:border-[#1E52A8] focus:outline-none"
                  />
                  {bPdfFile && (
                    <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-800">
                      📄 <strong>{bPdfFile.name}</strong> ({(bPdfFile.size / 1024).toFixed(0)} KB)
                    </div>
                  )}
                </div>
              </div>

              {bFormError && <p className="text-xs text-red-600">{bFormError}</p>}

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsAddBeritaOpen(false)}
                  className="w-full sm:w-auto px-4 py-2 border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 rounded-lg text-xs font-medium"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingBerita}
                  className="w-full sm:w-auto px-5 py-2 bg-[#1E52A8] hover:bg-[#174188] text-white rounded-lg text-xs font-semibold disabled:opacity-60"
                >
                  {isSavingBerita ? 'Menyimpan...' : 'Simpan Berita'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: TAMBAH PENGHARGAAN / ACHIEVEMENT */}
      {isAddAwardOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-xl rounded-xl border border-gray-200 bg-white shadow-[0_10px_26px_rgba(0,0,0,0.35)] overflow-hidden my-auto">
            <div className="bg-[#1E52A8] px-5 py-3.5 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Tambah Penghargaan / Achievement</h3>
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
                  Judul Penghargaan / Achievement *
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
                    onChange={(e) => handleImagePick(e, setAFotoFile, setAFotoPreview, setAFormError)}
                    className="w-full rounded-lg border border-gray-400 px-3 py-2 text-xs text-black file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[#1E52A8] focus:border-[#1E52A8] focus:outline-none"
                  />
                  {aFotoPreview && (
                    <div className="relative mt-2 aspect-video overflow-hidden rounded-lg border border-gray-300">
                      <Image
                        src={aFotoPreview}
                        alt="Pratinjau foto penghargaan"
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
                    onChange={(e) => handlePdfPick(e, setAPdfFile, setAFormError)}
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
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
