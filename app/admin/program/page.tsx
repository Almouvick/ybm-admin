// app/admin/program/page.tsx
'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAdminData } from '@/context/AdminDataContext';
import DeleteModal from '@/components/delete-modal';

export default function ProgramPage() {
  const { programs, deleteProgram, globalSearch, setGlobalSearch } = useAdminData();
  const [selectedPillar, setSelectedPillar] = useState('Semua');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const searchQuery = globalSearch.toLowerCase();

  const filteredPrograms = programs.filter((p) => {
    const matchSearch =
      p.name.toLowerCase().includes(searchQuery) ||
      (p.pillar_name && p.pillar_name.toLowerCase().includes(searchQuery));
    const matchPillar = selectedPillar === 'Semua' || p.pillar_name === selectedPillar;
    return matchSearch && matchPillar;
  });

  const handleConfirmDelete = () => {
    if (deleteId) {
      deleteProgram(deleteId);
      setDeleteId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E52A8]">
            Manajemen Program
          </span>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Program</h1>
          <p className="text-xs text-gray-500">
            Kelola informasi dan publikasi program di wilayah Bandung.
          </p>
        </div>
        <Link
          href="/admin/program/tambah"
          className="w-full sm:w-auto text-center px-4 py-2.5 bg-[#1E52A8] hover:bg-[#163f82] text-white text-xs font-semibold rounded-lg transition-colors"
        >
          + Tambah Program
        </Link>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
        <div className="bg-[#1E52A8] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white">Daftar Program</h3>
            <p className="text-xs text-blue-100">Menampilkan program dari 5 pilar kebaikan</p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="px-2.5 py-1 bg-white/15 text-white rounded-full font-medium">
              ● {programs.filter((p) => p.status === 'Aktif').length} Aktif
            </span>
            <span className="px-2.5 py-1 bg-white/15 text-amber-200 rounded-full font-medium">
              ● {programs.filter((p) => p.status === 'Terjadwal').length} Terjadwal
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-5">

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Pencarian</label>
            <input
              type="text"
              placeholder="Cari nama program..."
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              className="w-full px-3.5 py-2 border border-gray-200 rounded-lg text-xs text-black focus:outline-none focus:border-[#1E52A8]"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Pilar Program</label>
            <select
              value={selectedPillar}
              onChange={(e) => setSelectedPillar(e.target.value)}
              className="w-full px-3.5 py-2 border border-gray-200 rounded-lg text-xs text-black bg-white focus:outline-none focus:border-[#1E52A8]"
            >
              <option value="Semua">Semua pilar</option>
              <option value="Pendidikan">Pendidikan</option>
              <option value="Ekonomi">Ekonomi</option>
              <option value="Kesehatan">Kesehatan</option>
              <option value="Dakwah">Dakwah</option>
              <option value="Sosial Kemanusiaan">Sosial Kemanusiaan</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 text-[11px] font-semibold text-gray-500 uppercase border-y border-gray-100">
                <th className="py-3 px-4">Nama Program</th>
                <th className="py-3 px-4">Pilar</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Tanggal Publikasi</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {filteredPrograms.map((item) => (
                <tr key={item.program_id} className="hover:bg-gray-50/60">
                  <td className="py-3.5 px-4 font-semibold text-gray-800">{item.name}</td>
                  <td className="py-3.5 px-4 text-gray-600">{item.pillar_name}</td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                        item.status === 'Aktif'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      ● {item.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-gray-500">{item.published_at}</td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => setDeleteId(item.program_id)}
                      className="text-red-600 hover:underline font-medium"
                    >
                      🗑 Hapus
                    </button>
                  </td>
                </tr>
              ))}
              {filteredPrograms.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-gray-400">
                    Tidak ada program yang sesuai pencarian.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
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