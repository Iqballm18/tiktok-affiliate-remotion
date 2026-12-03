/**
 * TikTok Affiliate Remotion - Google Drive Webhook
 * Mode Resumable Upload (Upload File 100% Asli Tanpa Kompresi)
 * Mendukung folder tujuan dinamis:
 * - Default (Video Review 4 Babak): 1PfohGzGpodBfZNutWbgZXSlryqu3Xw2D
 * - Video Bingkai (dikirim otomatis lewat folderId): 1Z3WBix3FGLofx_jTjaT4OQDF4de7Cdo-
 */

var DEFAULT_FOLDER_ID = "1PfohGzGpodBfZNutWbgZXSlryqu3Xw2D";

function doGet(e) {
  return ContentService.createTextOutput(JSON.stringify({
    status: "online",
    service: "TikTok Affiliate Remotion GDrive Uploader",
    resumableSupported: true,
    dynamicFolderSupported: true
  })).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    // Memastikan izin akses Drive aktif
    DriveApp.getRootFolder();

    var body = {};
    if (e.postData && e.postData.contents) {
      try { body = JSON.parse(e.postData.contents); } catch(_) {}
    }

    var rawFolderId = body.folderId || (e.parameter ? e.parameter.folderId : '') || '';
    var folderId = String(rawFolderId).trim() || DEFAULT_FOLDER_ID;

    var action = body.action || (e.parameter ? e.parameter.action : '') || '';
    var filename = body.filename || (e.parameter ? e.parameter.filename : '') || "video.mp4";
    var mimeType = body.mimeType || (e.parameter ? e.parameter.mimeType : '') || (e.parameter ? e.parameter.mimetype : '') || "video/mp4";
    var fileSize = body.fileSize || (e.parameter ? e.parameter.fileSize : 0);
    var data = body.data || (e.parameter ? e.parameter.data : null);

    // MODE RESUMABLE UPLOAD (100% FILE ASLI TANPA KOMPRESI)
    if (action === 'createSession' || !data) {
      var url = "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable";
      var metadata = {
        name: filename,
        mimeType: mimeType,
        parents: [folderId]
      };

      var token = ScriptApp.getOAuthToken();
      var res = UrlFetchApp.fetch(url, {
        method: "POST",
        headers: {
          "Authorization": "Bearer " + token,
          "Content-Type": "application/json; charset=UTF-8",
          "X-Upload-Content-Type": mimeType,
          "X-Upload-Content-Length": String(fileSize || 0)
        },
        payload: JSON.stringify(metadata),
        muteHttpExceptions: true
      });

      var headers = res.getAllHeaders();
      var sessionUrl = headers["Location"] || headers["location"];

      if (sessionUrl) {
        return ContentService.createTextOutput(JSON.stringify({
          success: true,
          mode: "resumable",
          folderId: folderId,
          sessionUrl: sessionUrl
        })).setMimeType(ContentService.MimeType.JSON);
      } else {
        return ContentService.createTextOutput(JSON.stringify({
          success: false,
          error: "Gagal membuat sesi upload: " + res.getContentText()
        })).setMimeType(ContentService.MimeType.JSON);
      }
    }

    // MODE FALLBACK (Base64)
    if (data) {
      var bytes = Utilities.base64Decode(data);
      var blob = Utilities.newBlob(bytes, mimeType, filename);
      var folder = DriveApp.getFolderById(folderId);
      var file = folder.createFile(blob);
      return ContentService.createTextOutput(JSON.stringify({
        success: true,
        mode: "base64",
        folderId: folderId,
        name: file.getName(),
        url: file.getUrl()
      })).setMimeType(ContentService.MimeType.JSON);
    }

  } catch(err) {
    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      error: err.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}
