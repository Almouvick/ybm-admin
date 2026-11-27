// app/admin/program/tambah/page.tsx
'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAdminData } from '@/context/AdminDataContext';
import { PillarName } from '@/types';

export default function TambahProgramPage() {
  const router = useRouter();
  const { pillars, addProgram } = useAdminData();

  const [name, setName] = useState('');
  const [pillarName, setPillarName] = useState<PillarName>('Pendidikan');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'Aktif' | 'Terjadwal'>('Aktif');
  const [scheduledPublishAt, setScheduledPublishAt] = useState('');
  const [thumbnailFile, setThumbnailFile] = useState<File | undefined>(undefined);
  const [bannerFile, setBannerFile] = useState<File | undefined>(undefined);
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    setIsSubmitting(true);
    try {
      const matchedPillar = pillars.find((p) => p.name === pillarName);
      await addProgram({
        pillar_id: matchedPillar?.pillar_id || '',
        pillar_name: pillarName,
        name,
        description,
        status,
        scheduled_publish_at: status === 'Terjadwal' ? scheduledPublishAt : undefined,
        thumbnailFile,
        bannerFile,
      });
      setName('');
      setPillarName('Pendidikan');
      setDescription('');
      setStatus('Aktif');
      setScheduledPublishAt('');
      setThumbnailFile(undefined);
      setBannerFile(undefined);
      router.push('/admin/program');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal menyimpan program.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-gray-900">Tambah Program</h1>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
        <div className="bg-[#1E52A8] px-5 py-3.5">
          <h2 className="text-sm font-bold text-white">Formulir Tambah Program</h2>
          <p className="text-xs text-blue-100">Lengkapi informasi program baru di bawah ini</p>
        </div>
        <div className="p-4 sm:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Nama Program *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Masukkan nama program"
                className="w-full px-3.5 py-2 border border-gray-200 rounded-lg text-xs text-black"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Pilar Program *</label>
              <select
                value={pillarName}
                onChange={(e) => setPillarName(e.target.value as PillarName)}
                className="w-full px-3.5 py-2 border border-gray-200 rounded-lg text-xs text-black bg-white"
              >
                <option value="Pendidikan">Pendidikan</option>
                <option value="Ekonomi">Ekonomi</option>
                <option value="Kesehatan">Kesehatan</option>
                <option value="Dakwah">Dakwah</option>
                <option value="Sosial Kemanusiaan">Sosial Kemanusiaan</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Deskripsi *</label>
              <textarea
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Masukkan deskripsi program"
                className="w-full px-3.5 py-2 border border-gray-200 rounded-lg text-xs text-black"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Status *</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'Aktif' | 'Terjadwal')}
                className="w-full px-3.5 py-2 border border-gray-200 rounded-lg text-xs text-black bg-white"
              >
                <option value="Aktif">Aktif</option>
                <option value="Terjadwal">Terjadwal</option>
              </select>
            </div>

            {status === 'Terjadwal' && (
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Tanggal Publikasi *
                </label>
                <input
                  type="date"
                  required
                  value={scheduledPublishAt}
                  onChange={(e) => setScheduledPublishAt(e.target.value)}
                  className="w-full px-3.5 py-2 border border-gray-200 rounded-lg text-xs text-black"
                />
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Thumbnail</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setThumbnailFile(e.target.files?.[0])}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-xs text-black file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[#1E52A8]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Banner</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setBannerFile(e.target.files?.[0])}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-xs text-black file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[#1E52A8]"
              />
            </div>
          </div>
        </div>

        {submitError && <p className="mt-4 text-xs text-red-600">{submitError}</p>}

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 mt-6 pt-4 border-t border-gray-100">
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
            className="w-full sm:w-auto px-5 py-2 bg-[#1E52A8] hover:bg-[#174188] text-white rounded-lg text-xs font-medium disabled:opacity-60 transition-colors"
          >
            {isSubmitting ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
        </div>
      </form>
    </div>
  );
}
