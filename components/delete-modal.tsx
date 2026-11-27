// components/delete-modal.tsx
'use client';

import React from 'react';

interface DeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
}

export default function DeleteModal({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirmation',
}: DeleteModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[1px]">
      <div className="bg-white rounded-xl shadow-lg w-full max-w-md p-6 mx-4">
        <h3 className="text-base font-bold text-gray-900 mb-4">{title}</h3>

        <div className="flex items-start gap-3.5 mb-6">
          <div className="p-2 bg-red-50 text-red-600 rounded-lg shrink-0 mt-0.5">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </div>
          <div>
            <p className="text-sm font-semibold text-gray-800">
              Apakah Anda yakin ingin menghapus data ini?
            </p>
            <p className="text-xs text-gray-500 mt-1">
              Data yang telah dihapus tidak dapat dikembalikan.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-gray-200 rounded-lg text-xs font-medium text-gray-600 hover:bg-gray-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-5 py-2 bg-[#E11D48] hover:bg-red-700 text-white rounded-lg text-xs font-medium"
          >
            Hapus
          </button>
        </div>
      </div>
    </div>
  );
}