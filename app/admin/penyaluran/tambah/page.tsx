// app/admin/penyaluran/tambah/page.tsx
'use client';

import React, { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useAdminData } from '@/context/AdminDataContext';
import type { WalletSource } from '@/types';

const LocationMapPicker = dynamic(() => import('@/components/location-map-picker'), {
  ssr: false,
  loading: () => (
    <div className="flex h-64 w-full items-center justify-center rounded-lg border border-gray-200 bg-gray-50 text-xs text-gray-500">
      Memuat peta lokasi...
    </div>
  ),
});

function getLocalDateKey() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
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

export default function TambahPenyaluranPage() {
  const router = useRouter();
  const { programs, campaigns, addDisbursement } = useAdminData();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  const [programId, setProgramId] = useState('');
  const [campaignId, setCampaignId] = useState('');
  const [sourceWallet, setSourceWallet] = useState<WalletSource>('reguler');
  const [reportedAmount, setReportedAmount] = useState('');
  const [sameTitleAsProgram, setSameTitleAsProgram] = useState(true);
  const [title, setTitle] = useState('');
  const [noBeritaAcara, setNoBeritaAcara] = useState('');
  const [beritaAcaraPdfFile, setBeritaAcaraPdfFile] = useState<File | undefined>(undefined);
  const [pdfError, setPdfError] = useState('');
  const [assistanceType, setAssistanceType] = useState('');
  const [amount, setAmount] = useState('');
  const [itemRows, setItemRows] = useState<
    {
      id: string;
      description: string;
      amount: string;
      recipientAccountNumber: string;
      recipientAccountName: string;
    }[]
  >([]);
  const [beneficiaryCount, setBeneficiaryCount] = useState('');
  const [beneficiaryUnit, setBeneficiaryUnit] = useState('Penerima Manfaat');
  const [disbursedAt, setDisbursedAt] = useState('');
  const [scheduledStatus, setScheduledStatus] = useState<'Tersalur' | 'Terjadwal' | null>(null);
  const [province, setProvince] = useState('Jawa Barat');
  const [regencyCity, setRegencyCity] = useState('Kab. Bandung');
  const [latitude, setLatitude] = useState(-6.9425);
  const [longitude, setLongitude] = useState(107.7411);
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [thumbnailFile, setThumbnailFile] = useState<File | undefined>(undefined);
  const [imageError, setImageError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedProgramId = programId || programs[0]?.program_id || '';
  const selectedProgram = programs.find((p) => p.program_id === selectedProgramId);
  const hasItemRows = itemRows.length > 0;
  const totalItemsAmount = itemRows.reduce((sum, row) => sum + parseRupiahDigits(row.amount), 0);

  const addItemRow = () => {
    setItemRows((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        description: '',
        amount: '',
        recipientAccountNumber: '',
        recipientAccountName: '',
      },
    ]);
  };

  const updateItemRow = (
    id: string,
    field: 'description' | 'amount' | 'recipientAccountNumber' | 'recipientAccountName',
    value: string
  ) => {
    setItemRows((prev) =>
      prev.map((row) =>
        row.id === id
          ? { ...row, [field]: field === 'amount' ? formatRupiahDigits(value) : value }
          : row
      )
    );
  };

  const removeItemRow = (id: string) => {
    setItemRows((prev) => prev.filter((row) => row.id !== id));
  };

  const resetForm = () => {
    setProgramId('');
    setCampaignId('');
    setSourceWallet('reguler');
    setReportedAmount('');
    setSameTitleAsProgram(true);
    setTitle('');
    setNoBeritaAcara('');
    setBeritaAcaraPdfFile(undefined);
    setPdfError('');
    setAssistanceType('');
    setAmount('');
    setItemRows([]);
    setBeneficiaryCount('');
    setBeneficiaryUnit('Penerima Manfaat');
    setDisbursedAt('');
    setScheduledStatus(null);
    setProvince('Jawa Barat');
    setRegencyCity('Kab. Bandung');
    setLatitude(-6.9425);
    setLongitude(107.7411);
    setThumbnailUrl('');
    setThumbnailFile(undefined);
    setImageError('');
    setSubmitError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (pdfInputRef.current) {
      pdfInputRef.current.value = '';
    }
  };

  const handleBeritaAcaraPdfChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setPdfError('');
    if (!file) {
      setBeritaAcaraPdfFile(undefined);
      return;
    }

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setPdfError('Format file Berita Acara harus PDF (.pdf).');
      setBeritaAcaraPdfFile(undefined);
      event.target.value = '';
      return;
    }

    if (file.size > 4 * 1024 * 1024) {
      setPdfError('Ukuran file PDF Berita Acara maksimal 4 MB.');
      setBeritaAcaraPdfFile(undefined);
      event.target.value = '';
      return;
    }

    setBeritaAcaraPdfFile(file);
  };

  const handleDateChange = (value: string) => {
    setDisbursedAt(value);
    setScheduledStatus(value ? (value <= getLocalDateKey() ? 'Tersalur' : 'Terjadwal') : null);
  };

  const handleThumbnailChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setImageError('');
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setImageError('Pilih file gambar yang valid.');
      event.target.value = '';
      return;
    }

    if (file.size > 2_000_000) {
      setImageError('Ukuran gambar maksimal 2 MB.');
      event.target.value = '';
      return;
    }

    setThumbnailFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setThumbnailUrl(reader.result);
    };
    reader.onerror = () => setImageError('Gambar gagal dibaca. Coba pilih file lain.');
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    const parsedItems = itemRows
      .map((row, idx) => ({
        description: row.description.trim(),
        amount: parseRupiahDigits(row.amount),
        order: idx + 1,
        recipient_account_number: row.recipientAccountNumber.trim() || undefined,
        recipient_account_name: row.recipientAccountName.trim() || undefined,
      }))
      .filter((row) => row.description.length > 0 || row.amount > 0);

    if (parsedItems.some((row) => !row.description || row.amount <= 0)) {
      setSubmitError(
        'Setiap baris rincian item harus memiliki Nama / Keterangan dan nominal lebih dari Rp 0.'
      );
      return;
    }

    const parsedAmount = hasItemRows ? totalItemsAmount : parseRupiahDigits(amount);
    if (parsedAmount <= 0) {
      setSubmitError('Jumlah dana harus lebih dari Rp 0.');
      return;
    }

    const finalTitle = sameTitleAsProgram
      ? (selectedProgram?.name || '').trim()
      : title.trim();

    if (!finalTitle) {
      setSubmitError('Judul penyaluran wajib diisi.');
      return;
    }

    if (!thumbnailFile) {
      setSubmitError('Foto / Thumbnail penyaluran wajib diunggah.');
      return;
    }

    setIsSubmitting(true);
    try {
      await addDisbursement({
        program_id: selectedProgramId,
        program_name: selectedProgram?.name || 'Program ZIS',
        pillar_name: selectedProgram?.pillar_name || 'Sosial Kemanusiaan',
        campaign_id: campaignId || undefined,
        location_id: '',
        location_name: regencyCity,
        title: finalTitle,
        no_berita_acara: noBeritaAcara || undefined,
        assistance_type: assistanceType,
        amount: parsedAmount,
        source_wallet: sourceWallet,
        reported_amount: parseRupiahDigits(reportedAmount),
        items: parsedItems,
        beneficiary_count: Number(beneficiaryCount),
        beneficiary_unit: beneficiaryUnit,
        disbursed_at: disbursedAt,
        province,
        regency_city: regencyCity,
        latitude,
        longitude,
        thumbnailFile,
        beritaAcaraPdfFile,
      });
      resetForm();
      router.push('/admin/penyaluran');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal menyimpan penyaluran.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-gray-900">Tambah Penyaluran</h1>
      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
        <div className="bg-[#1E52A8] px-5 py-3.5">
          <h2 className="text-sm font-bold text-white">Formulir Tambah Penyaluran</h2>
          <p className="text-xs text-blue-100">Lengkapi data penyaluran, titik lokasi, dan dokumentasi</p>
        </div>
        <div className="p-4 sm:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Program *</label>
              <select
                value={selectedProgramId}
                onChange={(e) => setProgramId(e.target.value)}
                required
                className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black bg-white"
              >
                {programs.map((p) => (
                  <option key={p.program_id} value={p.program_id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Campaign Terkait</label>
              <select
                value={campaignId}
                onChange={(event) => {
                  const val = event.target.value;
                  setCampaignId(val);
                  if (val) setSourceWallet('crowdfunding');
                }}
                className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black bg-white"
              >
                <option value="">Tidak terkait campaign</option>
                {campaigns.map((campaign) => (
                  <option key={campaign.campaign_id} value={campaign.campaign_id}>
                    {campaign.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Sumber Dompet *</label>
              <select
                value={sourceWallet}
                onChange={(event) => setSourceWallet(event.target.value as WalletSource)}
                required
                className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black bg-white"
              >
                <option value="reguler">Dompet Reguler (Dana Lembaga)</option>
                <option value="crowdfunding">Dompet Crowdfunding (Dana Campaign)</option>
              </select>
            </div>
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-3 rounded-lg border border-blue-100 bg-blue-50/50 px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-gray-800">
                    Samakan judul dengan nama program
                  </p>
                  <p className="text-[11px] text-gray-500">
                    {sameTitleAsProgram
                      ? 'Aktif: Judul otomatis mengikuti nama program terpilih'
                      : 'Nonaktif: silakan isi judul penyaluran secara manual'}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={sameTitleAsProgram}
                  aria-label="Samakan judul dengan nama program"
                  onClick={() => {
                    setSameTitleAsProgram((prev) => {
                      const next = !prev;
                      if (!next) setTitle('');
                      return next;
                    });
                  }}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#1E52A8]/30 ${
                    sameTitleAsProgram ? 'bg-[#1E52A8]' : 'bg-gray-300'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                      sameTitleAsProgram ? 'translate-x-5.5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Judul Penyaluran *
                </label>
                <input
                  type="text"
                  required={!sameTitleAsProgram}
                  readOnly={sameTitleAsProgram}
                  value={sameTitleAsProgram ? selectedProgram?.name || '' : title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    sameTitleAsProgram
                      ? 'Otomatis mengikuti nama program'
                      : 'Masukkan judul penyaluran secara manual'
                  }
                  className={`w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs ${
                    sameTitleAsProgram
                      ? 'bg-gray-50 text-gray-600 cursor-not-allowed'
                      : 'bg-white text-black'
                  }`}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                No. Kodifikasi / Berita Acara
              </label>
              <input
                type="text"
                value={noBeritaAcara}
                onChange={(e) => setNoBeritaAcara(e.target.value)}
                placeholder="Contoh: BDG/01/01/0039/III/26"
                className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black"
              />
            </div>
            <div>
              <label
                htmlFor="berita-acara-pdf"
                className="block text-xs font-medium text-gray-700 mb-1"
              >
                Upload PDF Berita Acara{' '}
                <span className="text-gray-400 font-normal">(opsional, maks 4 MB)</span>
              </label>
              <input
                ref={pdfInputRef}
                id="berita-acara-pdf"
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleBeritaAcaraPdfChange}
                className="w-full rounded-lg border border-gray-400 px-3 py-2 text-xs text-black file:mr-3 file:rounded-md file:border-0 file:bg-emerald-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-emerald-700"
              />
              <p className="mt-1 text-[11px] text-gray-500">
                File PDF akan otomatis tersimpan di Google Drive akun <strong>sigapzis</strong>.
              </p>
              {pdfError && <p className="mt-1 text-xs text-red-600">{pdfError}</p>}
              {beritaAcaraPdfFile && (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-800">
                  <span className="truncate">
                    📄 <strong>{beritaAcaraPdfFile.name}</strong> (
                    {(beritaAcaraPdfFile.size / 1024).toFixed(0)} KB)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setBeritaAcaraPdfFile(undefined);
                      setPdfError('');
                      if (pdfInputRef.current) pdfInputRef.current.value = '';
                    }}
                    className="shrink-0 font-semibold text-red-600 hover:underline"
                  >
                    Hapus
                  </button>
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Jenis Bantuan *</label>
              <input
                type="text"
                required
                value={assistanceType}
                onChange={(e) => setAssistanceType(e.target.value)}
                placeholder="Contoh: Paket Sembako / Beasiswa"
                className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Tanggal Penyaluran *
              </label>
              <input
                type="date"
                required
                value={disbursedAt}
                onChange={(event) => handleDateChange(event.target.value)}
                className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black"
              />
            </div>
            <div aria-live="polite" className="flex items-center gap-2 text-xs">
              <span className="font-medium text-gray-700">Status otomatis:</span>
              <span
                className={`rounded-full px-2.5 py-1 font-medium ${
                  scheduledStatus === 'Terjadwal'
                    ? 'bg-amber-50 text-amber-700'
                    : scheduledStatus === 'Tersalur'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-gray-100 text-gray-500'
                }`}
              >
                {scheduledStatus ?? 'Pilih tanggal'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Jumlah Dana (Rp) *</label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-xs font-medium text-gray-500">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    required={!hasItemRows}
                    readOnly={hasItemRows}
                    value={hasItemRows ? totalItemsAmount.toLocaleString('id-ID') : amount}
                    onChange={(e) => setAmount(formatRupiahDigits(e.target.value))}
                    placeholder="15.000.000"
                    className={`w-full pl-9 pr-3.5 py-2 border border-gray-400 rounded-lg text-xs ${
                      hasItemRows
                        ? 'bg-gray-50 text-gray-700 font-semibold cursor-not-allowed'
                        : 'text-black'
                    }`}
                  />
                </div>
                {hasItemRows && (
                  <p className="mt-1 text-[10px] text-[#1E52A8]">
                    Otomatis dijumlahkan dari {itemRows.length} rincian item
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Jumlah Penerima *</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={beneficiaryCount}
                  onChange={(e) => setBeneficiaryCount(e.target.value)}
                  placeholder="100"
                  className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Lembaga Penerima *</label>
                <input
                  type="text"
                  required
                  value={beneficiaryUnit}
                  onChange={(e) => setBeneficiaryUnit(e.target.value)}
                  className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Dana Dilaporkan / LPJ (Rp) <span className="text-gray-400 font-normal">(opsional)</span>
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-xs font-medium text-gray-500">
                  Rp
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={reportedAmount}
                  onChange={(e) => setReportedAmount(formatRupiahDigits(e.target.value))}
                  placeholder="Kosongkan jika LPJ belum masuk (bisa diupdate di menu Rekening)"
                  className="w-full pl-9 pr-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black"
                />
              </div>
            </div>

            {/* Rincian Item / Penerima (rincian_penyaluran) */}
            <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-gray-800">
                    Rincian Item / Penerima <span className="text-gray-400 font-normal">(opsional)</span>
                  </p>
                  <p className="text-[11px] text-gray-500">
                    Gunakan jika 1 kodifikasi memiliki beberapa item anggaran atau daftar penerima.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addItemRow}
                  className="px-3 py-1.5 bg-[#1E52A8] hover:bg-[#174188] text-white rounded-lg text-[11px] font-semibold transition-colors"
                >
                  + Tambah Baris
                </button>
              </div>

              {itemRows.length > 0 && (
                <div className="space-y-2.5">
                  {itemRows.map((row, index) => (
                    <div
                      key={row.id}
                      className="rounded-lg border border-gray-200 bg-white p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-gray-500">
                          Item #{index + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeItemRow(row.id)}
                          aria-label={`Hapus baris rincian ${index + 1}`}
                          className="px-2 py-0.5 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-md transition-colors"
                        >
                          ✕ Hapus
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <div className="sm:col-span-7">
                          <label className="block text-[11px] font-medium text-gray-600 mb-1">
                            Nama / Keterangan *
                          </label>
                          <input
                            type="text"
                            required
                            value={row.description}
                            onChange={(e) => updateItemRow(row.id, 'description', e.target.value)}
                            placeholder="Nama / Keterangan"
                            className="w-full px-3 py-1.5 border border-gray-400 rounded-md text-xs text-black focus:border-[#1E52A8] focus:outline-none"
                          />
                        </div>
                        <div className="sm:col-span-5">
                          <label className="block text-[11px] font-medium text-gray-600 mb-1">
                            Nominal (Rp) *
                          </label>
                          <div className="relative">
                            <span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-[11px] font-medium text-gray-500">
                              Rp
                            </span>
                            <input
                              type="text"
                              inputMode="numeric"
                              required
                              value={row.amount}
                              onChange={(e) => updateItemRow(row.id, 'amount', e.target.value)}
                              placeholder="Nominal"
                              className="w-full pl-8 pr-2.5 py-1.5 border border-gray-400 rounded-md text-xs text-black focus:border-[#1E52A8] focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-medium text-gray-600 mb-1">
                            No. Rekening Penerima
                          </label>
                          <input
                            type="text"
                            value={row.recipientAccountNumber}
                            onChange={(e) =>
                              updateItemRow(row.id, 'recipientAccountNumber', e.target.value)
                            }
                            placeholder="Contoh: BRI 059301004285534 / CASH"
                            className="w-full px-3 py-1.5 border border-gray-400 rounded-md text-xs text-black focus:border-[#1E52A8] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-gray-600 mb-1">
                            Atas Nama Rekening
                          </label>
                          <input
                            type="text"
                            value={row.recipientAccountName}
                            onChange={(e) =>
                              updateItemRow(row.id, 'recipientAccountName', e.target.value)
                            }
                            placeholder="Nama pemilik rekening tujuan"
                            className="w-full px-3 py-1.5 border border-gray-400 rounded-md text-xs text-black focus:border-[#1E52A8] focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  ))}

                  <div className="flex items-center justify-between rounded-lg bg-blue-50/60 border border-blue-100 px-3 py-2 text-xs">
                    <span className="text-gray-600">
                      Total dari {itemRows.length} Rincian Item:
                    </span>
                    <span className="font-bold text-[#1E52A8]">
                      Rp {totalItemsAmount.toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Provinsi *</label>
                <input
                  type="text"
                  required
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Kabupaten / Kota *</label>
                <input
                  type="text"
                  required
                  value={regencyCity}
                  onChange={(e) => setRegencyCity(e.target.value)}
                  className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black"
                />
              </div>
            </div>
            <LocationMapPicker
              latitude={latitude}
              longitude={longitude}
              onChange={(lat, lng) => {
                setLatitude(lat);
                setLongitude(lng);
              }}
            />
            <div>
              <label htmlFor="disbursement-thumbnail" className="block text-xs font-medium text-gray-700 mb-1">
                Foto / Thumbnail *
              </label>
              <input
                ref={fileInputRef}
                id="disbursement-thumbnail"
                type="file"
                accept="image/*"
                required
                onChange={handleThumbnailChange}
                className="w-full rounded-lg border border-gray-400 px-3 py-2 text-xs text-black file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[#1E52A8]"
              />
              <p className="mt-1 text-[11px] text-gray-500">Gambar maksimal 2 MB.</p>
              {imageError && <p className="mt-1 text-xs text-red-600">{imageError}</p>}
              {thumbnailUrl && (
                <div className="relative mt-3 aspect-video max-w-sm overflow-hidden rounded-lg border border-gray-200">
                  <Image
                    src={thumbnailUrl}
                    alt="Pratinjau foto penyaluran"
                    fill
                    unoptimized
                    className="object-cover"
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {submitError && <p className="mt-4 text-xs text-red-600">{submitError}</p>}

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 mt-6 pt-4 border-t border-gray-100">
          <button
            type="button"
            onClick={() => {
              resetForm();
              router.back();
            }}
            className="w-full sm:w-auto px-4 py-2 border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 font-medium rounded-lg text-xs transition-colors"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-auto px-5 py-2 bg-[#1E52A8] hover:bg-[#174188] text-white font-medium rounded-lg text-xs disabled:opacity-60 transition-colors"
          >
            {isSubmitting ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
        </div>
      </form>
    </div>
  );
}
