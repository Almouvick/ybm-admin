// context/AdminDataContext.tsx
'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  Pillar,
  PillarName,
  Program,
  Campaign,
  Disbursement,
  GalleryEvidence,
} from '@/types';

export interface CreateProgramInput extends Omit<Program, 'program_id' | 'published_at'> {
  thumbnailFile?: File;
  bannerFile?: File;
}

export interface CreateCampaignInput extends Omit<Campaign, 'campaign_id'> {
  thumbnailFile?: File;
}

export interface CreateDisbursementInput extends Omit<Disbursement, 'disbursement_id' | 'status'> {
  thumbnailFile?: File;
  beritaAcaraPdfFile?: File;
}

export interface CreateGalleryInput extends Omit<GalleryEvidence, 'evidence_id'> {
  imageFile?: File;
}

interface AdminDataContextType {
  pillars: Pillar[];
  programs: Program[];
  campaigns: Campaign[];
  disbursements: Disbursement[];
  galleries: GalleryEvidence[];
  isLoading: boolean;
  globalSearch: string;
  setGlobalSearch: (query: string) => void;
  refreshData: () => Promise<void>;
  addProgram: (program: CreateProgramInput) => Promise<void>;
  deleteProgram: (id: string) => Promise<void>;
  addCampaign: (campaign: CreateCampaignInput) => Promise<void>;
  updateCampaignStatus: (id: string, status: Campaign['status']) => Promise<void>;
  deleteCampaign: (id: string) => Promise<void>;
  addDisbursement: (disbursement: CreateDisbursementInput) => Promise<void>;
  updateDisbursementReportedAmount: (
    id: string,
    reportedAmount: number,
    options?: { returnRemainder?: boolean; note?: string }
  ) => Promise<void>;
  updateDisbursementThumbnail: (id: string, file: File) => Promise<void>;
  deleteDisbursement: (id: string) => Promise<void>;
  addGallery: (gallery: CreateGalleryInput) => Promise<void>;
  deleteGallery: (id: string) => Promise<void>;
}

const AdminDataContext = createContext<AdminDataContextType | undefined>(undefined);

const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function formatDisplayDate(value?: string | null): string {
  if (!value) return '-';
  const isoMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    return `${Number(day)} ${monthLabels[Number(month) - 1]} ${year}`;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${date.getDate()} ${monthLabels[date.getMonth()]} ${date.getFullYear()}`;
}

function toIsoDateOnly(value?: string | null): string {
  if (!value) return '';
  const match = value.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || 'item'}-${suffix}`;
}

function mapProgramStatusFromDb(status: string): Program['status'] {
  if (status === 'terjadwal') return 'Terjadwal';
  if (status === 'selesai' || status === 'arsip') return 'Selesai';
  return 'Aktif';
}

function mapProgramStatusToDb(status: Program['status']): string {
  if (status === 'Terjadwal') return 'terjadwal';
  if (status === 'Selesai') return 'selesai';
  return 'aktif';
}

function isCampaignExpiredByTimestamp(selesaiPada?: string | null): boolean {
  if (!selesaiPada) return false;
  const endTime = new Date(selesaiPada).getTime();
  if (Number.isNaN(endTime)) return false;
  return endTime < Date.now();
}

function mapCampaignStatusFromDb(status: string, selesaiPada?: string | null): Campaign['status'] {
  if (status === 'selesai' || status === 'batal') return 'Selesai';
  if (isCampaignExpiredByTimestamp(selesaiPada)) return 'Selesai';
  return 'Aktif';
}

function mapCampaignStatusToDb(status: Campaign['status']): string {
  return status === 'Selesai' ? 'selesai' : 'aktif';
}

function mapDisbursementStatusFromDb(status: string): Disbursement['status'] {
  if (status === 'terjadwal') return 'Terjadwal';
  if (status === 'terverifikasi') return 'Proses';
  if (status === 'draf') return 'Draft';
  return 'Tersalur';
}

async function uploadToStorage(bucket: string, folder: string, file: File): Promise<string> {
  const supabase = createClient();
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    upsert: false,
  });
  if (error) throw new Error(`Gagal mengunggah file: ${error.message}`);

  if (bucket === 'disbursement-private') {
    return path;
  }
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

async function uploadBeritaAcaraPdfToDrive(
  file: File,
  meta: { noBeritaAcara?: string; title?: string }
): Promise<string> {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new Error('Sesi admin tidak ditemukan. Silakan login ulang sebelum mengunggah PDF.');
  }

  const formData = new FormData();
  formData.append('file', file);
  if (meta.noBeritaAcara) formData.append('noBeritaAcara', meta.noBeritaAcara);
  if (meta.title) formData.append('title', meta.title);

  const response = await fetch('/api/upload-berita-acara', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.access_token}`,
    },
    body: formData,
  });

  const result = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!response.ok || !result.url) {
    throw new Error(
      result.error || 'Gagal mengunggah PDF Berita Acara ke Google Drive akun sigapzis.'
    );
  }
  return result.url;
}

export function AdminDataProvider({ children }: { children: ReactNode }) {
  const [pillars, setPillars] = useState<Pillar[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [disbursements, setDisbursements] = useState<Disbursement[]>([]);
  const [galleries, setGalleries] = useState<GalleryEvidence[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [globalSearch, setGlobalSearch] = useState<string>('');

  const refreshData = useCallback(async () => {
    const supabase = createClient();
    setIsLoading(true);
    try {
      const [pilarRes, programRes, kampanyeRes, penyaluranRes, buktiRes] = await Promise.all([
        supabase.from('pilar').select('id, nama, slug, urutan').order('urutan', { ascending: true }),
        supabase
          .from('program')
          .select('id, pilar_id, nama, deskripsi, status, terbit_pada, jadwal_terbit_pada, thumbnail_url, banner_url, pilar(nama)')
          .order('nama', { ascending: true }),
        supabase
          .from('kampanye')
          .select('id, program_id, slug, judul, target_dana, kategori, urgensi, foto_url, mulai_pada, selesai_pada, status')
          .order('dibuat_pada', { ascending: false }),
        supabase
          .from('penyaluran')
          .select(
            'id, slug, program_id, kampanye_id, lokasi_id, judul, deskripsi, catatan, no_berita_acara, berita_acara_pdf_url, nominal, sumber_dompet, dana_dilaporkan, jumlah_penerima, satuan_penerima, jenis_bantuan, foto_url, tanggal_salur, status, terbit_pada, program(nama, pilar_id, pilar(nama)), lokasi(provinsi, kota_kabupaten, kecamatan, desa, lat, lng), rincian_penyaluran(id, uraian, nominal, urutan, rincian_rekening_penerima(no_rekening, atas_nama))'
          )
          .order('tanggal_salur', { ascending: false }),
        supabase
          .from('bukti_penyaluran')
          .select(
            'id, penyaluran_id, file_path, jenis, visibilitas, deskripsi, diunggah_pada, penyaluran(judul, program_id, program(nama), lokasi(kota_kabupaten))'
          )
          .order('diunggah_pada', { ascending: false }),
      ]);

      const pilarById = new Map<string, PillarName>();
      if (pilarRes.data) {
        pilarRes.data.forEach((row) => {
          pilarById.set(row.id, row.nama as PillarName);
        });
        setPillars(
          pilarRes.data.map((row) => ({
            pillar_id: row.id,
            name: row.nama as PillarName,
            slug: row.slug,
          }))
        );
      }

      const programById = new Map<string, { nama: string; pilar_name: PillarName }>();
      if (programRes.data) {
        setPrograms(
          programRes.data.map((row) => {
            const pilarJoin = Array.isArray(row.pilar) ? row.pilar[0] : row.pilar;
            const resolvedPillar =
              (pilarJoin?.nama as PillarName) ||
              pilarById.get(row.pilar_id) ||
              'Sosial Kemanusiaan';
            programById.set(row.id, { nama: row.nama, pilar_name: resolvedPillar });
            return {
              program_id: row.id,
              pillar_id: row.pilar_id,
              pillar_name: resolvedPillar,
              name: row.nama,
              description: row.deskripsi || '',
              status: mapProgramStatusFromDb(row.status),
              published_at: formatDisplayDate(row.terbit_pada || row.jadwal_terbit_pada),
              scheduled_publish_at: row.jadwal_terbit_pada ? toIsoDateOnly(row.jadwal_terbit_pada) : undefined,
              thumbnail_url: row.thumbnail_url || undefined,
              banner_url: row.banner_url || undefined,
            };
          })
        );
      }

      if (kampanyeRes.data) {
        const expiredActiveIds = kampanyeRes.data
          .filter((row) => row.status === 'aktif' && isCampaignExpiredByTimestamp(row.selesai_pada))
          .map((row) => row.id);

        if (expiredActiveIds.length > 0) {
          void supabase
            .from('kampanye')
            .update({ status: 'selesai' })
            .in('id', expiredActiveIds);
        }

        setCampaigns(
          kampanyeRes.data.map((row) => ({
            campaign_id: row.id,
            program_id: row.program_id || undefined,
            slug: row.slug,
            title: row.judul,
            target_amount: Number(row.target_dana),
            category: row.kategori,
            urgency: row.urgensi,
            thumbnail_url: row.foto_url || undefined,
            start_at: toIsoDateOnly(row.mulai_pada),
            end_at: toIsoDateOnly(row.selesai_pada),
            status: mapCampaignStatusFromDb(row.status, row.selesai_pada),
          }))
        );
      }

      if (penyaluranRes.data) {
        setDisbursements(
          penyaluranRes.data.map((row) => {
            const progJoin = Array.isArray(row.program) ? row.program[0] : row.program;
            const pilarJoin = progJoin
              ? Array.isArray(progJoin.pilar)
                ? progJoin.pilar[0]
                : progJoin.pilar
              : null;
            const lokJoin = Array.isArray(row.lokasi) ? row.lokasi[0] : row.lokasi;
            const progFromMap = programById.get(row.program_id);
            const resolvedPillarName =
              (pilarJoin?.nama as PillarName) ||
              (progJoin?.pilar_id ? pilarById.get(progJoin.pilar_id) : undefined) ||
              progFromMap?.pilar_name ||
              'Sosial Kemanusiaan';
            return {
              disbursement_id: row.id,
              program_id: row.program_id,
              program_name: progJoin?.nama || progFromMap?.nama || 'Program ZIS',
              pillar_name: resolvedPillarName,
              campaign_id: row.kampanye_id || undefined,
              location_id: row.lokasi_id,
              location_name: lokJoin?.kota_kabupaten || '-',
              title: row.judul,
              no_berita_acara: row.no_berita_acara || undefined,
              berita_acara_pdf_url: row.berita_acara_pdf_url || undefined,
              assistance_type: Array.isArray(row.jenis_bantuan) ? row.jenis_bantuan.join(', ') : '',
              description: row.deskripsi || undefined,
              notes: row.catatan || undefined,
              amount: Number(row.nominal),
              reported_amount: Number(row.dana_dilaporkan ?? 0),
              source_wallet: (row.sumber_dompet === 'crowdfunding' ? 'crowdfunding' : 'reguler'),
              items: Array.isArray(row.rincian_penyaluran)
                ? [...row.rincian_penyaluran]
                    .sort((a, b) => Number(a.urutan) - Number(b.urutan))
                    .map((item) => {
                      const rekJoin = Array.isArray(item.rincian_rekening_penerima)
                        ? item.rincian_rekening_penerima[0]
                        : item.rincian_rekening_penerima;
                      return {
                        id: item.id,
                        description: item.uraian,
                        amount: Number(item.nominal),
                        order: Number(item.urutan),
                        recipient_account_number: rekJoin?.no_rekening || undefined,
                        recipient_account_name: rekJoin?.atas_nama || undefined,
                      };
                    })
                : [],
              beneficiary_count: Number(row.jumlah_penerima),
              beneficiary_unit: row.satuan_penerima,
              disbursed_at: formatDisplayDate(row.tanggal_salur),
              status: mapDisbursementStatusFromDb(row.status),
              thumbnail_url: row.foto_url || undefined,
              province: lokJoin?.provinsi,
              regency_city: lokJoin?.kota_kabupaten,
              district: lokJoin?.kecamatan || undefined,
              village: lokJoin?.desa || undefined,
              latitude: lokJoin?.lat !== undefined ? Number(lokJoin.lat) : undefined,
              longitude: lokJoin?.lng !== undefined ? Number(lokJoin.lng) : undefined,
            };
          })
        );
      }

      if (buktiRes.data) {
        setGalleries(
          buktiRes.data.map((row) => {
            const penyJoin = Array.isArray(row.penyaluran) ? row.penyaluran[0] : row.penyaluran;
            const progJoin = penyJoin
              ? Array.isArray(penyJoin.program)
                ? penyJoin.program[0]
                : penyJoin.program
              : null;
            const lokJoin = penyJoin
              ? Array.isArray(penyJoin.lokasi)
                ? penyJoin.lokasi[0]
                : penyJoin.lokasi
              : null;
            return {
              evidence_id: row.id,
              disbursement_id: row.penyaluran_id,
              disbursement_title: penyJoin?.judul,
              program_id: penyJoin?.program_id || undefined,
              program_name: progJoin?.nama || penyJoin?.judul || 'Kegiatan Penyaluran',
              location_name: lokJoin?.kota_kabupaten || '-',
              description: row.deskripsi || undefined,
              uploaded_at: formatDisplayDate(row.diunggah_pada),
              file_path: row.file_path,
              visibility: row.visibilitas === 'privat' ? 'internal' : 'public',
            };
          })
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const addProgram = async (newProg: CreateProgramInput) => {
    const supabase = createClient();
    const matchedPillar = pillars.find(
      (p) => p.pillar_id === newProg.pillar_id || p.name === newProg.pillar_name
    );
    const pillarId = matchedPillar?.pillar_id || pillars[0]?.pillar_id;
    if (!pillarId) throw new Error('Data pilar tidak ditemukan di database.');

    let thumbnailUrl = newProg.thumbnail_url;
    if (newProg.thumbnailFile) {
      thumbnailUrl = await uploadToStorage('campaign-media', 'program-thumbnails', newProg.thumbnailFile);
    }

    let bannerUrl = newProg.banner_url;
    if (newProg.bannerFile) {
      bannerUrl = await uploadToStorage('campaign-media', 'program-banners', newProg.bannerFile);
    }

    const nowIso = new Date().toISOString();
    const { error } = await supabase.from('program').insert({
      pilar_id: pillarId,
      nama: newProg.name,
      deskripsi: newProg.description,
      status: mapProgramStatusToDb(newProg.status),
      terbit_pada: newProg.status === 'Aktif' ? nowIso : null,
      jadwal_terbit_pada: newProg.scheduled_publish_at
        ? new Date(`${newProg.scheduled_publish_at}T00:00:00Z`).toISOString()
        : null,
      thumbnail_url: thumbnailUrl || null,
      banner_url: bannerUrl || null,
    });

    if (error) throw new Error(error.message);
    await refreshData();
  };

  const deleteProgram = async (id: string) => {
    const supabase = createClient();
    const { error } = await supabase.from('program').delete().eq('id', id);
    if (error) throw new Error(error.message);
    await refreshData();
  };

  const addCampaign = async (newCamp: CreateCampaignInput) => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Sesi admin tidak ditemukan.');

    let fotoUrl = newCamp.thumbnail_url;
    if (newCamp.thumbnailFile) {
      fotoUrl = await uploadToStorage('campaign-media', 'campaigns', newCamp.thumbnailFile);
    }

    const startIso = new Date(`${newCamp.start_at}T00:00:00+07:00`).toISOString();
    const endIso = new Date(`${newCamp.end_at}T23:59:59+07:00`).toISOString();
    const resolvedStatus: Campaign['status'] = isCampaignExpiredByTimestamp(endIso)
      ? 'Selesai'
      : newCamp.status;

    const { error } = await supabase.from('kampanye').insert({
      program_id: newCamp.program_id || null,
      slug: newCamp.slug || slugify(newCamp.title),
      judul: newCamp.title,
      kategori: newCamp.category || 'krisis_kemanusiaan',
      urgensi: newCamp.urgency || 'mendesak',
      foto_url: fotoUrl || null,
      target_dana: newCamp.target_amount && newCamp.target_amount > 0 ? newCamp.target_amount : 10000000,
      mulai_pada: startIso,
      selesai_pada: endIso,
      status: mapCampaignStatusToDb(resolvedStatus),
      dibuat_oleh: user.id,
    });

    if (error) throw new Error(error.message);
    await refreshData();
  };

  const updateCampaignStatus = async (id: string, status: Campaign['status']) => {
    const supabase = createClient();
    const { error } = await supabase
      .from('kampanye')
      .update({ status: mapCampaignStatusToDb(status) })
      .eq('id', id);
    if (error) throw new Error(error.message);
    await refreshData();
  };

  const deleteCampaign = async (id: string) => {
    const supabase = createClient();
    const { error } = await supabase.from('kampanye').delete().eq('id', id);
    if (error) throw new Error(error.message);
    await refreshData();
  };

  const addDisbursement = async (newDisb: CreateDisbursementInput) => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Sesi admin tidak ditemukan.');

    const title = newDisb.title?.trim() || `${newDisb.program_name} - ${newDisb.location_name}`;

    // Unggah PDF Berita Acara ke Google Drive akun sigapzis terlebih dahulu sebelum insert DB
    let beritaAcaraPdfUrl = newDisb.berita_acara_pdf_url;
    if (newDisb.beritaAcaraPdfFile) {
      beritaAcaraPdfUrl = await uploadBeritaAcaraPdfToDrive(newDisb.beritaAcaraPdfFile, {
        noBeritaAcara: newDisb.no_berita_acara,
        title,
      });
    }

    const { data: lokasiRow, error: lokasiError } = await supabase
      .from('lokasi')
      .insert({
        provinsi: newDisb.province || 'Jawa Barat',
        kota_kabupaten: newDisb.regency_city || newDisb.location_name,
        kecamatan: newDisb.district || null,
        desa: newDisb.village || null,
        lat: newDisb.latitude ?? -6.9175,
        lng: newDisb.longitude ?? 107.6191,
        tingkat_presisi: newDisb.village ? 'desa' : newDisb.district ? 'kecamatan' : 'kabupaten',
      })
      .select('id')
      .single();

    if (lokasiError || !lokasiRow) {
      throw new Error(lokasiError?.message || 'Gagal menyimpan lokasi penyaluran.');
    }

    let fotoUrl = newDisb.thumbnail_url;
    if (newDisb.thumbnailFile) {
      fotoUrl = await uploadToStorage('disbursement-public', 'penyaluran', newDisb.thumbnailFile);
    }

    const todayKey = new Date().toISOString().slice(0, 10);
    const isScheduled = newDisb.disbursed_at > todayKey;
    const dbStatus = isScheduled ? 'terjadwal' : 'terbit';

    const { data: insertedPenyaluran, error } = await supabase
      .from('penyaluran')
      .insert({
        slug: slugify(title),
        program_id: newDisb.program_id,
        kampanye_id: newDisb.campaign_id || null,
        lokasi_id: lokasiRow.id,
        judul: title,
        deskripsi: newDisb.description || null,
        catatan: newDisb.notes || null,
        no_berita_acara: newDisb.no_berita_acara?.trim() || null,
        berita_acara_pdf_url: beritaAcaraPdfUrl || null,
        nominal: newDisb.amount,
        sumber_dompet: newDisb.source_wallet || 'reguler',
        dana_dilaporkan: newDisb.reported_amount ?? 0,
        jumlah_penerima: newDisb.beneficiary_count,
        satuan_penerima: newDisb.beneficiary_unit?.trim() || 'Penerima Manfaat',
        jenis_bantuan: [newDisb.assistance_type],
        foto_url: fotoUrl || null,
        tanggal_salur: newDisb.disbursed_at,
        status: dbStatus,
        dibuat_oleh: user.id,
        diverifikasi_oleh: dbStatus === 'terbit' ? user.id : null,
        terbit_pada: dbStatus === 'terbit' ? new Date().toISOString() : null,
      })
      .select('id')
      .single();

    if (error || !insertedPenyaluran) {
      throw new Error(error?.message || 'Gagal menyimpan data penyaluran.');
    }

    const validItems = (newDisb.items || []).filter(
      (item) => item.description.trim().length > 0 && item.amount >= 0
    );

    if (validItems.length > 0) {
      const { data: insertedRincian, error: rincianError } = await supabase
        .from('rincian_penyaluran')
        .insert(
          validItems.map((item, idx) => ({
            penyaluran_id: insertedPenyaluran.id,
            uraian: item.description.trim(),
            nominal: Math.round(item.amount),
            urutan: idx + 1,
          }))
        )
        .select('id, urutan');

      if (rincianError) {
        throw new Error(`Penyaluran tersimpan, tetapi gagal menyimpan rincian: ${rincianError.message}`);
      }

      if (insertedRincian && insertedRincian.length > 0) {
        const rekeningPayload = insertedRincian
          .map((insertedRow) => {
            const src = validItems[Number(insertedRow.urutan) - 1];
            const noRek = src?.recipient_account_number?.trim() || null;
            const atasNama = src?.recipient_account_name?.trim() || null;
            if (!noRek && !atasNama) return null;
            return {
              rincian_penyaluran_id: insertedRow.id,
              no_rekening: noRek,
              atas_nama: atasNama,
            };
          })
          .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

        if (rekeningPayload.length > 0) {
          const { error: rekError } = await supabase
            .from('rincian_rekening_penerima')
            .insert(rekeningPayload);
          if (rekError) {
            throw new Error(
              `Rincian tersimpan, tetapi gagal menyimpan rekening penerima: ${rekError.message}`
            );
          }
        }
      }
    }

    await refreshData();
  };

  const updateDisbursementReportedAmount = async (
    id: string,
    reportedAmount: number,
    options?: { returnRemainder?: boolean; note?: string }
  ) => {
    const supabase = createClient();
    const cleanAmount = Math.max(0, Math.round(reportedAmount));

    const payload: Record<string, unknown> = {
      dana_dilaporkan: cleanAmount,
    };

    if (options?.returnRemainder) {
      if (cleanAmount <= 0) {
        throw new Error('Dana dilaporkan harus lebih dari Rp 0 untuk menyesuaikan saldo dompet.');
      }
      payload.nominal = cleanAmount;
      if (options.note) {
        payload.catatan = options.note;
      }
    }

    const { error } = await supabase.from('penyaluran').update(payload).eq('id', id);
    if (error) throw new Error(error.message);
    await refreshData();
  };

  const updateDisbursementThumbnail = async (id: string, file: File) => {
    const supabase = createClient();
    const fotoUrl = await uploadToStorage('disbursement-public', 'penyaluran', file);
    const { error } = await supabase
      .from('penyaluran')
      .update({ foto_url: fotoUrl })
      .eq('id', id);
    if (error) throw new Error(error.message);
    await refreshData();
  };

  const deleteDisbursement = async (id: string) => {
    const supabase = createClient();
    const { error } = await supabase.from('penyaluran').delete().eq('id', id);
    if (error) throw new Error(error.message);
    await refreshData();
  };

  const addGallery = async (newGal: CreateGalleryInput) => {
    const supabase = createClient();
    if (!newGal.disbursement_id) {
      throw new Error('Pilih penyaluran terkait terlebih dahulu.');
    }

    const bucket = newGal.visibility === 'internal' ? 'disbursement-private' : 'disbursement-public';
    let filePath = newGal.file_path;
    if (newGal.imageFile) {
      filePath = await uploadToStorage(bucket, 'galeri', newGal.imageFile);
    }

    const { error } = await supabase.from('bukti_penyaluran').insert({
      penyaluran_id: newGal.disbursement_id,
      file_path: filePath,
      jenis: 'foto',
      visibilitas: newGal.visibility === 'internal' ? 'privat' : 'publik',
      urutan: 1,
      deskripsi: newGal.description || null,
      diunggah_pada: newGal.uploaded_at
        ? new Date(`${newGal.uploaded_at}T00:00:00Z`).toISOString()
        : new Date().toISOString(),
    });

    if (error) throw new Error(error.message);
    await refreshData();
  };

  const deleteGallery = async (id: string) => {
    const supabase = createClient();
    const { error } = await supabase.from('bukti_penyaluran').delete().eq('id', id);
    if (error) throw new Error(error.message);
    await refreshData();
  };

  return (
    <AdminDataContext.Provider
      value={{
        pillars,
        programs,
        campaigns,
        disbursements,
        galleries,
        isLoading,
        globalSearch,
        setGlobalSearch,
        refreshData,
        addProgram,
        deleteProgram,
        addCampaign,
        updateCampaignStatus,
        deleteCampaign,
        addDisbursement,
        updateDisbursementReportedAmount,
        updateDisbursementThumbnail,
        deleteDisbursement,
        addGallery,
        deleteGallery,
      }}
    >
      {children}
    </AdminDataContext.Provider>
  );
}

export function useAdminData() {
  const context = useContext(AdminDataContext);
  if (!context) {
    throw new Error('useAdminData must be used within an AdminDataProvider');
  }
  return context;
}
