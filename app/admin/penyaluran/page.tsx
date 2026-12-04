// app/admin/penyaluran/page.tsx
'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useAdminData } from '@/context/AdminDataContext';
import DeleteModal from '@/components/delete-modal';

export default function PenyaluranPage() {
  const { disbursements, programs, deleteDisbursement, globalSearch, setGlobalSearch } = useAdminData();
  const [deleteId, setDeleteId] = useState<string | null>(null);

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
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-gray-800">{item.program_name}</td>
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

      <DeleteModal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}