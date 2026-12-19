import { createClient } from '@supabase/supabase-js';

const MAX_PDF_BYTES = 4 * 1024 * 1024; // 4 MB (aman untuk batas body Vercel 4.5 MB)
const DEFAULT_FOLDER_NAME = 'Berita Acara Penyaluran - SIGAP ZIS';

function sanitizeFileSegment(value: string, maxLength = 60): string {
  return value
    .trim()
    .replace(/[\/\\:*?"<>|]+/g, '-')
    .replace(/\s+/g, '_')
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .replace(/-+/g, '-')
    .replace(/_+/g, '_')
    .replace(/^[_.-]+|[_.-]+$/g, '')
    .slice(0, maxLength);
}

function buildPdfFileName(originalName: string, noBeritaAcara?: string, title?: string): string {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const cleanCode = noBeritaAcara ? sanitizeFileSegment(noBeritaAcara, 40) : '';
  const cleanTitle = title ? sanitizeFileSegment(title, 45) : '';
  const baseOriginal = sanitizeFileSegment(originalName.replace(/\.pdf$/i, ''), 45);

  const parts = ['BA', cleanCode || cleanTitle || baseOriginal || 'Penyaluran', dateStamp];
  return `${parts.filter(Boolean).join('_')}.pdf`;
}

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get('authorization');
    const accessToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!accessToken) {
      return Response.json(
        { error: 'Sesi admin tidak valid. Silakan login ulang terlebih dahulu.' },
        { status: 401 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) {
      return Response.json(
        { error: 'Konfigurasi Supabase pada server belum lengkap.' },
        { status: 500 }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseKey, {
      global: {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser(accessToken);

    if (userError || !user) {
      return Response.json(
        { error: 'Sesi login telah berakhir. Silakan login ulang.' },
        { status: 401 }
      );
    }

    const { data: adminRow, error: adminError } = await supabase
      .from('admin')
      .select('id')
      .eq('id', user.id)
      .maybeSingle();

    if (adminError || !adminRow) {
      return Response.json(
        { error: 'Akun Anda tidak memiliki izin admin untuk mengunggah Berita Acara.' },
        { status: 403 }
      );
    }

    const appsScriptUrl = process.env.GDRIVE_APPS_SCRIPT_URL?.trim();
    if (!appsScriptUrl) {
      return Response.json(
        {
          error:
            'Koneksi Google Drive (GDRIVE_APPS_SCRIPT_URL) belum dikonfigurasi. Deploy script Google Apps Script di akun sigapzis1@gmail.com lalu isi GDRIVE_APPS_SCRIPT_URL di .env.local dan Vercel.',
        },
        { status: 503 }
      );
    }

    const formData = await request.formData();
    const fileEntry = formData.get('file');
    const noBeritaAcara = String(formData.get('noBeritaAcara') ?? '').trim();
    const title = String(formData.get('title') ?? '').trim();

    if (!(fileEntry instanceof File)) {
      return Response.json({ error: 'File PDF Berita Acara tidak ditemukan.' }, { status: 400 });
    }

    const isPdf =
      fileEntry.type === 'application/pdf' || fileEntry.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      return Response.json(
        { error: 'Format file Berita Acara harus berupa PDF (.pdf).' },
        { status: 400 }
      );
    }

    if (fileEntry.size <= 0) {
      return Response.json({ error: 'File PDF kosong.' }, { status: 400 });
    }

    if (fileEntry.size > MAX_PDF_BYTES) {
      return Response.json(
        { error: 'Ukuran file PDF Berita Acara maksimal 4 MB.' },
        { status: 400 }
      );
    }

    const arrayBuffer = await fileEntry.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString('base64');
    const fileName = buildPdfFileName(fileEntry.name, noBeritaAcara, title);

    const driveResponse = await fetch(appsScriptUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      redirect: 'follow',
      body: JSON.stringify({
        secret: process.env.GDRIVE_UPLOAD_SECRET?.trim() || '',
        fileName,
        mimeType: 'application/pdf',
        folderName: process.env.GDRIVE_FOLDER_NAME?.trim() || DEFAULT_FOLDER_NAME,
        folderId: process.env.GDRIVE_FOLDER_ID?.trim() || '',
        base64Data,
      }),
    });

    const rawText = await driveResponse.text();
    let parsed: {
      ok?: boolean;
      error?: string;
      fileId?: string;
      fileName?: string;
      webViewLink?: string;
      downloadUrl?: string;
    };

    try {
      parsed = JSON.parse(rawText);
    } catch {
      return Response.json(
        {
          error:
            'Respon dari Google Apps Script tidak valid. Pastikan Web App di-deploy dengan akses "Anyone" pada akun sigapzis1@gmail.com.',
        },
        { status: 502 }
      );
    }

    if (!driveResponse.ok || !parsed.ok || !parsed.webViewLink) {
      return Response.json(
        {
          error:
            parsed.error ||
            'Gagal mengunggah PDF Berita Acara ke Google Drive akun sigapzis.',
        },
        { status: 502 }
      );
    }

    return Response.json({
      url: parsed.webViewLink,
      downloadUrl: parsed.downloadUrl || parsed.webViewLink,
      fileId: parsed.fileId,
      fileName: parsed.fileName || fileName,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Terjadi kesalahan saat mengunggah PDF ke Google Drive.';
    return Response.json({ error: message }, { status: 500 });
  }
}
