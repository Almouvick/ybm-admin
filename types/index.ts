// types/index.ts

export type PillarName = 'Pendidikan' | 'Ekonomi' | 'Kesehatan' | 'Dakwah' | 'Sosial Kemanusiaan';

export type CampaignCategory = 'bencana_alam' | 'medis_darurat' | 'krisis_kemanusiaan';
export type CampaignUrgency = 'darurat' | 'mendesak';

export interface Pillar {
  pillar_id: string;
  name: PillarName;
  slug: string;
}

export interface Program {
  program_id: string;
  pillar_id: string;
  pillar_name?: PillarName;
  name: string;
  description: string;
  status: 'Aktif' | 'Terjadwal' | 'Selesai';
  published_at: string;
  scheduled_publish_at?: string;
  thumbnail_url?: string;
  banner_url?: string;
}

export interface Campaign {
  campaign_id: string;
  program_id?: string;
  slug?: string;
  title: string;
  target_amount?: number;
  category?: CampaignCategory;
  urgency?: CampaignUrgency;
  thumbnail_url?: string;
  start_at: string;
  end_at: string;
  status: 'Aktif' | 'Selesai';
}

export interface Location {
  location_id: string;
  province: string;
  regency_city: string;
  district?: string;
  village?: string;
  latitude: number;
  longitude: number;
  precision_level?: 'kabupaten' | 'kecamatan' | 'desa';
}

export type WalletSource = 'reguler' | 'crowdfunding';

export interface DisbursementItem {
  id?: string;
  description: string;
  amount: number;
  order: number;
  recipient_account_number?: string;
  recipient_account_name?: string;
}

export interface Disbursement {
  disbursement_id: string;
  program_id: string;
  program_name: string;
  pillar_name: PillarName;
  campaign_id?: string;
  location_id: string;
  location_name: string;
  title?: string;
  no_berita_acara?: string;
  berita_acara_pdf_url?: string;
  assistance_type: string;
  description?: string;
  notes?: string;
  amount: number;
  reported_amount?: number;
  source_wallet?: WalletSource;
  items?: DisbursementItem[];
  beneficiary_count: number;
  beneficiary_unit?: string;
  disbursed_at: string;
  status: 'Tersalur' | 'Terjadwal' | 'Proses' | 'Draft';
  thumbnail_url?: string;
  province?: string;
  regency_city?: string;
  district?: string;
  village?: string;
  latitude?: number;
  longitude?: number;
}

export interface GalleryEvidence {
  evidence_id: string;
  disbursement_id?: string;
  disbursement_title?: string;
  program_id?: string;
  program_name: string;
  location_name: string;
  description?: string;
  uploaded_at: string;
  file_path: string;
  visibility?: 'public' | 'internal';
}
