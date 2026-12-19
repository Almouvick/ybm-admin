/**
 * Google Apps Script — Uploader PDF Berita Acara Penyaluran SIGAP ZIS
 *
 * Cara deploy (hanya sekali, di akun Google sigapzis1@gmail.com):
 * 1. Login browser dengan akun sigapzis1@gmail.com lalu buka https://script.google.com
 * 2. Klik "New project", beri nama "SIGAP ZIS - Upload Berita Acara PDF"
 * 3. Hapus isi default Code.gs lalu tempel seluruh kode di bawah ini
 * 4. Klik "Deploy" -> "New deployment"
 * 5. Pilih Type: "Web app"
 *    - Description : Upload Berita Acara PDF SIGAP ZIS
 *    - Execute as  : Me (sigapzis1@gmail.com)
 *    - Who has access : Anyone
 * 6. Klik "Deploy" -> "Authorize access" -> pilih sigapzis1@gmail.com -> Allow
 * 7. Salin "Web app URL" (berakhiran /exec) ke .env.local dan Vercel:
 *    GDRIVE_APPS_SCRIPT_URL=https://script.google.com/macros/s/.../exec
 *    GDRIVE_UPLOAD_SECRET=sigapzis-ba-upload-2026
 */

var UPLOAD_SECRET = 'sigapzis-ba-upload-2026';
var DEFAULT_FOLDER_NAME = 'Berita Acara Penyaluran - SIGAP ZIS';

function getOrCreateTargetFolder_(folderId, folderName) {
  if (folderId) {
    try {
      return DriveApp.getFolderById(folderId);
    } catch (err) {
      // Fallback ke nama folder jika folderId tidak ditemukan
    }
  }

  var targetName = folderName || DEFAULT_FOLDER_NAME;
  var existing = DriveApp.getFoldersByName(targetName);
  if (existing.hasNext()) {
    return existing.next();
  }
  return DriveApp.createFolder(targetName);
}

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return jsonResponse_({
    ok: true,
    service: 'SIGAP ZIS Google Drive PDF Uploader',
    defaultFolder: DEFAULT_FOLDER_NAME,
  });
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_({ ok: false, error: 'Body request kosong.' });
    }

    var body = JSON.parse(e.postData.contents);

    if (UPLOAD_SECRET && body.secret !== UPLOAD_SECRET) {
      return jsonResponse_({ ok: false, error: 'Secret upload Google Drive tidak cocok.' });
    }

    if (!body.base64Data || !body.fileName) {
      return jsonResponse_({ ok: false, error: 'base64Data dan fileName wajib diisi.' });
    }

    var mimeType = body.mimeType || 'application/pdf';
    var bytes = Utilities.base64Decode(body.base64Data);
    var blob = Utilities.newBlob(bytes, mimeType, body.fileName);

    var folder = getOrCreateTargetFolder_(body.folderId, body.folderName);
    var file = folder.createFile(blob);

    // Agar link PDF dapat langsung dibuka dari halaman Admin / Mitra
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

    var fileId = file.getId();
    return jsonResponse_({
      ok: true,
      fileId: fileId,
      fileName: file.getName(),
      folderName: folder.getName(),
      webViewLink: 'https://drive.google.com/file/d/' + fileId + '/view',
      downloadUrl: 'https://drive.google.com/uc?export=download&id=' + fileId,
    });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}
