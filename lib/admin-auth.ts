import { createClient } from '@/lib/supabase/client';

export interface AdminProfile {
  id: string;
  nama_lengkap: string;
  peran: 'super_admin' | 'keuangan' | 'petugas_lapangan' | 'auditor';
  aktif: boolean;
}

export async function getActiveAdminProfile(): Promise<AdminProfile | null> {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return null;

    const { data: admin, error } = await supabase
      .from('admin')
      .select('id, nama_lengkap, peran, aktif')
      .eq('id', user.id)
      .maybeSingle();

    if (error || !admin || !admin.aktif) return null;
    return admin as AdminProfile;
  } catch {
    return null;
  }
}

export async function signInAdmin(email: string, password: string): Promise<{ error?: string }> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error || !data.user) {
      return { error: error?.message || 'Email atau kata sandi tidak sesuai.' };
    }

    const { data: admin, error: adminError } = await supabase
      .from('admin')
      .select('id, aktif')
      .eq('id', data.user.id)
      .maybeSingle();

    if (adminError) {
      await supabase.auth.signOut();
      return { error: `Gagal memverifikasi akses admin: ${adminError.message}` };
    }

    if (!admin || !admin.aktif) {
      await supabase.auth.signOut();
      return { error: 'Akun ini belum terdaftar sebagai admin aktif di sistem.' };
    }

    return {};
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Terjadi kesalahan saat login.',
    };
  }
}

export async function endAdminSession() {
  const supabase = createClient();
  await supabase.auth.signOut();
}
