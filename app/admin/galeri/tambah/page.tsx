// app/admin/galeri/tambah/page.tsx
'use client';

import React, { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { useAdminData } from '@/context/AdminDataContext';

export default function TambahGaleriPage() {
  const router = useRouter();
  const { disbursements, addGallery } = useAdminData();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [disbursementId, setDisbursementId] = useState(disbursements[0]?.disbursement_id || '');
  const [description, setDescription] = useState('');
  const [uploadedAt, setUploadedAt] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'internal'>('public');
  const [imageData, setImageData] = useState('');
  const [imageFile, setImageFile] = useState<File | undefined>(undefined);
  const [imageError, setImageError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [isReadingImage, setIsReadingImage] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedDisbursementId = disbursementId || disbursements[0]?.disbursement_id || '';
  const selectedDisbursement = disbursements.find(
    (item) => item.disbursement_id === selectedDisbursementId
  );

  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setImageError('');
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setImageData('');
      setImageFile(undefined);
      setImageError('Pilih file gambar yang valid.');
      event.target.value = '';
      return;
    }

    if (file.size > 2_000_000) {
      setImageData('');
      setImageFile(undefined);
      setImageError('Ukuran gambar maksimal 2 MB.');
      event.target.value = '';
      return;
    }

    setImageFile(file);
    setIsReadingImage(true);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImageData(reader.result);
      setIsReadingImage(false);
    };
    reader.onerror = () => {
      setImageError('Gambar gagal dibaca. Coba pilih file lain.');
      setIsReadingImage(false);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    if (!imageFile) {
      setSubmitError('Foto kegiatan wajib diunggah.');
      return;
    }
    setIsSubmitting(true);
    try {
      await addGallery({
        disbursement_id: selectedDisbursementId,
        program_id: selectedDisbursement?.program_id,
        program_name: selectedDisbursement?.program_name || 'Kegiatan Penyaluran',
        location_name: selectedDisbursement?.location_name || '-',
        description,
        uploaded_at: uploadedAt,
        file_path: imageData,
        visibility,
        imageFile,
      });
      setDisbursementId('');
      setDescription('');
      setUploadedAt('');
      setVisibility('public');
      setImageData('');
      setImageFile(undefined);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      router.push('/admin/galeri');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal menyimpan galeri.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-gray-900">Tambah Galeri</h1>
      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
        <div className="bg-[#1E52A8] px-5 py-3.5">
          <h2 className="text-sm font-bold text-white">Formulir Tambah Galeri</h2>
          <p className="text-xs text-blue-100">Unggah dokumentasi foto kegiatan penyaluran</p>
        </div>
        <div className="p-4 sm:p-6 space-y-4">
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Penyaluran Terkait *</label>
          <select
            required
            value={selectedDisbursementId}
            onChange={(e) => setDisbursementId(e.target.value)}
            className="w-full px-3.5 py-2 border border-gray-200 rounded-lg text-xs text-black bg-white"
          >
            {disbursements.map((d) => (
              <option key={d.disbursement_id} value={d.disbursement_id}>
                {d.title || d.program_name} — {d.location_name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Visibilitas</label>
          <select
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as 'public' | 'internal')}
            className="w-full px-3.5 py-2 border border-gray-200 rounded-lg text-xs text-black bg-white"
          >
            <option value="public">Publik</option>
            <option value="internal">Internal (Privat)</option>
          </select>
        </div>

        <div>
          <label htmlFor="gallery-description" className="block text-xs font-medium text-gray-700 mb-1">
            Deskripsi *
          </label>
          <textarea
            id="gallery-description"
            required
            rows={4}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Masukkan deskripsi kegiatan"
            className="w-full px-3.5 py-2 border border-gray-200 rounded-lg text-xs text-black"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Tanggal *</label>
          <input
            type="date"
            required
            value={uploadedAt}
            onChange={(e) => setUploadedAt(e.target.value)}
            className="w-full px-3.5 py-2 border border-gray-200 rounded-lg text-xs text-black"
          />
        </div>

        <div>
          <label htmlFor="gallery-image" className="block text-xs font-medium text-gray-700 mb-1">
            Foto Kegiatan *
          </label>
          <input
            ref={fileInputRef}
            id="gallery-image"
            type="file"
            accept="image/*"
            required
            onChange={handleImageChange}
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-xs text-black file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[#1E52A8]"
          />
          <p className="mt-1 text-[11px] text-gray-500">Format gambar, maksimal 2 MB.</p>
          {isReadingImage && <p className="mt-1 text-xs text-gray-500">Memproses gambar...</p>}
          {imageError && <p className="mt-1 text-xs text-red-600">{imageError}</p>}
          {imageData && (
            <div className="relative mt-3 aspect-video max-w-sm overflow-hidden rounded-lg border border-gray-200">
              <Image
                src={imageData}
                alt="Pratinjau foto Galeri"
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
            disabled={isReadingImage || isSubmitting}
            className="w-full sm:w-auto px-5 py-2 bg-[#1E52A8] hover:bg-[#174188] text-white font-medium rounded-lg text-xs disabled:cursor-not-allowed disabled:opacity-60 transition-colors"
          >
            {isSubmitting ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
        </div>
      </form>
    </div>
  );
}
