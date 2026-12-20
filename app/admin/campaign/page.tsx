// app/admin/campaign/page.tsx
'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useAdminData } from '@/context/AdminDataContext';
import DeleteModal from '@/components/delete-modal';
import type { Campaign } from '@/types';

function getTodayWibDateKey() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export default function CampaignPage() {
  const { campaigns, updateCampaignStatus, deleteCampaign, globalSearch } = useAdminData();
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editingCampaignId, setEditingCampaignId] = useState<string | null>(null);
  const [editingStatus, setEditingStatus] = useState<Campaign['status']>('Aktif');

  const todayWib = getTodayWibDateKey();
  const editingCampaign = campaigns.find((c) => c.campaign_id === editingCampaignId) || null;
  const isEditingExpired = Boolean(editingCampaign?.end_at && editingCampaign.end_at < todayWib);

  const filtered = campaigns.filter((c) =>
    c.title.toLowerCase().includes(globalSearch.toLowerCase())
  );

  const handleConfirmDelete = () => {
    if (deleteId) {
      deleteCampaign(deleteId);
      setDeleteId(null);
    }
  };

  const openEditStatus = (campaign: Campaign) => {
    setEditingCampaignId(campaign.campaign_id);
    setEditingStatus(campaign.status);
  };

  const handleSaveStatus = () => {
    if (!editingCampaignId) return;
    updateCampaignStatus(editingCampaignId, editingStatus);
    setEditingCampaignId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Campaign</h1>
        <div className="flex flex-wrap items-center gap-3">
          <a
            href="https://ybm-brilian-gis.mnaufalrizqullahabsil.workers.dev/crowdfunding"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold text-[#1E52A8] hover:underline"
          >
            Lihat halaman publik ↗
          </a>
          <Link
            href="/admin/campaign/tambah"
            className="w-full sm:w-auto text-center px-4 py-2.5 bg-[#1E52A8] text-white text-xs font-semibold rounded-lg"
          >
            + Tambah Campaign
          </Link>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-[0_10px_26px_rgba(0,0,0,0.22)] overflow-hidden">
        <div className="bg-[#1E52A8] px-5 py-3.5 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">Daftar Campaign</h3>
            <p className="text-xs text-blue-100">Kelola campaign galang dana aktif & selesai</p>
          </div>
          <span className="px-2.5 py-1 bg-white/15 text-white rounded-full text-xs font-medium">
            {filtered.length} Campaign
          </span>
        </div>
        <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left border-collapse">
          <thead>
            <tr className="bg-gray-50 text-[11px] font-semibold text-gray-500 uppercase border-b border-gray-100">
              <th className="py-3 px-6">No</th>
              <th className="py-3 px-4">Foto</th>
              <th className="py-3 px-4">Nama Campaign</th>
              <th className="py-3 px-4">Tanggal</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-6 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 text-xs">
            {filtered.map((item, idx) => (
              <tr key={item.campaign_id} className="hover:bg-gray-50">
                <td className="py-3.5 px-6 text-gray-500">{idx + 1}</td>
                <td className="py-3.5 px-4">
                  {item.thumbnail_url ? (
                    <Image
                      src={item.thumbnail_url}
                      alt={`Thumbnail ${item.title}`}
                      width={64}
                      height={44}
                      unoptimized
                      className="h-11 w-16 rounded-md border border-gray-200 object-cover"
                    />
                  ) : (
                    <span className="text-gray-400">-</span>
                  )}
                </td>
                <td className="py-3.5 px-4 font-semibold text-gray-800">{item.title}</td>
                <td className="py-3.5 px-4 text-gray-500">
                  {item.start_at} s/d {item.end_at}
                </td>
                <td className="py-3.5 px-4">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                      item.status === 'Aktif'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-blue-50 text-blue-700'
                    }`}
                  >
                    {item.status}
                  </span>
                </td>
                <td className="py-3.5 px-6 text-right">
                  <div className="flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => openEditStatus(item)}
                      className="text-[#1E52A8] hover:underline font-medium"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteId(item.campaign_id)}
                      className="text-red-600 hover:underline font-medium"
                    >
                      🗑 Hapus
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-gray-400">
                  Tidak ada campaign yang sesuai pencarian.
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

      {editingCampaignId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[1px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-campaign-status-title"
            className="mx-4 w-full max-w-md rounded-xl bg-white p-6 shadow-lg"
          >
            <h2 id="edit-campaign-status-title" className="mb-4 text-base font-bold text-gray-900">
              Ubah Status Campaign
            </h2>
            <label htmlFor="campaign-status" className="mb-1 block text-xs font-medium text-gray-700">
              Status
            </label>
            <select
              id="campaign-status"
              value={isEditingExpired ? 'Selesai' : editingStatus}
              disabled={isEditingExpired}
              onChange={(event) => setEditingStatus(event.target.value as Campaign['status'])}
              className={`w-full rounded-lg border border-gray-300 px-3.5 py-2 text-xs text-black ${
                isEditingExpired ? 'bg-gray-100 cursor-not-allowed' : 'bg-white'
              }`}
            >
              <option value="Aktif">Aktif</option>
              <option value="Selesai">Selesai</option>
            </select>
            {isEditingExpired && (
              <p className="mt-2 text-[11px] text-amber-700">
                Tanggal berakhir campaign ini ({editingCampaign?.end_at}) sudah terlewati, sehingga
                status otomatis dikunci ke <strong>Selesai</strong>.
              </p>
            )}
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setEditingCampaignId(null)}
                className="rounded-lg border border-gray-200 px-4 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveStatus}
                className="rounded-lg bg-[#1E52A8] px-5 py-2 text-xs font-medium text-white hover:bg-[#163f82]"
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}