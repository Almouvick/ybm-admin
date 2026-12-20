// app/admin/campaign/tambah/page.tsx
'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { useAdminData } from '@/context/AdminDataContext';
import { CampaignCategory, CampaignUrgency } from '@/types';

function formatRupiahDigits(value: string) {
  const digits = value.replace(/\D/g, '');
  if (!digits) return '';
  return Number(digits).toLocaleString('id-ID');
}

function parseRupiahDigits(value: string) {
  const digits = value.replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

function getTodayWibDateKey() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export default function TambahCampaignPage() {
  const router = useRouter();
  const { programs, addCampaign } = useAdminData();
  const [title, setTitle] = useState('');
  const [programId, setProgramId] = useState('');
  const [targetAmount, setTargetAmount] = useState('50.000.000');
  const [category, setCategory] = useState<CampaignCategory>('krisis_kemanusiaan');
  const [urgency, setUrgency] = useState<CampaignUrgency>('mendesak');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [status, setStatus] = useState<'Aktif' | 'Selesai'>('Aktif');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [thumbnailFile, setThumbnailFile] = useState<File | undefined>(undefined);
  const [imageError, setImageError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isEndDatePast = Boolean(endAt && endAt < getTodayWibDateKey());

  const handleEndDateChange = (value: string) => {
    setEndAt(value);
    if (value && value < getTodayWibDateKey()) {
      setStatus('Selesai');
    }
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
    const parsedTargetAmount = parseRupiahDigits(targetAmount);
    if (parsedTargetAmount < 1000) {
      setSubmitError('Target dana minimal Rp 1.000.');
      return;
    }
    setIsSubmitting(true);
    try {
      await addCampaign({
        title,
        program_id: programId || undefined,
        target_amount: parsedTargetAmount,
        category,
        urgency,
        start_at: startAt,
        end_at: endAt,
        status,
        thumbnailFile,
      });
      setTitle('');
      setProgramId('');
      setTargetAmount('50.000.000');
      setCategory('krisis_kemanusiaan');
      setUrgency('mendesak');
      setStartAt('');
      setEndAt('');
      setStatus('Aktif');
      setThumbnailUrl('');
      setThumbnailFile(undefined);
      router.push('/admin/campaign');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal menyimpan campaign.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-gray-900">Tambah Campaign</h1>
      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
        <div className="bg-[#1E52A8] px-5 py-3.5">
          <h2 className="text-sm font-bold text-white">Formulir Tambah Campaign</h2>
          <p className="text-xs text-blue-100">Isi detail campaign galang dana di bawah ini</p>
        </div>
        <div className="p-4 sm:p-6 space-y-4">
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Nama Campaign *</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Masukkan nama campaign"
            className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Program Terkait</label>
            <select
              value={programId}
              onChange={(e) => setProgramId(e.target.value)}
              className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black bg-white"
            >
              <option value="">Tidak terkait program</option>
              {programs.map((p) => (
                <option key={p.program_id} value={p.program_id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Target Dana (Rp) *</label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-xs font-medium text-gray-500">
                Rp
              </span>
              <input
                type="text"
                inputMode="numeric"
                required
                value={targetAmount}
                onChange={(e) => setTargetAmount(formatRupiahDigits(e.target.value))}
                placeholder="50.000.000"
                className="w-full pl-9 pr-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Kategori *</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as CampaignCategory)}
              className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black bg-white"
            >
              <option value="krisis_kemanusiaan">Krisis Kemanusiaan</option>
              <option value="bencana_alam">Bencana Alam</option>
              <option value="medis_darurat">Medis Darurat</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Urgensi *</label>
            <select
              value={urgency}
              onChange={(e) => setUrgency(e.target.value as CampaignUrgency)}
              className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black bg-white"
            >
              <option value="mendesak">Mendesak</option>
              <option value="darurat">Darurat</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Tanggal Mulai *</label>
            <input
              type="date"
              required
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
              className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Tanggal Berakhir *</label>
            <input
              type="date"
              required
              value={endAt}
              onChange={(e) => handleEndDateChange(e.target.value)}
              className="w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black"
            />
            {isEndDatePast && (
              <p className="mt-1 text-[11px] text-amber-700">
                Tanggal berakhir sudah terlewati — status otomatis diset menjadi Selesai.
              </p>
            )}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Status</label>
          <select
            value={isEndDatePast ? 'Selesai' : status}
            disabled={isEndDatePast}
            onChange={(e) => setStatus(e.target.value as 'Aktif' | 'Selesai')}
            className={`w-full px-3.5 py-2 border border-gray-400 rounded-lg text-xs text-black ${
              isEndDatePast ? 'bg-gray-100 cursor-not-allowed' : 'bg-white'
            }`}
          >
            <option value="Aktif">Aktif</option>
            <option value="Selesai">Selesai</option>
          </select>
        </div>

        <div>
          <label htmlFor="campaign-thumbnail" className="block text-xs font-medium text-gray-700 mb-1">
            Foto / Thumbnail
          </label>
          <input
            id="campaign-thumbnail"
            type="file"
            accept="image/*"
            onChange={handleThumbnailChange}
            className="w-full rounded-lg border border-gray-400 px-3 py-2 text-xs text-black file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[#1E52A8]"
          />
          <p className="mt-1 text-[11px] text-gray-500">Gambar maksimal 2 MB.</p>
          {imageError && <p className="mt-1 text-xs text-red-600">{imageError}</p>}
          {thumbnailUrl && (
            <div className="relative mt-3 aspect-video max-w-sm overflow-hidden rounded-lg border border-gray-200">
              <Image
                src={thumbnailUrl}
                alt="Pratinjau thumbnail Campaign"
                fill
                unoptimized
                className="object-cover"
              />
            </div>
          )}
        </div>

        {submitError && <p className="text-xs text-red-600">{submitError}</p>}

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-4">
          <button
            type="button"
            onClick={() => router.back()}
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
