// app/admin/penyaluran/page.tsx
'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useAdminData } from '@/context/AdminDataContext';
import DeleteModal from '@/components/delete-modal';
import type { Disbursement } from '@/types';

export default function PenyaluranPage() {
  const {
    disbursements,
    programs,
    updateDisbursementThumbnail,
    deleteDisbursement,
    globalSearch,
    setGlobalSearch,
  } = useAdminData();
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [detailDisbursement, setDetailDisbursement] = useState<Disbursement | null>(null);

  // Modal Edit Foto
  const [editingPhotoDisb, setEditingPhotoDisb] = useState<Disbursement | null>(null);
  const [newPhotoFile, setNewPhotoFile] = useState<File | undefined>(undefined);
  const [newPhotoPreview, setNewPhotoPreview] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [isSavingPhoto, setIsSavingPhoto] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [filterProgram, setFilterProgram] = useState('Semua');
  const [filterPillar, setFilterPillar] = useState('Semua');
  const [filterLocation, setFilterLocation] = useState('Semua');

  const searchQuery = globalSearch.toLowerCase();
  const uniqueLocations = Array.from(new Set(disbursements.map((d) => d.location_name)));

  const filtered = disbursements.filter((d) => {
    const matchProg = filterProgram === 'Semua' || d.program_name === filterProgram;
    const matchPil = filterPillar === 'Semua' || d.pillar_name === filterPillar;
    const matchLoc = filterLocation === 'Semua' || d.location_name === filterLocation;
    const matchSearch =
      (d.title || '').toLowerCase().includes(searchQuery) ||
      (d.no_berita_acara || '').toLowerCase().includes(searchQuery) ||
      d.program_name.toLowerCase().includes(searchQuery) ||
      d.location_name.toLowerCase().includes(searchQuery) ||
      d.assistance_type.toLowerCase().includes(searchQuery);
    return matchProg && matchPil && matchLoc && matchSearch;
  });

  const totalFilteredBeneficiaries = filtered.reduce(
    (sum, item) => sum + (item.beneficiary_count || 0),
    0
  );
  const totalFilteredAmount = filtered.reduce((sum, item) => sum + (item.amount || 0), 0);

  const handleConfirmDelete = () => {
    if (deleteId) {
      deleteDisbursement(deleteId);
      setDeleteId(null);
    }
  };

  const openEditPhotoModal = (item: Disbursement) => {
    setEditingPhotoDisb(item);
    setNewPhotoFile(undefined);
    setNewPhotoPreview('');
    setPhotoError('');
    if (photoInputRef.current) photoInputRef.current.value = '';
  };

  const closeEditPhotoModal = () => {
    if (isSavingPhoto) return;
    setEditingPhotoDisb(null);
    setNewPhotoFile(undefined);
    setNewPhotoPreview('');
    setPhotoError('');
  };

  const handlePhotoFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setPhotoError('');
    if (!file) {
      setNewPhotoFile(undefined);
      setNewPhotoPreview('');
      return;
    }

    if (!file.type.startsWith('image/')) {
      setPhotoError('Pilih file gambar yang valid (JPG, PNG, atau WebP).');
      event.target.value = '';
      return;
    }

    if (file.size > 2_000_000) {
      setPhotoError('Ukuran gambar maksimal 2 MB.');
      event.target.value = '';
      return;
    }

    setNewPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setNewPhotoPreview(reader.result);
    };
    reader.onerror = () => setPhotoError('Gambar gagal dibaca. Coba pilih file lain.');
    reader.readAsDataURL(file);
  };

  const handleSaveNewPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPhotoDisb) return;
    if (!newPhotoFile) {
      setPhotoError('Pilih foto baru terlebih dahulu.');
      return;
    }

    setIsSavingPhoto(true);
    setPhotoError('');
    try {
      await updateDisbursementThumbnail(editingPhotoDisb.disbursement_id, newPhotoFile);
      setEditingPhotoDisb(null);
      setNewPhotoFile(undefined);
      setNewPhotoPreview('');
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Gagal mengganti foto penyaluran.');
    } finally {
      setIsSavingPhoto(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Penyaluran</h1>
        <Link
          href="/admin/penyaluran/tambah"
          className="w-full sm:w-auto text-center px-4 py-2.5 bg-[#1E52A8] text-white text-xs font-semibold rounded-lg"
        >
          + Tambah Penyaluran
        </Link>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
        <div className="bg-[#1E52A8] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">Daftar Penyaluran</h3>
            <p className="text-xs text-blue-100">Rekap seluruh kegiatan penyaluran dana ZIS</p>
          </div>
          <span className="px-2.5 py-1 bg-white/15 text-white rounded-full text-xs font-medium">
            {filtered.length} Penyaluran
          </span>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
        {/* 4 Kolom Filter sesuai Desain Figma */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Program</label>
            <select
              value={filterProgram}
              onChange={(e) => setFilterProgram(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs text-black bg-white"
            >
              <option value="Semua">Semua program</option>
              {programs.map((p) => (
                <option key={p.program_id} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-gray-500 mb-1">Kategori</label>
            <select
              value={filterPillar}
              onChange={(e) => setFilterPillar(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs text-black bg-white"
            >
              <option value="Semua">Semua kategori</option>
              <option value="Pendidikan">Pendidikan</option>
              <option value="Ekonomi">Ekonomi</option>
              <option value="Kesehatan">Kesehatan</option>
              <option value="Dakwah">Dakwah</option>
              <option value="Sosial Kemanusiaan">Sosial Kemanusiaan</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-gray-500 mb-1">Kabupaten</label>
            <select
              value={filterLocation}
              onChange={(e) => setFilterLocation(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs text-black bg-white"
            >
              <option value="Semua">Semua kabupaten</option>
              {uniqueLocations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-gray-500 mb-1">Pencarian</label>
            <input
              type="text"
              placeholder="Cari penyaluran..."
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs text-black"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-blue-50/60 border border-blue-100 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <span className="text-gray-500">Total Penyaluran: </span>
              <span className="font-bold text-gray-900">{filtered.length} Kegiatan</span>
            </div>
            <div>
              <span className="text-gray-500">Total Dana: </span>
              <span className="font-bold text-[#1E52A8]">
                Rp {totalFilteredAmount.toLocaleString('id-ID')}
              </span>
            </div>
            <div>
              <span className="text-gray-500">Total Jumlah Penerima: </span>
              <span className="font-bold text-emerald-700">
                {totalFilteredBeneficiaries.toLocaleString('id-ID')} Penerima
              </span>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 text-[11px] font-semibold text-gray-500 uppercase border-y border-gray-100">
                <th className="py-3 px-4">No</th>
                <th className="py-3 px-4">Foto</th>
                <th className="py-3 px-4">Program</th>
                <th className="py-3 px-4">Kategori</th>
                <th className="py-3 px-4">Jenis Bantuan</th>
                <th className="py-3 px-4">Lokasi</th>
                <th className="py-3 px-4">Dana</th>
                <th className="py-3 px-4">Jumlah Penerima</th>
                <th className="py-3 px-4">Tanggal</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">LPJ</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {filtered.map((item, idx) => (
                <tr key={item.disbursement_id} className="hover:bg-gray-50">
                  <td className="py-3.5 px-4 text-gray-500">{idx + 1}</td>
                  <td className="py-3.5 px-4">
                    <div className="flex flex-col items-center gap-1.5">
                      {item.thumbnail_url ? (
                        <Image
                          src={item.thumbnail_url}
                          alt={`Thumbnail ${item.program_name}`}
                          width={64}
                          height={44}
                          unoptimized
                          className="h-11 w-16 rounded-md border border-gray-200 object-cover"
                        />
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditPhotoModal(item)}
                        className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-[#1E52A8] hover:bg-blue-100 whitespace-nowrap transition-colors"
                      >
                        ✎ Edit Foto
                      </button>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-gray-800">{item.title || item.program_name}</div>
                    {item.no_berita_acara && (
                      <div className="font-mono text-[10px] text-gray-500 mt-0.5">
                        {item.no_berita_acara}
                      </div>
                    )}
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {item.items && item.items.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setDetailDisbursement(item)}
                          className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-[#1E52A8] hover:underline"
                        >
                          📋 {item.items.length} Rincian Item
                        </button>
                      )}
                      {item.berita_acara_pdf_url && (
                        <a
                          href={item.berita_acara_pdf_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 hover:underline"
                        >
                          📄 Berita Acara PDF ↗
                        </a>
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-gray-600">{item.pillar_name}</td>
                  <td className="py-3.5 px-4 text-gray-600">{item.assistance_type}</td>
                  <td className="py-3.5 px-4 text-gray-600">{item.location_name}</td>
                  <td className="py-3.5 px-4 font-semibold text-black">
                    Rp {item.amount.toLocaleString('id-ID')}
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-gray-800">
                    {item.beneficiary_count.toLocaleString('id-ID')} Jiwa
                  </td>
                  <td className="py-3.5 px-4 text-gray-500">{item.disbursed_at}</td>
                  <td className="py-3.5 px-4">
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] ${
                      item.status === 'Tersalur'
                        ? 'bg-emerald-50 text-emerald-700'
                        : item.status === 'Terjadwal'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-gray-100 text-gray-700'
                    }`}>
                      {item.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    {(() => {
                      const diff = item.amount - (item.reported_amount ?? 0);
                      if (diff === 0) {
                        return (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700">
                            ● Balance
                          </span>
                        );
                      }
                      if (diff < 0) {
                        return (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-red-50 text-red-700">
                            ● Perlu Reimburse
                          </span>
                        );
                      }
                      return (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700">
                          ● Belum Balance
                        </span>
                      );
                    })()}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => setDeleteId(item.disbursement_id)}
                      className="text-red-600 hover:underline font-medium"
                    >
                      🗑 Hapus
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={12} className="py-8 text-center text-gray-400">
                    Tidak ada penyaluran yang sesuai filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        </div>
      </div>

      {detailDisbursement && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-3xl rounded-xl border border-gray-200 bg-white shadow-[0_10px_26px_rgba(0,0,0,0.35)] overflow-hidden my-auto">
            <div className="bg-[#1E52A8] px-5 py-3.5 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white">Rincian Item Penyaluran</h3>
                <p className="text-[11px] text-blue-100">
                  {detailDisbursement.title || detailDisbursement.program_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailDisbursement(null)}
                className="text-blue-100 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs">
                <div>
                  <span className="text-gray-500">Kodifikasi / BA: </span>
                  <span className="font-mono font-semibold text-gray-800">
                    {detailDisbursement.no_berita_acara || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500">Lokasi: </span>
                  <span className="font-semibold text-gray-800">
                    {detailDisbursement.location_name}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500">Total Dana: </span>
                  <span className="font-bold text-[#1E52A8]">
                    Rp {detailDisbursement.amount.toLocaleString('id-ID')}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500">Tanggal: </span>
                  <span className="font-medium text-gray-800">
                    {detailDisbursement.disbursed_at}
                  </span>
                </div>
                {detailDisbursement.berita_acara_pdf_url && (
                  <div className="sm:col-span-2 pt-1">
                    <a
                      href={detailDisbursement.berita_acara_pdf_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      📄 Buka PDF Berita Acara (Google Drive) ↗
                    </a>
                  </div>
                )}
              </div>

              <div className="overflow-x-auto rounded-lg border border-gray-200">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-gray-50 text-[11px] font-semibold text-gray-500 uppercase border-b border-gray-100">
                      <th className="py-2.5 px-3.5 w-10">No</th>
                      <th className="py-2.5 px-3.5">Nama / Keterangan</th>
                      <th className="py-2.5 px-3.5">No. Rekening Penerima</th>
                      <th className="py-2.5 px-3.5">Atas Nama Rekening</th>
                      <th className="py-2.5 px-3.5 text-right">Nominal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {(detailDisbursement.items || []).map((row, idx) => (
                      <tr key={row.id || idx} className="hover:bg-gray-50">
                        <td className="py-2.5 px-3.5 text-gray-500">{idx + 1}</td>
                        <td className="py-2.5 px-3.5 text-gray-800 font-medium">
                          {row.description}
                        </td>
                        <td className="py-2.5 px-3.5 font-mono text-gray-600 whitespace-nowrap">
                          {row.recipient_account_number || '-'}
                        </td>
                        <td className="py-2.5 px-3.5 text-gray-700">
                          {row.recipient_account_name || '-'}
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-semibold text-gray-900 whitespace-nowrap">
                          Rp {row.amount.toLocaleString('id-ID')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setDetailDisbursement(null)}
                  className="px-4 py-2 bg-[#1E52A8] hover:bg-[#174188] text-white rounded-lg text-xs font-semibold"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {editingPhotoDisb && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white shadow-[0_10px_26px_rgba(0,0,0,0.35)] overflow-hidden my-auto">
            <div className="bg-[#1E52A8] px-5 py-3.5 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white">Ganti Foto Penyaluran</h3>
                <p className="text-[11px] text-blue-100 line-clamp-1">
                  {editingPhotoDisb.title || editingPhotoDisb.program_name}
                </p>
              </div>
              <button
                type="button"
                onClick={closeEditPhotoModal}
                disabled={isSavingPhoto}
                className="text-blue-100 hover:text-white text-sm disabled:opacity-50"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveNewPhoto} className="p-5 space-y-4">
              {editingPhotoDisb.thumbnail_url && !newPhotoPreview && (
                <div>
                  <p className="text-[11px] font-medium text-gray-600 mb-1.5">Foto Saat Ini</p>
                  <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-gray-300">
                    <Image
                      src={editingPhotoDisb.thumbnail_url}
                      alt="Foto penyaluran saat ini"
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="edit-disbursement-photo"
                  className="block text-xs font-medium text-gray-700 mb-1"
                >
                  Pilih Foto Baru * (JPG/PNG/WebP, maks 2 MB)
                </label>
                <input
                  ref={photoInputRef}
                  id="edit-disbursement-photo"
                  type="file"
                  accept="image/*"
                  required
                  onChange={handlePhotoFileChange}
                  className="w-full rounded-lg border border-gray-400 px-3 py-2 text-xs text-black file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[#1E52A8]"
                />
              </div>

              {newPhotoPreview && (
                <div>
                  <p className="text-[11px] font-medium text-emerald-700 mb-1.5">
                    Pratinjau Foto Baru
                  </p>
                  <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-emerald-300">
                    <Image
                      src={newPhotoPreview}
                      alt="Pratinjau foto penyaluran baru"
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  </div>
                </div>
              )}

              {photoError && <p className="text-xs text-red-600">{photoError}</p>}

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={closeEditPhotoModal}
                  disabled={isSavingPhoto}
                  className="px-4 py-2 border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 rounded-lg text-xs font-medium disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingPhoto || !newPhotoFile}
                  className="px-4 py-2 bg-[#1E52A8] hover:bg-[#174188] text-white rounded-lg text-xs font-semibold disabled:opacity-60"
                >
                  {isSavingPhoto ? 'Menyimpan...' : 'Simpan Foto'}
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