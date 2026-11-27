// app/admin/galeri/page.tsx
'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useAdminData } from '@/context/AdminDataContext';
import DeleteModal from '@/components/delete-modal';

export default function GaleriPage() {
  const { galleries, deleteGallery, globalSearch } = useAdminData();
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const filtered = galleries.filter(
    (g) =>
      g.program_name.toLowerCase().includes(globalSearch.toLowerCase()) ||
      g.location_name.toLowerCase().includes(globalSearch.toLowerCase())
  );

  const handleConfirmDelete = () => {
    if (deleteId) {
      deleteGallery(deleteId);
      setDeleteId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Galeri</h1>
        <Link
          href="/admin/galeri/tambah"
          className="w-full sm:w-auto text-center px-4 py-2.5 bg-[#1E52A8] text-white text-xs font-semibold rounded-lg"
        >
          + Tambah Galeri
        </Link>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
        <div className="bg-[#1E52A8] px-5 py-3.5 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">Daftar Galeri</h3>
            <p className="text-xs text-blue-100">Dokumentasi foto bukti penyaluran kegiatan</p>
          </div>
          <span className="px-2.5 py-1 bg-white/15 text-white rounded-full text-xs font-medium">
            {filtered.length} Foto
          </span>
        </div>
        <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] text-left border-collapse">
          <thead>
            <tr className="bg-gray-50 text-[11px] font-semibold text-gray-500 uppercase border-b border-gray-100">
              <th className="py-3 px-6">No</th>
              <th className="py-3 px-4">Foto</th>
              <th className="py-3 px-4">Program / Kegiatan</th>
              <th className="py-3 px-4">Lokasi</th>
              <th className="py-3 px-4">Tanggal</th>
              <th className="py-3 px-6 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 text-xs">
            {filtered.map((item, idx) => (
              <tr key={item.evidence_id} className="hover:bg-gray-50">
                <td className="py-3.5 px-6 text-gray-500">{idx + 1}</td>
                <td className="py-3.5 px-4">
                  <Image
                    src={item.file_path}
                    alt={item.program_name}
                    width={64}
                    height={44}
                    unoptimized
                    className="w-16 h-11 object-cover rounded-md border border-gray-200"
                  />
                </td>
                <td className="py-3.5 px-4 font-semibold text-gray-800">{item.program_name}</td>
                <td className="py-3.5 px-4 text-gray-600">{item.location_name}</td>
                <td className="py-3.5 px-4 text-gray-500">{item.uploaded_at}</td>
                <td className="py-3.5 px-6 text-right">
                  <button
                    type="button"
                    onClick={() => setDeleteId(item.evidence_id)}
                    className="text-red-600 hover:underline font-medium"
                  >
                    🗑 Hapus
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-gray-400">
                  Tidak ada galeri yang sesuai pencarian.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        </div>
      </div>

      <DeleteModal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}