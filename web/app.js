/* tasteskill / app.js
   TikTok Affiliate Video Studio — Pure Node & Product-Driven Controller
   Supports product JSONs, instant still preview, Gemini JSON import, direct uploads,
   supercharged Whisper AI subtitle corrections (merge, split, delete), and custom video output naming */

(function () {
  'use strict';

  // Application State
  const state = {
    products: [],
    activeProductId: null,
    currentProduct: null,
    activeVariantKey: 'v1',
    assets: {
      voiceOvers: [],
      videos: [],
      transcripts: []
    },
    activeTranscriptFile: null,
    activeTranscriptWords: [],
    isRendering: false,
    renderQueue: {
      activeJob: null,
      queue: [],
      activePercent: 0,
      activeEta: '',
    },
    importedProductCandidate: null,
    defaultWatermark: '',
    studioSubMode: 'storyboard',
    frameProjects: [],
    activeFrameProjectId: null,
    currentFrameProject: null,
    activeFrameVariantKey: 'v1',
    frameAssets: {
      videos: [],
      images: [],
      bgVideos: [],
      bgms: []
    }
  };

  // Helper DOM selector
  const $ = id => document.getElementById(id);

  const el = {
    // Header Navigation & Studio Tabs
    mainStudioTabs: $('mainStudioTabs'),
    tabStudio: $('tabStudio'),
    tabSubtitles: $('tabSubtitles'),
    tabPublic: $('tabPublic'),
    tabMerger: $('tabMerger'),
    headerPublicCount: $('headerPublicCount'),

    // Global Header Actions
    btnOpenGDriveModal: $('btnOpenGDriveModal'),
    gdriveHeaderStatusDot: $('gdriveHeaderStatusDot'),
    btnCopyGeminiPrompt: $('btnCopyGeminiPrompt'),
    btnOpenImportModal: $('btnOpenImportModal'),
    btnPreviewStill: $('btnPreviewStill'),
    btnStartRender: $('btnStartRender'),
    btnCancelRender: $('btnCancelRender'),
    renderStatusPill: $('renderStatusPill'),
    activeProductBreadcrumb: $('activeProductBreadcrumb'),
    headerProgressStrip: $('headerProgressStrip'),
    headerProgressFill: $('headerProgressFill'),

    // Product Base Form
    selectProduct: $('selectProduct'),
    btnRefreshProducts: $('btnRefreshProducts'),
    btnNewProduct: $('btnNewProduct'),
    btnDeleteProduct: $('btnDeleteProduct'),
    btnSaveProduct: $('btnSaveProduct'),
    chkUploadToProductFolder: $('chkUploadToProductFolder'),
    uploadSubText: $('uploadSubText'),
    inputProductName: $('inputProductName'),
    inputCustomOutputName: $('inputCustomOutputName'),
    selectProductVideo: $('selectProductVideo'),
    selectVoiceOver: $('selectVoiceOver'),
    labelVoiceOver: $('labelVoiceOver'),
    pillVoiceOverStatus: $('pillVoiceOverStatus'),
    btnSmartProcessVO: $('btnSmartProcessVO'),
    btnTrimSilence: $('btnTrimSilence'),
    btnJumpToSubtitle: $('btnJumpToSubtitle'),
    selectBgmTrack: $('selectBgmTrack'),
    inputWatermark: $('inputWatermark'),
    selectWatermarkPosition: $('selectWatermarkPosition'),

    // Tiktok Caption, Cover & Batch Render Queue
    selectCoverTemplate: $('selectCoverTemplate'),
    selectCoverFocus: $('selectCoverFocus'),
    selectCoverClipIndex: $('selectCoverClipIndex'),
    inputCoverFrameSec: $('inputCoverFrameSec'),
    selectCoverImage: $('selectCoverImage'),
    chkCoverEmbed: $('chkCoverEmbed'),
    inputCoverBadge: $('inputCoverBadge'),
    inputCoverSubtitle: $('inputCoverSubtitle'),
    inputCoverTitle: $('inputCoverTitle'),
    btnPreviewCoverLive: $('btnPreviewCoverLive'),
    btnRenderCoverJpg: $('btnRenderCoverJpg'),
    btnViewCoverPlayer: $('btnViewCoverPlayer'),
    btnRenderCoverPlayer: $('btnRenderCoverPlayer'),
    btnDownloadCover: $('btnDownloadCover'),
    inputTiktokCaption: $('inputTiktokCaption'),
    btnAutoGenCaption: $('btnAutoGenCaption'),
    btnCopyTiktokCaption: $('btnCopyTiktokCaption'),
    btnOpenBatchModal: $('btnOpenBatchModal'),
    modalBatchRender: $('modalBatchRender'),
    btnCloseBatchModal: $('btnCloseBatchModal'),
    btnCancelBatchModal: $('btnCancelBatchModal'),
    btnBatchSelectAll: $('btnBatchSelectAll'),
    btnBatchSelectNone: $('btnBatchSelectNone'),
    batchProductList: $('batchProductList'),
    selectBatchVariants: $('selectBatchVariants'),
    selectBatchFps: $('selectBatchFps'),
    selectBatchQuality: $('selectBatchQuality'),
    chkBatchUploadGdrive: $('chkBatchUploadGdrive'),
    batchQueueStatus: $('batchQueueStatus'),
    btnStartBatchRender: $('btnStartBatchRender'),

    // Variant Form
    variantSegmented: $('variantSegmented'),
    btnSyncClipsBetweenVariants: $('btnSyncClipsBetweenVariants'),
    btnAutoFitClipsToVO: $('btnAutoFitClipsToVO'),
    durationMatchPill: $('durationMatchPill'),
    selectThemeStyle: $('selectThemeStyle'),
    selectCardStyle: $('selectCardStyle'),
    selectHookVariant: $('selectHookVariant'),
    selectPalette: $('selectPalette'),
    selectHookStyle: $('selectHookStyle'),
    selectSubtitleStyle: $('selectSubtitleStyle'),
    selectPreset: $('selectPreset'),
    selectPresetVariant: $('selectPresetVariant'),
    selectCaptionStyle: $('selectCaptionStyle'),
    selectCaptionVariant: $('selectCaptionVariant'),
    selectHookTransition: $('selectHookTransition'),
    selectClipTransition: $('selectClipTransition'),
    selectTransitionVariant: $('selectTransitionVariant'),
    designReasonBox: $('designReasonBox'),
    designReasonText: $('designReasonText'),
    selectBadgeStyle: $('selectBadgeStyle'),
    inputCtaLabel: $('inputCtaLabel'),
    inputUrgencyTag: $('inputUrgencyTag'),
    inputVoiceOverDelay: $('inputVoiceOverDelay'),
    btnCleanupTemp: $('btnCleanupTemp'),
    chkBeforeAfter: $('chkBeforeAfter'),
    beforeAfterControls: $('beforeAfterControls'),
    selectBeforeAfterClip: $('selectBeforeAfterClip'),
    selectBeforeAfterMode: $('selectBeforeAfterMode'),
    selectBeforeSrc: $('selectBeforeSrc'),
    inputBeforeStartSec: $('inputBeforeStartSec'),
    inputBeforeLabel: $('inputBeforeLabel'),
    inputAfterLabel: $('inputAfterLabel'),
    inputSocialProofText: $('inputSocialProofText'),
    socialProofChips: $('socialProofChips'),
    selectProductHeadlineDur: $('selectProductHeadlineDur'),
    storyboardContainer: $('storyboardContainer'),
    clipsTableBody: $('clipsTableBody'),

    // Timeline segments
    barClip0: $('barClip0'),
    barClip1: $('barClip1'),
    barClip2: $('barClip2'),
    barClip3: $('barClip3'),

    // Headlines & Badges
    inputBadgeText: $('inputBadgeText'),
    inputHookLine1: $('inputHookLine1'),
    inputHookHighlight: $('inputHookHighlight'),
    inputDemoLine1: $('inputDemoLine1'),
    inputDemoHighlight: $('inputDemoHighlight'),
    inputSpecLine1: $('inputSpecLine1'),
    inputSpecHighlight: $('inputSpecHighlight'),
    inputCtaText: $('inputCtaText'),

    // Live Char Counters
    countHookLine1: $('countHookLine1'),
    countHookHighlight: $('countHookHighlight'),
    countDemoLine1: $('countDemoLine1'),
    countDemoHighlight: $('countDemoHighlight'),
    countSpecLine1: $('countSpecLine1'),
    countSpecHighlight: $('countSpecHighlight'),

    // Monitor & Console
    selectFps: $('selectFps'),
    selectRenderScope: $('selectRenderScope'),
    monitorSubText: $('monitorSubText'),
    progressStep: $('progressStep'),
    progressPercent: $('progressPercent'),
    progressBarFill: $('progressBarFill'),
    progressFrames: $('progressFrames'),
    progressEta: $('progressEta'),
    consoleBox: $('consoleBox'),

    // Player (9:16 Mockup)
    selectOutputVideo: $('selectOutputVideo'),
    phoneBezel: $('phoneBezel'),
    videoPreview: $('videoPreview'),
    playerStillImage: $('playerStillImage'),
    btnExitStillView: $('btnExitStillView'),
    btnToggleSafeArea: $('btnToggleSafeArea'),
    tiktokSafeAreaOverlay: $('tiktokSafeAreaOverlay'),
    btnToggleLoop: $('btnToggleLoop'),
    playerEmptyMsg: $('playerEmptyMsg'),
    videoMetaText: $('videoMetaText'),
    btnOpenExternal: $('btnOpenExternal'),
    btnDownloadVideo: $('btnDownloadVideo'),
    btnUploadToGDrive: $('btnUploadToGDrive'),

    // Upload Dropzone
    fileDropzone: $('fileDropzone'),
    fileUploadInput: $('fileUploadInput'),
    uploadStatusBox: $('uploadStatusBox'),

    // Subtitle Editor
    selectTranscriptFile: $('selectTranscriptFile'),
    subtitleAudioPlayer: $('subtitleAudioPlayer'),
    inputReferenceScript: $('inputReferenceScript'),
    btnClearReferenceScript: $('btnClearReferenceScript'),
    btnAutoCorrectSubtitles: $('btnAutoCorrectSubtitles'),
    autoCorrectFeedback: $('autoCorrectFeedback'),
    btnTranscribeCurrentVO: $('btnTranscribeCurrentVO'),
    btnSaveSubtitles: $('btnSaveSubtitles'),
    wordsTableBody: $('wordsTableBody'),

    // Galeri & Berkas Media Browser
    btnOpenOutFolder: $('btnOpenOutFolder'),
    btnOpenOutFrameFolder: $('btnOpenOutFrameFolder'),
    btnOpenPublicFolder: $('btnOpenPublicFolder'),
    btnRefreshPublicBrowser: $('btnRefreshPublicBrowser'),
    btnUploadAllToGDrive: $('btnUploadAllToGDrive'),
    btnSyncGDriveToSupabase: $('btnSyncGDriveToSupabase'),
    inputPublicSearch: $('inputPublicSearch'),
    btnClearPublicSearch: $('btnClearPublicSearch'),
    countPublicPreviews: $('countPublicPreviews'),
    countPublicVideos: $('countPublicVideos'),
    countPublicFrameVideos: $('countPublicFrameVideos'),
    countPublicMedia: $('countPublicMedia'),
    countPublicSfx: $('countPublicSfx'),
    publicPreviewsView: $('publicPreviewsView'),
    publicVideosView: $('publicVideosView'),
    publicFrameVideosView: $('publicFrameVideosView'),
    publicMediaView: $('publicMediaView'),
    publicSfxView: $('publicSfxView'),
    publicPreviewsGrid: $('publicPreviewsGrid'),
    publicVideosTableBody: $('publicVideosTableBody'),
    publicFrameVideosTableBody: $('publicFrameVideosTableBody'),
    publicMediaTableBody: $('publicMediaTableBody'),
    publicSfxTableBody: $('publicSfxTableBody'),

    // Modals
    modalImportGemini: $('modalImportGemini'),
    btnCloseImportModal: $('btnCloseImportModal'),
    textareaGeminiJson: $('textareaGeminiJson'),
    btnValidateJson: $('btnValidateJson'),
    btnApplyImportedJson: $('btnApplyImportedJson'),
    importFeedback: $('importFeedback'),

    modalStillPreview: $('modalStillPreview'),
    btnCloseStillModal: $('btnCloseStillModal'),
    btnCloseStillModal2: $('btnCloseStillModal2'),
    selectPreviewSecond: $('selectPreviewSecond'),
    btnRefreshStill: $('btnRefreshStill'),
    btnRefreshStillIcon: $('btnRefreshStillIcon'),
    btnRefreshStillText: $('btnRefreshStillText'),
    stillModalStatusPill: $('stillModalStatusPill'),
    stillProgressBox: $('stillProgressBox'),
    stillSpinner: $('stillSpinner'),
    stillProgressStepText: $('stillProgressStepText'),
    stillTimerText: $('stillTimerText'),
    stillProgressBarFill: $('stillProgressBarFill'),
    stillProgressDetailText: $('stillProgressDetailText'),
    stillPercentText: $('stillPercentText'),
    stillFeedbackBanner: $('stillFeedbackBanner'),
    stillLoadingText: $('stillLoadingText'),
    stillLoadingSubtext: $('stillLoadingSubtext'),
    stillImagePreview: $('stillImagePreview'),
    stillImageContainer: $('stillImageContainer'),
    stillEmptyPlaceholder: $('stillEmptyPlaceholder'),
    stillMetaInfo: $('stillMetaInfo'),
    btnDownloadStill: $('btnDownloadStill'),
    toastContainer: $('toastContainer'),

    modalCoverPreview: $('modalCoverPreview'),
    btnCloseCoverModal: $('btnCloseCoverModal'),
    btnCloseCoverModal2: $('btnCloseCoverModal2'),
    btnCoverModalRerender: $('btnCoverModalRerender'),
    coverImagePreview: $('coverImagePreview'),
    coverImageTitle: $('coverImageTitle'),
    coverImageMeta: $('coverImageMeta'),
    btnCoverModalOpenTab: $('btnCoverModalOpenTab'),
    btnCoverModalDownload: $('btnCoverModalDownload'),
    chkAutoRenderCover: $('chkAutoRenderCover'),

    // Google Drive Link Modal & Live Upload Progress Elements
    modalGDriveConfig: $('modalGDriveConfig'),
    btnCloseGDriveModal: $('btnCloseGDriveModal'),
    btnCloseGDriveModal2: $('btnCloseGDriveModal2'),
    inputGDriveUrl: $('inputGDriveUrl'),
    inputGDriveWebhookUrl: $('inputGDriveWebhookUrl'),
    pillGDriveStatus: $('pillGDriveStatus'),
    btnTestGDriveLink: $('btnTestGDriveLink'),
    btnSaveGDriveLink: $('btnSaveGDriveLink'),
    gdriveSaveFeedback: $('gdriveSaveFeedback'),
    gdriveUploadProgressBox: $('gdriveUploadProgressBox'),
    uploadPulseDot: $('uploadPulseDot'),
    gdriveUploadTitle: $('gdriveUploadTitle'),
    gdriveUploadPercent: $('gdriveUploadPercent'),
    gdriveUploadBarFill: $('gdriveUploadBarFill'),
    gdriveUploadStatusText: $('gdriveUploadStatusText'),
    gdriveUploadSizeText: $('gdriveUploadSizeText'),
    gdriveUploadSuccessActions: $('gdriveUploadSuccessActions'),
    btnGdriveViewUploaded: $('btnGdriveViewUploaded'),
    btnGdriveDismissProgress: $('btnGdriveDismissProgress'),

    // Gallery Tab Upload Progress Box Elements
    gdriveGalleryUploadProgressBox: $('gdriveGalleryUploadProgressBox'),
    uploadGalleryPulseDot: $('uploadGalleryPulseDot'),
    gdriveGalleryUploadTitle: $('gdriveGalleryUploadTitle'),
    gdriveGalleryUploadPercent: $('gdriveGalleryUploadPercent'),
    gdriveGalleryUploadBarFill: $('gdriveGalleryUploadBarFill'),
    gdriveGalleryUploadStatusText: $('gdriveGalleryUploadStatusText'),
    gdriveGalleryUploadSizeText: $('gdriveGalleryUploadSizeText'),
    gdriveGalleryUploadSuccessActions: $('gdriveGalleryUploadSuccessActions'),
    btnGdriveGalleryViewUploaded: $('btnGdriveGalleryViewUploaded'),
    btnGdriveGalleryDismissProgress: $('btnGdriveGalleryDismissProgress'),

    // Modal Konfirmasi Render Video
    modalRenderConfirm: $('modalRenderConfirm'),
    btnCloseRenderConfirmModal: $('btnCloseRenderConfirmModal'),
    btnCancelRenderConfirm: $('btnCancelRenderConfirm'),
    btnExecuteRenderConfirm: $('btnExecuteRenderConfirm'),
    renderModalProductName: $('renderModalProductName'),
    renderModalOutputName: $('renderModalOutputName'),
    renderModalFps: $('renderModalFps'),
    renderModalQuality: $('renderModalQuality'),
    renderModalV1Title: $('renderModalV1Title'),
    renderModalV2Title: $('renderModalV2Title'),
    chkGpuRender: $('chkGpuRender'),
    gpuRenderToggleRow: $('gpuRenderToggleRow'),
  };

  // -------------------------------------------------------------
  // Helpers & Formatting
  // -------------------------------------------------------------
  function escapeHtml(text) {
    return String(text ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function encodePublicPath(relPath) {
    return String(relPath || '')
      .split('/')
      .map(seg => encodeURIComponent(seg))
      .join('/');
  }

  function hasSelectOption(sel, val) {
    if (!sel || val === undefined || val === null) return false;
    return Array.from(sel.options).some(o => o.value === String(val));
  }

  function formatBytes(bytes) {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return (bytes / Math.pow(k, i)).toFixed(1) + ' ' + sizes[i];
  }

  function parseTimeInput(val) {
    if (typeof val === 'number') return val;
    if (!val || typeof val !== 'string') return 0;
    const s = val.trim();
    if (s.includes(':')) {
      const parts = s.split(':');
      const min = parseFloat(parts[0]) || 0;
      const sec = parseFloat(parts[1]) || 0;
      return Math.round((min * 60 + sec) * 100) / 100;
    }
    return Math.round((parseFloat(s) || 0) * 100) / 100;
  }

  function formatTimeDisplay(sec) {
    if (isNaN(sec) || sec < 0) return '0';
    if (sec >= 60) {
      const m = Math.floor(sec / 60);
      const s = (sec % 60).toFixed(1).padStart(4, '0');
      return `${m}:${s}`;
    }
    return Number.isInteger(sec) ? String(sec) : sec.toFixed(1);
  }

  function appendLog(line, isAccent = false) {
    if (!el.consoleBox) return;
    const now = new Date().toTimeString().split(' ')[0];
    const item = document.createElement('div');
    item.className = 'log-line';
    const timeSpan = `<span class="log-time">[${now}]</span>`;
    if (isAccent) {
      item.innerHTML = `${timeSpan}<span class="log-accent">${escapeHtml(line)}</span>`;
    } else {
      item.innerHTML = `${timeSpan}${escapeHtml(line)}`;
    }
    el.consoleBox.appendChild(item);
    el.consoleBox.scrollTop = el.consoleBox.scrollHeight;
  }

  // -------------------------------------------------------------
  // Tab Switching Logic
  // -------------------------------------------------------------
  function switchTab(targetTab) {
    document.querySelectorAll('.studio-tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === targetTab);
    });

    el.tabStudio.classList.toggle('active', targetTab === 'studio');
    el.tabSubtitles.classList.toggle('active', targetTab === 'subtitles');
    if (el.tabPublic) el.tabPublic.classList.toggle('active', targetTab === 'public');
    if (el.tabMerger) el.tabMerger.classList.toggle('active', targetTab === 'merger');
    window.location.hash = targetTab;

    if (targetTab === 'public') {
      if (state.studioSubMode === 'frame' && typeof switchPublicGalleryView === 'function') {
        switchPublicGalleryView('frame_videos');
      } else if (state.studioSubMode !== 'frame' && typeof switchPublicGalleryView === 'function') {
        switchPublicGalleryView('videos');
      }
      loadPublicBrowser();
    } else if (targetTab === 'merger') {
      if (typeof loadMergerSources === 'function') loadMergerSources();
    } else if (targetTab === 'subtitles') {
      // Selalu muat transkrip yang cocok dengan voiceover variasi yang sedang diedit di Studio
      const curVO = el.selectVoiceOver.value;
      const matchingJson = curVO ? curVO.replace(/\.[^/.]+$/, '.json') : null;
      const exists = matchingJson ? state.assets.transcripts.find(t => t.name === matchingJson) : null;
      if (exists) {
        el.selectTranscriptFile.value = matchingJson;
        loadTranscript(matchingJson);
      } else if (curVO) {
        state.activeTranscriptFile = '';
        state.activeTranscriptWords = [];
        if (el.selectTranscriptFile) el.selectTranscriptFile.value = '';
        if (el.subtitleAudioPlayer) {
          el.subtitleAudioPlayer.src = `/public/${encodePublicPath(curVO)}`;
        }
        if (el.wordsTableBody) {
          el.wordsTableBody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 24px; color: var(--text-muted);">Audio <strong>${escapeHtml(curVO)}</strong> belum memiliki file transkrip JSON. Klik <strong>Transkrip VO Aktif</strong> di atas atau <strong>Proses Pintar VO</strong> di tab Studio.</td></tr>`;
        }
      } else if (!state.activeTranscriptFile && state.assets.transcripts.length > 0) {
        el.selectTranscriptFile.value = state.assets.transcripts[0].name;
        loadTranscript(state.assets.transcripts[0].name);
      }
    }
  }

  el.mainStudioTabs.addEventListener('click', e => {
    const btn = e.target.closest('.studio-tab-btn');
    if (btn && btn.dataset.tab) {
      switchTab(btn.dataset.tab);
    }
  });

  // -------------------------------------------------------------
  // Asset Management (public/ folder)
  // -------------------------------------------------------------
  async function loadAssets(options = {}) {
    const { ignoreDomSelection = false } = options;
    try {
      const pid = state.activeProductId ? encodeURIComponent(state.activeProductId) : '';
      const url = pid ? `/api/assets?productId=${pid}` : '/api/assets';
      const res = await fetch(url);
      if (!res.ok) throw new Error('Gagal memuat assets');
      const data = await res.json();
      state.assets = data;

      // Amankan pilihan aktif saat ini di formulir agar tidak hilang/ter-reset saat live update
      const prevVideo = (!ignoreDomSelection && el.selectProductVideo) ? el.selectProductVideo.value : '';
      const prevVo = (!ignoreDomSelection && el.selectVoiceOver) ? el.selectVoiceOver.value : '';
      const prevTranscript = (!ignoreDomSelection && el.selectTranscriptFile) ? el.selectTranscriptFile.value : '';
      const prevBgm = (!ignoreDomSelection && el.selectBgmTrack) ? el.selectBgmTrack.value : '';
      const prevCover = (!ignoreDomSelection && el.selectCoverImage) ? el.selectCoverImage.value : '';
      const prevClips = Array.from(document.querySelectorAll('.clip-video-select')).map(sel => ({
        sel,
        val: ignoreDomSelection ? '' : sel.value,
        idx: parseInt(sel.dataset.clip, 10),
      }));

      // Update Video selector
      el.selectProductVideo.innerHTML = '';
      if (data.videos.length === 0) {
        el.selectProductVideo.innerHTML = '<option value="">(Belum ada video di folder aset/public)</option>';
      } else {
        const emptyVidOpt = document.createElement('option');
        emptyVidOpt.value = '';
        emptyVidOpt.textContent = '(Pilih video sumber produk)';
        el.selectProductVideo.appendChild(emptyVidOpt);
        data.videos.forEach(v => {
          const opt = document.createElement('option');
          opt.value = v.name;
          const durText = v.durationSec ? ` [${v.durationSec}s]` : '';
          opt.textContent = `${v.displayName || v.name}${durText}`;
          el.selectProductVideo.appendChild(opt);
        });
      }

      // Update dropdown video per babak di storyboard (pertahankan klip yang sedang aktif dipilih)
      const activeClips = state.currentProduct?.variants?.[state.activeVariantKey]?.clips || [];
      prevClips.forEach(({ sel, val, idx }) => {
        const chosenSrc = val || activeClips[idx]?.src;
        populateClipVideoSelect(sel, chosenSrc);
      });

      // Update dropdown Video "Before" (Before vs After Split-Screen)
      if (el.selectBeforeSrc) {
        const curBeforeSrc = (!ignoreDomSelection ? el.selectBeforeSrc.value : '') || state.currentProduct?.variants?.[state.activeVariantKey]?.beforeAfter?.beforeSrc || '';
        el.selectBeforeSrc.innerHTML = '<option value="">(Gunakan Video Klip Babak Ini)</option>';
        data.videos.forEach(v => {
          const opt = document.createElement('option');
          opt.value = v.name;
          const durText = v.durationSec ? ` [${v.durationSec}s]` : '';
          opt.textContent = `${v.displayName || v.name}${durText}`;
          el.selectBeforeSrc.appendChild(opt);
        });
        el.selectBeforeSrc.value = hasSelectOption(el.selectBeforeSrc, curBeforeSrc) ? curBeforeSrc : '';
      }

      // Update Voiceover selector
      el.selectVoiceOver.innerHTML = '';
      if (data.voiceOvers.length === 0) {
        el.selectVoiceOver.innerHTML = '<option value="">(Belum ada audio di folder aset/public)</option>';
      } else {
        const emptyVoOpt = document.createElement('option');
        emptyVoOpt.value = '';
        emptyVoOpt.textContent = '(Pilih file audio Voice Over)';
        el.selectVoiceOver.appendChild(emptyVoOpt);
        data.voiceOvers.forEach(vo => {
          const opt = document.createElement('option');
          opt.value = vo.name;
          const status = vo.hasTranscript ? `(${vo.wordsCount} kata)` : '(belum ada json)';
          opt.textContent = `${vo.displayName || vo.name} ${status}`;
          el.selectVoiceOver.appendChild(opt);
        });
      }

      // Update Transcript selector
      el.selectTranscriptFile.innerHTML = '';
      if (data.transcripts.length === 0) {
        el.selectTranscriptFile.innerHTML = '<option value="">(Belum ada transkrip json)</option>';
      } else {
        data.transcripts.forEach(t => {
          const opt = document.createElement('option');
          opt.value = t.name;
          opt.textContent = t.displayName || t.name;
          el.selectTranscriptFile.appendChild(opt);
        });
      }

      // Update BGM selector
      if (el.selectBgmTrack) {
        el.selectBgmTrack.innerHTML = '<option value="">(Tanpa BGM / Hening)</option>';
        if (data.bgms && data.bgms.length > 0) {
          data.bgms.forEach(bgm => {
            const opt = document.createElement('option');
            opt.value = bgm.name;
            opt.textContent = bgm.displayName || bgm.name;
            el.selectBgmTrack.appendChild(opt);
          });
        }
        // Also list general audio files
        data.voiceOvers.forEach(vo => {
          if (!data.bgms?.some(b => b.name === vo.name)) {
            const opt = document.createElement('option');
            opt.value = vo.name;
            opt.textContent = vo.displayName || vo.name;
            el.selectBgmTrack.appendChild(opt);
          }
        });
      }

      // Update Cover Image selector
      if (el.selectCoverImage) {
        el.selectCoverImage.innerHTML =
          '<option value="">(Gunakan Frame dari Video Mentah)</option>' +
          '<option value="__none__">Tanpa Video (Latar Grafis Studio)</option>';
        if (Array.isArray(data.images)) {
          data.images.forEach(img => {
            const opt = document.createElement('option');
            opt.value = img.name;
            opt.textContent = img.displayName || img.name;
            el.selectCoverImage.appendChild(opt);
          });
        }
      }

      // Restore selections: prioritaskan pilihan aktif di UI, fallback ke saved product config
      const v = state.currentProduct?.variants?.[state.activeVariantKey];

      const targetVideo = (prevVideo && hasSelectOption(el.selectProductVideo, prevVideo))
        ? prevVideo
        : (state.currentProduct?.videoSource || '');
      el.selectProductVideo.value = (targetVideo && hasSelectOption(el.selectProductVideo, targetVideo)) ? targetVideo : '';

      const targetVo = (prevVo && hasSelectOption(el.selectVoiceOver, prevVo))
        ? prevVo
        : (v?.voiceOver || '');
      el.selectVoiceOver.value = (targetVo && hasSelectOption(el.selectVoiceOver, targetVo)) ? targetVo : '';

      const targetTranscript = (prevTranscript && hasSelectOption(el.selectTranscriptFile, prevTranscript))
        ? prevTranscript
        : '';
      if (targetTranscript) {
        el.selectTranscriptFile.value = targetTranscript;
      }

      if (el.selectBgmTrack) {
        const targetBgm = (prevBgm && hasSelectOption(el.selectBgmTrack, prevBgm))
          ? prevBgm
          : (v?.bgmTrack || '');
        el.selectBgmTrack.value = (targetBgm && hasSelectOption(el.selectBgmTrack, targetBgm)) ? targetBgm : '';
      }

      if (el.selectCoverImage) {
        const targetCover = (prevCover && hasSelectOption(el.selectCoverImage, prevCover))
          ? prevCover
          : (v?.coverImage || '');
        el.selectCoverImage.value = (targetCover && hasSelectOption(el.selectCoverImage, targetCover)) ? targetCover : '';
      }
    } catch (err) {
      console.error(err);
      appendLog(`[ERROR] Gagal memuat daftar media: ${err.message}`);
    }
  }

  // -------------------------------------------------------------
  // Product Management (products/ folder)
  // -------------------------------------------------------------
  async function loadProductsList(options = {}) {
    const { preserveActive = false } = options;
    try {
      const res = await fetch('/api/products');
      if (!res.ok) throw new Error('Gagal memuat daftar produk');
      const products = await res.json();
      state.products = products;

      el.selectProduct.innerHTML = '';
      if (products.length === 0) {
        el.selectProduct.innerHTML = '<option value="">(Belum ada produk tersimpan)</option>';
        return;
      }

      products.forEach((p, idx) => {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.dataset.orderNum = String(idx + 1).padStart(2, '0');
        opt.textContent = `${p.name} (${p.id})`;
        el.selectProduct.appendChild(opt);
      });

      // Jika preserveActive dan produk aktif saat ini masih ada, cukup sinkronkan dropdown tanpa mereset form
      if (preserveActive && state.activeProductId && products.some(p => p.id === state.activeProductId)) {
        el.selectProduct.value = state.activeProductId;
        return;
      }

      // Prioritas pemilihan:
      // 1. URL parameter ?product=... atau ?pid=...
      // 2. state.activeProductId jika masih ada di list
      // 3. localStorage 'studio_active_product' jika valid
      // 4. Produk paling pertama (yang paling baru diubah/dibuat)
      const urlParams = new URLSearchParams(window.location.search);
      const urlPid = urlParams.get('product') || urlParams.get('pid');
      const urlVar = urlParams.get('variant') || urlParams.get('v');
      const savedPid = localStorage.getItem('studio_active_product');
      let targetId = state.activeProductId;
      if (urlPid && products.some(p => p.id === urlPid)) {
        targetId = urlPid;
      } else if (!targetId || !products.some(p => p.id === targetId)) {
        if (savedPid && products.some(p => p.id === savedPid)) {
          targetId = savedPid;
        } else {
          targetId = products[products.length - 1].id;
        }
      }
      if (urlVar && (urlVar === 'v1' || urlVar === 'v2')) {
        state.activeVariantKey = urlVar;
      }

      await selectProduct(targetId);
    } catch (err) {
      console.error(err);
      appendLog(`[ERROR] Gagal memuat produk: ${err.message}`);
    }
  }

  let productLoadSeq = 0;

  function setSaveStatus(stateKind = 'saved', text = 'Tersimpan otomatis') {
    const pill = $('saveStatusPill');
    if (!pill) return;
    pill.dataset.state = stateKind;
    pill.textContent = text;
  }

  async function flushPendingAutoSave() {
    if (!autoSaveTimeout) return;
    clearTimeout(autoSaveTimeout);
    autoSaveTimeout = null;
    if (state.activeProductId && state.currentProduct) {
      syncFormToVariant();
      setSaveStatus('saving', 'Menyimpan...');
      try {
        const res = await fetch(`/api/products/${encodeURIComponent(state.activeProductId)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(state.currentProduct),
        });
        if (res.ok) setSaveStatus('saved', 'Tersimpan otomatis');
        else setSaveStatus('error', 'Gagal simpan');
      } catch (err) {
        console.warn('Flush auto-save error:', err.message);
        setSaveStatus('error', 'Gagal simpan');
      }
    }
  }

  async function selectProduct(id) {
    if (!id) return;
    if (state.activeProductId && state.activeProductId !== id) {
      await flushPendingAutoSave();
    } else {
      clearTimeout(autoSaveTimeout);
      autoSaveTimeout = null;
    }
    if (typeof live === 'object' && live.timer) {
      clearTimeout(live.timer);
      live.timer = null;
    }
    const mySeq = ++productLoadSeq;
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(id)}`);
      if (!res.ok) throw new Error(`Produk '${id}' tidak ditemukan`);
      const prod = await res.json();
      if (mySeq !== productLoadSeq) return;
      state.activeProductId = id;
      state.currentProduct = prod;
      try { localStorage.setItem('studio_active_product', id); } catch (_) { }

      el.selectProduct.value = id;

      // Refresh asset options terlebih dahulu agar dropdown video/VO berisi aset produk aktif sebelum renderProductToForm
      await loadAssets({ ignoreDomSelection: true });
      if (mySeq !== productLoadSeq) return;
      if (typeof loadPublicBrowser === 'function') {
        await loadPublicBrowser();
      }
      if (mySeq !== productLoadSeq) return;
      renderProductToForm(prod);
      setSaveStatus('saved', 'Tersimpan otomatis');
      appendLog(`[PRODUK] Berhasil memuat data: ${prod.name}`);
    } catch (err) {
      showToast({ type: 'error', title: 'Error', message: err.message });
    }
  }

  function renderProductToForm(prod) {
    const breadcrumbText = `${prod.name} · ID: ${prod.id}`;
    el.activeProductBreadcrumb.textContent = breadcrumbText;
    el.activeProductBreadcrumb.title = breadcrumbText;
    if (el.uploadSubText) {
      el.uploadSubText.innerHTML = `Tarik &amp; lepas file ke workspace: <code>public/products/${escapeHtml(prod.id)}/</code>`;
    }
    el.inputProductName.value = prod.name || '';

    // Selalu sinkronkan nama output sesuai produk aktif (atau customOutputName jika disimpan khusus untuk produk ini)
    el.inputCustomOutputName.value = prod.customOutputName || prod.name || '';
    if ($('inputProductAffiliateUrl')) $('inputProductAffiliateUrl').value = prod.affiliateUrl || '';
    if ($('inputProductSecondaryUrl')) $('inputProductSecondaryUrl').value = prod.secondaryAffiliateUrl || '';
    if ($('inputProductCategory')) $('inputProductCategory').value = prod.productCategory || '';
    if ($('inputProductPrice')) $('inputProductPrice').value = prod.productPrice || '';

    if (prod.videoSource && hasSelectOption(el.selectProductVideo, prod.videoSource)) {
      el.selectProductVideo.value = prod.videoSource;
    } else {
      el.selectProductVideo.value = '';
    }

    renderVariant(state.activeVariantKey);
    document.dispatchEvent(new CustomEvent('productLoaded'));
  }

  function renderVariant(variantKey) {
    state.activeVariantKey = variantKey;
    const v = state.currentProduct?.variants?.[variantKey];
    if (!v) return;

    // Segmented button active state
    document.querySelectorAll('#variantSegmented button').forEach(btn => {
      const isActive = btn.dataset.variant === variantKey;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });

    // Update pill nama konsep aktif (V1 vs V2)
    const badgeEl = $('activeVariantBadge');
    if (badgeEl) {
      badgeEl.className = `variant-concept-pill ${variantKey}`;
      const defaultTitle = variantKey === 'v1' ? 'Problem-Solution (Utama)' : 'Value & Promo (A/B Test)';
      const conceptTitle = v.title ? v.title : defaultTitle;
      const vName = variantKey === 'v1' ? 'Versi 1' : 'Versi 2';
      badgeEl.innerHTML = `<span class="v-status-dot"></span><span>${vName} · ${escapeHtml(conceptTitle)}</span>`;
    }

    const panelEl = $('panelEditor');
    if (panelEl) {
      panelEl.dataset.activeVariant = variantKey;
    }

    if (el.btnSyncClipsBetweenVariants) {
      const otherKey = variantKey === 'v1' ? 'v2' : 'v1';
      el.btnSyncClipsBetweenVariants.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-repeat"></use></svg> Salin Klip ${variantKey.toUpperCase()} ke ${otherKey.toUpperCase()}`;
    }

    const multiHookSet = ['sticky_note', 'receipt', 'chat_thread', 'type_stack', 'label_tape', 'quiet_serif'];
    const multiCapSet = ['outline_pop', 'marker_sweep', 'reveal', 'plate'];
    el.selectThemeStyle.value = v.palette || v.themeStyle || 'pastel';
    el.selectCardStyle.value = v.cardStyle || v.hookStyle || 'sticky_note';
    if (el.selectPalette) el.selectPalette.value = v.palette || v.themeStyle || '';
    if (el.selectHookStyle) {
      el.selectHookStyle.value = (v.cardStyle && multiHookSet.includes(v.cardStyle)) ? '' : (v.hookStyle || '');
    }
    if (el.selectSubtitleStyle) {
      el.selectSubtitleStyle.value = (v.captionStyle && multiCapSet.includes(v.captionStyle)) ? '' : (v.subtitleStyle || '');
    }
    if (el.selectHookVariant) el.selectHookVariant.value = v.hookVariant || 'v1';
    if (el.selectPreset) el.selectPreset.value = v.preset || '';
    if (el.selectPresetVariant) el.selectPresetVariant.value = v.presetVariant || 'v1';
    if (el.selectCaptionStyle) el.selectCaptionStyle.value = v.captionStyle || v.subtitleStyle || 'outline_pop';
    if (el.selectCaptionVariant) el.selectCaptionVariant.value = v.captionVariant || 'v1';
    const normTrans = val => (val === 'glitch_stamp' ? 'glitch' : val);
    if (el.selectHookTransition) el.selectHookTransition.value = normTrans(v.hookTransition) || 'zoom_flash';
    if (el.selectClipTransition) el.selectClipTransition.value = normTrans(v.clipTransition) || 'auto';
    if (el.selectTransitionVariant) el.selectTransitionVariant.value = v.transitionVariant || 'v1';
    if (el.designReasonBox && el.designReasonText) {
      if (v.designReason) {
        el.designReasonText.textContent = v.designReason;
        el.designReasonBox.style.display = 'block';
      } else {
        el.designReasonBox.style.display = 'none';
      }
    }
    if (el.selectBadgeStyle) el.selectBadgeStyle.value = v.badgeStyle || '';

    // Update label Voice Over sesuai varian aktif
    if (el.labelVoiceOver) {
      el.labelVoiceOver.textContent = `Voice Over untuk ${variantKey.toUpperCase()} (${variantKey === 'v1' ? 'Versi 1' : 'Versi 2'})`;
    }

    // Smart auto-detection of Voice Over jika belum diset (hanya dari aset produk aktif / global)
    const activePid = state.activeProductId || state.currentProduct?.id || '';
    const isForeignAsset = (assetName) => {
      if (!assetName || !activePid) return false;
      const m = String(assetName).match(/^products\/([^/]+)\//);
      return Boolean(m && m[1] !== activePid);
    };
    let targetVO = isForeignAsset(v.voiceOver) ? '' : v.voiceOver;
    const validVoiceOvers = (state.assets?.voiceOvers || []).filter(vo => !isForeignAsset(vo.name));
    if (!targetVO || !hasSelectOption(el.selectVoiceOver, targetVO)) {
      const otherKey = variantKey === 'v1' ? 'v2' : 'v1';
      const match = validVoiceOvers.find(vo => vo.name.toLowerCase().includes(variantKey));
      if (match) {
        targetVO = match.name;
        v.voiceOver = targetVO;
      } else {
        const neutralMatch = validVoiceOvers.find(vo => !vo.name.toLowerCase().includes(otherKey));
        if (neutralMatch) {
          targetVO = neutralMatch.name;
          v.voiceOver = targetVO;
        }
      }
    }
    el.selectVoiceOver.value = (targetVO && hasSelectOption(el.selectVoiceOver, targetVO)) ? targetVO : '';
    updateVoiceOverStatusPill(el.selectVoiceOver.value);

    if (el.selectBgmTrack) {
      el.selectBgmTrack.value = v.bgmTrack || '';
    }
    el.inputVoiceOverDelay.value = v.voiceOverDelaySec || 0;
    el.inputWatermark.value = v.watermarkText !== undefined ? v.watermarkText : (state.defaultWatermark || '');
    if (el.selectWatermarkPosition) el.selectWatermarkPosition.value = v.watermarkPosition || 'floating';
    if (el.inputReferenceScript) el.inputReferenceScript.value = v.voiceOverScript || '';

    // Headlines
    el.inputBadgeText.value = v.badgeText || '';
    el.inputHookLine1.value = v.hookLine1 || '';
    el.inputHookHighlight.value = v.hookHighlight || '';
    el.inputDemoLine1.value = v.demoLine1 || '';
    el.inputDemoHighlight.value = v.demoHighlight || '';
    el.inputSpecLine1.value = v.specLine1 || '';
    el.inputSpecHighlight.value = v.specHighlight || '';
    el.inputCtaText.value = v.ctaText || 'Cek Promo di Keranjang Kuning';
    if (el.inputCtaLabel) el.inputCtaLabel.value = v.ctaLabel || '';
    if (el.inputUrgencyTag) el.inputUrgencyTag.value = v.urgencyTag || '';
    if (el.inputTiktokCaption) el.inputTiktokCaption.value = v.tiktokCaption || '';
    if (el.inputReferenceScript) el.inputReferenceScript.value = v.voiceOverScript || '';

    // Mode Before vs After Split-Screen
    const ba = v.beforeAfter || {};
    if (el.chkBeforeAfter) el.chkBeforeAfter.checked = Boolean(ba.enabled);
    if (el.beforeAfterControls) el.beforeAfterControls.style.display = ba.enabled ? 'flex' : 'none';
    if (el.selectBeforeAfterClip) el.selectBeforeAfterClip.value = String(ba.targetClipIndex ?? 1);
    if (el.selectBeforeAfterMode) el.selectBeforeAfterMode.value = ba.mode || 'slider_lr';
    if (el.selectBeforeSrc) el.selectBeforeSrc.value = ba.beforeSrc || '';
    if (el.inputBeforeStartSec) el.inputBeforeStartSec.value = (ba.beforeStartSec !== undefined && ba.beforeStartSec !== null) ? String(ba.beforeStartSec) : '0';
    if (el.inputBeforeLabel) el.inputBeforeLabel.value = ba.beforeLabel || 'BEFORE';
    if (el.inputAfterLabel) el.inputAfterLabel.value = ba.afterLabel || 'AFTER';

    // Floating Social Proof Badge & Durasi Kartu Demo/Spec
    if (el.inputSocialProofText) el.inputSocialProofText.value = v.socialProofText || '';
    if (el.selectProductHeadlineDur) el.selectProductHeadlineDur.value = String(v.productHeadlineMaxSec || 0);

    // Cover / Thumbnail settings
    const rawCoverTpl = v.coverTemplate || 'hook_card';
    const mappedCoverTpl = rawCoverTpl === 'bold_title'
      ? 'big_headline'
      : (rawCoverTpl === 'clean_minimal' ? 'studio_poster' : rawCoverTpl);
    if (el.selectCoverTemplate) el.selectCoverTemplate.value = mappedCoverTpl;
    if (el.selectCoverFocus) el.selectCoverFocus.value = v.coverFocus || 'auto';
    if (el.selectCoverClipIndex) el.selectCoverClipIndex.value = String(v.coverClipIndex ?? 0);
    if (el.inputCoverFrameSec) {
      el.inputCoverFrameSec.value = (v.coverFrameSec !== undefined && v.coverFrameSec !== null) ? v.coverFrameSec : '';
    }
    if (el.selectCoverImage) el.selectCoverImage.value = v.coverImage || '';
    if (el.chkCoverEmbed) el.chkCoverEmbed.checked = Boolean(v.coverEmbed);
    if (el.inputCoverBadge) el.inputCoverBadge.value = v.coverBadge || '';
    if (el.inputCoverSubtitle) el.inputCoverSubtitle.value = v.coverSubtitle || '';
    if (el.inputCoverTitle) el.inputCoverTitle.value = v.coverTitle || '';

    updateCharCounters();

    // Clips table
    renderClipsTable(v.clips || []);
    checkDurationMatch(v);
    document.dispatchEvent(new CustomEvent('clipsUpdated'));
    updateThemeVisualPreview();
    if (typeof renderCoverLiveCanvas === 'function') {
      renderCoverLiveCanvas();
    }
  }

  function populateClipVideoSelect(sel, currentClipSrc) {
    if (!sel) return;
    const mainVideo = state.currentProduct?.videoSource || '';
    const mainShort = mainVideo.length > 22 ? mainVideo.slice(0, 20) + '...' : mainVideo;
    const mainLabel = mainVideo ? `(Gunakan Video Utama: ${mainShort})` : '(Gunakan Video Utama)';

    const videos = state.assets?.videos || [];
    let html = `<option value="">${escapeHtml(mainLabel)}</option>`;

    videos.forEach(v => {
      const isSelected = currentClipSrc && (currentClipSrc === v.name || currentClipSrc === v.path);
      const isMain = v.name === mainVideo;
      const tag = isMain ? ' ★ Video Utama' : '';
      const durText = v.durationSec ? ` [${v.durationSec}s]` : '';
      html += `<option value="${escapeHtml(v.name)}"${isSelected ? ' selected' : ''}>${escapeHtml(v.name)}${durText}${tag}</option>`;
    });

    sel.innerHTML = html;

    const isCustom = Boolean(currentClipSrc && currentClipSrc !== mainVideo);
    if (isCustom) {
      sel.value = currentClipSrc;
    } else {
      sel.value = '';
    }
    sel.classList.toggle('custom-active', isCustom);
  }

  function renderClipsTable(clips) {
    const totalClips = 4;
    let totalSec = 0;
    const clipDurations = [];

    for (let i = 0; i < totalClips; i++) {
      const c = clips[i] || { startSec: i * 5, endSec: (i + 1) * 5 };
      const dur = Math.max(0, c.endSec - c.startSec);
      clipDurations.push(dur);
      totalSec += dur;

      const startInp = document.querySelector(`.clip-time-input[data-clip="${i}"][data-field="start"]`);
      const endInp = document.querySelector(`.clip-time-input[data-clip="${i}"][data-field="end"]`);
      const durEl = $(`clipDur_${i}`);
      const vidSel = document.querySelector(`.clip-video-select[data-clip="${i}"]`);

      if (startInp) startInp.value = formatTimeDisplay(c.startSec);
      if (endInp) endInp.value = formatTimeDisplay(c.endSec);
      if (durEl) durEl.textContent = `${dur.toFixed(1)}s`;
      if (vidSel) populateClipVideoSelect(vidSel, c.src);

      // Suara Asli Video (Unmute & Volume)
      const audioToggle = document.querySelector(`.clip-audio-toggle[data-clip="${i}"]`);
      const volWrap = document.querySelector(`.clip-audio-vol-wrap[data-clip="${i}"]`);
      const volSlider = document.querySelector(`.clip-vol-slider[data-clip="${i}"]`);
      const volLabel = document.querySelector(`.clip-vol-label[data-clip="${i}"]`);

      if (audioToggle) {
        const isAudioActive = (c.muted === false);
        audioToggle.dataset.muted = isAudioActive ? 'false' : 'true';
        const statusEl = audioToggle.querySelector('.clip-audio-status');
        if (statusEl) statusEl.textContent = isAudioActive ? 'Aktif' : 'Bisu';

        if (isAudioActive) {
          audioToggle.style.color = '#34d399';
          audioToggle.style.background = 'rgba(16, 185, 129, 0.15)';
          audioToggle.style.borderColor = 'rgba(16, 185, 129, 0.35)';
          if (volWrap) volWrap.style.display = 'inline-flex';
          const volPct = typeof c.volume === 'number' ? Math.round(c.volume * 100) : 80;
          if (volSlider) volSlider.value = volPct;
          if (volLabel) volLabel.textContent = `${volPct}%`;
        } else {
          audioToggle.style.color = '';
          audioToggle.style.background = '';
          audioToggle.style.borderColor = '';
          if (volWrap) volWrap.style.display = 'none';
          if (volSlider) volSlider.value = 80;
          if (volLabel) volLabel.textContent = '80%';
        }
      }

      const unmuteStartInp = document.querySelector(`.clip-unmute-start[data-clip="${i}"]`);
      const unmuteEndInp = document.querySelector(`.clip-unmute-end[data-clip="${i}"]`);
      const autoDuckChk = document.querySelector(`.clip-auto-duck[data-clip="${i}"]`);
      if (unmuteStartInp) unmuteStartInp.value = (c.unmuteStartSec !== undefined && c.unmuteStartSec !== null) ? String(c.unmuteStartSec) : '';
      if (unmuteEndInp) unmuteEndInp.value = (c.unmuteEndSec !== undefined && c.unmuteEndSec !== null) ? String(c.unmuteEndSec) : '';
      if (autoDuckChk) autoDuckChk.checked = (c.autoDucking !== false);
      const fitSel = document.querySelector(`.clip-fit-select[data-clip="${i}"]`);
      if (fitSel) fitSel.value = c.fitMode || 'cover';
      syncClipAdvancedBadge(i);
    }

    // Update timeline strip widths
    if (totalSec > 0) {
      if (el.barClip0) el.barClip0.style.width = `${(clipDurations[0] / totalSec) * 100}%`;
      if (el.barClip1) el.barClip1.style.width = `${(clipDurations[1] / totalSec) * 100}%`;
      if (el.barClip2) el.barClip2.style.width = `${(clipDurations[2] / totalSec) * 100}%`;
      if (el.barClip3) el.barClip3.style.width = `${(clipDurations[3] / totalSec) * 100}%`;
    }

    updateThemeVisualPreview();
    document.dispatchEvent(new CustomEvent('clipsUpdated'));
  }

  function syncClipAdvancedBadge(clipIdx) {
    const toggleBtn = document.querySelector(`.btn-clip-adv-toggle[data-clip="${clipIdx}"]`);
    if (!toggleBtn) return;
    const vidSel = document.querySelector(`.clip-video-select[data-clip="${clipIdx}"]`);
    const fitSel = document.querySelector(`.clip-fit-select[data-clip="${clipIdx}"]`);
    const uStart = document.querySelector(`.clip-unmute-start[data-clip="${clipIdx}"]`);
    const uEnd = document.querySelector(`.clip-unmute-end[data-clip="${clipIdx}"]`);
    const duckChk = document.querySelector(`.clip-auto-duck[data-clip="${clipIdx}"]`);
    const mainVid = state.currentProduct?.videoSource || '';
    const hasCustomSrc = Boolean(vidSel && vidSel.value && vidSel.value !== mainVid);
    const hasBlur = Boolean(fitSel && fitSel.value === 'blur_backdrop');
    const hasUnmuteSeg = Boolean((uStart && uStart.value.trim() !== '') || (uEnd && uEnd.value.trim() !== ''));
    const hasNoDuck = Boolean(duckChk && !duckChk.checked);
    const hasCustom = hasCustomSrc || hasBlur || hasUnmuteSeg || hasNoDuck;
    toggleBtn.classList.toggle('has-custom', hasCustom);
  }

  // Cermin dari src/presets.ts (dengan dukungan multi-versi v1, v2, v3).
  const DESIGN_PRESETS = {
    skincare: {
      themeStyle: 'pastel', cardStyle: 'quiet_serif', hookVariant: 'v1', badgeStyle: 'marker', captionStyle: 'reveal', captionVariant: 'v1', hookTransition: 'light_leak', clipTransition: 'blur_zoom', transitionVariant: 'v1',
      versions: {
        v1: { themeStyle: 'pastel', cardStyle: 'quiet_serif', hookVariant: 'v1', badgeStyle: 'marker', captionStyle: 'reveal', captionVariant: 'v1', hookTransition: 'light_leak', clipTransition: 'blur_zoom', transitionVariant: 'v1' },
        v2: { themeStyle: 'pastel', cardStyle: 'quiet_serif', hookVariant: 'v3', badgeStyle: 'glass', captionStyle: 'plate', captionVariant: 'v2', hookTransition: 'iris_pop', clipTransition: 'light_leak', transitionVariant: 'v2' },
        v3: { themeStyle: 'pastel', cardStyle: 'type_stack', hookVariant: 'v2', badgeStyle: 'sticker', captionStyle: 'marker_sweep', captionVariant: 'v2', hookTransition: 'whip_pan', clipTransition: 'push_up', transitionVariant: 'v3' }
      }
    },
    gadget: {
      themeStyle: 'editorial', cardStyle: 'label_tape', hookVariant: 'v1', badgeStyle: 'alert', captionStyle: 'outline_pop', captionVariant: 'v1', hookTransition: 'zoom_flash', clipTransition: 'shutter', transitionVariant: 'v1',
      versions: {
        v1: { themeStyle: 'editorial', cardStyle: 'label_tape', hookVariant: 'v1', badgeStyle: 'alert', captionStyle: 'outline_pop', captionVariant: 'v1', hookTransition: 'zoom_flash', clipTransition: 'shutter', transitionVariant: 'v1' },
        v2: { themeStyle: 'editorial', cardStyle: 'label_tape', hookVariant: 'v2', badgeStyle: 'alert', captionStyle: 'marker_sweep', captionVariant: 'v3', hookTransition: 'split_wipe', clipTransition: 'tilt_whip', transitionVariant: 'v2' },
        v3: { themeStyle: 'editorial', cardStyle: 'type_stack', hookVariant: 'v3', badgeStyle: 'sticker', captionStyle: 'reveal', captionVariant: 'v2', hookTransition: 'glitch', clipTransition: 'whip_pan', transitionVariant: 'v3' }
      }
    },
    flash_sale: {
      themeStyle: 'flash_sale', cardStyle: 'receipt', hookVariant: 'v1', badgeStyle: 'sticker', captionStyle: 'marker_sweep', captionVariant: 'v1', hookTransition: 'zoom_flash', clipTransition: 'whip_pan', transitionVariant: 'v1',
      versions: {
        v1: { themeStyle: 'flash_sale', cardStyle: 'receipt', hookVariant: 'v1', badgeStyle: 'sticker', captionStyle: 'marker_sweep', captionVariant: 'v1', hookTransition: 'zoom_flash', clipTransition: 'whip_pan', transitionVariant: 'v1' },
        v2: { themeStyle: 'flash_sale', cardStyle: 'receipt', hookVariant: 'v2', badgeStyle: 'alert', captionStyle: 'outline_pop', captionVariant: 'v2', hookTransition: 'tilt_whip', clipTransition: 'zoom_flash', transitionVariant: 'v2' },
        v3: { themeStyle: 'flash_sale', cardStyle: 'receipt', hookVariant: 'v3', badgeStyle: 'marker', captionStyle: 'marker_sweep', captionVariant: 'v2', hookTransition: 'split_wipe', clipTransition: 'push_up', transitionVariant: 'v3' }
      }
    },
    lifestyle: {
      themeStyle: 'minimal', cardStyle: 'type_stack', hookVariant: 'v1', badgeStyle: 'sticker', captionStyle: 'outline_pop', captionVariant: 'v1', hookTransition: 'whip_pan', clipTransition: 'push_up', transitionVariant: 'v1',
      versions: {
        v1: { themeStyle: 'minimal', cardStyle: 'type_stack', hookVariant: 'v1', badgeStyle: 'sticker', captionStyle: 'outline_pop', captionVariant: 'v1', hookTransition: 'whip_pan', clipTransition: 'push_up', transitionVariant: 'v1' },
        v2: { themeStyle: 'editorial', cardStyle: 'type_stack', hookVariant: 'v2', badgeStyle: 'marker', captionStyle: 'marker_sweep', captionVariant: 'v2', hookTransition: 'tilt_whip', clipTransition: 'split_wipe', transitionVariant: 'v2' },
        v3: { themeStyle: 'minimal', cardStyle: 'quiet_serif', hookVariant: 'v2', badgeStyle: 'glass', captionStyle: 'reveal', captionVariant: 'v3', hookTransition: 'shutter', clipTransition: 'blur_zoom', transitionVariant: 'v3' }
      }
    },
    household: {
      themeStyle: 'minimal', cardStyle: 'sticky_note', hookVariant: 'v1', badgeStyle: 'sticker', captionStyle: 'outline_pop', captionVariant: 'v1', hookTransition: 'push_up', clipTransition: 'whip_pan', transitionVariant: 'v1',
      versions: {
        v1: { themeStyle: 'minimal', cardStyle: 'sticky_note', hookVariant: 'v1', badgeStyle: 'sticker', captionStyle: 'outline_pop', captionVariant: 'v1', hookTransition: 'push_up', clipTransition: 'whip_pan', transitionVariant: 'v1' },
        v2: { themeStyle: 'minimal', cardStyle: 'sticky_note', hookVariant: 'v2', badgeStyle: 'marker', captionStyle: 'plate', captionVariant: 'v2', hookTransition: 'iris_pop', clipTransition: 'push_up', transitionVariant: 'v2' },
        v3: { themeStyle: 'pastel', cardStyle: 'sticky_note', hookVariant: 'v3', badgeStyle: 'sticker', captionStyle: 'outline_pop', captionVariant: 'v2', hookTransition: 'whip_pan', clipTransition: 'light_leak', transitionVariant: 'v3' }
      }
    },
    parenting: {
      themeStyle: 'pastel', cardStyle: 'chat_thread', hookVariant: 'v1', badgeStyle: 'glass', captionStyle: 'reveal', captionVariant: 'v1', hookTransition: 'light_leak', clipTransition: 'push_up', transitionVariant: 'v1',
      versions: {
        v1: { themeStyle: 'pastel', cardStyle: 'chat_thread', hookVariant: 'v1', badgeStyle: 'glass', captionStyle: 'reveal', captionVariant: 'v1', hookTransition: 'light_leak', clipTransition: 'push_up', transitionVariant: 'v1' },
        v2: { themeStyle: 'pastel', cardStyle: 'chat_thread', hookVariant: 'v2', badgeStyle: 'sticker', captionStyle: 'marker_sweep', captionVariant: 'v2', hookTransition: 'iris_pop', clipTransition: 'light_leak', transitionVariant: 'v2' },
        v3: { themeStyle: 'minimal', cardStyle: 'chat_thread', hookVariant: 'v3', badgeStyle: 'alert', captionStyle: 'plate', captionVariant: 'v3', hookTransition: 'blur_zoom', clipTransition: 'push_up', transitionVariant: 'v3' }
      }
    },
    podcast_hook: {
      themeStyle: 'editorial', cardStyle: 'type_stack', hookVariant: 'v2', badgeStyle: 'alert', captionStyle: 'reveal', captionVariant: 'v2', hookTransition: 'zoom_flash', clipTransition: 'whip_pan', transitionVariant: 'v1',
      versions: {
        v1: { themeStyle: 'editorial', cardStyle: 'type_stack', hookVariant: 'v2', badgeStyle: 'alert', captionStyle: 'reveal', captionVariant: 'v2', hookTransition: 'zoom_flash', clipTransition: 'whip_pan', transitionVariant: 'v1' },
        v2: { themeStyle: 'editorial', cardStyle: 'type_stack', hookVariant: 'v3', badgeStyle: 'marker', captionStyle: 'marker_sweep', captionVariant: 'v3', hookTransition: 'split_wipe', clipTransition: 'shutter', transitionVariant: 'v2' },
        v3: { themeStyle: 'minimal', cardStyle: 'chat_thread', hookVariant: 'v3', badgeStyle: 'alert', captionStyle: 'plate', captionVariant: 'v1', hookTransition: 'glitch', clipTransition: 'tilt_whip', transitionVariant: 'v3' }
      }
    },
    luxury: {
      themeStyle: 'minimal', cardStyle: 'quiet_serif', hookVariant: 'v2', badgeStyle: 'glass', captionStyle: 'plate', captionVariant: 'v3', hookTransition: 'blur_zoom', clipTransition: 'light_leak', transitionVariant: 'v1',
      versions: {
        v1: { themeStyle: 'minimal', cardStyle: 'quiet_serif', hookVariant: 'v2', badgeStyle: 'glass', captionStyle: 'plate', captionVariant: 'v3', hookTransition: 'blur_zoom', clipTransition: 'light_leak', transitionVariant: 'v1' },
        v2: { themeStyle: 'pastel', cardStyle: 'quiet_serif', hookVariant: 'v3', badgeStyle: 'marker', captionStyle: 'plate', captionVariant: 'v2', hookTransition: 'light_leak', clipTransition: 'blur_zoom', transitionVariant: 'v2' },
        v3: { themeStyle: 'minimal', cardStyle: 'receipt', hookVariant: 'v3', badgeStyle: 'glass', captionStyle: 'marker_sweep', captionVariant: 'v2', hookTransition: 'split_wipe', clipTransition: 'shutter', transitionVariant: 'v3' }
      }
    },
    beauty_skincare: {
      palette: 'pastel_rose', hookStyle: 'marker_highlight', subtitleStyle: 'highlighter_bar',
      themeStyle: 'pastel_rose', cardStyle: 'marker_highlight', hookVariant: 'v1', badgeStyle: 'marker', captionStyle: 'highlighter_bar', captionVariant: 'v1', hookTransition: 'light_leak', clipTransition: 'blur_zoom', transitionVariant: 'v1',
      versions: {
        v1: { palette: 'pastel_rose', hookStyle: 'marker_highlight', subtitleStyle: 'highlighter_bar', themeStyle: 'pastel_rose', cardStyle: 'marker_highlight', hookVariant: 'v1', badgeStyle: 'marker', captionStyle: 'highlighter_bar', captionVariant: 'v1', hookTransition: 'light_leak', clipTransition: 'blur_zoom', transitionVariant: 'v1' },
        v2: { palette: 'fresh_mint', hookStyle: 'marker_highlight', subtitleStyle: 'karaoke_block', themeStyle: 'fresh_mint', cardStyle: 'marker_highlight', hookVariant: 'v2', badgeStyle: 'glass', captionStyle: 'karaoke_block', captionVariant: 'v2', hookTransition: 'iris_pop', clipTransition: 'light_leak', transitionVariant: 'v2' },
        v3: { palette: 'pastel_rose', hookStyle: 'tilt_card', subtitleStyle: 'highlighter_bar', themeStyle: 'pastel_rose', cardStyle: 'tilt_card', hookVariant: 'v3', badgeStyle: 'sticker', captionStyle: 'highlighter_bar', captionVariant: 'v3', hookTransition: 'whip_pan', clipTransition: 'push_up', transitionVariant: 'v3' }
      }
    },
    flash_sale_viral: {
      palette: 'sale_yellow', hookStyle: 'stack_slam', subtitleStyle: 'pop_scale',
      themeStyle: 'sale_yellow', cardStyle: 'stack_slam', hookVariant: 'v1', badgeStyle: 'sticker', captionStyle: 'pop_scale', captionVariant: 'v1', hookTransition: 'zoom_flash', clipTransition: 'whip_pan', transitionVariant: 'v1',
      versions: {
        v1: { palette: 'sale_yellow', hookStyle: 'stack_slam', subtitleStyle: 'pop_scale', themeStyle: 'sale_yellow', cardStyle: 'stack_slam', hookVariant: 'v1', badgeStyle: 'sticker', captionStyle: 'pop_scale', captionVariant: 'v1', hookTransition: 'zoom_flash', clipTransition: 'whip_pan', transitionVariant: 'v1' },
        v2: { palette: 'sale_yellow', hookStyle: 'stack_slam', subtitleStyle: 'karaoke_block', themeStyle: 'sale_yellow', cardStyle: 'stack_slam', hookVariant: 'v2', badgeStyle: 'alert', captionStyle: 'karaoke_block', captionVariant: 'v2', hookTransition: 'tilt_whip', clipTransition: 'zoom_flash', transitionVariant: 'v2' },
        v3: { palette: 'sale_yellow', hookStyle: 'struck_swap', subtitleStyle: 'pop_scale', themeStyle: 'sale_yellow', cardStyle: 'struck_swap', hookVariant: 'v3', badgeStyle: 'marker', captionStyle: 'pop_scale', captionVariant: 'v3', hookTransition: 'split_wipe', clipTransition: 'push_up', transitionVariant: 'v3' }
      }
    },
    problem_solution: {
      palette: 'ink_mono', hookStyle: 'struck_swap', subtitleStyle: 'fill_sweep',
      themeStyle: 'minimal', cardStyle: 'struck_swap', hookVariant: 'v1', badgeStyle: 'alert', captionStyle: 'fill_sweep', captionVariant: 'v1', hookTransition: 'split_wipe', clipTransition: 'whip_pan', transitionVariant: 'v1',
      versions: {
        v1: { palette: 'ink_mono', hookStyle: 'struck_swap', subtitleStyle: 'fill_sweep', themeStyle: 'minimal', cardStyle: 'struck_swap', hookVariant: 'v1', badgeStyle: 'alert', captionStyle: 'fill_sweep', captionVariant: 'v1', hookTransition: 'split_wipe', clipTransition: 'whip_pan', transitionVariant: 'v1' },
        v2: { palette: 'fresh_mint', hookStyle: 'struck_swap', subtitleStyle: 'karaoke_block', themeStyle: 'fresh_mint', cardStyle: 'struck_swap', hookVariant: 'v2', badgeStyle: 'marker', captionStyle: 'karaoke_block', captionVariant: 'v2', hookTransition: 'iris_pop', clipTransition: 'push_up', transitionVariant: 'v2' },
        v3: { palette: 'pastel_rose', hookStyle: 'struck_swap', subtitleStyle: 'highlighter_bar', themeStyle: 'pastel_rose', cardStyle: 'struck_swap', hookVariant: 'v3', badgeStyle: 'glass', captionStyle: 'highlighter_bar', captionVariant: 'v3', hookTransition: 'tilt_whip', clipTransition: 'light_leak', transitionVariant: 'v3' }
      }
    },
    health_supplement: {
      palette: 'fresh_mint', hookStyle: 'tilt_card', subtitleStyle: 'karaoke_block',
      themeStyle: 'fresh_mint', cardStyle: 'tilt_card', hookVariant: 'v1', badgeStyle: 'glass', captionStyle: 'karaoke_block', captionVariant: 'v1', hookTransition: 'iris_pop', clipTransition: 'blur_zoom', transitionVariant: 'v1',
      versions: {
        v1: { palette: 'fresh_mint', hookStyle: 'tilt_card', subtitleStyle: 'karaoke_block', themeStyle: 'fresh_mint', cardStyle: 'tilt_card', hookVariant: 'v1', badgeStyle: 'glass', captionStyle: 'karaoke_block', captionVariant: 'v1', hookTransition: 'iris_pop', clipTransition: 'blur_zoom', transitionVariant: 'v1' },
        v2: { palette: 'fresh_mint', hookStyle: 'marker_highlight', subtitleStyle: 'highlighter_bar', themeStyle: 'fresh_mint', cardStyle: 'marker_highlight', hookVariant: 'v2', badgeStyle: 'marker', captionStyle: 'highlighter_bar', captionVariant: 'v2', hookTransition: 'light_leak', clipTransition: 'push_up', transitionVariant: 'v2' },
        v3: { palette: 'fresh_mint', hookStyle: 'tilt_card', subtitleStyle: 'sticker_label', themeStyle: 'fresh_mint', cardStyle: 'tilt_card', hookVariant: 'v3', badgeStyle: 'sticker', captionStyle: 'sticker_label', captionVariant: 'v3', hookTransition: 'whip_pan', clipTransition: 'light_leak', transitionVariant: 'v3' }
      }
    },
    gadget_tech: {
      palette: 'tech_blue', hookStyle: 'mask_wipe', subtitleStyle: 'sticker_label',
      themeStyle: 'tech_blue', cardStyle: 'mask_wipe', hookVariant: 'v1', badgeStyle: 'alert', captionStyle: 'sticker_label', captionVariant: 'v1', hookTransition: 'zoom_flash', clipTransition: 'shutter', transitionVariant: 'v1',
      versions: {
        v1: { palette: 'tech_blue', hookStyle: 'mask_wipe', subtitleStyle: 'sticker_label', themeStyle: 'tech_blue', cardStyle: 'mask_wipe', hookVariant: 'v1', badgeStyle: 'alert', captionStyle: 'sticker_label', captionVariant: 'v1', hookTransition: 'zoom_flash', clipTransition: 'shutter', transitionVariant: 'v1' },
        v2: { palette: 'tech_blue', hookStyle: 'stack_slam', subtitleStyle: 'pop_scale', themeStyle: 'tech_blue', cardStyle: 'stack_slam', hookVariant: 'v2', badgeStyle: 'alert', captionStyle: 'pop_scale', captionVariant: 'v2', hookTransition: 'split_wipe', clipTransition: 'tilt_whip', transitionVariant: 'v2' },
        v3: { palette: 'tech_blue', hookStyle: 'mask_wipe', subtitleStyle: 'karaoke_block', themeStyle: 'tech_blue', cardStyle: 'mask_wipe', hookVariant: 'v3', badgeStyle: 'glass', captionStyle: 'karaoke_block', captionVariant: 'v3', hookTransition: 'glitch', clipTransition: 'whip_pan', transitionVariant: 'v3' }
      }
    },
    fashion_lifestyle: {
      palette: 'pastel_rose', hookStyle: 'mask_wipe', subtitleStyle: 'typewriter_band',
      themeStyle: 'pastel_rose', cardStyle: 'mask_wipe', hookVariant: 'v1', badgeStyle: 'sticker', captionStyle: 'typewriter_band', captionVariant: 'v1', hookTransition: 'whip_pan', clipTransition: 'light_leak', transitionVariant: 'v1',
      versions: {
        v1: { palette: 'pastel_rose', hookStyle: 'mask_wipe', subtitleStyle: 'typewriter_band', themeStyle: 'pastel_rose', cardStyle: 'mask_wipe', hookVariant: 'v1', badgeStyle: 'sticker', captionStyle: 'typewriter_band', captionVariant: 'v1', hookTransition: 'whip_pan', clipTransition: 'light_leak', transitionVariant: 'v1' },
        v2: { palette: 'ink_mono', hookStyle: 'tilt_card', subtitleStyle: 'typewriter_band', themeStyle: 'minimal', cardStyle: 'tilt_card', hookVariant: 'v2', badgeStyle: 'glass', captionStyle: 'typewriter_band', captionVariant: 'v2', hookTransition: 'blur_zoom', clipTransition: 'shutter', transitionVariant: 'v2' },
        v3: { palette: 'pastel_rose', hookStyle: 'marker_highlight', subtitleStyle: 'fill_sweep', themeStyle: 'pastel_rose', cardStyle: 'marker_highlight', hookVariant: 'v3', badgeStyle: 'marker', captionStyle: 'fill_sweep', captionVariant: 'v3', hookTransition: 'light_leak', clipTransition: 'push_up', transitionVariant: 'v3' }
      }
    },
    food_kuliner: {
      palette: 'warm_kuliner', hookStyle: 'floating_tag', subtitleStyle: 'glass_pill',
      themeStyle: 'warm_kuliner', cardStyle: 'floating_tag', hookVariant: 'v1', badgeStyle: 'sticker', captionStyle: 'glass_pill', captionVariant: 'v1', hookTransition: 'whip_pan', clipTransition: 'blur_zoom', transitionVariant: 'v1',
      versions: {
        v1: { palette: 'warm_kuliner', hookStyle: 'floating_tag', subtitleStyle: 'glass_pill', themeStyle: 'warm_kuliner', cardStyle: 'floating_tag', hookVariant: 'v1', badgeStyle: 'sticker', captionStyle: 'glass_pill', captionVariant: 'v1', hookTransition: 'whip_pan', clipTransition: 'blur_zoom', transitionVariant: 'v1' },
        v2: { palette: 'warm_kuliner', hookStyle: 'tilt_card', subtitleStyle: 'karaoke_block', themeStyle: 'warm_kuliner', cardStyle: 'tilt_card', hookVariant: 'v2', badgeStyle: 'marker', captionStyle: 'karaoke_block', captionVariant: 'v2', hookTransition: 'zoom_flash', clipTransition: 'whip_pan', transitionVariant: 'v2' },
        v3: { palette: 'warm_kuliner', hookStyle: 'stack_slam', subtitleStyle: 'pop_scale', themeStyle: 'warm_kuliner', cardStyle: 'stack_slam', hookVariant: 'v3', badgeStyle: 'alert', captionStyle: 'pop_scale', captionVariant: 'v3', hookTransition: 'zoom_flash', clipTransition: 'zoom_flash', transitionVariant: 'v3' }
      }
    },
    muslim_hampers: {
      palette: 'sage_hampers', hookStyle: 'floating_tag', subtitleStyle: 'glass_pill',
      themeStyle: 'sage_hampers', cardStyle: 'floating_tag', hookVariant: 'v1', badgeStyle: 'glass', captionStyle: 'glass_pill', captionVariant: 'v1', hookTransition: 'light_leak', clipTransition: 'blur_zoom', transitionVariant: 'v1',
      versions: {
        v1: { palette: 'sage_hampers', hookStyle: 'floating_tag', subtitleStyle: 'glass_pill', themeStyle: 'sage_hampers', cardStyle: 'floating_tag', hookVariant: 'v1', badgeStyle: 'glass', captionStyle: 'glass_pill', captionVariant: 'v1', hookTransition: 'light_leak', clipTransition: 'blur_zoom', transitionVariant: 'v1' },
        v2: { palette: 'sage_hampers', hookStyle: 'mask_wipe', subtitleStyle: 'highlighter_bar', themeStyle: 'sage_hampers', cardStyle: 'mask_wipe', hookVariant: 'v2', badgeStyle: 'marker', captionStyle: 'highlighter_bar', captionVariant: 'v2', hookTransition: 'split_wipe', clipTransition: 'light_leak', transitionVariant: 'v2' },
        v3: { palette: 'sage_hampers', hookStyle: 'marker_highlight', subtitleStyle: 'fill_sweep', themeStyle: 'sage_hampers', cardStyle: 'marker_highlight', hookVariant: 'v3', badgeStyle: 'glass', captionStyle: 'fill_sweep', captionVariant: 'v3', hookTransition: 'shutter', clipTransition: 'split_wipe', transitionVariant: 'v3' }
      }
    }
  };

  // ===========================================================================
  // PRATINJAU LANGSUNG
  // Gambar dirender oleh server memakai komposisi Remotion yang sama dengan render
  // akhir (endpoint /api/preview-live), jadi hook, subtitle, dan CTA yang terlihat
  // di sini identik dengan hasil video. Tidak ada lagi tiruan CSS yang bisa melenceng.
  // ===========================================================================
  const LIVE_FPS = 60;
  const LIVE_DEBOUNCE_MS = 700;
  const FLAT_SUBTITLE_IDS = ['karaoke_block', 'pop_scale', 'highlighter_bar', 'fill_sweep', 'typewriter_band', 'sticker_label', 'glass_pill'];
  const CAPTION_STYLES = [
    { id: 'outline_pop', label: 'Outline' },
    { id: 'marker_sweep', label: 'Stabilo' },
    { id: 'reveal', label: 'Reveal' },
    { id: 'plate', label: 'Pelat' },
    { id: 'karaoke_block', label: 'Karaoke' },
    { id: 'pop_scale', label: 'Pop' },
    { id: 'glass_pill', label: 'Glass' }
  ];

  const live = {
    moment: 'hook',
    subtitleIndex: 0,
    auto: true,
    armed: false, // pratinjau otomatis baru aktif setelah pengguna mengubah sesuatu
    timer: null,
    busy: false,
    queued: false,
    cache: new Map(),
    words: [],
    wordsFor: ''
  };

  try {
    live.auto = localStorage.getItem('studio.livePreviewAuto') !== '0';
  } catch (_) { /* penyimpanan lokal tidak tersedia */ }

  const svgIcon = name => `<svg class="ic" aria-hidden="true"><use href="#i-${name}"></use></svg>`;

  function liveRefs() {
    return {
      root: $('livePreview'),
      stage: $('livePreviewStage'),
      img: $('livePreviewImg'),
      status: $('livePreviewStatus'),
      meta: $('livePreviewMeta'),
      moments: $('liveMoments'),
      auto: $('chkLiveAuto'),
      refresh: $('btnLiveRefresh'),
      subtitleBox: $('liveSubtitleControls'),
      slider: $('liveSubtitleSlider'),
      excerpt: $('liveSubtitleExcerpt'),
      captionBox: $('liveCaptionStyles')
    };
  }

  function activeCaptionStyle() {
    const flatSub = el.selectSubtitleStyle?.value;
    const picked = el.selectCaptionStyle?.value;
    if (picked && !FLAT_SUBTITLE_IDS.includes(picked)) return picked;
    if (flatSub) return flatSub;
    if (picked) return picked;
    const preset = DESIGN_PRESETS[el.selectPreset?.value || ''];
    return preset?.subtitleStyle || preset?.captionStyle || 'outline_pop';
  }

  async function loadLiveWords() {
    const voName = el.selectVoiceOver?.value || '';
    const base = voName.replace(/\.[^/.]+$/, '');
    if (!base) { live.words = []; live.wordsFor = ''; return; }
    const hasJson = state.assets?.transcripts?.some(t => t.name === `${base}.json`);
    if (!hasJson) { live.words = []; live.wordsFor = base; return; }
    try {
      const res = await fetch(`/api/transcript?file=${encodeURIComponent(base + '.json')}`);
      const words = res.ok ? await res.json() : [];
      live.words = Array.isArray(words) ? words : [];
    } catch (_) {
      live.words = [];
    }
    live.wordsFor = base;
  }

  // Menentukan frame yang dirender untuk momen terpilih. Mengembalikan { frame, sec } atau { blocked }.
  async function planLiveFrame(v) {
    if (live.moment === 'cover') {
      return {
        frame: 0,
        sec: 0,
        renderMode: 'cover',
        note: 'Cover IG Reels & TikTok (Grid Safe 4:5 & 3:4)'
      };
    }

    const clips = v.clips || [];
    const dur = i => Math.max(0, (clips[i]?.endSec || 0) - (clips[i]?.startSec || 0));
    const d = [0, 1, 2, 3].map(dur);
    const start = [0, d[0], d[0] + d[1], d[0] + d[1] + d[2]];
    const total = d.reduce((a, b) => a + b, 0);
    if (total <= 0) return { blocked: 'Durasi klip masih 0 detik. Isi waktu mulai dan selesai tiap babak.' };

    // Beri waktu animasi masuk selesai, tetapi tetap di dalam babaknya.
    const settle = (i, wanted) => start[i] + Math.min(Math.max(wanted, 0.3), Math.max(0.3, d[i] - 0.3));
    let sec;
    let note = '';

    if (live.moment === 'subtitle') {
      await loadLiveWords();
      if (!live.words.length) {
        return {
          blocked: 'Subtitle butuh transkrip voice over. Pilih voice over yang sudah punya transkrip, atau buat dulu di tab Koreksi Subtitle.'
        };
      }
      live.subtitleIndex = Math.min(Math.max(0, live.subtitleIndex), live.words.length - 1);
      const w = live.words[live.subtitleIndex];
      const delay = parseFloat(el.inputVoiceOverDelay?.value) || 0;
      sec = delay + (w.startMs + w.endMs) / 2000;
      if (sec >= total) {
        sec = total - 0.05;
        note = 'Kata ini jatuh setelah video berakhir, jadi frame terakhir yang ditampilkan.';
      }
    } else if (live.moment === 'demo') {
      sec = settle(1, 1.6);
    } else if (live.moment === 'spec') {
      sec = settle(2, 1.6);
    } else if (live.moment === 'cta') {
      sec = settle(3, 1.8);
    } else {
      sec = settle(0, Math.min(2.2, Math.max(1.2, d[0] * 0.55)));
    }

    sec = Math.min(Math.max(sec, 0), total - 1 / LIVE_FPS);
    return { frame: Math.round(sec * LIVE_FPS), sec, note };
  }

  function setLiveState(kind, message) {
    const r = liveRefs();
    if (!r.stage) return;
    r.stage.dataset.state = kind;
    if (r.status) r.status.textContent = message || '';
  }

  function renderLiveSide(plan) {
    const r = liveRefs();
    if (!r.root) return;

    r.moments?.querySelectorAll('button').forEach(b => {
      b.classList.toggle('active', b.dataset.moment === live.moment);
    });

    const isSub = live.moment === 'subtitle';
    if (r.subtitleBox) r.subtitleBox.hidden = !isSub;
    if (isSub && r.slider) {
      const n = live.words.length;
      r.slider.max = String(Math.max(0, n - 1));
      r.slider.value = String(live.subtitleIndex);
      r.slider.disabled = n === 0;
      if (r.excerpt) {
        const from = Math.max(0, live.subtitleIndex - 3);
        const to = Math.min(n, live.subtitleIndex + 4);
        r.excerpt.textContent = n
          ? live.words.slice(from, to).map(w => w.text).join(' ')
          : 'Belum ada transkrip.';
      }
    }

    const current = activeCaptionStyle();
    r.captionBox?.querySelectorAll('button').forEach(b => {
      b.classList.toggle('active', b.dataset.style === current);
    });
    const activeCapLabelEl = $('liveActiveCaptionLabel');
    if (activeCapLabelEl) {
      const foundCap = CAPTION_STYLES.find(s => s.id === current);
      const ver = el.selectCaptionVariant?.value || 'v1';
      const isFlat = FLAT_SUBTITLE_IDS.includes(current);
      activeCapLabelEl.textContent = foundCap
        ? (isFlat ? foundCap.label : `${foundCap.label} (${ver})`)
        : current;
    }

    if (r.meta && plan && plan.frame !== undefined) {
      const variant = (state.activeVariantKey || 'v1').toUpperCase();
      if (plan.renderMode === 'cover') {
        r.meta.textContent = `${variant} · ${plan.note || 'Cover 1080×1920'}`;
      } else {
        r.meta.textContent = `${variant} · detik ${plan.sec.toFixed(1)} · frame ${plan.frame}` + (plan.note ? ` · ${plan.note}` : '');
      }
    }
  }

  function scheduleLivePreview(delay) {
    const r = liveRefs();
    if (!r.root || !state.currentProduct) return;
    clearTimeout(live.timer);
    const hasImage = !!r.img?.getAttribute('src');
    if (!live.armed) { setLiveState(hasImage ? 'stale' : 'idle', hasImage ? 'Perubahan belum dirender' : 'Tekan Segarkan untuk melihat frame pertama.'); return; }
    if (!live.auto) { setLiveState(hasImage ? 'stale' : 'idle', 'Perubahan belum dirender. Tekan Segarkan.'); return; }
    live.timer = setTimeout(runLivePreview, delay === undefined ? LIVE_DEBOUNCE_MS : delay);
  }

  async function runLivePreview() {
    const r = liveRefs();
    if (!r.root || !state.currentProduct) return;
    if (live.busy) { live.queued = true; return; }

    syncFormToVariant();
    const variantKey = state.activeVariantKey || 'v1';
    const v = state.currentProduct.variants?.[variantKey];
    if (!v) return;

    const plan = await planLiveFrame(v);
    renderLiveSide(plan);
    if (plan.blocked) { setLiveState('blocked', plan.blocked); return; }

    const payload = {
      productData: state.currentProduct,
      variantKey,
      frame: plan.frame,
      renderMode: plan.renderMode || 'video'
    };
    const key = JSON.stringify(payload);

    if (live.cache.has(key)) {
      r.img.src = live.cache.get(key);
      setLiveState('ready', '');
      return;
    }

    live.busy = true;
    setLiveState(r.img.getAttribute('src') ? 'loading-stale' : 'loading', 'Merender frame...');
    try {
      const res = await fetch('/api/preview-live', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: key
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal merender pratinjau.');
      live.cache.set(key, data.previewUrl);
      while (live.cache.size > 12) live.cache.delete(live.cache.keys().next().value);
      r.img.src = data.previewUrl;
      setLiveState('ready', '');
    } catch (err) {
      setLiveState('error', err.message);
    } finally {
      live.busy = false;
      if (live.queued) { live.queued = false; scheduleLivePreview(0); }
    }
  }

  // ===========================================================================
  // GALERI PRATINJAU ANIMASI ALA CAPCUT (Real-time CSS Micro-Animation)
  // ===========================================================================
  const ccState = {
    tab: 'presets',       // 'presets' | 'hooks' | 'captions' | 'transitions'
    verFilter: 'all',     // untuk tab hooks & captions: 'all' | 'v1' | 'v2' | 'v3'
    transTarget: 'hook',  // 'hook' (hookTransition) | 'clip' (clipTransition)
    collapsed: false
  };

  try {
    ccState.collapsed = localStorage.getItem('studio.ccPickerCollapsed') === '1';
    const urlTab = new URLSearchParams(window.location.search).get('tab');
    if (urlTab && ['presets', 'hooks', 'captions', 'transitions'].includes(urlTab)) {
      ccState.tab = urlTab;
    }
  } catch (_) { }

  const THEME_ACCENTS = {
    pastel: '#FF4D6D',
    editorial: '#E2FF32',
    flash_sale: '#FF2E54',
    minimal: '#FFFFFF',
    pastel_rose: '#F2A7BD',
    fresh_mint: '#8FD6B5',
    sale_yellow: '#FFD23F',
    tech_blue: '#3D6DF2',
    ink_mono: '#E8E3D5',
    warm_kuliner: '#F97316',
    sage_hampers: '#C89D54'
  };

  const THEME_ACCENT_INKS = {
    pastel: '#FFFFFF',
    editorial: '#090A0F',
    flash_sale: '#FFFFFF',
    minimal: '#09090B',
    pastel_rose: '#1F1A1C',
    fresh_mint: '#14261F',
    sale_yellow: '#141414',
    tech_blue: '#FFFFFF',
    ink_mono: '#1A1A1A',
    warm_kuliner: '#FFFFFF',
    sage_hampers: '#1C2822'
  };

  const CC_PRESETS_META = [
    { id: 'beauty_skincare', title: 'Flat: Skincare & Bumil', sub: 'Marker Highlight • Highlighter Bar • Pastel Rose' },
    { id: 'flash_sale_viral', title: 'Flat: Flash Sale Viral', sub: 'Stack Slam • Pop Scale • Sale Yellow' },
    { id: 'problem_solution', title: 'Flat: Problem Solution', sub: 'Struck Swap • Fill Sweep • Ink Mono' },
    { id: 'health_supplement', title: 'Flat: Review & Vitamin', sub: 'Tilt Card 3D • Karaoke Block • Fresh Mint' },
    { id: 'gadget_tech', title: 'Flat: Gadget & Tech', sub: 'Mask Wipe • Sticker Label • Tech Blue' },
    { id: 'fashion_lifestyle', title: 'Flat: Fashion Editorial', sub: 'Mask Wipe • Typewriter Band • Pastel Rose' },
    { id: 'food_kuliner', title: 'Flat: Food & Kuliner', sub: 'Floating Tag • Glass Pill • Warm Kuliner' },
    { id: 'muslim_hampers', title: 'Flat: Muslim & Hampers', sub: 'Floating Tag • Glass Pill • Sage Hampers' },
    { id: 'skincare', title: 'Skincare & Clean', sub: 'Quiet Serif • Paper Pocket • Kinetic Pill' },
    { id: 'gadget', title: 'Gadget & Tech', sub: 'Label Tape • Cyber Spec • Strike Box' },
    { id: 'flash_sale', title: 'Flash Sale Promo', sub: 'Thermal Struk • Kupon • White Catalog' },
    { id: 'lifestyle', title: 'Lifestyle & Fashion', sub: 'Poster Brush • Kinetic Pill • Masthead' },
    { id: 'household', title: 'Rumah & Dapur', sub: 'Sticky Note • Grid Memo Pin • Dual Note' },
    { id: 'parenting', title: 'Ibu, Bayi & Curhat', sub: 'WA/iMessage • Reply Komentar • Voice DM' },
    { id: 'podcast_hook', title: 'Dark Podcast Hook', sub: 'Kinetic Pill • Strike Box • Voice DM' },
    { id: 'luxury', title: 'Aesthetic Luxury', sub: 'Magazine Serif • Paper Ink • Katalog' }
  ];

  const CC_HOOKS_CATALOG = [
    { style: 'marker_highlight', ver: 'v1', title: 'Marker Highlight · Flat', sub: 'Kartu kertas + stabilo tergambar (skincare/bumil)' },
    { style: 'stack_slam', ver: 'v1', title: 'Stack Slam · Flat', sub: 'Dua plat menghantam layar bergantian + getar' },
    { style: 'struck_swap', ver: 'v1', title: 'Struck Swap · Flat', sub: 'Masalah dicoret ➔ solusi menggantikan' },
    { style: 'tilt_card', ver: 'v1', title: 'Tilt Card · Flat', sub: 'Kartu blur-in dengan tilt 3D + badge stiker' },
    { style: 'mask_wipe', ver: 'v1', title: 'Mask Wipe · Flat', sub: 'Teks naik dari garis potong + plat menyapu' },
    { style: 'split_versus', ver: 'v1', title: 'Split Versus (VS) · Flat', sub: 'Komparasi masalah vs solusi + koin VS di tengah' },
    { style: 'floating_tag', ver: 'v1', title: 'Floating Tag · Flat', sub: 'Kartu tag e-commerce + titik pin produk (kuliner/hampers)' },
    { style: 'sticky_note', ver: 'v1', title: 'Sticky Note · v1', sub: 'Post-It kuning klasik dengan selotip atas' },
    { style: 'sticky_note', ver: 'v2', title: 'Grid Memo Pin · v2', sub: 'Kertas kotak + paku pin 3D + sapuan stabilo' },
    { style: 'sticky_note', ver: 'v3', title: 'Dual Layered Note · v3', sub: 'Dua kartu catatan bertumpuk kontras' },
    { style: 'receipt', ver: 'v1', title: 'Thermal Receipt · v1', sub: 'Struk kasir thermal dengan baris total blok hitam' },
    { style: 'receipt', ver: 'v2', title: 'Promo Coupon · v2', sub: 'Kupon diskon merah dengan garis sobek emas' },
    { style: 'receipt', ver: 'v3', title: 'White Catalog · v3', sub: 'Indeks katalog putih 01 // HOOK + pil hitam' },
    { style: 'chat_thread', ver: 'v1', title: 'Chat Q&A · v1', sub: 'Balon tanya-jawab WA/iMessage dua arah' },
    { style: 'chat_thread', ver: 'v2', title: 'TikTok Reply · v2', sub: 'Stiker "Membalas komentar @..." asli FYP' },
    { style: 'chat_thread', ver: 'v3', title: 'Voice Note DM · v3', sub: 'Kartu pesan suara gelap + gelombang audio' },
    { style: 'type_stack', ver: 'v1', title: 'Poster Brush · v1', sub: 'Tipografi poster besar + garis kuas tangan' },
    { style: 'type_stack', ver: 'v2', title: 'Kinetic Pill ✦ · v2', sub: 'Kapsul mengembang dari kiri + kilau bintang' },
    { style: 'type_stack', ver: 'v3', title: 'Strike + Box · v3', sub: 'Coret anggapan lama + bingkai kotak teknis' },
    { style: 'label_tape', ver: 'v1', title: 'Dymo Emboss · v1', sub: 'Pita label-maker timbul cetak per baris' },
    { style: 'label_tape', ver: 'v2', title: 'Cyber Spec Bar · v2', sub: 'Bar spesifikasi sudut miring + indeks 01/02' },
    { style: 'label_tape', ver: 'v3', title: 'Frosted Split · v3', sub: 'Tag kaca buram terpisah + kapsul aksen' },
    { style: 'quiet_serif', ver: 'v1', title: 'Editorial Italic · v1', sub: 'Serif italic mewah + garis pemisah halus' },
    { style: 'quiet_serif', ver: 'v2', title: 'Magazine Masthead · v2', sub: 'Kartu redaksi gelap dengan garis vertikal kiri' },
    { style: 'quiet_serif', ver: 'v3', title: 'Warm Paper Pocket · v3', sub: 'Kertas hangat #F7F4EB dengan tinta hitam' }
  ];

  const CC_CAPTIONS_CATALOG = [
    { style: 'karaoke_block', ver: 'v1', title: 'Karaoke Block · Flat', sub: 'Kata aktif jadi blok warna solid + highlight angka' },
    { style: 'pop_scale', ver: 'v1', title: 'Pop Scale · Flat', sub: 'Satu kata besar memantul ritme cepat' },
    { style: 'highlighter_bar', ver: 'v1', title: 'Highlighter Bar · Flat', sub: 'Plat gelap + stabilo menyapu kata aktif' },
    { style: 'fill_sweep', ver: 'v1', title: 'Fill Sweep · Flat', sub: 'Warna mengisi kata sesuai durasi suara' },
    { style: 'typewriter_band', ver: 'v1', title: 'Typewriter Band · Flat', sub: 'Pita tipis + serif miring editorial' },
    { style: 'sticker_label', ver: 'v1', title: 'Sticker Label · Flat', sub: 'Label kertas bergaris miring bergantian' },
    { style: 'glass_pill', ver: 'v1', title: 'Glass Pill · Flat', sub: 'Kapsul kaca buram + pil kata aktif (kuliner/hampers)' },
    { style: 'outline_pop', ver: 'v1', title: 'Outline Pop · v1', sub: 'Kontur hitam tegas & lompatan klasik FYP' },
    { style: 'outline_pop', ver: 'v2', title: 'Kinetic Bounce 3D · v2', sub: 'Kata aktif melompat miring + bayangan blok' },
    { style: 'outline_pop', ver: 'v3', title: 'Dot Indicator · v3', sub: 'Bar indikator menyala di bawah kata aktif' },
    { style: 'marker_sweep', ver: 'v1', title: 'Stabilo Sweep · v1', sub: 'Sapuan stabilo miring dari kiri ke kanan' },
    { style: 'marker_sweep', ver: 'v2', title: 'Expanding Pill · v2', sub: 'Kapsul aksen bulat mengembang dari kiri' },
    { style: 'marker_sweep', ver: 'v3', title: 'Underline Draw · v3', sub: 'Garis bawah tebal tergambar mengikuti suara' },
    { style: 'reveal', ver: 'v1', title: 'Word Appear · v1', sub: 'Kata muncul satu per satu mengikuti ucapan' },
    { style: 'reveal', ver: 'v2', title: 'Dim-to-Full Focus · v2', sub: 'Kalimat tampil 32% lalu menyala 100% saat aktif' },
    { style: 'reveal', ver: 'v3', title: 'Vertical Blur-In · v3', sub: 'Kata masuk dengan efek motion blur halus' },
    { style: 'plate', ver: 'v1', title: 'Dark Solid Plate · v1', sub: 'Pelat gelap solid kontras tinggi' },
    { style: 'plate', ver: 'v2', title: 'Warm Paper Ink · v2', sub: 'Pelat kertas krem hangat + tinta hitam' },
    { style: 'plate', ver: 'v3', title: 'Frosted Chip · v3', sub: 'Kapsul kaca buram dengan chip kata aktif' }
  ];

  const CC_TRANSITIONS_CATALOG = [
    { id: 'auto', title: 'Otomatis Preset', sub: 'Menyesuaikan karakter tema dan variasi babak', clipOnly: true },
    { id: 'zoom_flash', title: 'Zoom Flash', sub: 'Dorongan lensa halus dengan eksposur optik' },
    { id: 'whip_pan', title: 'Whip Pan', sub: 'Geseran kamera horizontal cepat tanpa celah' },
    { id: 'tilt_whip', title: 'Tilt Whip', sub: 'Ayunan sudut kamera miring dinamis' },
    { id: 'split_wipe', title: 'Split Wipe', sub: 'Belahan layar bersih dengan garis aksen tipis' },
    { id: 'iris_pop', title: 'Iris Pop', sub: 'Bukaan fokus melingkar pada area produk' },
    { id: 'light_leak', title: 'Light Leak', sub: 'Sapuan cahaya tepi hangat organik' },
    { id: 'glitch', title: 'Digital Glitch', sub: 'Pergeseran sinyal tipis selaras warna aksen' },
    { id: 'push_up', title: 'Push Up', sub: 'Geseran vertikal ala gulir feed vertikal' },
    { id: 'flash_cut', title: 'Flash Cut', sub: 'Kilat fotografi singkat saat berpindah klip' },
    { id: 'shutter', title: 'Shutter Cut', sub: 'Bilah rana kamera matte menutup dan membuka' },
    { id: 'blur_zoom', title: 'Blur Zoom', sub: 'Perpindahan fokus optik lembut tanpa garis komik' },
    { id: 'none', title: 'Hard Cut', sub: 'Potongan langsung bersih tanpa overlay transisi' }
  ];

  function getActiveHookCopy() {
    const v = state.currentProduct?.variants?.[state.activeVariantKey] || {};
    const rawBadge = (el.inputBadgeText && typeof el.inputBadgeText.value === 'string' && el.inputBadgeText.value.trim())
      ? el.inputBadgeText.value.trim()
      : (v.badgeText || '').trim();
    const rawLine1 = (el.inputHookLine1 && typeof el.inputHookLine1.value === 'string' && el.inputHookLine1.value.trim())
      ? el.inputHookLine1.value.trim()
      : (v.hookLine1 || '').trim();
    const rawHighlight = (el.inputHookHighlight && typeof el.inputHookHighlight.value === 'string' && el.inputHookHighlight.value.trim())
      ? el.inputHookHighlight.value.trim()
      : (v.hookHighlight || '').trim();

    return {
      badge: rawBadge || 'Rekomendasi Spesial',
      line1: rawLine1 || 'Mau coba produk ini?',
      highlight: rawHighlight || 'Solusi praktis terbaik!'
    };
  }

  function buildHookStageHtml(style, ver) {
    const copy = getActiveHookCopy();
    if (style === 'marker_highlight') {
      return `<div class="cc-anim-marker-highlight">
        <div style="font-size:7px;color:#9A3412;font-weight:700;">✦ ${escapeHtml(copy.badge)}</div>
        <div style="font-size:7.5px;color:#333;margin:2px 0;">${escapeHtml(copy.line1)}</div>
        <div class="cc-marker-hl-line">${escapeHtml(copy.highlight)}</div>
      </div>`;
    }
    if (style === 'stack_slam') {
      return `<div class="cc-anim-stack-slam">
        <div class="cc-slam-plate1">${escapeHtml(copy.line1.toUpperCase())}</div>
        <div class="cc-slam-plate2">${escapeHtml(copy.highlight.toUpperCase())}</div>
      </div>`;
    }
    if (style === 'struck_swap') {
      return `<div class="cc-anim-struck-swap">
        <div class="cc-struck-old">${escapeHtml(copy.line1)}</div>
        <div class="cc-struck-new">${escapeHtml(copy.highlight)} ➔</div>
      </div>`;
    }
    if (style === 'tilt_card') {
      return `<div class="cc-anim-tilt-card">
        <span class="cc-tilt-badge">${escapeHtml(copy.badge.toUpperCase())}</span>
        <div style="font-size:7.5px;color:#555;margin:2px 0;">${escapeHtml(copy.line1)}</div>
        <div style="font-size:8px;font-weight:800;color:#111;">${escapeHtml(copy.highlight)}</div>
      </div>`;
    }
    if (style === 'mask_wipe') {
      return `<div class="cc-anim-mask-wipe">
        <div style="font-size:7px;color:#94A3B8;letter-spacing:0.5px;">${escapeHtml(copy.badge.toUpperCase())}</div>
        <div style="font-size:7.5px;color:#CBD5E1;margin:1px 0;">${escapeHtml(copy.line1)}</div>
        <div class="cc-mask-text">${escapeHtml(copy.highlight.toUpperCase())}</div>
      </div>`;
    }
    if (style === 'split_versus') {
      return `<div class="cc-anim-struck-swap">
        <div style="font-size:7px;background:#111;color:#aaa;padding:2px 5px;border-radius:3px;">✗ ${escapeHtml(copy.line1)}</div>
        <div style="font-size:7.5px;font-weight:800;background:var(--cc-accent);color:#111;padding:2px 5px;border-radius:3px;margin-top:2px;">✓ ${escapeHtml(copy.highlight)}</div>
      </div>`;
    }
    if (style === 'floating_tag') {
      return `<div class="cc-anim-tilt-card">
        <span class="cc-tilt-badge">● ${escapeHtml(copy.badge.toUpperCase())}</span>
        <div style="font-size:7.5px;color:#444;margin:2px 0;">${escapeHtml(copy.line1)}</div>
        <div style="font-size:8px;font-weight:800;color:#111;background:var(--cc-accent);padding:1px 5px;border-radius:4px;display:inline-block;">${escapeHtml(copy.highlight)}</div>
      </div>`;
    }
    const key = `${style}-${ver}`;
    switch (key) {
      case 'sticky_note-v1':
        return `<div class="cc-anim-sticky-v1">
          <div style="color:#DC2626;font-size:7px;font-weight:700;">📌 ${escapeHtml(copy.badge)}</div>
          <div style="font-size:7.5px;color:#18181B;margin-top:2px;">${escapeHtml(copy.line1)}</div>
          <div style="font-size:8px;font-weight:800;color:#DC2626;margin-top:2px;border-bottom:1.5px solid #DC2626;display:inline-block;">${escapeHtml(copy.highlight)}</div>
        </div>`;
      case 'sticky_note-v2':
        return `<div class="cc-anim-sticky-v2">
          <span class="cc-pin-dot"></span>
          <div style="font-size:7px;color:#DC2626;font-weight:700;">📌 ${escapeHtml(copy.badge)}</div>
          <div style="font-size:7.5px;color:#334155;margin-top:2px;">${escapeHtml(copy.line1)}</div>
          <div class="cc-marker-sweep-bar" style="font-size:8px;font-weight:800;margin-top:2px;">${escapeHtml(copy.highlight)}</div>
        </div>`;
      case 'sticky_note-v3':
        return `<div class="cc-anim-sticky-v3">
          <div class="cc-sticky-back">01 · ${escapeHtml(copy.line1)}</div>
          <div class="cc-sticky-front">${escapeHtml(copy.highlight)}</div>
        </div>`;
      case 'receipt-v1':
        return `<div class="cc-anim-receipt-v1">
          <div style="font-size:7px;opacity:0.85;">*** ${escapeHtml(copy.badge.toUpperCase())} ***</div>
          <div style="font-size:7.5px;margin:2px 0;">${escapeHtml(copy.line1)}</div>
          <div class="cc-receipt-inv">${escapeHtml(copy.highlight.toUpperCase())}</div>
        </div>`;
      case 'receipt-v2':
        return `<div class="cc-anim-receipt-v2">
          <div style="font-size:7px;opacity:0.9;letter-spacing:0.5px;">${escapeHtml(copy.badge.toUpperCase())}</div>
          <div style="font-size:7.5px;color:#fff;margin:2px 0;">${escapeHtml(copy.line1)}</div>
          <div class="cc-coupon-gold">${escapeHtml(copy.highlight.toUpperCase())}</div>
        </div>`;
      case 'receipt-v3':
        return `<div class="cc-anim-receipt-v3">
          <div class="cc-catalog-head">01 // ${escapeHtml(copy.badge.toUpperCase())}</div>
          <div style="font-size:7.5px;color:#111;margin:2px 0;">${escapeHtml(copy.line1)}</div>
          <div class="cc-catalog-pill">${escapeHtml(copy.highlight)}</div>
        </div>`;
      case 'chat_thread-v1':
        return `<div class="cc-anim-chat-v1">
          <div class="cc-chat-q">${escapeHtml(copy.line1)}</div>
          <div class="cc-chat-a">${escapeHtml(copy.highlight)}</div>
        </div>`;
      case 'chat_thread-v2':
        return `<div class="cc-anim-chat-v2">
          <div class="cc-tt-reply-sub"><span class="cc-tt-reply-dot"></span>Membalas @user · ${escapeHtml(copy.badge)}</div>
          <div style="font-weight:700;font-size:7.5px;margin-top:2px;">${escapeHtml(copy.line1)}</div>
          <div style="background:var(--cc-accent);color:#000;font-weight:800;font-size:7.5px;padding:2px 4px;border-radius:3px;margin-top:3px;display:inline-block;">${escapeHtml(copy.highlight)}</div>
        </div>`;
      case 'chat_thread-v3':
        return `<div class="cc-anim-chat-v3">
          <div class="cc-wave-bars"><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div>
          <div style="font-size:7.5px;color:#94A3B8;">${escapeHtml(copy.line1)}</div>
          <div style="font-weight:700;font-size:8px;margin-top:2px;">"${escapeHtml(copy.highlight)}"</div>
        </div>`;
      case 'type_stack-v1':
        return `<div class="cc-anim-type-v1">
          <div style="font-size:7px;opacity:0.85;">${escapeHtml(copy.badge)}</div>
          <div style="font-size:7.5px;">${escapeHtml(copy.line1)}</div>
          <div style="color:var(--cc-accent);font-size:8px;font-weight:800;">${escapeHtml(copy.highlight)}</div>
          <div class="cc-brush-line"></div>
        </div>`;
      case 'type_stack-v2':
        return `<div class="cc-anim-type-v2">
          <div style="font-size:7.5px;">${escapeHtml(copy.line1)}</div>
          <div class="cc-kinetic-pill-wrap">
            <span class="cc-kinetic-pill-bg"></span>${escapeHtml(copy.highlight)}<span class="cc-sparkle-star">✦</span>
          </div>
        </div>`;
      case 'type_stack-v3':
        return `<div class="cc-anim-type-v3">
          <div class="cc-strike-row">${escapeHtml(copy.line1)}<span class="cc-strike-bar"></span></div>
          <div class="cc-frame-box">${escapeHtml(copy.highlight)}</div>
        </div>`;
      case 'label_tape-v1':
        return `<div class="cc-anim-tape-v1">
          <div class="cc-dymo-row1">${escapeHtml(copy.badge.toUpperCase())}</div>
          <div class="cc-dymo-row2">${escapeHtml(copy.line1.toUpperCase())}</div>
          <div class="cc-dymo-row2" style="background:#fff;color:#111;margin-top:2px;">${escapeHtml(copy.highlight.toUpperCase())}</div>
        </div>`;
      case 'label_tape-v2':
        return `<div class="cc-anim-tape-v2">
          <div class="cc-cyber-bar">01 // ${escapeHtml(copy.badge.toUpperCase())}</div>
          <div class="cc-cyber-bar2">${escapeHtml(copy.line1.toUpperCase())}</div>
          <div class="cc-cyber-bar2" style="background:#fff;color:#0B0D13;">${escapeHtml(copy.highlight.toUpperCase())}</div>
        </div>`;
      case 'label_tape-v3':
        return `<div class="cc-anim-tape-v1">
          <div class="cc-dymo-row1" style="border-radius:99px;background:rgba(255,255,255,0.14);">${escapeHtml(copy.badge.toUpperCase())}</div>
          <div class="cc-dymo-row2" style="border-radius:4px;">${escapeHtml(copy.line1.toUpperCase())}</div>
          <div class="cc-dymo-row2" style="border-radius:4px;background:#fff;color:#111;">${escapeHtml(copy.highlight.toUpperCase())}</div>
        </div>`;
      case 'quiet_serif-v1':
        return `<div class="cc-anim-serif-v1">
          <div class="cc-serif-line1">${escapeHtml(copy.line1)}</div>
          <div class="cc-serif-rule"></div>
          <div class="cc-serif-italic">${escapeHtml(copy.highlight)}</div>
        </div>`;
      case 'quiet_serif-v2':
        return `<div class="cc-anim-serif-v2">
          <div class="cc-serif-line1" style="font-size:7px;letter-spacing:0.5px;">${escapeHtml(copy.badge.toUpperCase())}</div>
          <div style="font-size:7.5px;color:#fff;margin:2px 0;">${escapeHtml(copy.line1)}</div>
          <div class="cc-serif-italic">${escapeHtml(copy.highlight)}</div>
        </div>`;
      case 'quiet_serif-v3':
      default:
        return `<div class="cc-anim-serif-v3">
          <div style="font-size:7px;color:#52525B;">${escapeHtml(copy.badge.toUpperCase())}</div>
          <div style="font-size:7.5px;color:#333;margin:2px 0;">${escapeHtml(copy.line1)}</div>
          <div class="cc-serif-italic" style="color:#111;font-weight:700;">${escapeHtml(copy.highlight)}</div>
          <div class="cc-serif-rule" style="width:100%;margin-top:3px;"></div>
        </div>`;
    }
  }

  function getActiveSubtitlePreviewWords() {
    if (Array.isArray(live.words) && live.words.length >= 3) {
      const idx = Math.min(Math.max(0, live.subtitleIndex || 0), Math.max(0, live.words.length - 3));
      const slice = live.words.slice(idx, idx + 3).map(w => String(w?.text || '').trim()).filter(Boolean);
      if (slice.length === 3) return slice;
    }
    const hookHighlight = getActiveHookCopy().highlight || '';
    const tokens = hookHighlight.split(/\s+/).map(t => t.trim()).filter(Boolean);
    if (tokens.length >= 3) return tokens.slice(0, 3);
    if (tokens.length === 2) return [tokens[0], tokens[1], 'nyaman'];
    return ['Langsung', 'terasa', 'hasilnya'];
  }

  function buildCaptionStageHtml(style, ver) {
    const [w1, w2, w3] = getActiveSubtitlePreviewWords().map(w => escapeHtml(w));
    const wordsHtml = `<span class="cc-sub-word">${w1}</span><span class="cc-sub-word">${w2}</span><span class="cc-sub-word">${w3}</span>`;
    if (style === 'karaoke_block') {
      return `<div class="cc-sub-row cc-sub-karaoke-block">${wordsHtml}</div>`;
    }
    if (style === 'pop_scale') {
      return `<div class="cc-sub-row cc-sub-pop-scale"><span class="cc-sub-word" style="font-size:11px;color:var(--cc-accent);font-weight:900;">${w3.toUpperCase()}</span></div>`;
    }
    if (style === 'highlighter_bar') {
      return `<div class="cc-sub-highlighter-bar"><div class="cc-sub-row">${wordsHtml}</div></div>`;
    }
    if (style === 'fill_sweep') {
      return `<div class="cc-sub-row cc-sub-fill-sweep">${wordsHtml}</div>`;
    }
    if (style === 'typewriter_band') {
      return `<div class="cc-sub-typewriter-band"><div class="cc-sub-row">${wordsHtml}</div></div>`;
    }
    if (style === 'sticker_label') {
      return `<div class="cc-sub-sticker-label"><div class="cc-sub-row">${wordsHtml}</div></div>`;
    }
    if (style === 'glass_pill') {
      return `<div style="background:rgba(16,14,12,0.72);border:1px solid rgba(255,255,255,0.25);border-radius:999px;padding:3px 8px;"><div class="cc-sub-row cc-sub-karaoke-block">${wordsHtml}</div></div>`;
    }
    const clsMap = {
      'outline_pop-v1': 'cc-sub-outline-v1',
      'outline_pop-v2': 'cc-sub-outline-v2',
      'outline_pop-v3': 'cc-sub-outline-v3',
      'marker_sweep-v1': 'cc-sub-marker-v1',
      'marker_sweep-v2': 'cc-sub-marker-v2',
      'marker_sweep-v3': 'cc-sub-marker-v3',
      'reveal-v1': 'cc-sub-reveal-v1',
      'reveal-v2': 'cc-sub-reveal-v2',
      'reveal-v3': 'cc-sub-reveal-v3',
      'plate-v1': 'cc-sub-plate-v1',
      'plate-v2': 'cc-sub-plate-v2',
      'plate-v3': 'cc-sub-plate-v3'
    };
    const cls = clsMap[`${style}-${ver}`] || 'cc-sub-outline-v1';
    return `<div class="cc-sub-row ${cls}">${wordsHtml}</div>`;
  }

  function buildTransitionStageHtml(transId, ver) {
    const labelB = transId === 'auto'
      ? `AUTO · ${ver.toUpperCase()}`
      : transId === 'none'
        ? 'BABAK 2'
        : `BABAK 2 · ${ver.toUpperCase()}`;
    return `<div class="cc-trans-viewport cc-trans-${transId} cc-trans-ver-${ver}"><div class="cc-trans-scene-a">BABAK 1</div><div class="cc-trans-scene-b">${labelB}</div><span class="cc-trans-seam" aria-hidden="true"></span></div>`;
  }

  function renderCapcutPicker() {
    const root = $('capcutDesignPicker');
    const grid = $('ccPickerGrid');
    const subFilter = $('ccSubFilter');
    const verSeg = $('ccVersionSeg');
    const summaryEl = $('ccActiveSummary');
    const toggleBtn = $('btnToggleCcDrawer');
    if (!root || !grid) return;

    root.dataset.collapsed = ccState.collapsed ? 'true' : 'false';
    if (toggleBtn) {
      toggleBtn.textContent = ccState.collapsed ? 'Buka Galeri Animasi' : 'Lipat Galeri';
    }

    const activeTheme = el.selectPalette?.value || el.selectThemeStyle?.value || 'pastel';
    root.style.setProperty('--cc-accent', THEME_ACCENTS[activeTheme] || '#FF4D6D');
    root.style.setProperty('--cc-accent-ink', THEME_ACCENT_INKS[activeTheme] || '#0B0C10');

    const activePreset = el.selectPreset?.value || '';
    const activePresetVer = el.selectPresetVariant?.value || 'v1';
    const activeCard = el.selectCardStyle?.value || 'sticky_note';
    const activeHookVer = el.selectHookVariant?.value || 'v1';
    const activeCap = el.selectCaptionStyle?.value || 'outline_pop';
    const activeCapVer = el.selectCaptionVariant?.value || 'v1';
    const activeHookTrans = el.selectHookTransition?.value || 'zoom_flash';
    const activeClipTrans = el.selectClipTransition?.value || 'auto';
    const activeTransVer = el.selectTransitionVariant?.value || 'v1';
    const activePalette = el.selectPalette?.value || '';
    const activeFlatHook = el.selectHookStyle?.value || '';
    const activeFlatSub = el.selectSubtitleStyle?.value || '';

    if (summaryEl) {
      if (activePreset) {
        summaryEl.textContent = `Preset: ${activePreset} (${activePresetVer})`;
      } else if (activeFlatHook || activeFlatSub) {
        summaryEl.textContent = `Hook: ${activeFlatHook || activeCard} · Sub: ${activeFlatSub || activeCap || 'auto'}${activePalette ? ' · ' + activePalette : ''}`;
      } else {
        summaryEl.textContent = `Hook: ${activeCard} (${activeHookVer}) · Sub: ${activeCap || 'auto'} (${activeCapVer})`;
      }
    }

    // Highlight active tab
    document.querySelectorAll('#ccPickerTabs .cc-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === ccState.tab);
    });

    // Update version seg active button based on current tab
    const currentTabVer =
      ccState.tab === 'presets' ? activePresetVer :
        ccState.tab === 'hooks' ? activeHookVer :
          ccState.tab === 'captions' ? activeCapVer :
            activeTransVer;

    verSeg?.querySelectorAll('button[data-ver]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.ver === currentTabVer);
    });

    // Update Theme Swatches & Badge Seg in Toolbar
    const activeBadge = el.selectBadgeStyle?.value || 'sticker';
    document.querySelectorAll('#ccThemeSwatches .cc-swatch').forEach(sw => {
      const match = sw.dataset.theme === activeTheme ||
        (activeTheme === 'pastel_rose' && sw.dataset.theme === 'pastel') ||
        (activeTheme === 'ink_mono' && sw.dataset.theme === 'minimal');
      sw.classList.toggle('active', match);
    });
    document.querySelectorAll('#ccBadgeSeg button[data-badge]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.badge === activeBadge);
    });

    // Render left toolbar filter
    if (subFilter) {
      if (ccState.tab === 'transitions') {
        subFilter.innerHTML = `
          <span class="cc-ver-label">Target Cut:</span>
          <div class="seg-mini" id="ccTransTargetSeg">
            <button type="button" data-target="hook" class="${ccState.transTarget === 'hook' ? 'active' : ''}">Hook → Produk (${activeHookTrans})</button>
            <button type="button" data-target="clip" class="${ccState.transTarget === 'clip' ? 'active' : ''}">Antar Babak (${activeClipTrans})</button>
          </div>
        `;
      } else if (ccState.tab === 'hooks' || ccState.tab === 'captions') {
        subFilter.innerHTML = `
          <span class="cc-ver-label">Tampilkan:</span>
          <div class="seg-mini" id="ccVerFilterSeg">
            <button type="button" data-filter="all" class="${ccState.verFilter === 'all' ? 'active' : ''}">Semua Versi</button>
            <button type="button" data-filter="v1" class="${ccState.verFilter === 'v1' ? 'active' : ''}">Hanya v1</button>
            <button type="button" data-filter="v2" class="${ccState.verFilter === 'v2' ? 'active' : ''}">Hanya v2</button>
            <button type="button" data-filter="v3" class="${ccState.verFilter === 'v3' ? 'active' : ''}">Hanya v3</button>
          </div>
        `;
      } else {
        subFilter.innerHTML = `<span class="cc-ver-label">Klik kartu preset atau tombol <strong>v1 / v2 / v3</strong> di bawah kartu untuk melihat perubahan gerak:</span>`;
      }
    }

    // Render cards grid
    if (ccState.tab === 'presets') {
      grid.innerHTML = CC_PRESETS_META.map(p => {
        const presetObj = DESIGN_PRESETS[p.id];
        const ver = activePreset === p.id ? activePresetVer : activePresetVer;
        const cfg = presetObj?.versions?.[ver] || presetObj;
        const isSelected = activePreset === p.id;
        const themeKeyForCard = isSelected ? activeTheme : (cfg.palette || cfg.themeStyle || 'pastel');
        const accent = THEME_ACCENTS[themeKeyForCard] || '#FF4D6D';
        const accentInk = THEME_ACCENT_INKS[themeKeyForCard] || '#0B0C10';
        return `
          <div class="cc-card ${isSelected ? 'active' : ''}" data-action="pick-preset" data-preset="${p.id}" style="--cc-accent:${accent};--cc-accent-ink:${accentInk}">
            <div class="cc-stage">
              <span class="cc-stage-badge">${ver.toUpperCase()}</span>
              ${buildHookStageHtml(cfg.cardStyle, cfg.hookVariant || 'v1')}
            </div>
            <div class="cc-card-meta">
              <div class="cc-card-title-row">
                <span class="cc-card-title">${p.title}</span>
              </div>
              <span class="cc-card-sub">${cfg.cardStyle} (${cfg.hookVariant}) · ${cfg.captionStyle} (${cfg.captionVariant})</span>
              <div class="cc-ver-pills">
                ${['v1', 'v2', 'v3'].map(vKey => `
                  <button type="button" class="cc-ver-pill ${isSelected && activePresetVer === vKey ? 'active' : ''}" data-action="pick-preset-ver" data-preset="${p.id}" data-ver="${vKey}">${vKey}</button>
                `).join('')}
              </div>
            </div>
          </div>
        `;
      }).join('');
    } else if (ccState.tab === 'hooks') {
      const flatHooks = ['marker_highlight', 'stack_slam', 'struck_swap', 'tilt_card', 'mask_wipe', 'split_versus', 'floating_tag'];
      const items = CC_HOOKS_CATALOG.filter(item => {
        const isFlat = flatHooks.includes(item.style);
        if (isFlat) return true;
        return ccState.verFilter === 'all' || item.ver === ccState.verFilter;
      });
      grid.innerHTML = items.map(item => {
        const isFlat = flatHooks.includes(item.style);
        const isSelected = isFlat
          ? (activeFlatHook === item.style)
          : (!activeFlatHook && activeCard === item.style && activeHookVer === item.ver);
        return `
          <button type="button" class="cc-card ${isSelected ? 'active' : ''}" data-action="pick-hook" data-style="${item.style}" data-ver="${item.ver}">
            <div class="cc-stage">
              <span class="cc-stage-badge">${isFlat ? 'FLAT' : item.ver.toUpperCase()}</span>
              ${buildHookStageHtml(item.style, item.ver)}
            </div>
            <div class="cc-card-meta">
              <span class="cc-card-title">${item.title}</span>
              <span class="cc-card-sub">${item.sub}</span>
            </div>
          </button>
        `;
      }).join('');
    } else if (ccState.tab === 'captions') {
      const flatCaps = ['karaoke_block', 'pop_scale', 'highlighter_bar', 'fill_sweep', 'typewriter_band', 'sticker_label', 'glass_pill'];
      const items = CC_CAPTIONS_CATALOG.filter(item => {
        const isFlat = flatCaps.includes(item.style);
        if (isFlat) return true;
        return ccState.verFilter === 'all' || item.ver === ccState.verFilter;
      });
      grid.innerHTML = items.map(item => {
        const isFlat = flatCaps.includes(item.style);
        const isSelected = isFlat
          ? (activeFlatSub === item.style)
          : (!activeFlatSub && (activeCap || 'outline_pop') === item.style && activeCapVer === item.ver);
        return `
          <button type="button" class="cc-card ${isSelected ? 'active' : ''}" data-action="pick-caption" data-style="${item.style}" data-ver="${item.ver}">
            <div class="cc-stage">
              <span class="cc-stage-badge">${isFlat ? 'FLAT' : item.ver.toUpperCase()}</span>
              ${buildCaptionStageHtml(item.style, item.ver)}
            </div>
            <div class="cc-card-meta">
              <span class="cc-card-title">${item.title}</span>
              <span class="cc-card-sub">${item.sub}</span>
            </div>
          </button>
        `;
      }).join('');
    } else if (ccState.tab === 'transitions') {
      const currentTrans = ccState.transTarget === 'hook' ? activeHookTrans : activeClipTrans;
      const transItems = CC_TRANSITIONS_CATALOG.filter(item => !item.clipOnly || ccState.transTarget === 'clip');
      grid.innerHTML = transItems.map(item => {
        const isSelected = currentTrans === item.id;
        const badgeLabel = item.id === 'auto' ? 'AUTO' : item.id === 'none' ? 'CUT' : activeTransVer.toUpperCase();
        return `
          <button type="button" class="cc-card ${isSelected ? 'active' : ''}" data-action="pick-transition" data-trans="${item.id}">
            <div class="cc-stage">
              <span class="cc-stage-badge">${badgeLabel}</span>
              ${buildTransitionStageHtml(item.id, activeTransVer)}
            </div>
            <div class="cc-card-meta">
              <span class="cc-card-title">${item.title}</span>
              <span class="cc-card-sub">${item.sub}</span>
            </div>
          </button>
        `;
      }).join('');
    }
  }

  function initCapcutPicker() {
    const root = $('capcutDesignPicker');
    if (!root) return;

    $('ccPickerTabs')?.addEventListener('click', e => {
      const btn = e.target.closest('.cc-tab');
      if (!btn) return;
      ccState.tab = btn.dataset.tab;
      if (ccState.collapsed) {
        ccState.collapsed = false;
        try { localStorage.setItem('studio.ccPickerCollapsed', '0'); } catch (_) { }
      }
      renderCapcutPicker();
    });

    $('btnToggleCcDrawer')?.addEventListener('click', () => {
      ccState.collapsed = !ccState.collapsed;
      try { localStorage.setItem('studio.ccPickerCollapsed', ccState.collapsed ? '1' : '0'); } catch (_) { }
      renderCapcutPicker();
    });

    $('ccVersionSeg')?.addEventListener('click', e => {
      const btn = e.target.closest('button[data-ver]');
      if (!btn) return;
      const ver = btn.dataset.ver;
      live.armed = true;
      if (ccState.tab === 'presets') {
        syncSelectEl(el.selectPresetVariant, ver);
        if (el.selectPreset?.value) {
          applySelectedPresetToFields();
        } else {
          syncSelectEl(el.selectHookVariant, ver);
          syncSelectEl(el.selectCaptionVariant, ver);
          syncSelectEl(el.selectTransitionVariant, ver);
        }
      } else if (ccState.tab === 'hooks') {
        syncSelectEl(el.selectHookVariant, ver);
      } else if (ccState.tab === 'captions') {
        syncSelectEl(el.selectCaptionVariant, ver);
      } else if (ccState.tab === 'transitions') {
        syncSelectEl(el.selectTransitionVariant, ver);
      }
      syncFormToVariant();
      updateThemeVisualPreview();
      triggerAutoSave();
    });

    $('ccThemeSwatches')?.addEventListener('click', e => {
      const sw = e.target.closest('.cc-swatch');
      if (!sw || !sw.dataset.theme) return;
      live.armed = true;
      const themeVal = sw.dataset.theme;
      syncSelectEl(el.selectThemeStyle, themeVal);
      // Selalu sinkronkan palette dengan tema agar komponen flat & klasik seragam
      syncSelectEl(el.selectPalette, themeVal);
      syncFormToVariant();
      updateThemeVisualPreview();
      triggerAutoSave();
    });

    $('ccBadgeSeg')?.addEventListener('click', e => {
      const btn = e.target.closest('button[data-badge]');
      if (!btn || !btn.dataset.badge) return;
      live.armed = true;
      syncSelectEl(el.selectBadgeStyle, btn.dataset.badge);
      syncFormToVariant();
      updateThemeVisualPreview();
      triggerAutoSave();
    });

    $('ccSubFilter')?.addEventListener('click', e => {
      const targetBtn = e.target.closest('#ccTransTargetSeg button[data-target]');
      if (targetBtn) {
        ccState.transTarget = targetBtn.dataset.target;
        renderCapcutPicker();
        return;
      }
      const filterBtn = e.target.closest('#ccVerFilterSeg button[data-filter]');
      if (filterBtn) {
        ccState.verFilter = filterBtn.dataset.filter;
        renderCapcutPicker();
      }
    });

    $('ccPickerGrid')?.addEventListener('click', e => {
      const verPill = e.target.closest('[data-action="pick-preset-ver"]');
      if (verPill) {
        e.stopPropagation();
        live.armed = true;
        syncSelectEl(el.selectPreset, verPill.dataset.preset);
        syncSelectEl(el.selectPresetVariant, verPill.dataset.ver);
        applySelectedPresetToFields();
        syncFormToVariant();
        updateThemeVisualPreview();
        triggerAutoSave();
        return;
      }

      const card = e.target.closest('.cc-card');
      if (!card) return;
      live.armed = true;
      const action = card.dataset.action;

      if (action === 'pick-preset') {
        syncSelectEl(el.selectPreset, card.dataset.preset);
        applySelectedPresetToFields();
      } else if (action === 'pick-hook') {
        syncSelectEl(el.selectPreset, '');
        const isFlat = ['marker_highlight', 'stack_slam', 'struck_swap', 'tilt_card', 'mask_wipe', 'split_versus', 'floating_tag'].includes(card.dataset.style);
        if (isFlat) {
          syncSelectEl(el.selectHookStyle, card.dataset.style);
          syncSelectEl(el.selectCardStyle, card.dataset.style);
          if (!el.selectPalette?.value) syncSelectEl(el.selectPalette, 'pastel_rose');
        } else {
          syncSelectEl(el.selectHookStyle, '');
          syncSelectEl(el.selectCardStyle, card.dataset.style);
          syncSelectEl(el.selectHookVariant, card.dataset.ver);
        }
      } else if (action === 'pick-caption') {
        syncSelectEl(el.selectPreset, '');
        const isFlat = FLAT_SUBTITLE_IDS.includes(card.dataset.style);
        if (isFlat) {
          syncSelectEl(el.selectSubtitleStyle, card.dataset.style);
          syncSelectEl(el.selectCaptionStyle, card.dataset.style);
          if (!el.selectPalette?.value) syncSelectEl(el.selectPalette, 'pastel_rose');
        } else {
          syncSelectEl(el.selectSubtitleStyle, '');
          syncSelectEl(el.selectCaptionStyle, card.dataset.style);
          syncSelectEl(el.selectCaptionVariant, card.dataset.ver);
        }
      } else if (action === 'pick-transition') {
        if (ccState.transTarget === 'hook') {
          syncSelectEl(el.selectHookTransition, card.dataset.trans);
        } else {
          syncSelectEl(el.selectClipTransition, card.dataset.trans);
        }
      }

      syncFormToVariant();
      updateThemeVisualPreview();
      triggerAutoSave();
    });

    renderCapcutPicker();
  }

  // Dipanggil dari banyak tempat (input, preset, klip). Namanya dipertahankan.
  function updateThemeVisualPreview() {
    renderCapcutPicker();
    scheduleLivePreview();
    if (typeof renderCoverLiveCanvas === 'function') renderCoverLiveCanvas();
  }

  function initLivePreview() {
    const r = liveRefs();
    if (!r.root) return;

    // Pratinjau otomatis hanya jalan setelah ada perubahan dari pengguna (bukan saat halaman dimuat).
    const arm = e => { if (!e || e.isTrusted) live.armed = true; };
    document.addEventListener('input', arm, true);
    document.addEventListener('change', arm, true);

    r.moments?.addEventListener('click', e => {
      const b = e.target.closest('button[data-moment]');
      if (!b) return;
      live.moment = b.dataset.moment;
      live.armed = true;
      scheduleLivePreview(0);
    });

    if (r.auto) {
      r.auto.checked = live.auto;
      r.auto.addEventListener('change', () => {
        live.auto = r.auto.checked;
        try { localStorage.setItem('studio.livePreviewAuto', live.auto ? '1' : '0'); } catch (_) { /* abaikan */ }
        if (live.auto) { live.armed = true; scheduleLivePreview(0); }
      });
    }

    r.refresh?.addEventListener('click', () => {
      live.armed = true;
      clearTimeout(live.timer);
      runLivePreview();
    });

    r.slider?.addEventListener('input', () => {
      live.subtitleIndex = parseInt(r.slider.value, 10) || 0;
      live.armed = true;
      renderLiveSide();
      scheduleLivePreview();
    });

    if (r.captionBox) {
      r.captionBox.innerHTML = CAPTION_STYLES
        .map(s => `<button type="button" data-style="${s.id}">${s.label}</button>`)
        .join('');
      r.captionBox.addEventListener('click', e => {
        const b = e.target.closest('button[data-style]');
        if (!b || !el.selectCaptionStyle) return;
        const pickedStyle = b.dataset.style;
        if (FLAT_SUBTITLE_IDS.includes(pickedStyle)) {
          if (el.selectSubtitleStyle) el.selectSubtitleStyle.value = pickedStyle;
          el.selectCaptionStyle.value = pickedStyle;
        } else {
          if (el.selectSubtitleStyle) el.selectSubtitleStyle.value = '';
          el.selectCaptionStyle.value = pickedStyle;
        }
        if (el.selectPreset) el.selectPreset.value = '';
        live.armed = true;
        syncFormToVariant();
        renderCapcutPicker();
        triggerAutoSave();
        renderLiveSide();
        scheduleLivePreview(0);
      });
    }

    $('btnJumpToCaptionGallery')?.addEventListener('click', () => {
      const designWfBtn = document.querySelector('#workflowTabs .wf-tab[data-pane="design"]');
      if (designWfBtn) designWfBtn.click();
      ccState.tab = 'captions';
      ccState.collapsed = false;
      try { localStorage.setItem('studio.ccPickerCollapsed', '0'); } catch (_) { }
      renderCapcutPicker();
      $('capcutDesignPicker')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    // Setelah voice over diganti, daftar kata subtitle ikut berganti.
    el.selectVoiceOver?.addEventListener('change', () => { live.subtitleIndex = 0; });
    renderLiveSide();
  }

  // ===========================================================================
  // BANK HOOK & CTA
  // Daftar ini sengaja berupa data biasa supaya mudah Anda ubah. Tidak ada API yang
  // memberi daftar "sedang tren" secara langsung, jadi isinya dikurasi dari pola yang
  // lazim dipakai kreator affiliate Indonesia ditambah momen belanja musiman.
  // Teks dengan tanda [kurung siku] adalah placeholder: ganti dengan data asli sebelum render.
  // Isi klaim angka, rating, promo, dan stok hanya bila memang benar (kebijakan iklan TikTok).
  // ===========================================================================
  const HOOK_BANK = [
    {
      id: 'musiman',
      label: 'Musiman',
      hint: 'Puncak belanja akhir tahun: 11.11 dan Harbolnas 12.12. Cek jadwal & nama kampanye resmi sebelum memakai.',
      items: [
        { badge: 'PROMO GUNCANG 11.11', line1: 'Mumpung tanggal kembar lagi jalan...', highlight: 'Cek harga terbaiknya sekarang!' },
        { badge: 'HARBOLNAS 12.12', line1: 'Nunggu 12.12 buat checkout?', highlight: 'Masukin keranjang dari sekarang!' },
        { badge: 'GAJIAN SALE', line1: 'Gajian udah masuk, belanja apa?', highlight: 'Ini yang layak masuk keranjang!' },
        { badge: 'TANGGAL KEMBAR', line1: 'Diskon tanggal kembar jangan dilewat', highlight: 'Bandingkan dulu sebelum checkout!' }
      ]
    },
    {
      id: 'racun',
      label: 'Racun & spill',
      hint: 'Gaya "spill" ala kreator: jujur, personal, terdengar seperti rekomendasi teman.',
      items: [
        { badge: 'SPILL RACUN TIKTOK', line1: 'Racun TikTok yang beneran kepake', highlight: 'Bukan cuma lucu di FYP doang!' },
        { badge: 'WAJIB PUNYA', line1: 'Barang kecil tapi dipakai tiap hari', highlight: 'Ini yang bikin hidup lebih gampang!' },
        { badge: 'UDAH COBA SENDIRI', line1: 'Udah aku pakai sampai habis...', highlight: 'Ini hasil jujurnya!' },
        { badge: 'MASUK KERANJANG', line1: 'Satu-satunya racun yang gak nyesel', highlight: 'Ternyata sebagus ini!' }
      ]
    },
    {
      id: 'penasaran',
      label: 'Penasaran',
      hint: 'Memancing rasa penasaran lewat larangan atau penyesalan.',
      items: [
        { badge: 'JANGAN CHECKOUT DULU', line1: 'Sebelum beli yang lain, tonton ini', highlight: 'Biar gak salah pilih!' },
        { badge: 'NYESEL BARU TAHU', line1: 'Nyesel baru tahu ada yang gini...', highlight: 'Padahal murah dan gampang dicari!' },
        { badge: 'RAHASIA YANG JARANG DIBAGI', line1: 'Ini alasan kenapa punya dia awet', highlight: 'Ternyata caranya segampang ini!' },
        { badge: 'KENAPA GAK DARI DULU', line1: 'Kenapa baru nemu yang ini sekarang?', highlight: 'Masalah kelar dalam sekali pakai!' }
      ]
    },
    {
      id: 'audiens',
      label: 'Sebut audiens',
      hint: 'Menyapa langsung orang yang paling butuh produknya.',
      items: [
        { badge: 'IBU-IBU WAJIB TAU', line1: 'Ibu-ibu, jangan scroll dulu...', highlight: 'Ini yang dicari tiap hari!' },
        { badge: 'ANAK KOS SIMPAN INI', line1: 'Anak kos yang hemat tapi mau praktis', highlight: 'Simpan video ini sekarang!' },
        { badge: 'BUAT KAMU YANG SIBUK', line1: 'Kerja seharian, kulit ikut capek?', highlight: 'Rawatnya gak perlu ribet!' },
        { badge: 'BUMIL & BUSUI', line1: 'Lagi cari vitamin bumil busui?', highlight: 'Cek komposisinya dulu, Bun!' }
      ]
    },
    {
      id: 'masalah',
      label: 'Masalah & solusi',
      hint: 'Mulai dari keluhan yang relatable, lalu tawarkan solusi. Ganti topik sesuai produk.',
      items: [
        { badge: 'MASALAH SEJUTA UMAT', line1: 'Wajah kusam dan gampang berminyak?', highlight: 'Coba rutinitas sederhana ini!' },
        { badge: 'LEMARI BAU APEK', line1: 'Lemari bau apek tiap dibuka?', highlight: 'Ini cara bebas apek seharian!' },
        { badge: 'DAPUR ANTI BERANTAKAN', line1: 'Dapur cepat berantakan lagi?', highlight: 'Rapi tanpa beli rak mahal!' },
        { badge: 'BUKAN CUMA KAMU', line1: 'Capek bersihin yang itu-itu lagi?', highlight: 'Ternyata ada cara lebih cepat!' }
      ]
    },
    {
      id: 'relatable',
      label: 'POV & cerita',
      hint: 'Format POV dan cerita pendek yang terasa natural di FYP.',
      items: [
        { badge: 'POV KAMU NEMU INI', line1: 'POV: akhirnya nemu yang cocok', highlight: 'Gak perlu ganti-ganti lagi!' },
        { badge: 'CERITA SINGKAT', line1: 'Dulu aku skeptis sama yang beginian', highlight: 'Sekarang malah repurchase!' },
        { badge: 'SALAH PILIH SELAMA INI', line1: 'Ternyata selama ini aku salah pilih', highlight: 'Bedanya kerasa banget!' },
        { badge: 'HASIL SEMINGGU', line1: 'Seminggu pakai, ini yang berubah', highlight: 'Lihat sendiri hasilnya!' }
      ]
    },
    {
      id: 'bukti',
      label: 'Bukti & angka',
      hint: 'Berisi placeholder [angka]. Ganti dengan data asli dari halaman produk sebelum render.',
      items: [
        { badge: 'TERJUAL [ANGKA]+ PCS', line1: 'Udah terjual [angka]+ pcs, kenapa?', highlight: 'Ini alasan dia laris!' },
        { badge: 'RATING [X.X] DI TIKTOK SHOP', line1: 'Rating [x.x] bukan kebetulan', highlight: 'Cek review pembelinya!' },
        { badge: 'PALING BANYAK DICARI', line1: 'Paling banyak dicari di kategorinya', highlight: 'Ini bedanya sama yang lain!' },
        { badge: 'HEMAT [PERSEN]%', line1: 'Beli ini lebih hemat dari biasanya', highlight: 'Cek selisih harganya sekarang!' }
      ]
    }
  ];

  const CTA_BANK = [
    {
      id: 'keranjang',
      label: 'Keranjang kuning',
      items: [
        { text: 'Cek Promo di Keranjang Kuning' },
        { text: 'Klik Keranjang Kuning di Kiri Bawah' },
        { text: 'Ambil di Keranjang Kuning Sekarang' },
        { text: 'Linknya Ada di Keranjang Kuning' },
        { text: 'Cek Harga Terbaru di Keranjang' }
      ]
    },
    {
      id: 'voucher',
      label: 'Voucher & ongkir',
      items: [
        { text: 'Cek Voucher Sebelum Checkout', label: 'VOUCHER TERSEDIA' },
        { text: 'Klaim Voucher Ongkir Dulu', label: 'CEK SYARAT VOUCHER' },
        { text: 'Pakai Voucher Biar Makin Hemat' },
        { text: 'Bandingkan Harga Setelah Voucher' }
      ]
    },
    {
      id: 'musiman',
      label: 'Musiman',
      items: [
        { text: 'Cek Promo Guncang 11.11', label: 'PROMO 11.11' },
        { text: 'Siapkan di Keranjang Buat 12.12', label: 'HARBOLNAS 12.12' },
        { text: 'Gajian Sale, Cek Keranjang Kuning', label: 'GAJIAN SALE' },
        { text: 'Masukin Keranjang Sebelum Lupa' }
      ]
    },
    {
      id: 'urgensi',
      label: 'Urgensi (hanya jika benar)',
      items: [
        { text: 'Mumpung Promo Masih Jalan' },
        { text: 'Cek Dulu Sebelum Promo Berakhir' },
        { text: 'Stok Bisa Berubah, Cek Sekarang' },
        { text: 'Harga Bisa Naik, Cek Hari Ini' }
      ]
    },
    {
      id: 'lembut',
      label: 'Ajakan lembut',
      items: [
        { text: 'Simpan Dulu, Checkout Nanti' },
        { text: 'Share ke Teman yang Butuh Ini' },
        { text: 'Komen Kalau Mau Review Lanjutan' },
        { text: 'Cek Review Pembeli di Keranjang' }
      ]
    },
    {
      id: 'loop',
      label: 'Nyambung ke hook',
      items: [
        { text: 'Tonton Lagi dari Awal, Biar Paham' },
        { text: 'Balik ke Awal, Ada yang Terlewat' },
        { text: 'Sekarang Kamu Tahu, Tinggal Cek' }
      ]
    }
  ];

  const CTA_LABELS = [
    'PROMO 11.11', 'HARBOLNAS 12.12', 'GAJIAN SALE', 'VOUCHER TERSEDIA',
    'CEK HARGA TERBARU', 'REVIEW LENGKAP'
  ];

  const bank = { hookGroup: 'musiman', hookMode: 'paket', ctaGroup: 'keranjang' };

  function fillInput(input, value) {
    if (!input) return;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // Jika teks memuat placeholder [..], pilih bagian itu agar langsung diganti.
  function selectPlaceholder(input) {
    if (!input) return false;
    const m = /\[[^\]]+\]/.exec(input.value);
    if (!m) return false;
    input.focus();
    input.setSelectionRange(m.index, m.index + m[0].length);
    return true;
  }

  function renderBankTabs(container, groups, activeId, onPick) {
    container.innerHTML = '';
    groups.forEach(g => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = g.label;
      b.dataset.group = g.id;
      b.classList.toggle('active', g.id === activeId);
      b.addEventListener('click', () => onPick(g.id));
      container.appendChild(b);
    });
  }

  function renderHookBank() {
    const tabs = $('hookBankTabs');
    const list = $('hookBankList');
    const hint = $('hookBankHint');
    if (!tabs || !list) return;

    renderBankTabs(tabs, HOOK_BANK, bank.hookGroup, id => { bank.hookGroup = id; renderHookBank(); });
    $('hookBankMode')?.querySelectorAll('button').forEach(b => {
      b.classList.toggle('active', b.dataset.mode === bank.hookMode);
    });

    const group = HOOK_BANK.find(g => g.id === bank.hookGroup) || HOOK_BANK[0];
    if (hint) hint.textContent = group.hint || '';
    list.innerHTML = '';
    list.dataset.mode = bank.hookMode;

    group.items.forEach(item => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'bank-item';
      const needsData = `${item.badge} ${item.line1} ${item.highlight}`.includes('[');

      const main = document.createElement('span');
      main.className = 'bank-item-main';
      main.textContent = bank.hookMode === 'badge' ? item.badge : item.line1;
      b.appendChild(main);

      if (bank.hookMode !== 'badge') {
        const sub = document.createElement('span');
        sub.className = 'bank-item-sub';
        sub.textContent = item.highlight;
        b.appendChild(sub);
        const tag = document.createElement('span');
        tag.className = 'bank-item-tag';
        tag.textContent = item.badge;
        b.appendChild(tag);
      }
      if (needsData) {
        const warn = document.createElement('span');
        warn.className = 'bank-item-warn';
        warn.textContent = 'isi data asli';
        b.appendChild(warn);
      }

      b.addEventListener('click', () => {
        live.armed = true;
        fillInput(el.inputBadgeText, item.badge);
        if (bank.hookMode !== 'badge') {
          fillInput(el.inputHookLine1, item.line1);
          fillInput(el.inputHookHighlight, item.highlight);
        }
        const focused = [el.inputBadgeText, el.inputHookLine1, el.inputHookHighlight].some(selectPlaceholder);
        showToast({
          type: needsData ? 'info' : 'success',
          title: needsData ? 'Ganti placeholder dulu' : 'Hook diterapkan',
          message: needsData
            ? 'Teks dalam [kurung siku] harus diganti dengan data asli produk sebelum render.'
            : (bank.hookMode === 'badge' ? `Badge: ${item.badge}` : 'Badge, baris 1, dan highlight terisi.'),
          duration: needsData ? 4500 : 2200
        });
        if (!focused) updateCharCounters();
      });
      list.appendChild(b);
    });
  }

  function renderCtaBank() {
    const tabs = $('ctaBankTabs');
    const list = $('ctaBankList');
    if (!tabs || !list) return;

    renderBankTabs(tabs, CTA_BANK, bank.ctaGroup, id => { bank.ctaGroup = id; renderCtaBank(); });
    const group = CTA_BANK.find(g => g.id === bank.ctaGroup) || CTA_BANK[0];
    list.innerHTML = '';
    group.items.forEach(item => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'bank-item compact';
      const main = document.createElement('span');
      main.className = 'bank-item-main';
      main.textContent = item.text;
      b.appendChild(main);
      if (item.label) {
        const tag = document.createElement('span');
        tag.className = 'bank-item-tag';
        tag.textContent = item.label;
        b.appendChild(tag);
      }
      b.addEventListener('click', () => {
        live.armed = true;
        fillInput(el.inputCtaText, item.text);
        if (item.label) fillInput(el.inputCtaLabel, item.label);
        if (group.id === 'urgensi') {
          showToast({ type: 'info', title: 'Pastikan klaimnya benar', message: 'Klaim promo atau stok yang palsu bisa melanggar kebijakan iklan TikTok.', duration: 4000 });
        }
      });
      list.appendChild(b);
    });

    const labels = $('ctaLabelChips');
    if (labels && !labels.childElementCount) {
      CTA_LABELS.forEach(text => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bank-chip';
        b.textContent = text;
        b.addEventListener('click', () => { live.armed = true; fillInput(el.inputCtaLabel, text); });
        labels.appendChild(b);
      });
      const none = document.createElement('button');
      none.type = 'button';
      none.className = 'bank-chip muted';
      none.textContent = 'Tanpa label';
      none.addEventListener('click', () => { live.armed = true; fillInput(el.inputCtaLabel, ''); });
      labels.appendChild(none);
    }
  }

  function updateCtaCounter() {
    const c = $('countCtaText');
    if (!c || !el.inputCtaText) return;
    const len = (el.inputCtaText.value || '').length;
    c.textContent = `${len}/34`;
    c.classList.toggle('warning', len > 30 && len <= 34);
    c.classList.toggle('danger', len > 34);
  }

  function initBanks() {
    renderHookBank();
    renderCtaBank();
    $('hookBankMode')?.addEventListener('click', e => {
      const b = e.target.closest('button[data-mode]');
      if (!b) return;
      bank.hookMode = b.dataset.mode;
      renderHookBank();
    });
    el.inputCtaText?.addEventListener('input', updateCtaCounter);
    updateCtaCounter();
  }

  function checkDurationMatch(v) {
    if (!v) return;
    const totalClipDuration = (v.clips || []).reduce((acc, c) => acc + Math.max(0, c.endSec - c.startSec), 0);
    const voFile = el.selectVoiceOver.value;
    const voAsset = state.assets.voiceOvers.find(vo => vo.name === voFile);

    if (totalClipDuration <= 0) {
      el.durationMatchPill.textContent = 'Durasi: 0s';
      el.durationMatchPill.className = 'pill rose';
      return;
    }

    el.durationMatchPill.textContent = `Total Klip: ${totalClipDuration.toFixed(1)}s`;
    el.durationMatchPill.className = 'pill emerald';
  }

  function updateVoiceOverStatusPill(voName) {
    if (!el.pillVoiceOverStatus) return;
    if (!voName) {
      el.pillVoiceOverStatus.textContent = 'Tanpa Voiceover';
      el.pillVoiceOverStatus.className = 'pill neutral';
      return;
    }
    const cleanBase = voName.split('/').pop().replace(/\.[^/.]+$/, '');
    const voAsset = state.assets?.voiceOvers?.find(vo =>
      vo.name === voName ||
      vo.name.endsWith('/' + voName) ||
      voName.endsWith('/' + vo.name) ||
      vo.name.split('/').pop() === voName.split('/').pop()
    );

    // Deteksi jika option dropdown memiliki informasi "(XX kata)"
    const optText = el.selectVoiceOver?.selectedOptions?.[0]?.textContent || '';
    const matchWords = optText.match(/\((\d+)\s*kata\)/i);
    const count = matchWords ? parseInt(matchWords[1], 10) : (voAsset?.wordsCount || 0);

    const hasJson = count > 0 || (voAsset ? voAsset.hasTranscript : state.assets?.transcripts?.some(t => t.name.includes(cleanBase)));

    if (hasJson && count > 0) {
      el.pillVoiceOverStatus.textContent = `Transkrip tersedia (${count} kata) · Klik untuk edit`;
      el.pillVoiceOverStatus.className = 'pill emerald';
    } else if (hasJson) {
      el.pillVoiceOverStatus.textContent = `Transkrip tersedia · Klik untuk edit`;
      el.pillVoiceOverStatus.className = 'pill emerald';
    } else {
      el.pillVoiceOverStatus.textContent = `Transkrip belum dibuat · Klik untuk membuat`;
      el.pillVoiceOverStatus.className = 'pill amber';
    }
  }

  function updateCharCounters() {
    const limits = [
      { input: el.inputHookLine1, counter: el.countHookLine1 },
      { input: el.inputHookHighlight, counter: el.countHookHighlight },
      { input: el.inputDemoLine1, counter: el.countDemoLine1 },
      { input: el.inputDemoHighlight, counter: el.countDemoHighlight },
      { input: el.inputSpecLine1, counter: el.countSpecLine1 },
      { input: el.inputSpecHighlight, counter: el.countSpecHighlight }
    ];

    limits.forEach(({ input, counter }) => {
      if (!input || !counter) return;
      const len = (input.value || '').length;
      counter.textContent = `${len}/38`;
      counter.classList.toggle('warning', len > 34 && len <= 38);
      counter.classList.toggle('danger', len > 38);
    });
  }

  function syncFormToVariant() {
    if (!state.currentProduct) return;
    const prevName = state.currentProduct.name;
    const newName = el.inputProductName.value.trim() || state.currentProduct.name;
    state.currentProduct.name = newName;

    // Jika custom output name masih kosong atau sama dengan nama produk lama, otomatis ikuti perubahan nama produk
    const currentCustomVal = el.inputCustomOutputName?.value.trim() || '';
    if (!currentCustomVal || currentCustomVal === prevName) {
      if (el.inputCustomOutputName) el.inputCustomOutputName.value = newName;
      delete state.currentProduct.customOutputName;
    } else if (currentCustomVal !== newName) {
      state.currentProduct.customOutputName = currentCustomVal;
    }
    if ($('inputProductAffiliateUrl')) state.currentProduct.affiliateUrl = $('inputProductAffiliateUrl').value.trim();
    if ($('inputProductSecondaryUrl')) state.currentProduct.secondaryAffiliateUrl = $('inputProductSecondaryUrl').value.trim();
    if ($('inputProductCategory')) state.currentProduct.productCategory = $('inputProductCategory').value.trim();
    if ($('inputProductPrice')) state.currentProduct.productPrice = $('inputProductPrice').value.trim(); else {
      delete state.currentProduct.customOutputName;
    }

    state.currentProduct.videoSource = el.selectProductVideo.value;

    const v = state.currentProduct.variants?.[state.activeVariantKey];
    if (!v) return;

    v.themeStyle = el.selectThemeStyle.value;
    v.cardStyle = el.selectCardStyle.value;
    // Field opsional: dihapus dari JSON jika kosong agar tidak muncul di video.
    const setOptional = (key, value) => {
      const val = (value || '').trim();
      if (val) v[key] = val; else delete v[key];
    };
    setOptional('palette', el.selectPalette?.value);
    setOptional('hookStyle', el.selectHookStyle?.value);
    setOptional('subtitleStyle', el.selectSubtitleStyle?.value);
    setOptional('preset', el.selectPreset?.value);
    setOptional('presetVariant', el.selectPresetVariant?.value);
    setOptional('hookVariant', el.selectHookVariant?.value);
    setOptional('captionStyle', el.selectCaptionStyle?.value);
    setOptional('captionVariant', el.selectCaptionVariant?.value);
    setOptional('badgeStyle', el.selectBadgeStyle?.value);
    setOptional('hookTransition', el.selectHookTransition?.value);
    setOptional('clipTransition', el.selectClipTransition?.value);
    setOptional('transitionVariant', el.selectTransitionVariant?.value);
    setOptional('ctaLabel', el.inputCtaLabel?.value);
    setOptional('urgencyTag', el.inputUrgencyTag?.value);
    setOptional('socialProofText', el.inputSocialProofText?.value);
    const hlMaxSec = parseFloat(el.selectProductHeadlineDur?.value || '0');
    if (hlMaxSec > 0) v.productHeadlineMaxSec = hlMaxSec;
    else delete v.productHeadlineMaxSec;

    if (el.chkBeforeAfter?.checked) {
      const startParsed = parseTimeInput(el.inputBeforeStartSec?.value || '0');
      v.beforeAfter = {
        enabled: true,
        targetClipIndex: parseInt(el.selectBeforeAfterClip?.value || '1', 10),
        mode: el.selectBeforeAfterMode?.value || 'slider_lr',
        beforeStartSec: isNaN(startParsed) ? 0 : startParsed,
        beforeLabel: el.inputBeforeLabel ? el.inputBeforeLabel.value.trim() : 'BEFORE',
        afterLabel: el.inputAfterLabel ? el.inputAfterLabel.value.trim() : 'AFTER',
      };
      if (el.selectBeforeSrc?.value) {
        v.beforeAfter.beforeSrc = el.selectBeforeSrc.value;
      }
    } else {
      delete v.beforeAfter;
    }
    setOptional('tiktokCaption', el.inputTiktokCaption?.value);
    setOptional('coverTemplate', el.selectCoverTemplate?.value);
    setOptional('coverFocus', el.selectCoverFocus?.value);
    setOptional('coverImage', el.selectCoverImage?.value);
    setOptional('coverBadge', el.inputCoverBadge?.value);
    setOptional('coverSubtitle', el.inputCoverSubtitle?.value);
    setOptional('coverTitle', el.inputCoverTitle?.value);
    if (el.selectCoverClipIndex) {
      const ci = parseInt(el.selectCoverClipIndex.value, 10);
      if (!isNaN(ci) && ci > 0) v.coverClipIndex = ci;
      else delete v.coverClipIndex;
    }
    if (el.inputCoverFrameSec) {
      const fsVal = parseFloat(el.inputCoverFrameSec.value);
      if (el.inputCoverFrameSec.value !== '' && !isNaN(fsVal) && fsVal >= 0) v.coverFrameSec = fsVal;
      else delete v.coverFrameSec;
    }
    if (el.chkCoverEmbed) {
      if (el.chkCoverEmbed.checked) v.coverEmbed = true;
      else delete v.coverEmbed;
    }
    v.voiceOver = el.selectVoiceOver.value;
    if (el.selectBgmTrack) v.bgmTrack = el.selectBgmTrack.value || undefined;
    v.voiceOverDelaySec = parseFloat(el.inputVoiceOverDelay.value) || 0;
    v.watermarkText = el.inputWatermark.value;
    if (el.selectWatermarkPosition) v.watermarkPosition = el.selectWatermarkPosition.value;

    v.badgeText = el.inputBadgeText.value.trim();
    v.hookLine1 = el.inputHookLine1.value.trim();
    v.hookHighlight = el.inputHookHighlight.value.trim();
    v.demoLine1 = el.inputDemoLine1.value.trim();
    v.demoHighlight = el.inputDemoHighlight.value.trim();
    v.specLine1 = el.inputSpecLine1.value.trim();
    v.specHighlight = el.inputSpecHighlight.value.trim();
    v.ctaText = el.inputCtaText.value.trim();
    if (el.inputReferenceScript) {
      const refScript = el.inputReferenceScript.value.trim();
      if (refScript) v.voiceOverScript = refScript;
      else delete v.voiceOverScript;
    }

    // Read clips table
    if (!v.clips || v.clips.length < 4) {
      v.clips = [
        { src: state.currentProduct.videoSource, startSec: 0, endSec: 5 },
        { src: state.currentProduct.videoSource, startSec: 5, endSec: 12 },
        { src: state.currentProduct.videoSource, startSec: 12, endSec: 19 },
        { src: state.currentProduct.videoSource, startSec: 19, endSec: 24 }
      ];
    }

    document.querySelectorAll('.clip-time-input').forEach(inp => {
      const idx = parseInt(inp.dataset.clip, 10);
      const field = inp.dataset.field;
      const parsed = parseTimeInput(inp.value);
      if (field === 'start') v.clips[idx].startSec = parsed;
      if (field === 'end') v.clips[idx].endSec = parsed;
    });

    document.querySelectorAll('.clip-video-select').forEach(sel => {
      const idx = parseInt(sel.dataset.clip, 10);
      if (v.clips && v.clips[idx]) {
        const customSrc = sel.value.trim();
        v.clips[idx].src = customSrc || state.currentProduct.videoSource || v.clips[idx].src || '';
      }
    });

    document.querySelectorAll('.clip-audio-toggle').forEach(btn => {
      const idx = parseInt(btn.dataset.clip, 10);
      if (v.clips && v.clips[idx]) {
        const isMuted = btn.dataset.muted !== 'false';
        if (!isMuted) {
          v.clips[idx].muted = false;
          const slider = document.querySelector(`.clip-vol-slider[data-clip="${idx}"]`);
          const volVal = slider ? parseInt(slider.value, 10) / 100 : 0.8;
          v.clips[idx].volume = volVal;
          const uStartInp = document.querySelector(`.clip-unmute-start[data-clip="${idx}"]`);
          const uEndInp = document.querySelector(`.clip-unmute-end[data-clip="${idx}"]`);
          const duckChk = document.querySelector(`.clip-auto-duck[data-clip="${idx}"]`);
          const uStart = uStartInp && uStartInp.value.trim() !== '' ? parseTimeInput(uStartInp.value) : NaN;
          const uEnd = uEndInp && uEndInp.value.trim() !== '' ? parseTimeInput(uEndInp.value) : NaN;
          if (!isNaN(uStart)) v.clips[idx].unmuteStartSec = uStart;
          else delete v.clips[idx].unmuteStartSec;
          if (!isNaN(uEnd)) v.clips[idx].unmuteEndSec = uEnd;
          else delete v.clips[idx].unmuteEndSec;
          if (duckChk && !duckChk.checked) v.clips[idx].autoDucking = false;
          else delete v.clips[idx].autoDucking;
        } else {
          delete v.clips[idx].muted;
          delete v.clips[idx].volume;
          delete v.clips[idx].unmuteStartSec;
          delete v.clips[idx].unmuteEndSec;
          delete v.clips[idx].autoDucking;
        }
      }
    });

    document.querySelectorAll('.clip-fit-select').forEach(sel => {
      const idx = parseInt(sel.dataset.clip, 10);
      if (v.clips && v.clips[idx]) {
        if (sel.value === 'blur_backdrop') v.clips[idx].fitMode = 'blur_backdrop';
        else delete v.clips[idx].fitMode;
      }
    });
  }

  // Listeners for Before/After, Social Proof, Sub-Segment Unmute, and Temp Cleanup
  const syncLiveAndAutoSave = () => {
    if (typeof live === 'object') live.armed = true;
    syncFormToVariant();
    updateThemeVisualPreview();
    triggerAutoSave();
  };
  el.chkBeforeAfter?.addEventListener('change', () => {
    if (el.beforeAfterControls) {
      el.beforeAfterControls.style.display = el.chkBeforeAfter.checked ? 'flex' : 'none';
    }
    syncLiveAndAutoSave();
  });
  [
    el.selectBeforeAfterClip,
    el.selectBeforeAfterMode,
    el.selectBeforeSrc,
    el.inputBeforeStartSec,
    el.inputBeforeLabel,
    el.inputAfterLabel,
    el.inputSocialProofText,
    el.selectProductHeadlineDur
  ].forEach(ctrl => {
    if (!ctrl) return;
    ctrl.addEventListener('input', syncLiveAndAutoSave);
    ctrl.addEventListener('change', syncLiveAndAutoSave);
  });
  el.socialProofChips?.addEventListener('click', e => {
    const chip = e.target.closest('.bank-chip[data-sp]');
    if (!chip || !el.inputSocialProofText) return;
    el.inputSocialProofText.value = chip.dataset.sp || '';
    syncLiveAndAutoSave();
  });
  el.inputReferenceScript?.addEventListener('input', () => {
    syncFormToVariant();
    triggerAutoSave();
  });
  document.addEventListener('change', e => {
    if (e.target.matches('.clip-fit-select')) {
      syncLiveAndAutoSave();
    } else if (e.target.matches('.clip-unmute-start, .clip-unmute-end, .clip-auto-duck')) {
      syncFormToVariant();
      triggerAutoSave();
    }
  });
  el.btnCleanupTemp?.addEventListener('click', async () => {
    const btn = el.btnCleanupTemp;
    btn.disabled = true;
    try {
      const res = await fetch('/api/cleanup-temp', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.success) {
        const removed = data.deletedCount ?? data.removedCount ?? 0;
        showToast({
          type: 'success',
          title: 'Cache Temp Dibersihkan',
          message: `Menghapus ${removed} folder/berkas temp (~${data.freedMB || 0} MB).`,
          duration: 3500
        });
      } else {
        throw new Error(data.error || 'Gagal membersihkan temp');
      }
    } catch (err) {
      showToast({ type: 'error', title: 'Gagal Cleanup Temp', message: err.message, duration: 4000 });
    } finally {
      btn.disabled = false;
    }
  });

  // Debounced Auto-save: Menyimpan perubahan otomatis ke JSON produk agar saat refresh data tidak hilang
  let autoSaveTimeout = null;
  function triggerAutoSave() {
    clearTimeout(autoSaveTimeout);
    setSaveStatus('saving', 'Menyimpan...');
    autoSaveTimeout = setTimeout(async () => {
      autoSaveTimeout = null;
      syncFormToVariant();
      if (state.activeProductId && state.currentProduct) {
        try {
          const res = await fetch(`/api/products/${encodeURIComponent(state.activeProductId)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(state.currentProduct)
          });
          if (res.ok) setSaveStatus('saved', 'Tersimpan otomatis');
          else setSaveStatus('error', 'Gagal simpan');
        } catch (err) {
          console.warn('Auto-save error:', err.message);
          setSaveStatus('error', 'Gagal simpan');
        }
      }
    }, 400);
  }

  // -------------------------------------------------------------
  // Form Listeners
  // -------------------------------------------------------------
  el.variantSegmented.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn || !btn.dataset.variant) return;
    syncFormToVariant();
    renderVariant(btn.dataset.variant);
  });

  // Cross-Variant Clip Timing Sync (v1 ke v2 atau sebaliknya)
  el.btnSyncClipsBetweenVariants?.addEventListener('click', async () => {
    if (!state.currentProduct) return;
    syncFormToVariant();
    const currentKey = state.activeVariantKey || 'v1';
    const targetKey = currentKey === 'v1' ? 'v2' : 'v1';

    const currentV = state.currentProduct.variants?.[currentKey];
    const targetV = state.currentProduct.variants?.[targetKey];

    if (!currentV || !targetV) {
      showToast({ type: 'warn', title: 'Data Varian Belum Siap', message: 'Pastikan kedua variasi (v1 dan v2) sudah ada di produk ini.' });
      return;
    }

    const ok = await showConfirmDialog({
      title: `Salin Waktu Klip ke ${targetKey.toUpperCase()}`,
      message: `Apakah Anda yakin ingin menyalin semua timestamp potongan video (Babak 1 s/d 4) dari <strong>${currentKey.toUpperCase()}</strong> ke <strong>${targetKey.toUpperCase()}</strong>?`,
      subtext: `Timestamp klip di ${targetKey.toUpperCase()} akan disamakan dengan ${currentKey.toUpperCase()} tanpa menghapus pengaturan framing dan audio per-babak.`,
      confirmText: `Ya, Salin ke ${targetKey.toUpperCase()}`,
      cancelText: 'Batal',
      isDanger: false
    });

    if (!ok) return;

    const existingTargetClips = Array.isArray(targetV.clips) ? targetV.clips : [];
    targetV.clips = (currentV.clips || []).map((c, idx) => {
      const prevTarget = existingTargetClips[idx] || {};
      const merged = {
        ...c,
        ...prevTarget,
        src: prevTarget.src || c.src || state.currentProduct.videoSource || '',
        startSec: c.startSec,
        endSec: c.endSec,
      };
      return merged;
    });

    triggerAutoSave();
    showToast({
      type: 'success',
      title: 'Timestamp Klip Disinkronkan',
      message: `Semua 4 babak berhasil disalin dari ${currentKey.toUpperCase()} ke ${targetKey.toUpperCase()}.`,
      duration: 3500
    });
  });

  // Auto-fit Clips to VoiceOver duration & eliminate dead air
  el.btnAutoFitClipsToVO?.addEventListener('click', async () => {
    syncFormToVariant();
    const v = state.currentProduct?.variants?.[state.activeVariantKey];
    if (!v || !v.clips || v.clips.length === 0) {
      showToast({ type: 'warn', title: 'Data Belum Siap', message: 'Data klip varian belum tersedia.' });
      return;
    }

    const curVO = el.selectVoiceOver?.value;
    if (!curVO) {
      showToast({ type: 'warn', title: 'Voiceover Belum Dipilih', message: 'Pilih file audio voiceover terlebih dahulu di tab Audio & Desain.' });
      return;
    }

    const hookUnmuted = Boolean(v.unmuteHook);
    const hookSpanSec = (hookUnmuted && v.clips?.[0])
      ? Math.max(0, (v.clips[0].endSec || 0) - (v.clips[0].startSec || 0))
      : 0;
    const effectiveVoDelay = (v.voiceOverDelaySec && v.voiceOverDelaySec > 0)
      ? v.voiceOverDelaySec
      : hookSpanSec;

    let voEndSec = 0;
    const jsonBase = curVO.replace(/\.[^/.]+$/, '');
    try {
      const res = await fetch(`/api/transcript?file=${encodeURIComponent(jsonBase + '.json')}`);
      if (res.ok) {
        const words = await res.json();
        if (Array.isArray(words) && words.length > 0) {
          const last = words[words.length - 1];
          if (last && last.endMs) {
            voEndSec = (last.endMs / 1000) + effectiveVoDelay;
          }
        }
      }
    } catch (_) { }

    if (!voEndSec) {
      const voAsset = state.assets?.voiceOvers?.find(a => a.name === curVO);
      if (voAsset && voAsset.durationSec) {
        voEndSec = voAsset.durationSec + effectiveVoDelay;
      }
    }

    if (!voEndSec || voEndSec <= 0) {
      showToast({ type: 'warn', title: 'Durasi VO Tidak Terdeteksi', message: 'Audio belum memiliki transkrip JSON atau durasi audio belum terbaca.' });
      return;
    }

    const currentTotalSec = v.clips.reduce((acc, c) => acc + Math.max(0, c.endSec - c.startSec), 0);
    const tailBufferSec = 1.4;
    const targetTotalSec = Math.round((voEndSec + tailBufferSec) * 10) / 10;
    const diff = Math.round((targetTotalSec - currentTotalSec) * 10) / 10;

    if (Math.abs(diff) < 0.2) {
      showToast({ type: 'info', title: 'Durasi Sudah Pas', message: `Total klip (${currentTotalSec.toFixed(1)}s) sudah selaras dengan akhir voiceover (${voEndSec.toFixed(1)}s, sisa napas ${(currentTotalSec - voEndSec).toFixed(1)}s).` });
      return;
    }

    const lastIdx = v.clips.length - 1;
    const lastClip = v.clips[lastIdx];
    // Pastikan klip terakhir minimal 3.0 detik agar CTA Babak 4 tidak terpotong terlalu pendek
    const minClipEnd = Math.round((lastClip.startSec + 3.0) * 10) / 10;
    const newEnd = Math.max(minClipEnd, Math.round((lastClip.endSec + diff) * 10) / 10);
    lastClip.endSec = newEnd;

    renderClipsTable(v.clips);
    checkDurationMatch(v);
    triggerAutoSave();
    document.dispatchEvent(new CustomEvent('clipsUpdated'));

    const finalTotalSec = v.clips.reduce((acc, c) => acc + Math.max(0, c.endSec - c.startSec), 0);
    const finalBuffer = (finalTotalSec - voEndSec).toFixed(1);

    showToast({
      type: 'success',
      title: '⚡ Durasi Klip Diselaraskan!',
      message: diff > 0
        ? `Klip terakhir ditambah ${diff.toFixed(1)}s agar narasi audio tidak terpotong (Total: ${finalTotalSec.toFixed(1)}s, jeda napas: ${finalBuffer}s).`
        : `Dead air dipangkas ${Math.abs(diff).toFixed(1)}s (Total: ${finalTotalSec.toFixed(1)}s, jeda napas: ${finalBuffer}s agar ending halus).`,
      duration: 4000
    });
  });

  // Storyboard Clips Time Change Listener
  document.addEventListener('change', e => {
    const inp = e.target.closest('.clip-time-input');
    if (!inp) return;
    const parsed = parseTimeInput(inp.value);
    inp.value = formatTimeDisplay(parsed);
    syncFormToVariant();
    const v = state.currentProduct?.variants?.[state.activeVariantKey];
    if (v) {
      const idx = parseInt(inp.dataset.clip, 10);
      const dur = Math.max(0, v.clips[idx].endSec - v.clips[idx].startSec);
      const durEl = $(`clipDur_${idx}`);
      if (durEl) durEl.textContent = `${dur.toFixed(1)}s`;
      checkDurationMatch(v);

      // Re-calculate timeline strip widths
      const totalClips = 4;
      let totalSec = 0;
      const clipDurations = [];
      for (let i = 0; i < totalClips; i++) {
        const c = v.clips[i] || { startSec: i * 5, endSec: (i + 1) * 5 };
        const d = Math.max(0, c.endSec - c.startSec);
        clipDurations.push(d);
        totalSec += d;
      }
      if (totalSec > 0) {
        if (el.barClip0) el.barClip0.style.width = `${(clipDurations[0] / totalSec) * 100}%`;
        if (el.barClip1) el.barClip1.style.width = `${(clipDurations[1] / totalSec) * 100}%`;
        if (el.barClip2) el.barClip2.style.width = `${(clipDurations[2] / totalSec) * 100}%`;
        if (el.barClip3) el.barClip3.style.width = `${(clipDurations[3] / totalSec) * 100}%`;
      }
      document.dispatchEvent(new CustomEvent('clipsUpdated'));
      triggerAutoSave();
    }
  });

  // Storyboard Clips Audio (Unmute & Volume) Listeners
  document.addEventListener('click', e => {
    const toggle = e.target.closest('.clip-audio-toggle');
    if (!toggle) return;
    const clipIdx = toggle.dataset.clip;
    const isMutedNow = toggle.dataset.muted !== 'false';
    const setMuted = !isMutedNow;
    toggle.dataset.muted = setMuted ? 'true' : 'false';

    const statusEl = toggle.querySelector('.clip-audio-status');
    const volWrap = document.querySelector(`.clip-audio-vol-wrap[data-clip="${clipIdx}"]`);

    if (!setMuted) {
      if (statusEl) statusEl.textContent = 'Aktif';
      toggle.style.color = '#34d399';
      toggle.style.background = 'rgba(16, 185, 129, 0.15)';
      toggle.style.borderColor = 'rgba(16, 185, 129, 0.35)';
      if (volWrap) volWrap.style.display = 'inline-flex';
      showToast({
        type: 'info',
        title: `Suara Asli Babak ${parseInt(clipIdx, 10) + 1} Aktif`,
        message: 'Suara rekaman asli klip ini akan berpadu dengan voiceover.',
        duration: 2500
      });
    } else {
      if (statusEl) statusEl.textContent = 'Bisu';
      toggle.style.color = '';
      toggle.style.background = '';
      toggle.style.borderColor = '';
      if (volWrap) volWrap.style.display = 'none';
    }
    syncFormToVariant();
    triggerAutoSave();
    document.dispatchEvent(new CustomEvent('clipsUpdated'));
  });

  document.addEventListener('input', e => {
    const slider = e.target.closest('.clip-vol-slider');
    if (!slider) return;
    const clipIdx = slider.dataset.clip;
    const label = document.querySelector(`.clip-vol-label[data-clip="${clipIdx}"]`);
    if (label) label.textContent = `${slider.value}%`;
    syncFormToVariant();
    triggerAutoSave();
  });

  // Smart Linking Studio ke Subtitle Editor
  async function jumpToSubtitleForCurrentVoiceOver() {
    const voName = el.selectVoiceOver ? el.selectVoiceOver.value : '';
    if (!voName) {
      showToast({
        type: 'warn',
        title: 'Voiceover Belum Dipilih',
        message: 'Silakan pilih file audio voiceover terlebih dahulu di Studio.',
        duration: 3500
      });
      return;
    }

    const jsonBase = voName.replace(/\.[^/.]+$/, '');
    const jsonName = `${jsonBase}.json`;
    const exists = (state.assets?.transcripts || []).some(t => t.name === jsonName);

    switchTab('subtitles');

    if (exists && el.selectTranscriptFile) {
      el.selectTranscriptFile.value = jsonName;
      if (el.selectTranscriptFile._syncCustomSelect) el.selectTranscriptFile._syncCustomSelect();
      await loadTranscript(jsonName);
      showToast({
        type: 'info',
        title: 'Beralih ke editor subtitle',
        message: `Membuka transkrip untuk audio ${voName}`,
        duration: 3500
      });
    } else {
      const ok = await showConfirmDialog({
        title: 'Transkrip Belum Tersedia',
        message: `Audio <strong>${escapeHtml(voName)}</strong> belum memiliki file subtitle JSON.`,
        subtext: 'Jalankan transkripsi otomatis Whisper AI sekarang untuk membuat subtitle?',
        confirmText: 'Transkrip Sekarang',
        cancelText: 'Nanti Saja',
        isDanger: false,
      });
      if (ok) {
        triggerTranscribe(voName);
      }
    }
  }

  if (el.btnJumpToSubtitle) {
    el.btnJumpToSubtitle.addEventListener('click', jumpToSubtitleForCurrentVoiceOver);
  }
  if (el.pillVoiceOverStatus) {
    el.pillVoiceOverStatus.addEventListener('click', jumpToSubtitleForCurrentVoiceOver);
  }

  // Mini Still Preview per Storyboard Card (Render directly on phone mockup)
  document.addEventListener('click', async e => {
    const btn = e.target.closest('.btn-preview-babak');
    if (!btn) return;
    const clipIdx = parseInt(btn.dataset.clip, 10);
    syncFormToVariant();

    const v = state.currentProduct?.variants?.[state.activeVariantKey];
    if (!v || !v.clips || !v.clips[clipIdx]) {
      showToast({ type: 'error', title: 'Error', message: 'Data klip babak belum tersedia.' });
      return;
    }

    let timelineStart = 0;
    for (let i = 0; i < clipIdx; i++) {
      const pc = v.clips[i];
      if (pc) timelineStart += Math.max(0, (pc.endSec || 0) - (pc.startSec || 0));
    }
    const curClip = v.clips[clipIdx];
    const clipDur = Math.max(0.4, (curClip.endSec || 0) - (curClip.startSec || 0));
    const offsetInBabak = clipIdx === 0 ? Math.min(1.0, clipDur * 0.4) : Math.min(1.4, clipDur * 0.45);
    const targetSec = Math.max(0.1, timelineStart + offsetInBabak);
    const frame = Math.max(1, Math.round(targetSec * 60));
    const variantKey = state.activeVariantKey || 'v1';

    const originalHtml = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span style="animation: spin 0.8s linear infinite; display: inline-block;">...</span> Merender...`;

    showToast({
      type: 'info',
      title: `Pratinjau babak ${clipIdx + 1}`,
      message: `Merender frame komposisi detik ${targetSec.toFixed(1)} (${variantKey.toUpperCase()})...`,
      duration: 3500
    });

    try {
      const res = await fetch('/api/preview-still', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: state.activeProductId,
          productData: state.currentProduct,
          variantKey: variantKey,
          frame
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal merender frame babak');

      // Switch player mode to Video Render pane so #playerStillImage is visible
      const modeSeg = $('playerModeSeg');
      if (modeSeg) {
        const rBtn = modeSeg.querySelector('button[data-mode="render"]');
        if (rBtn && !rBtn.classList.contains('active')) rBtn.click();
      }

      // Show in player phone bezel directly
      if (el.playerStillImage) {
        const imgSrc = data.previewUrl && data.previewUrl.startsWith('data:') ? data.previewUrl : `${data.previewUrl}?t=${Date.now()}`;
        el.playerStillImage.src = imgSrc;
        el.playerStillImage.style.display = 'block';
        if (el.videoPreview) el.videoPreview.style.display = 'none';
        if (el.playerEmptyMsg) el.playerEmptyMsg.style.display = 'none';
        if (el.btnExitStillView) el.btnExitStillView.style.display = 'inline-flex';
        if (el.videoMetaText) {
          el.videoMetaText.textContent = `Pratinjau Babak ${clipIdx + 1} (${variantKey.toUpperCase()}) · Detik ${targetSec.toFixed(1)} (Frame ${frame}) · 1080×1920`;
        }
      }

      showToast({
        type: 'success',
        title: `Babak ${clipIdx + 1} ditampilkan`,
        message: `Frame berhasil dimuat di layar HP sebelah kanan.`,
        duration: 4000
      });
    } catch (err) {
      showToast({ type: 'error', title: 'Gagal merender frame', message: err.message, duration: 5000 });
    } finally {
      btn.disabled = false;
      btn.innerHTML = originalHtml;
    }
  });

  if (el.btnExitStillView) {
    el.btnExitStillView.addEventListener('click', () => {
      if (el.playerStillImage) el.playerStillImage.style.display = 'none';
      if (el.btnExitStillView) el.btnExitStillView.style.display = 'none';
      if (el.videoPreview) el.videoPreview.style.display = 'block';
      if (!el.videoPreview.src) {
        if (el.playerEmptyMsg) el.playerEmptyMsg.style.display = 'flex';
      }
    });
  }

  // -------------------------------------------------------------
  // Player Size Switcher (S / M / L) with localStorage persistence
  // -------------------------------------------------------------
  function setPlayerSize(size) {
    if (!el.phoneBezel) return;
    el.phoneBezel.classList.remove('size-sm', 'size-md', 'size-lg');
    el.phoneBezel.classList.add(`size-${size}`);
    document.querySelectorAll('.player-size-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.size === size);
    });
    try {
      localStorage.setItem('studio_player_size', size);
    } catch (_) { }
  }

  // Load saved size or default to 'md' (340px desktop standard)
  const savedPlayerSize = (() => {
    try { return localStorage.getItem('studio_player_size'); } catch (_) { return null; }
  })() || 'md';
  setPlayerSize(savedPlayerSize);

  document.addEventListener('click', e => {
    const btn = e.target.closest('.player-size-btn');
    if (btn && btn.dataset.size) {
      setPlayerSize(btn.dataset.size);
    }
  });

  // TikTok Safe Area Toggle (berlaku untuk Live Frame & Video Render)
  if (el.btnToggleSafeArea) {
    el.btnToggleSafeArea.addEventListener('click', () => {
      if (!el.phoneBezel) return;
      const isShowing = el.phoneBezel.classList.toggle('show-safe-area');
      const liveStage = $('livePreviewStage');
      if (liveStage) liveStage.classList.toggle('show-safe-area', isShowing);
      el.btnToggleSafeArea.classList.toggle('active', isShowing);
      if (isShowing) {
        el.btnToggleSafeArea.innerHTML = `${svgIcon('eye')} Safe area <strong>aktif</strong>`;
        showToast({
          type: 'info',
          title: 'Safe area TikTok aktif',
          message: 'Zona aman teks & elemen UI TikTok (Like, Profil, Keranjang Kuning) ditampilkan.',
          duration: 3000
        });
      } else {
        el.btnToggleSafeArea.innerHTML = `${svgIcon('eye')} Safe area TikTok`;
      }
    });
  }

  // Player Tools (Loop & Speed Selector)
  if (el.videoPreview) el.videoPreview.loop = true;

  if (el.btnToggleLoop) {
    el.btnToggleLoop.addEventListener('click', () => {
      if (!el.videoPreview) return;
      el.videoPreview.loop = !el.videoPreview.loop;
      el.btnToggleLoop.classList.toggle('active', el.videoPreview.loop);
      if (el.videoPreview.loop) {
        el.btnToggleLoop.innerHTML = `${svgIcon('repeat')} Loop aktif`;
      } else {
        el.btnToggleLoop.innerHTML = `${svgIcon('arrow-right')} Sekali putar`;
      }
    });
  }

  let activePlaybackRate = 1.0;
  document.querySelectorAll('.speed-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const spd = parseFloat(btn.dataset.speed);
      activePlaybackRate = spd;
      if (el.videoPreview) el.videoPreview.playbackRate = spd;
      document.querySelectorAll('.speed-btn').forEach(b => b.classList.toggle('active', b === btn));
    });
  });

  if (el.videoPreview) {
    el.videoPreview.addEventListener('play', () => {
      if (activePlaybackRate !== 1.0) el.videoPreview.playbackRate = activePlaybackRate;
    });
    el.videoPreview.addEventListener('loadedmetadata', () => {
      if (activePlaybackRate !== 1.0) el.videoPreview.playbackRate = activePlaybackRate;
    });
  }

  [el.inputHookLine1, el.inputHookHighlight, el.inputDemoLine1, el.inputDemoHighlight, el.inputSpecLine1, el.inputSpecHighlight].forEach(input => {
    input.addEventListener('input', updateCharCounters);
  });

  const autoSyncInputs = [
    el.inputProductName,
    el.inputCustomOutputName,
    $('inputProductAffiliateUrl'),
    $('inputProductSecondaryUrl'),
    $('inputProductCategory'),
    $('inputProductPrice'),
    el.inputVoiceOverDelay,
    el.inputWatermark,
    el.inputBadgeText,
    el.inputHookLine1,
    el.inputHookHighlight,
    el.inputDemoLine1,
    el.inputDemoHighlight,
    el.inputSpecLine1,
    el.inputSpecHighlight,
    el.inputCtaText,
    el.inputCtaLabel,
    el.inputUrgencyTag,
  ];

  autoSyncInputs.forEach(inp => {
    if (inp) {
      inp.addEventListener('input', () => {
        syncFormToVariant();
        updateThemeVisualPreview();
        if (typeof renderCoverLiveCanvas === 'function') renderCoverLiveCanvas();
        triggerAutoSave();
      });
    }
  });

  // ===========================================================================
  // KANVAS PRATINJAU THUMBNAIL / COVER TERPISAH (INSTAN 0ms, 1080x1920)
  // Berjalan mandiri di dalam panel Cover Studio tanpa mengganggu Live Frame video.
  // ===========================================================================
  const COVER_PALETTES = {
    editorial: { ink: '#0F172A', paper: '#FFFFFF', accent: '#E2FF32', accentInk: '#090A0F', alert: '#E5484D' },
    pastel: { ink: '#2D2A32', paper: '#FFF8F5', accent: '#FF4D6D', accentInk: '#FFFFFF', alert: '#E11D48' },
    flash_sale: { ink: '#141414', paper: '#FFFDF9', accent: '#FF2E54', accentInk: '#FFFFFF', alert: '#FFD23F' },
    minimal: { ink: '#18181B', paper: '#FAFAFA', accent: '#E4E4E7', accentInk: '#09090B', alert: '#EF4444' },
    pastel_rose: { ink: '#1F1A1C', paper: '#FFFDF9', accent: '#F2A7BD', accentInk: '#1F1A1C', alert: '#D94F70' },
    fresh_mint: { ink: '#14261F', paper: '#F7FBF9', accent: '#8FD6B5', accentInk: '#14261F', alert: '#E05A47' },
    sale_yellow: { ink: '#141414', paper: '#FFFDF7', accent: '#FFD23F', accentInk: '#141414', alert: '#E5484D' },
    tech_blue: { ink: '#0F1B2D', paper: '#F3F6FA', accent: '#3D6DF2', accentInk: '#FFFFFF', alert: '#E5484D' },
    ink_mono: { ink: '#1A1A1A', paper: '#F6F6F4', accent: '#E8E3D5', accentInk: '#1A1A1A', alert: '#C8372D' },
    warm_kuliner: { ink: '#261710', paper: '#FFF9F2', accent: '#F97316', accentInk: '#FFFFFF', alert: '#DC2626' },
    sage_hampers: { ink: '#1C2822', paper: '#F7FAF7', accent: '#C89D54', accentInk: '#1C2822', alert: '#B91C1C' },
  };

  const coverPreviewState = {
    showGrid: false,
    imageCache: new Map(),
    focusCache: new Map(),
    videoLoadedSrc: '',
    videoTargetSec: -1,
    seeking: false,
    saliencyCanvas: null,
  };

  /**
   * Deteksi otomatis titik fokus produk (Auto-Crop Saliency) dari frame video atau foto.
   * Memindai gradien ketajaman tepi (Sobel edge) + kontras warna terhadap tepi latar pada grid 64x64
   * untuk menemukan pusat objek produk (fx, fy) dan tingkat zoom optimal agar fokus ke produk.
   */
  function detectSmartProductFocus(source, sw, sh, cacheKey) {
    if (cacheKey && coverPreviewState.focusCache.has(cacheKey)) {
      return coverPreviewState.focusCache.get(cacheKey);
    }
    const fallback = { fx: 0.5, fy: 0.54, zoom: 1.28 };
    if (!source || !sw || !sh) return fallback;

    try {
      if (!coverPreviewState.saliencyCanvas) {
        coverPreviewState.saliencyCanvas = document.createElement('canvas');
        coverPreviewState.saliencyCanvas.width = 64;
        coverPreviewState.saliencyCanvas.height = 64;
      }
      const sc = coverPreviewState.saliencyCanvas;
      const sctx = sc.getContext('2d', { willReadFrequently: true });
      if (!sctx) return fallback;

      sctx.drawImage(source, 0, 0, 64, 64);
      const data = sctx.getImageData(0, 0, 64, 64).data;

      // Hitung rata-rata warna pinggir (border) sebagai estimasi warna latar/dinding
      let bgR = 0, bgG = 0, bgB = 0, bgCount = 0;
      for (let i = 0; i < 64; i++) {
        const topIdx = i * 4;
        const botIdx = ((63 * 64) + i) * 4;
        bgR += data[topIdx] + data[botIdx];
        bgG += data[topIdx + 1] + data[botIdx + 1];
        bgB += data[topIdx + 2] + data[botIdx + 2];
        bgCount += 2;
      }
      bgR /= bgCount; bgG /= bgCount; bgB /= bgCount;

      let sumW = 0, sumX = 0, sumY = 0;
      let minX = 64, maxX = 0, minY = 64, maxY = 0;
      const weights = new Float32Array(64 * 64);
      let maxW = 0;

      for (let y = 8; y < 56; y++) {
        for (let x = 8; x < 56; x++) {
          const idx = (y * 64 + x) * 4;
          const r = data[idx], g = data[idx + 1], b = data[idx + 2];

          // Perbedaan ketajaman tepi horizontal & vertikal
          const rRight = data[idx + 4], gRight = data[idx + 5], bRight = data[idx + 6];
          const rDown = data[idx + 256], gDown = data[idx + 257], bDown = data[idx + 258];
          const edge = Math.abs(r - rRight) + Math.abs(g - gRight) + Math.abs(b - bRight) +
                       Math.abs(r - rDown) + Math.abs(g - gDown) + Math.abs(b - bDown);

          // Kontras warna terhadap latar pinggir
          const colorDiff = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);

          // Bobot tengah (produk biasanya di koridor tengah x: 20%..80%, y: 22%..82%)
          const nx = x / 63;
          const ny = y / 63;
          const centerBias = Math.max(0.2, 1 - (Math.pow((nx - 0.5) * 1.4, 2) + Math.pow((ny - 0.54) * 1.3, 2)));

          const w = (edge * 1.35 + colorDiff * 0.65) * centerBias;
          weights[y * 64 + x] = w;
          if (w > maxW) maxW = w;
        }
      }

      const threshold = maxW * 0.42;
      for (let y = 8; y < 56; y++) {
        for (let x = 8; x < 56; x++) {
          const w = weights[y * 64 + x];
          if (w >= threshold) {
            const p = w * w;
            sumW += p;
            sumX += x * p;
            sumY += y * p;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      if (sumW > 0) {
        const fx = Math.max(0.28, Math.min(0.72, (sumX / sumW) / 63));
        const fy = Math.max(0.26, Math.min(0.76, (sumY / sumW) / 63));
        const spanX = Math.max(0.25, (maxX - minX) / 63);
        const spanY = Math.max(0.25, (maxY - minY) / 63);
        const spread = Math.max(spanX, spanY);
        // Jika objek produk berukuran kecil di frame, perbesar zoom otomatis (antara 1.22x s/d 1.44x)
        const autoZoom = Math.max(1.22, Math.min(1.44, 0.92 / Math.max(0.5, spread)));
        const result = { fx, fy, zoom: autoZoom };
        if (cacheKey) {
          coverPreviewState.focusCache.set(cacheKey, result);
          if (coverPreviewState.focusCache.size > 40) {
            const firstK = coverPreviewState.focusCache.keys().next().value;
            coverPreviewState.focusCache.delete(firstK);
          }
        }
        return result;
      }
    } catch (_) { }
    return fallback;
  }

  function resolveCanvasFocusParams(focusMode, source, sw, sh, cacheKey, isSplitWindow) {
    const mode = focusMode || 'auto';
    if (mode === 'full') {
      return { fx: 0.5, fy: 0.5, zoom: 1.02 };
    }
    if (mode === 'center_close') {
      return { fx: 0.5, fy: 0.52, zoom: isSplitWindow ? 1.38 : 1.26 };
    }
    if (mode === 'lower_product') {
      return { fx: 0.5, fy: 0.70, zoom: isSplitWindow ? 1.34 : 1.22 };
    }
    if (mode === 'upper_face') {
      return { fx: 0.5, fy: 0.32, zoom: isSplitWindow ? 1.28 : 1.18 };
    }
    // Mode 'auto': deteksi titik fokus produk secara cerdas
    const detected = detectSmartProductFocus(source, sw, sh, cacheKey);
    return {
      fx: detected.fx,
      fy: detected.fy,
      zoom: isSplitWindow ? detected.zoom : Math.max(1.08, detected.zoom * 0.9),
    };
  }

  function setCoverCanvasStatus(text) {
    const st = $('coverLiveStatus');
    if (!st) return;
    if (!text) {
      st.style.display = 'none';
      st.textContent = '';
    } else {
      st.style.display = 'block';
      st.textContent = text;
    }
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function wrapCanvasLines(ctx, text, maxWidth) {
    const words = String(text || '').trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];
    const lines = [];
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const test = current + ' ' + words[i];
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
    return lines;
  }

  function drawCoverMediaFit(ctx, source, sw, sh, dx, dy, dw, dh, zoom = 1.02, focusX = 0.5, focusY = 0.5) {
    if (!sw || !sh) return;
    const scale = Math.max(dw / sw, dh / sh) * zoom;
    const rw = sw * scale;
    const rh = sh * scale;
    // Geser gambar agar titik fokus produk (focusX, focusY) berada tepat di tengah jendela (dx + dw/2, dy + dh/2),
    // namun tetap dijaga (clamp) agar tidak ada tepi kosong di dalam jendela.
    const desiredX = (dx + dw / 2) - (focusX * rw);
    const desiredY = (dy + dh / 2) - (focusY * rh);
    const minX = dx + dw - rw;
    const minY = dy + dh - rh;
    const rx = Math.max(minX, Math.min(dx, desiredX));
    const ry = Math.max(minY, Math.min(dy, desiredY));
    ctx.save();
    ctx.beginPath();
    ctx.rect(dx, dy, dw, dh);
    ctx.clip();
    ctx.drawImage(source, rx, ry, rw, rh);
    ctx.restore();
  }

  function resolveCoverPalette(v) {
    const key = el.selectPalette?.value || v?.palette || el.selectThemeStyle?.value || v?.themeStyle || 'pastel_rose';
    return COVER_PALETTES[key] || COVER_PALETTES.pastel_rose;
  }

  function renderCoverLiveCanvas() {
    const canvas = $('coverLiveCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const v = state.currentProduct?.variants?.[state.activeVariantKey] || {};
    const pal = resolveCoverPalette(v);
    const rawTpl = el.selectCoverTemplate?.value || v.coverTemplate || 'promo_split';
    const tpl = rawTpl === 'bold_title' ? 'big_headline' : (rawTpl === 'clean_minimal' ? 'studio_poster' : rawTpl);
    const focusMode = el.selectCoverFocus?.value || v.coverFocus || 'auto';

    const badge = (el.inputCoverBadge?.value.trim() || v.coverBadge || el.inputBadgeText?.value.trim() || v.badgeText || 'REKOMENDASI').trim();
    const title = (el.inputCoverTitle?.value.trim() || v.coverTitle || el.inputHookHighlight?.value.trim() || v.hookHighlight || state.currentProduct?.name || 'Solusi Praktis Terbaik').trim();
    const subtitle = (el.inputCoverSubtitle?.value.trim() || v.coverSubtitle || el.inputHookLine1?.value.trim() || v.hookLine1 || '').trim();
    const cta = (el.inputCtaText?.value.trim() || v.ctaText || 'Cek Keranjang Sekarang').trim();
    const watermark = el.inputWatermark
      ? el.inputWatermark.value.trim()
      : (state.currentProduct?.watermarkText ?? '@spillbyna | @inanikmatul01').trim();

    const coverImgVal = el.selectCoverImage ? el.selectCoverImage.value : (v.coverImage || '');
    const clipIdx = Math.max(0, Math.min(3, parseInt(el.selectCoverClipIndex?.value ?? v.coverClipIndex ?? '0', 10) || 0));
    const clips = Array.isArray(v.clips) ? v.clips : [];
    const targetClip = clips[clipIdx] || clips[0] || { startSec: 0, endSec: 5 };
    const mainVideo = targetClip.src || el.selectProductVideo?.value || state.currentProduct?.videoSource || '';
    const cStart = Number(targetClip.startSec) || 0;
    const cEnd = Number(targetClip.endSec) || (cStart + 5);
    const defaultClipSec = cStart + Math.min(1.5, Math.max(0, (cEnd - cStart) * 0.35));
    if (el.inputCoverFrameSec) {
      el.inputCoverFrameSec.placeholder = `Otomatis (${defaultClipSec.toFixed(1)}s)`;
    }
    const rawExplicitVal = el.inputCoverFrameSec
      ? el.inputCoverFrameSec.value.trim()
      : (v.coverFrameSec !== undefined && v.coverFrameSec !== null ? String(v.coverFrameSec) : '');
    const explicitSec = rawExplicitVal !== '' ? parseFloat(rawExplicitVal) : NaN;
    const hasManualSec = !isNaN(explicitSec) && explicitSec >= 0;
    const frameSec = hasManualSec ? explicitSec : defaultClipSec;

    let bgKind = 'none';
    if (coverImgVal === '__none__') {
      bgKind = 'none';
    } else if (coverImgVal) {
      bgKind = 'image';
    } else if (tpl === 'studio_poster') {
      bgKind = 'none';
    } else if (mainVideo) {
      bgKind = 'video';
    }

    const metaEl = $('coverLiveMeta');
    if (metaEl) {
      const tplNames = {
        studio_poster: 'Studio Poster',
        promo_split: 'Promo Split',
        top_banner_hero: 'Top Banner Hero',
        magazine_box: 'Magazine Box',
        diagonal_split: 'Diagonal Split',
        polaroid_review: 'Polaroid Review',
        big_headline: 'Big Headline',
        hook_card: 'Hook Card',
      };
      const tplLabel = tplNames[tpl] || 'Cover';
      metaEl.textContent = bgKind === 'video'
        ? (hasManualSec ? `${tplLabel} · ${frameSec.toFixed(1)}s` : `${tplLabel} · Klip ${clipIdx + 1} (${frameSec.toFixed(1)}s)`)
        : tplLabel;
    }

    // Prepare background media if needed
    let bgMedia = null;
    let bgW = 0;
    let bgH = 0;

    if (bgKind === 'image') {
      const imgUrl = `/public/${encodePublicPath(coverImgVal)}`;
      if (coverPreviewState.imageCache.has(imgUrl)) {
        const cached = coverPreviewState.imageCache.get(imgUrl);
        if (cached.complete && cached.naturalWidth > 0) {
          bgMedia = cached;
          bgW = cached.naturalWidth;
          bgH = cached.naturalHeight;
          setCoverCanvasStatus('');
        }
      } else {
        const img = new Image();
        setCoverCanvasStatus('Memuat foto cover...');
        img.onload = () => {
          setCoverCanvasStatus('');
          renderCoverLiveCanvas();
        };
        img.onerror = () => {
          setCoverCanvasStatus('Foto cover gagal dimuat');
        };
        img.src = imgUrl;
        coverPreviewState.imageCache.set(imgUrl, img);
      }
    } else if (bgKind === 'video' && mainVideo) {
      const vid = $('coverSourceVideo');
      if (vid) {
        const vidUrl = `/public/${encodePublicPath(mainVideo)}`;
        if (coverPreviewState.videoLoadedSrc !== vidUrl) {
          coverPreviewState.videoLoadedSrc = vidUrl;
          coverPreviewState.videoTargetSec = frameSec;
          coverPreviewState.seeking = false;
          setCoverCanvasStatus('Memuat frame video...');
          vid.src = vidUrl;
          vid.load();
        } else if (vid.readyState >= 1) {
          const clampedTarget = vid.duration ? Math.min(Math.max(0, vid.duration - 0.05), Math.max(0, frameSec)) : Math.max(0, frameSec);
          coverPreviewState.videoTargetSec = clampedTarget;
          if (Math.abs((vid.currentTime || 0) - clampedTarget) > 0.05) {
            if (!coverPreviewState.seeking) {
              coverPreviewState.seeking = true;
              setCoverCanvasStatus(`Menuju detik ${clampedTarget.toFixed(1)}s...`);
              try {
                vid.currentTime = clampedTarget;
              } catch (_) {
                coverPreviewState.seeking = false;
              }
            }
          } else {
            coverPreviewState.seeking = false;
          }
          if (vid.readyState >= 2 && vid.videoWidth > 0) {
            bgMedia = vid;
            bgW = vid.videoWidth;
            bgH = vid.videoHeight;
            if (!coverPreviewState.seeking) setCoverCanvasStatus('');
          }
        }
      }
    } else {
      setCoverCanvasStatus('');
    }

    // Clear 1080x1920 canvas
    ctx.clearRect(0, 0, 1080, 1920);

    const focusCacheKey = bgKind === 'image'
      ? `img:${coverImgVal}`
      : (bgKind === 'video' && !coverPreviewState.seeking ? `vid:${mainVideo}:${frameSec.toFixed(1)}` : '');

    // Helper: draw background layer into any target box (0,0,1080,1920 or a split window) with smart product focus
    const drawFocusedBgBox = (bx, by, bw, bh, isSplitWindow = false) => {
      if (bgMedia && bgW > 0) {
        const fp = resolveCanvasFocusParams(focusMode, bgMedia, bgW, bgH, focusCacheKey, isSplitWindow);
        drawCoverMediaFit(ctx, bgMedia, bgW, bgH, bx, by, bw, bh, fp.zoom, fp.fx, fp.fy);
      } else {
        ctx.fillStyle = pal.ink;
        ctx.fillRect(bx, by, bw, bh);
        const rad = ctx.createRadialGradient(bx + bw / 2, by + bh * 0.4, 40, bx + bw / 2, by + bh * 0.4, Math.max(bw, bh));
        rad.addColorStop(0, 'rgba(255,255,255,0.12)');
        rad.addColorStop(1, 'rgba(0,0,0,0.55)');
        ctx.fillStyle = rad;
        ctx.fillRect(bx, by, bw, bh);
      }
    };

    const drawFullBg = () => drawFocusedBgBox(0, 0, 1080, 1920, false);

    // Helper: draw badge pill
    const drawBadgePill = (textStr, x, y, inverted = false) => {
      if (!textStr) return 0;
      ctx.save();
      ctx.font = '800 36px "Poppins", "Plus Jakarta Sans", sans-serif';
      const up = textStr.toUpperCase();
      const tw = ctx.measureText(up).width;
      const pw = Math.min(912, tw + 52);
      const ph = 68;
      ctx.fillStyle = inverted ? pal.ink : pal.accent;
      drawRoundedRect(ctx, x, y, pw, ph, 999);
      ctx.fill();
      ctx.fillStyle = inverted ? pal.paper : pal.accentInk;
      ctx.textBaseline = 'middle';
      ctx.fillText(up, x + 26, y + ph / 2 + 2, pw - 52);
      ctx.restore();
      return ph;
    };

    // 1. TEMPLATE: STUDIO POSTER
    if (tpl === 'studio_poster') {
      ctx.fillStyle = pal.ink;
      ctx.fillRect(0, 0, 1080, 1920);

      // Subtle grid lines
      ctx.strokeStyle = 'rgba(255,255,255,0.045)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < 1080; gx += 54) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, 1920); ctx.stroke();
      }
      for (let gy = 0; gy < 1920; gy += 54) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(1080, gy); ctx.stroke();
      }

      // Soft corner accent circles
      ctx.save();
      ctx.globalAlpha = 0.15;
      ctx.fillStyle = pal.accent;
      ctx.beginPath(); ctx.arc(960, 120, 260, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.10;
      ctx.beginPath(); ctx.arc(120, 1780, 280, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      const hasPhoto = bgKind === 'image' && bgMedia && bgW > 0;
      let curY = hasPhoto ? 340 : 480;

      if (badge) {
        curY += drawBadgePill(badge, 84, curY, false) + 28;
      }

      if (hasPhoto) {
        ctx.save();
        drawRoundedRect(ctx, 84, curY, 912, 460, 28);
        ctx.clip();
        drawFocusedBgBox(84, curY, 912, 460, true);
        ctx.restore();
        ctx.save();
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = 6;
        drawRoundedRect(ctx, 84, curY, 912, 460, 28);
        ctx.stroke();
        ctx.restore();
        curY += 488;
      }

      // Main paper card
      const titleFontSize = hasPhoto ? 68 : (title.length > 26 ? 76 : 92);
      ctx.font = `900 ${titleFontSize}px "Poppins", "Plus Jakarta Sans", sans-serif`;
      const titleLines = wrapCanvasLines(ctx, title, 824).slice(0, 4);
      const titleLineH = Math.round(titleFontSize * 1.14);

      ctx.font = `600 ${hasPhoto ? 34 : 38}px "Poppins", "Plus Jakarta Sans", sans-serif`;
      const subLines = subtitle ? wrapCanvasLines(ctx, subtitle, 824).slice(0, 2) : [];
      const subLineH = hasPhoto ? 44 : 48;

      const cardH = 96 + (titleLines.length * titleLineH) + (subLines.length ? 20 + subLines.length * subLineH : 0) + (cta ? 98 : 0);
      ctx.save();
      ctx.fillStyle = pal.paper;
      drawRoundedRect(ctx, 84, curY, 912, cardH, 32);
      ctx.fill();
      // Top accent border bar
      ctx.fillStyle = pal.accent;
      drawRoundedRect(ctx, 84, curY, 912, 16, 8);
      ctx.fill();

      let innerY = curY + 50;
      ctx.fillStyle = pal.ink;
      ctx.font = `900 ${titleFontSize}px "Poppins", "Plus Jakarta Sans", sans-serif`;
      ctx.textBaseline = 'top';
      titleLines.forEach(line => {
        ctx.fillText(line, 128, innerY);
        innerY += titleLineH;
      });

      if (subLines.length > 0) {
        innerY += 14;
        ctx.save();
        ctx.globalAlpha = 0.78;
        ctx.font = `600 ${hasPhoto ? 34 : 38}px "Poppins", "Plus Jakarta Sans", sans-serif`;
        subLines.forEach(line => {
          ctx.fillText(line, 128, innerY);
          innerY += subLineH;
        });
        ctx.restore();
      }

      if (cta) {
        innerY += 22;
        ctx.font = '800 32px "Poppins", "Plus Jakarta Sans", sans-serif';
        const ctaText = `${cta}`;
        const cw = Math.min(824, ctx.measureText(ctaText).width + 56);
        ctx.fillStyle = pal.accent;
        drawRoundedRect(ctx, 128, innerY, cw, 64, 14);
        ctx.fill();
        ctx.fillStyle = pal.accentInk;
        ctx.textBaseline = 'middle';
        ctx.fillText(ctaText, 156, innerY + 33, cw - 56);
      }
      ctx.restore();
    }
    // 2. TEMPLATE: PROMO SPLIT (Auto-Crop Fokus Produk di jendela atas 0..1050)
    else if (tpl === 'promo_split') {
      const panelTop = 1010;
      ctx.fillStyle = pal.paper;
      ctx.fillRect(0, 0, 1080, 1920);
      drawFocusedBgBox(0, 0, 1080, panelTop + 40, true);
      if (badge) {
        drawBadgePill(badge, 80, 320, false);
      }
      ctx.save();
      ctx.fillStyle = pal.paper;
      drawRoundedRect(ctx, 0, panelTop, 1080, 950, 44);
      ctx.fill();

      let innerY = panelTop + 64;
      if (subtitle) {
        ctx.save();
        ctx.fillStyle = pal.ink;
        ctx.globalAlpha = 0.78;
        ctx.font = '600 42px "Poppins", "Plus Jakarta Sans", sans-serif';
        ctx.textBaseline = 'top';
        const sLines = wrapCanvasLines(ctx, subtitle, 920).slice(0, 2);
        sLines.forEach(l => {
          ctx.fillText(l, 80, innerY);
          innerY += 52;
        });
        ctx.restore();
        innerY += 14;
      }

      const tSize = title.length > 24 ? 72 : 88;
      ctx.fillStyle = pal.ink;
      ctx.font = `800 ${tSize}px "Poppins", "Plus Jakarta Sans", sans-serif`;
      ctx.textBaseline = 'top';
      const tLines = wrapCanvasLines(ctx, title, 920).slice(0, 3);
      tLines.forEach(l => {
        ctx.fillText(l, 80, innerY);
        innerY += Math.round(tSize * 1.12);
      });

      if (cta) {
        innerY += 20;
        ctx.font = '800 36px "Poppins", "Plus Jakarta Sans", sans-serif';
        const cw = Math.min(920, ctx.measureText(cta).width + 60);
        ctx.fillStyle = pal.accent;
        drawRoundedRect(ctx, 80, innerY, cw, 68, 14);
        ctx.fill();
        ctx.fillStyle = pal.accentInk;
        ctx.textBaseline = 'middle';
        ctx.fillText(cta, 110, innerY + 35, cw - 60);
      }
      ctx.restore();
    }
    // 2B. TEMPLATE: TOP BANNER HERO (Panel Judul Atas + Visual Fokus Produk Bawah)
    else if (tpl === 'top_banner_hero') {
      const headerBottom = 860;
      ctx.fillStyle = pal.paper;
      ctx.fillRect(0, 0, 1080, 1920);
      drawFocusedBgBox(0, headerBottom - 36, 1080, 1920 - (headerBottom - 36), true);

      ctx.save();
      ctx.fillStyle = pal.paper;
      drawRoundedRect(ctx, 0, -40, 1080, headerBottom + 40, 44);
      ctx.fill();
      ctx.fillStyle = pal.accent;
      ctx.fillRect(0, headerBottom - 12, 1080, 12);

      let iy = 316;
      if (badge) {
        iy += drawBadgePill(badge, 80, iy, false) + 22;
      }
      const tSize = title.length > 24 ? 70 : 84;
      ctx.fillStyle = pal.ink;
      ctx.font = `900 ${tSize}px "Poppins", "Plus Jakarta Sans", sans-serif`;
      ctx.textBaseline = 'top';
      const tLines = wrapCanvasLines(ctx, title, 920).slice(0, 3);
      tLines.forEach(l => {
        ctx.fillText(l, 80, iy);
        iy += Math.round(tSize * 1.1);
      });
      if (subtitle) {
        iy += 10;
        ctx.globalAlpha = 0.78;
        ctx.font = '600 38px "Poppins", "Plus Jakarta Sans", sans-serif';
        wrapCanvasLines(ctx, subtitle, 920).slice(0, 2).forEach(l => {
          ctx.fillText(l, 80, iy);
          iy += 46;
        });
      }
      ctx.restore();
    }
    // 2C. TEMPLATE: MAGAZINE BOX (Bingkai Katalog Editorial + Auto-Crop Fokus Produk)
    else if (tpl === 'magazine_box') {
      ctx.fillStyle = pal.paper;
      ctx.fillRect(0, 0, 1080, 1920);

      // Masthead header
      ctx.save();
      ctx.fillStyle = pal.ink;
      ctx.font = '900 28px "Poppins", "Plus Jakarta Sans", sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText((badge || 'PILIHAN UTAMA').toUpperCase(), 84, 314);
      ctx.fillRect(84, 358, 912, 4);

      // Framed product focus box
      const boxX = 84, boxY = 386, boxW = 912, boxH = 670;
      ctx.save();
      drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 28);
      ctx.clip();
      drawFocusedBgBox(boxX, boxY, boxW, boxH, true);
      ctx.restore();

      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 5;
      drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 28);
      ctx.stroke();

      if (cta) {
        ctx.font = '900 28px "Poppins", "Plus Jakarta Sans", sans-serif';
        const cw = Math.min(520, ctx.measureText(cta).width + 48);
        const cx = boxX + boxW - cw - 24;
        const cy = boxY + boxH - 80;
        ctx.fillStyle = pal.accent;
        drawRoundedRect(ctx, cx, cy, cw, 56, 999);
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = pal.ink;
        ctx.stroke();
        ctx.fillStyle = pal.accentInk;
        ctx.textBaseline = 'middle';
        ctx.fillText(cta, cx + 24, cy + 29, cw - 48);
      }

      let ty = 1090;
      const tSize = title.length > 24 ? 68 : 82;
      ctx.fillStyle = pal.ink;
      ctx.font = `900 ${tSize}px "Poppins", "Plus Jakarta Sans", sans-serif`;
      ctx.textBaseline = 'top';
      wrapCanvasLines(ctx, title, 912).slice(0, 3).forEach(l => {
        ctx.fillText(l, 84, ty);
        ty += Math.round(tSize * 1.1);
      });

      if (subtitle) {
        ty += 12;
        ctx.globalAlpha = 0.78;
        ctx.font = '600 38px "Poppins", "Plus Jakarta Sans", sans-serif';
        wrapCanvasLines(ctx, subtitle, 912).slice(0, 2).forEach(l => {
          ctx.fillText(l, 84, ty);
          ty += 46;
        });
      }
      ctx.restore();
    }
    // 2D. TEMPLATE: DIAGONAL SPLIT (Potongan Miring + Auto-Crop Fokus Produk)
    else if (tpl === 'diagonal_split') {
      ctx.fillStyle = pal.ink;
      ctx.fillRect(0, 0, 1080, 1920);
      drawFocusedBgBox(0, 0, 1080, 1140, true);

      if (badge) {
        drawBadgePill(badge, 80, 320, false);
      }

      ctx.save();
      ctx.translate(540, 1040);
      ctx.rotate((-5 * Math.PI) / 180);
      ctx.fillStyle = pal.ink;
      ctx.fillRect(-700, 0, 1400, 1000);
      ctx.fillStyle = pal.accent;
      ctx.fillRect(-700, -10, 1400, 18);
      ctx.restore();

      let iy = 1065;
      ctx.save();
      if (subtitle) {
        ctx.fillStyle = pal.accent;
        ctx.font = '700 40px "Poppins", "Plus Jakarta Sans", sans-serif';
        ctx.textBaseline = 'top';
        wrapCanvasLines(ctx, subtitle, 912).slice(0, 2).forEach(l => {
          ctx.fillText(l, 84, iy);
          iy += 48;
        });
        iy += 12;
      }
      const tSize = title.length > 24 ? 72 : 86;
      ctx.fillStyle = pal.paper;
      ctx.font = `900 ${tSize}px "Poppins", "Plus Jakarta Sans", sans-serif`;
      ctx.textBaseline = 'top';
      wrapCanvasLines(ctx, title, 912).slice(0, 3).forEach(l => {
        ctx.fillText(l, 84, iy);
        iy += Math.round(tSize * 1.1);
      });
      if (cta) {
        iy += 16;
        ctx.font = '800 34px "Poppins", "Plus Jakarta Sans", sans-serif';
        const cw = Math.min(912, ctx.measureText(cta).width + 56);
        ctx.fillStyle = pal.accent;
        drawRoundedRect(ctx, 84, iy, cw, 64, 12);
        ctx.fill();
        ctx.fillStyle = pal.accentInk;
        ctx.textBaseline = 'middle';
        ctx.fillText(cta, 112, iy + 33, cw - 56);
      }
      ctx.restore();
    }
    // 2E. TEMPLATE: POLAROID REVIEW (Kartu Polaroid Miring + Auto-Crop Fokus Produk)
    else if (tpl === 'polaroid_review') {
      ctx.fillStyle = pal.ink;
      ctx.fillRect(0, 0, 1080, 1920);

      ctx.save();
      ctx.translate(540, 700);
      ctx.rotate((-2 * Math.PI) / 180);
      ctx.fillStyle = pal.paper;
      drawRoundedRect(ctx, -430, -370, 860, 740, 24);
      ctx.fill();

      ctx.save();
      drawRoundedRect(ctx, -402, -342, 804, 616, 14);
      ctx.clip();
      drawFocusedBgBox(-402, -342, 804, 616, true);
      ctx.restore();

      ctx.fillStyle = pal.ink;
      ctx.font = '800 28px "Poppins", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText((badge || 'REVIEW JUJUR PRODUK').toUpperCase(), 0, 318);
      ctx.restore();

      // Highlight title below polaroid
      let iy = 1130;
      const tSize = title.length > 22 ? 66 : 78;
      ctx.save();
      ctx.font = `900 ${tSize}px "Poppins", "Plus Jakarta Sans", sans-serif`;
      const tLines = wrapCanvasLines(ctx, title, 840).slice(0, 3);
      const tBoxH = tLines.length * Math.round(tSize * 1.14) + 32;
      ctx.fillStyle = pal.accent;
      drawRoundedRect(ctx, 84, iy, 912, tBoxH, 20);
      ctx.fill();

      ctx.fillStyle = pal.accentInk;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      let ty = iy + 18;
      tLines.forEach(l => {
        ctx.fillText(l, 540, ty);
        ty += Math.round(tSize * 1.14);
      });
      iy += tBoxH + 22;

      if (subtitle) {
        ctx.fillStyle = pal.paper;
        ctx.globalAlpha = 0.9;
        ctx.font = '600 38px "Poppins", "Plus Jakarta Sans", sans-serif';
        wrapCanvasLines(ctx, subtitle, 880).slice(0, 2).forEach(l => {
          ctx.fillText(l, 540, iy);
          iy += 46;
        });
      }
      ctx.restore();
    }
    // 3. TEMPLATE: HOOK CARD
    else if (tpl === 'hook_card') {
      drawFullBg();
      const grad = ctx.createLinearGradient(0, 0, 0, 1920);
      grad.addColorStop(0, 'rgba(0,0,0,0.32)');
      grad.addColorStop(0.45, 'rgba(0,0,0,0.08)');
      grad.addColorStop(1, 'rgba(0,0,0,0.42)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1080, 1920);

      // Card at y=360 (matching HookCardCover translateY(170px) + SAFE.top)
      const cardX = 120;
      const cardW = 840;
      let cardY = 360;

      ctx.font = '600 38px "Poppins", "Plus Jakarta Sans", sans-serif';
      const subLines = subtitle ? wrapCanvasLines(ctx, subtitle, cardW - 64).slice(0, 2) : [];
      ctx.font = '900 52px "Poppins", "Plus Jakarta Sans", sans-serif';
      const hlLines = wrapCanvasLines(ctx, title, cardW - 84).slice(0, 3);

      const cardH = 64 + (badge ? 40 : 0) + (subLines.length * 48) + 18 + (hlLines.length * 64 + 24);
      ctx.save();
      ctx.fillStyle = pal.paper;
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 22);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = pal.ink;
      ctx.stroke();

      let iy = cardY + 28;
      if (badge) {
        ctx.fillStyle = pal.ink;
        ctx.globalAlpha = 0.72;
        ctx.font = '700 22px "Poppins", "Plus Jakarta Sans", sans-serif';
        ctx.textBaseline = 'top';
        ctx.fillText(badge.toUpperCase(), cardX + 32, iy);
        ctx.globalAlpha = 1;
        iy += 36;
      }
      ctx.fillStyle = pal.ink;
      ctx.font = '600 38px "Poppins", "Plus Jakarta Sans", sans-serif';
      ctx.textBaseline = 'top';
      subLines.forEach(l => {
        ctx.fillText(l, cardX + 32, iy);
        iy += 48;
      });

      iy += 12;
      const hlBoxH = hlLines.length * 62 + 20;
      ctx.fillStyle = pal.accent;
      drawRoundedRect(ctx, cardX + 28, iy, cardW - 56, hlBoxH, 14);
      ctx.fill();

      ctx.fillStyle = pal.accentInk;
      ctx.font = '900 50px "Poppins", "Plus Jakarta Sans", sans-serif';
      let hy = iy + 12;
      hlLines.forEach(l => {
        ctx.fillText(l, cardX + 44, hy);
        hy += 62;
      });
      ctx.restore();
    }
    // 4. TEMPLATE: BIG HEADLINE (DEFAULT)
    else {
      drawFullBg();
      const grad = ctx.createLinearGradient(0, 0, 0, 1920);
      grad.addColorStop(0, 'rgba(0,0,0,0.12)');
      grad.addColorStop(0.35, 'rgba(0,0,0,0.28)');
      grad.addColorStop(0.78, 'rgba(0,0,0,0.80)');
      grad.addColorStop(1, 'rgba(0,0,0,0.90)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1080, 1920);

      const tSize = title.length > 22 ? 84 : 104;
      ctx.font = `800 ${tSize}px "Poppins", "Plus Jakarta Sans", sans-serif`;
      const tLines = wrapCanvasLines(ctx, title, 880).slice(0, 3);
      const tLineH = Math.round(tSize * 1.18);

      ctx.font = '600 46px "Poppins", "Plus Jakarta Sans", sans-serif';
      const sLines = subtitle ? wrapCanvasLines(ctx, subtitle, 920).slice(0, 2) : [];

      let blockY = 1520 - (tLines.length * tLineH) - (sLines.length * 56) - (badge ? 96 : 0);
      if (badge) {
        drawBadgePill(badge, 80, blockY, false);
        blockY += 94;
      }
      if (sLines.length > 0) {
        ctx.save();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '600 46px "Poppins", "Plus Jakarta Sans", sans-serif';
        ctx.textBaseline = 'top';
        sLines.forEach(l => {
          ctx.fillText(l, 80, blockY);
          blockY += 56;
        });
        ctx.restore();
        blockY += 16;
      }
      ctx.font = `800 ${tSize}px "Poppins", "Plus Jakarta Sans", sans-serif`;
      ctx.textBaseline = 'top';
      tLines.forEach(l => {
        const lw = ctx.measureText(l).width;
        ctx.fillStyle = pal.accent;
        drawRoundedRect(ctx, 80, blockY - 4, Math.min(920, lw + 40), tLineH - 6, 12);
        ctx.fill();
        ctx.fillStyle = pal.accentInk;
        ctx.fillText(l, 100, blockY);
        blockY += tLineH;
      });
    }

    // Watermark pill at y = 1580
    if (watermark) {
      ctx.save();
      ctx.font = '700 23px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      const cleanWm = watermark.replace(/@/g, '').split('|').map(s => s.trim()).filter(Boolean).join('   |   ');
      const wmW = Math.min(880, ctx.measureText(cleanWm).width + 64);
      const wmX = (1080 - wmW) / 2;
      const wmY = 1580;
      ctx.fillStyle = 'rgba(12, 10, 18, 0.85)';
      drawRoundedRect(ctx, wmX, wmY, wmW, 50, 999);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cleanWm, 540, wmY + 26);
      ctx.restore();
    }

    // Optional Safe Zone Grid Overlay (IG 4:5 y=285..1635 & TikTok 3:4 y=240..1680)
    if (coverPreviewState.showGrid) {
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(0, 0, 1080, 285);
      ctx.fillRect(0, 1635, 1080, 1920 - 1635);

      ctx.strokeStyle = '#F2A93B';
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 10]);
      ctx.strokeRect(12, 285, 1056, 1350);

      ctx.fillStyle = '#F2A93B';
      ctx.font = '700 24px monospace';
      ctx.textBaseline = 'bottom';
      ctx.fillText('BATAS GRID IG 4:5 (y: 285 - 1635)', 28, 276);
      ctx.restore();
    }
  }

  // Bind hidden cover source video events once
  (function initCoverCanvasVideo() {
    const vid = $('coverSourceVideo');
    if (!vid) return;
    const seekToLatestTarget = () => {
      if (coverPreviewState.videoTargetSec >= 0) {
        const clamped = vid.duration
          ? Math.min(Math.max(0, vid.duration - 0.05), Math.max(0, coverPreviewState.videoTargetSec))
          : Math.max(0, coverPreviewState.videoTargetSec);
        if (Math.abs((vid.currentTime || 0) - clamped) > 0.05) {
          try {
            coverPreviewState.seeking = true;
            vid.currentTime = clamped;
            return;
          } catch (_) {
            coverPreviewState.seeking = false;
          }
        }
      }
      coverPreviewState.seeking = false;
      setCoverCanvasStatus('');
      renderCoverLiveCanvas();
    };
    vid.addEventListener('loadedmetadata', seekToLatestTarget);
    vid.addEventListener('loadeddata', () => {
      if (!coverPreviewState.seeking) {
        setCoverCanvasStatus('');
        renderCoverLiveCanvas();
      }
    });
    vid.addEventListener('seeked', () => {
      const clamped = vid.duration
        ? Math.min(Math.max(0, vid.duration - 0.05), Math.max(0, coverPreviewState.videoTargetSec))
        : Math.max(0, coverPreviewState.videoTargetSec);
      if (coverPreviewState.videoTargetSec >= 0 && Math.abs((vid.currentTime || 0) - clamped) > 0.08) {
        try {
          vid.currentTime = clamped;
          return;
        } catch (_) { }
      }
      coverPreviewState.seeking = false;
      setCoverCanvasStatus('');
      renderCoverLiveCanvas();
    });
    vid.addEventListener('error', () => {
      coverPreviewState.seeking = false;
      setCoverCanvasStatus('Video sumber belum tersedia');
    });
  })();

  // Cover-only inputs update the separate cover canvas instantly without triggering right-side video Live Frame
  [el.inputCoverFrameSec, el.inputCoverBadge, el.inputCoverSubtitle, el.inputCoverTitle].forEach(inp => {
    if (inp) {
      inp.addEventListener('input', () => {
        syncFormToVariant();
        renderCoverLiveCanvas();
        triggerAutoSave();
      });
    }
  });

  if (el.selectCoverClipIndex) {
    el.selectCoverClipIndex.addEventListener('change', () => {
      // Kosongkan override detik manual lama agar pratinjau langsung berpindah ke detik milik klip yang baru dipilih
      if (el.inputCoverFrameSec) {
        el.inputCoverFrameSec.value = '';
      }
      if (el.selectCoverImage && el.selectCoverImage.value !== '') {
        syncSelectEl(el.selectCoverImage, '');
      }
      syncFormToVariant();
      renderCoverLiveCanvas();
      triggerAutoSave();
    });
  }

  $('btnAutoDetectCoverFrame')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const statusEl = $('coverAutoDetectStatus');
    if (!state.currentProduct) {
      showToast('Pilih produk terlebih dahulu.', 'error');
      return;
    }
    syncFormToVariant();
    const origHtml = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-sparkles"></use></svg><span>Mendeteksi...</span>';
    if (statusEl) statusEl.textContent = 'Menganalisis ketajaman & fokus produk di semua klip...';
    try {
      const res = await fetch('/api/cover/auto-detect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: state.currentProductId,
          productData: state.currentProduct,
          variantKey: state.activeVariant || 'v1',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Gagal mendeteksi frame produk.');
      }
      if (el.selectCoverImage && el.selectCoverImage.value !== '') {
        syncSelectEl(el.selectCoverImage, '');
      }
      if (el.selectCoverClipIndex) {
        syncSelectEl(el.selectCoverClipIndex, String(data.clipIndex));
      }
      if (el.inputCoverFrameSec) {
        el.inputCoverFrameSec.value = String(data.frameSec);
      }
      syncFormToVariant();
      renderCoverLiveCanvas();
      triggerAutoSave();
      if (statusEl) {
        statusEl.textContent = `Terpilih: ${data.reason}`;
      }
      showToast(`Auto Deteksi selesai: Klip ${data.clipIndex + 1} (${data.frameSec}s)`, 'success');
    } catch (err) {
      if (statusEl) statusEl.textContent = `Gagal: ${err.message}`;
      showToast(err.message || 'Gagal mendeteksi frame produk.', 'error');
    } finally {
      btn.disabled = false;
      btn.innerHTML = origHtml;
    }
  });

  document.addEventListener('clipsUpdated', () => {
    renderCoverLiveCanvas();
  });

  [el.selectCoverTemplate, el.selectCoverFocus, el.selectCoverImage, el.chkCoverEmbed].forEach(ctrl => {
    if (ctrl) {
      ctrl.addEventListener('change', () => {
        syncFormToVariant();
        renderCoverLiveCanvas();
        triggerAutoSave();
      });
    }
  });

  $('btnToggleCoverGrid')?.addEventListener('click', (e) => {
    const btn = e.currentTarget;
    coverPreviewState.showGrid = !coverPreviewState.showGrid;
    btn.setAttribute('aria-pressed', coverPreviewState.showGrid ? 'true' : 'false');
    renderCoverLiveCanvas();
  });

  $('btnDownloadCoverInstant')?.addEventListener('click', () => {
    const canvas = $('coverLiveCanvas');
    if (!canvas) return;
    const prevGrid = coverPreviewState.showGrid;
    if (prevGrid) {
      coverPreviewState.showGrid = false;
      renderCoverLiveCanvas();
    }
    const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
    if (prevGrid) {
      coverPreviewState.showGrid = true;
      renderCoverLiveCanvas();
    }
    const rawName = (el.inputCustomOutputName?.value.trim() || state.currentProduct?.name || 'Produk').replace(/[/\\?%*:|"<>]/g, '-').trim();
    const vk = state.activeVariantKey || 'v1';
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${rawName} ${vk}-cover.jpg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  });

  if (el.btnPreviewCoverLive) {
    el.btnPreviewCoverLive.addEventListener('click', () => {
      syncFormToVariant();
      renderCoverLiveCanvas();
      $('coverCanvasStage')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      showToast({
        type: 'info',
        title: 'Kanvas Thumbnail Disegarkan',
        message: 'Pratinjau thumbnail diperbarui langsung di kanvas Cover Studio.',
        duration: 2000
      });
    });
  }

  if (el.btnRenderCoverJpg) {
    el.btnRenderCoverJpg.addEventListener('click', async () => {
      syncFormToVariant();
      if (!state.currentProduct) return;
      renderCoverLiveCanvas();
      const coverVid = $('coverSourceVideo');
      if (coverVid && coverPreviewState.seeking) {
        await new Promise(resolve => {
          let done = false;
          const finish = () => {
            if (done) return;
            done = true;
            coverVid.removeEventListener('seeked', finish);
            resolve();
          };
          coverVid.addEventListener('seeked', finish, { once: true });
          setTimeout(finish, 1500);
        });
        renderCoverLiveCanvas();
      }
      const canvas = $('coverLiveCanvas');
      const prevGrid = coverPreviewState.showGrid;
      if (prevGrid) {
        coverPreviewState.showGrid = false;
        renderCoverLiveCanvas();
      }
      const imageDataUrl = canvas ? canvas.toDataURL('image/jpeg', 0.95) : undefined;
      if (prevGrid) {
        coverPreviewState.showGrid = true;
        renderCoverLiveCanvas();
      }

      const variantKey = state.activeVariantKey || 'v1';
      const customOutputName = el.inputCustomOutputName?.value.trim() || state.currentProduct.name;
      const origHtml = el.btnRenderCoverJpg.innerHTML;
      el.btnRenderCoverJpg.disabled = true;
      el.btnRenderCoverJpg.textContent = 'Menyimpan Cover...';

      try {
        const res = await fetch('/api/render-cover', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productId: state.activeProductId,
            productData: state.currentProduct,
            variantKey,
            customOutputName,
            imageDataUrl
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal menyimpan cover JPG');

        await loadVideos();

        showToast({
          type: 'success',
          title: 'Cover JPG Tersimpan!',
          message: `File out/${data.coverFileName} (1080×1920) siap digunakan.`,
          duration: 4500,
          actionLabel: 'Unduh JPG',
          onAction: () => {
            const a = document.createElement('a');
            a.href = `${data.coverUrl}?t=${Date.now()}`;
            a.download = data.coverFileName;
            document.body.appendChild(a);
            a.click();
            a.remove();
          }
        });
      } catch (err) {
        showToast({ type: 'error', title: 'Gagal Menyimpan Cover', message: err.message });
      } finally {
        el.btnRenderCoverJpg.disabled = false;
        el.btnRenderCoverJpg.innerHTML = origHtml;
      }
    });
  }

  // Mengubah tema / tata letak manual berarti keluar dari preset (menjadi "Kustom").
  function syncSelectEl(sel, val) {
    if (!sel || val === undefined) return;
    sel.value = val;
    if (typeof sel._syncCustomSelect === 'function') sel._syncCustomSelect();
  }

  function applySelectedPresetToFields() {
    const presetKey = el.selectPreset?.value || '';
    const presetBase = DESIGN_PRESETS[presetKey];
    if (!presetBase) return;
    const ver = el.selectPresetVariant?.value || 'v1';
    const cfg = presetBase.versions?.[ver] || presetBase;
    syncSelectEl(el.selectPalette, cfg.palette || '');
    syncSelectEl(el.selectHookStyle, cfg.hookStyle || '');
    syncSelectEl(el.selectSubtitleStyle, cfg.subtitleStyle || '');
    syncSelectEl(el.selectThemeStyle, cfg.themeStyle);
    syncSelectEl(el.selectCardStyle, cfg.cardStyle);
    syncSelectEl(el.selectHookVariant, cfg.hookVariant || ver);
    syncSelectEl(el.selectBadgeStyle, cfg.badgeStyle);
    syncSelectEl(el.selectCaptionStyle, cfg.captionStyle || '');
    syncSelectEl(el.selectCaptionVariant, cfg.captionVariant || ver);
    syncSelectEl(el.selectHookTransition, cfg.hookTransition || 'zoom_flash');
    syncSelectEl(el.selectClipTransition, cfg.clipTransition || 'auto');
    syncSelectEl(el.selectTransitionVariant, cfg.transitionVariant || ver);
  }

  el.selectThemeStyle?.addEventListener('change', () => {
    syncSelectEl(el.selectPreset, '');
    syncFormToVariant();
    updateThemeVisualPreview();
    triggerAutoSave();
  });

  el.selectCardStyle?.addEventListener('change', () => {
    syncSelectEl(el.selectPreset, '');
    syncFormToVariant();
    updateThemeVisualPreview();
    triggerAutoSave();
  });

  el.selectHookVariant?.addEventListener('change', () => {
    syncFormToVariant();
    updateThemeVisualPreview();
    triggerAutoSave();
  });

  const onFlatStyleChange = () => {
    syncFormToVariant();
    updateThemeVisualPreview();
    triggerAutoSave();
  };
  el.selectPalette?.addEventListener('change', onFlatStyleChange);
  el.selectHookStyle?.addEventListener('change', onFlatStyleChange);
  el.selectSubtitleStyle?.addEventListener('change', onFlatStyleChange);

  document.querySelectorAll('.btn-flat-preset').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = btn.dataset.preset;
      if (p === 'reset') {
        if (el.selectPalette) el.selectPalette.value = '';
        if (el.selectHookStyle) el.selectHookStyle.value = '';
        if (el.selectSubtitleStyle) el.selectSubtitleStyle.value = '';
      } else if (p === 'beauty_skincare') {
        if (el.selectPalette) el.selectPalette.value = 'pastel_rose';
        if (el.selectThemeStyle) el.selectThemeStyle.value = 'pastel';
        if (el.selectHookStyle) el.selectHookStyle.value = 'marker_highlight';
        if (el.selectSubtitleStyle) el.selectSubtitleStyle.value = 'highlighter_bar';
      } else if (p === 'health_supplement') {
        if (el.selectPalette) el.selectPalette.value = 'fresh_mint';
        if (el.selectThemeStyle) el.selectThemeStyle.value = 'fresh_mint';
        if (el.selectHookStyle) el.selectHookStyle.value = 'tilt_card';
        if (el.selectSubtitleStyle) el.selectSubtitleStyle.value = 'karaoke_block';
      } else if (p === 'flash_sale_viral') {
        if (el.selectPalette) el.selectPalette.value = 'sale_yellow';
        if (el.selectThemeStyle) el.selectThemeStyle.value = 'sale_yellow';
        if (el.selectHookStyle) el.selectHookStyle.value = 'stack_slam';
        if (el.selectSubtitleStyle) el.selectSubtitleStyle.value = 'pop_scale';
      } else if (p === 'problem_solution') {
        if (el.selectPalette) el.selectPalette.value = 'ink_mono';
        if (el.selectThemeStyle) el.selectThemeStyle.value = 'minimal';
        if (el.selectHookStyle) el.selectHookStyle.value = 'struck_swap';
        if (el.selectSubtitleStyle) el.selectSubtitleStyle.value = 'fill_sweep';
      } else if (p === 'gadget_tech') {
        if (el.selectPalette) el.selectPalette.value = 'tech_blue';
        if (el.selectThemeStyle) el.selectThemeStyle.value = 'tech_blue';
        if (el.selectHookStyle) el.selectHookStyle.value = 'mask_wipe';
        if (el.selectSubtitleStyle) el.selectSubtitleStyle.value = 'sticker_label';
      } else if (p === 'fashion_lifestyle') {
        if (el.selectPalette) el.selectPalette.value = 'pastel_rose';
        if (el.selectThemeStyle) el.selectThemeStyle.value = 'pastel';
        if (el.selectHookStyle) el.selectHookStyle.value = 'mask_wipe';
        if (el.selectSubtitleStyle) el.selectSubtitleStyle.value = 'typewriter_band';
      }
      onFlatStyleChange();
      showToast({
        type: 'success',
        title: 'Preset Flat Aktif',
        message: `Gaya flat ${btn.textContent} aktif pada varian ini.`
      });
    });
  });

  el.selectPreset?.addEventListener('change', () => {
    applySelectedPresetToFields();
    syncFormToVariant();
    updateThemeVisualPreview();
    triggerAutoSave();
  });

  el.selectPresetVariant?.addEventListener('change', () => {
    if (el.selectPreset?.value) {
      applySelectedPresetToFields();
    } else {
      const ver = el.selectPresetVariant.value || 'v1';
      syncSelectEl(el.selectHookVariant, ver);
      syncSelectEl(el.selectCaptionVariant, ver);
      syncSelectEl(el.selectTransitionVariant, ver);
    }
    syncFormToVariant();
    updateThemeVisualPreview();
    triggerAutoSave();
  });

  el.selectCaptionStyle?.addEventListener('change', () => {
    syncSelectEl(el.selectPreset, '');
    syncFormToVariant();
    updateThemeVisualPreview();
    triggerAutoSave();
  });

  el.selectCaptionVariant?.addEventListener('change', () => {
    syncFormToVariant();
    updateThemeVisualPreview();
    triggerAutoSave();
  });

  el.selectHookTransition?.addEventListener('change', () => {
    syncFormToVariant();
    updateThemeVisualPreview();
    triggerAutoSave();
  });

  el.selectClipTransition?.addEventListener('change', () => {
    syncFormToVariant();
    updateThemeVisualPreview();
    triggerAutoSave();
  });

  el.selectTransitionVariant?.addEventListener('change', () => {
    syncFormToVariant();
    updateThemeVisualPreview();
    triggerAutoSave();
  });

  el.selectBadgeStyle?.addEventListener('change', () => {
    syncFormToVariant();
    updateThemeVisualPreview();
    triggerAutoSave();
  });

  el.selectBgmTrack?.addEventListener('change', () => {
    syncFormToVariant();
    triggerAutoSave();
  });

  el.selectWatermarkPosition?.addEventListener('change', () => {
    syncFormToVariant();
    triggerAutoSave();
  });

  [el.inputCtaLabel, el.inputUrgencyTag].forEach(inp => {
    if (inp) {
      inp.addEventListener('input', () => {
        updateThemeVisualPreview();
        triggerAutoSave();
      });
    }
  });

  el.selectProduct.addEventListener('change', () => {
    selectProduct(el.selectProduct.value);
  });

  el.selectProductVideo.addEventListener('change', () => {
    if (state.currentProduct) {
      const oldMain = state.currentProduct.videoSource;
      const newMain = el.selectProductVideo.value;
      state.currentProduct.videoSource = newMain;

      // Update klip yang tidak memakai video kustom
      ['v1', 'v2'].forEach(vk => {
        const v = state.currentProduct.variants?.[vk];
        if (v && v.clips) {
          v.clips.forEach(c => {
            if (!c.src || c.src === oldMain) {
              c.src = newMain;
            }
          });
        }
      });

      // Refresh dropdown per-babak
      const activeClips = state.currentProduct.variants?.[state.activeVariantKey]?.clips || [];
      renderClipsTable(activeClips);
      triggerAutoSave();
    }
  });

  // Listener untuk dropdown video per-babak di Storyboard
  document.addEventListener('change', e => {
    const sel = e.target.closest('.clip-video-select');
    if (!sel) return;
    const idx = parseInt(sel.dataset.clip, 10);
    const v = state.currentProduct?.variants?.[state.activeVariantKey];
    if (v && v.clips && v.clips[idx]) {
      const chosen = sel.value.trim();
      v.clips[idx].src = chosen || state.currentProduct.videoSource || '';
      sel.classList.toggle('custom-active', Boolean(chosen && chosen !== state.currentProduct.videoSource));
      triggerAutoSave();
      showToast({
        type: 'info',
        title: `Babak ${idx + 1}`,
        message: chosen ? `Menggunakan video: ${chosen}` : 'Mengikuti Video Utama produk',
        duration: 2500
      });
    }
  });

  el.selectVoiceOver.addEventListener('change', () => {
    syncFormToVariant();
    const v = state.currentProduct?.variants?.[state.activeVariantKey];
    if (v) {
      v.voiceOver = el.selectVoiceOver.value;
      checkDurationMatch(v);
    }
    updateVoiceOverStatusPill(el.selectVoiceOver.value);
    triggerAutoSave();
  });

  // Refresh Products List
  el.btnRefreshProducts?.addEventListener('click', async () => {
    appendLog('[PRODUK] Memperbarui daftar produk dari folder products/...');
    await loadProductsList();
    showToast({ type: 'success', title: 'Daftar Produk Diperbarui', message: `${state.products?.length || 0} produk ditemukan.` });
  });

  // Delete Product Action
  el.btnDeleteProduct?.addEventListener('click', async () => {
    if (!state.activeProductId || !state.currentProduct) {
      showToast({ type: 'warn', title: 'Peringatan', message: 'Pilih produk yang ingin dihapus terlebih dahulu.' });
      return;
    }
    const pid = state.activeProductId;
    const pname = state.currentProduct.name || pid;
    const confirmed = await showConfirmDialog({
      title: 'Hapus Produk',
      message: `Apakah Anda yakin ingin menghapus produk <strong>"${escapeHtml(pname)}"</strong> (<code>${pid}.json</code>)?`,
      subtext: 'File JSON produk akan dihapus. Aset di folder public/products/' + pid + ' juga dapat dibersihkan.',
      confirmText: 'Ya, Hapus Produk',
      cancelText: 'Batal',
      isDanger: true,
    });
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/products/${encodeURIComponent(pid)}?deleteAssets=true`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus produk');

      appendLog(`[PRODUK] Berhasil menghapus produk ${pname} (${pid})`, true);
      showToast({ type: 'success', title: 'Produk Dihapus', message: `Produk "${pname}" berhasil dihapus.` });

      state.activeProductId = null;
      state.currentProduct = null;
      try { localStorage.removeItem('studio_active_product'); } catch (_) { }
      await loadProductsList();
    } catch (err) {
      showToast({ type: 'error', title: 'Gagal Menghapus', message: err.message });
    }
  });

  // New Product Action
  el.btnNewProduct.addEventListener('click', async () => {
    const name = await showPromptDialog({
      title: 'Tambah Produk Baru',
      message: 'Masukkan nama produk yang ingin dibuat:',
      placeholder: 'Contoh: Botol Minum Tumbler 750ml',
      confirmText: 'Buat Produk',
      cancelText: 'Batal'
    });
    if (!name) return;
    await flushPendingAutoSave();
    let baseId = name.toLowerCase().replace(/[^a-z0-9_-]/g, '-').replace(/-+/g, '-').replace(/^-+|-+$/g, '');
    if (!baseId) baseId = `produk-${Date.now().toString(36)}`;
    let safeId = baseId;
    let suffix = 2;
    while ((state.products || []).some(p => p.id === safeId)) {
      safeId = `${baseId}-${suffix++}`;
    }

    state.activeProductId = safeId;
    await loadAssets({ ignoreDomSelection: true });
    const isOwnOrRoot = (assetName) => {
      if (!assetName) return false;
      const m = String(assetName).match(/^products\/([^/]+)\//);
      return !m || m[1] === safeId;
    };
    const ownVideos = (state.assets.videos || []).filter(v => isOwnOrRoot(v.name));
    const ownVOs = (state.assets.voiceOvers || []).filter(vo => isOwnOrRoot(vo.name));
    const defaultVid = ownVideos[0]?.name || '';
    const vo1 = ownVOs.find(vo => vo.name.toLowerCase().includes('v1'))?.name || ownVOs[0]?.name || '';
    const vo2 = ownVOs.find(vo => vo.name.toLowerCase().includes('v2'))?.name || ownVOs.find(vo => !vo.name.toLowerCase().includes('v1'))?.name || '';

    const cleanName = name.trim();
    const newProd = {
      id: safeId,
      name: cleanName,
      videoSource: defaultVid,
      variants: {
        v1: {
          title: 'Problem-Solution (Pastel)',
          themeStyle: 'pastel',
          palette: 'pastel',
          cardStyle: 'sticky_note',
          hookVariant: 'v1',
          captionStyle: 'outline_pop',
          captionVariant: 'v1',
          badgeStyle: 'sticker',
          voiceOver: vo1,
          voiceOverDelaySec: 0,
          watermarkText: el.inputWatermark.value || state.defaultWatermark || '',
          badgeText: cleanName,
          hookLine1: 'Masalah yang sering dialami?',
          hookHighlight: 'Ini solusi praktisnya',
          demoLine1: 'Tekstur nyaman & formula lembut',
          demoHighlight: 'Nyaman dipakai sejak hari pertama',
          specLine1: 'Kandungan lengkap & teruji',
          specHighlight: 'Terdaftar resmi & aman digunakan',
          ctaText: 'Cek Promo di Keranjang Kuning',
          clips: [
            { src: defaultVid, startSec: 0, endSec: 5 },
            { src: defaultVid, startSec: 5, endSec: 12 },
            { src: defaultVid, startSec: 12, endSec: 19 },
            { src: defaultVid, startSec: 19, endSec: 24 }
          ]
        },
        v2: {
          title: 'Value & Quality (Minimal)',
          themeStyle: 'minimal',
          palette: 'minimal',
          cardStyle: 'type_stack',
          hookVariant: 'v1',
          captionStyle: 'marker_sweep',
          captionVariant: 'v1',
          badgeStyle: 'alert',
          voiceOver: vo2,
          voiceOverDelaySec: 0,
          watermarkText: el.inputWatermark.value || state.defaultWatermark || '',
          badgeText: cleanName,
          hookLine1: 'Kenapa produk ini layak dicoba?',
          hookHighlight: 'Kualitas rapi untuk harian',
          demoLine1: 'Kemasan praktis & mudah dipakai',
          demoHighlight: 'Cocok untuk pemakaian rutin',
          specLine1: 'Material & formula pilihan',
          specHighlight: 'Hemat pemakaian jangka panjang',
          ctaText: 'Checkout di Keranjang Kuning',
          clips: [
            { src: defaultVid, startSec: 0, endSec: 5 },
            { src: defaultVid, startSec: 5, endSec: 12 },
            { src: defaultVid, startSec: 12, endSec: 19 },
            { src: defaultVid, startSec: 19, endSec: 24 }
          ]
        }
      }
    };
    state.currentProduct = newProd;
    try { localStorage.setItem('studio_active_product', safeId); } catch (_) { }
    try {
      const saveRes = await fetch(`/api/products/${encodeURIComponent(safeId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newProd),
      });
      if (!saveRes.ok) {
        const errData = await saveRes.json().catch(() => ({}));
        throw new Error(errData.error || 'Gagal menyimpan produk baru');
      }
      await loadProductsList({ preserveActive: true });
    } catch (err) {
      showToast({ type: 'error', title: 'Gagal Menyimpan Produk Baru', message: err.message });
    }
    renderProductToForm(newProd);
    appendLog(`[PRODUK] Membuat produk baru: ${cleanName} (${safeId})`, true);
  });

  // Save Product Button
  el.btnSaveProduct.addEventListener('click', async () => {
    clearTimeout(autoSaveTimeout);
    autoSaveTimeout = null;
    syncFormToVariant();
    if (!state.currentProduct) return;
    const id = state.activeProductId || 'product';
    setSaveStatus('saving', 'Menyimpan...');
    try {
      el.btnSaveProduct.disabled = true;
      el.btnSaveProduct.innerHTML = `${svgIcon('save')} Menyimpan...`;
      const res = await fetch(`/api/products/${encodeURIComponent(id)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state.currentProduct)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan');
      setSaveStatus('saved', 'Tersimpan otomatis');
      appendLog(`[SUKSES] Produk '${state.currentProduct.name}' berhasil disimpan ke products/${id}.json`, true);
      await loadProductsList({ preserveActive: true });
      el.selectProduct.value = id;
      showToast({ type: 'success', title: 'Produk Tersimpan', message: `${state.currentProduct.name} disimpan ke products/${id}.json` });
    } catch (err) {
      setSaveStatus('error', 'Gagal simpan');
      showToast({ type: 'error', title: 'Gagal Menyimpan', message: err.message });
    } finally {
      el.btnSaveProduct.disabled = false;
      el.btnSaveProduct.innerHTML = `${svgIcon('save')} Simpan`;
    }
  });

  // Salin Master Prompt Gemini dengan durasi video terdeteksi otomatis
  el.btnCopyGeminiPrompt?.addEventListener('click', async () => {
    try {
      const origHtml = el.btnCopyGeminiPrompt.innerHTML;
      el.btnCopyGeminiPrompt.disabled = true;
      el.btnCopyGeminiPrompt.innerHTML = `<span style="display:inline-block; animation:spin 0.8s linear infinite;">...</span> Menyiapkan Prompt...`;

      // Ambil durasi video mentah yang sedang dipilih
      const currentVideo = el.selectProductVideo?.value;
      const vidObj = state.assets?.videos?.find(v => v.name === currentVideo);
      const durSec = vidObj?.durationSec ? Math.round(vidObj.durationSec) : '';

      const res = await fetch(`/api/gemini-prompt?duration=${durSec}&event=`);
      if (!res.ok) throw new Error('Gagal memuat prompt Gemini dari server');
      const data = await res.json();

      await navigator.clipboard.writeText(data.prompt);
      showToast({
        type: 'success',
        title: 'Prompt Gemini Tersalin!',
        message: durSec
          ? `Prompt disalin dengan durasi video asli otomatis: ${durSec} detik.`
          : 'Prompt disalin ke clipboard! Tempelkan ke chat Google Gemini.',
        duration: 3500
      });
      el.btnCopyGeminiPrompt.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-sparkles"></use></svg> Tersalin!`;
      setTimeout(() => {
        el.btnCopyGeminiPrompt.innerHTML = origHtml;
        el.btnCopyGeminiPrompt.disabled = false;
      }, 2000);
    } catch (err) {
      showToast({ type: 'error', title: 'Gagal Menyalin Prompt', message: err.message });
      el.btnCopyGeminiPrompt.disabled = false;
      el.btnCopyGeminiPrompt.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-sparkles"></use></svg> Salin Prompt Gemini`;
    }
  });

  // -------------------------------------------------------------
  // Modal 1: Import JSON Gemini (Decoupled from Video/VO files)
  // -------------------------------------------------------------
  el.btnOpenImportModal.addEventListener('click', () => {
    el.modalImportGemini.style.display = 'flex';
    el.importFeedback.style.display = 'none';
    el.btnApplyImportedJson.disabled = true;
  });

  el.btnCloseImportModal.addEventListener('click', () => {
    el.modalImportGemini.style.display = 'none';
  });

  el.btnValidateJson.addEventListener('click', async () => {
    const raw = el.textareaGeminiJson.value.trim();
    if (!raw) {
      showToast({ type: 'warn', title: 'JSON Kosong', message: 'Silakan tempelkan JSON dari Gemini terlebih dahulu.' });
      return;
    }
    try {
      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch (e) {
        throw new Error('Format JSON tidak valid: ' + e.message);
      }

      const candPid = (parsed.id || parsed.name || '')
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-+|-+$/g, '');
      const isSameProduct = Boolean(candPid && candPid === state.activeProductId);

      // Jangan membocorkan videoSource milik produk lama jika JSON ini untuk produk baru/berbeda
      if (!parsed.videoSource) {
        if (isSameProduct && state.currentProduct?.videoSource) {
          parsed.videoSource = state.currentProduct.videoSource;
        } else {
          const rootVid = (state.assets.videos || []).find(vd => !/^products\/[^/]+\//.test(vd.name));
          if (rootVid) parsed.videoSource = rootVid.name;
        }
      }

      const res = await fetch('/api/products-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed)
      });
      const data = await res.json();

      el.importFeedback.style.display = 'block';
      if (data.valid) {
        state.importedProductCandidate = parsed;
        el.importFeedback.className = 'feedback-banner success';
        const varKeys = Object.keys(parsed.variants || {}).map(escapeHtml).join(', ');
        el.importFeedback.innerHTML = `<strong>JSON valid.</strong> Produk: <code>${escapeHtml(parsed.name)}</code> (${varKeys}). Klik "Terapkan ke Studio" untuk memuat teks dan klip.`;
        el.btnApplyImportedJson.disabled = false;
      } else {
        el.importFeedback.className = 'feedback-banner error';
        el.importFeedback.innerHTML = `<strong>JSON bermasalah:</strong><ul style="margin: 4px 0 0 16px;">${(data.errors || []).map(e => `<li>${escapeHtml(e)}</li>`).join('')}</ul>`;
        el.btnApplyImportedJson.disabled = true;
      }
    } catch (err) {
      el.importFeedback.style.display = 'block';
      el.importFeedback.className = 'feedback-banner error';
      el.importFeedback.textContent = err.message;
      el.btnApplyImportedJson.disabled = true;
    }
  });

  el.btnApplyImportedJson.addEventListener('click', async () => {
    if (!state.importedProductCandidate) return;
    await flushPendingAutoSave();
    const candidate = state.importedProductCandidate;
    const safePid = (candidate.id || candidate.name || 'imported').toLowerCase().replace(/[^a-z0-9_-]/g, '-').replace(/-+/g, '-').replace(/^-+|-+$/g, '') || 'imported';
    const isSameProduct = safePid === state.activeProductId;

    const isForeignForTarget = (assetName) => {
      if (!assetName) return false;
      const m = String(assetName).match(/^products\/([^/]+)\//);
      return Boolean(m && m[1] !== safePid);
    };

    const currentVideo = isSameProduct ? (el.selectProductVideo.value || state.currentProduct?.videoSource) : '';
    const currentVO = isSameProduct ? el.selectVoiceOver.value : '';

    // Jika mengimpor produk baru/berbeda, muat daftar aset milik produk tersebut terlebih dahulu
    state.activeProductId = safePid;
    candidate.id = safePid;
    await loadAssets({ ignoreDomSelection: true });

    const validVideos = (state.assets.videos || []).filter(vd => !isForeignForTarget(vd.name));
    const validVOs = (state.assets.voiceOvers || []).filter(vo => !isForeignForTarget(vo.name));

    if (isForeignForTarget(candidate.videoSource)) {
      candidate.videoSource = '';
    }
    candidate.videoSource = candidate.videoSource || (!isForeignForTarget(currentVideo) ? currentVideo : '') || (validVideos[0]?.name || '');

    // Check and auto-clamp clips against actual video duration
    const vidObj = validVideos.find(v => v.name === candidate.videoSource);
    const maxDur = vidObj?.durationSec;
    let clampedCount = 0;

    ['v1', 'v2'].forEach(vk => {
      const v = candidate.variants?.[vk];
      if (v) {
        if (isForeignForTarget(v.voiceOver)) v.voiceOver = '';
        // Smart matching: varian v1 mencari audio v1, varian v2 mencari audio v2
        if (!v.voiceOver) {
          const otherVk = vk === 'v1' ? 'v2' : 'v1';
          const match = validVOs.find(vo => vo.name.toLowerCase().includes(vk));
          const neutralVo = validVOs.find(vo => !vo.name.toLowerCase().includes(otherVk));
          v.voiceOver = match ? match.name : (!isForeignForTarget(currentVO) && currentVO ? currentVO : (neutralVo?.name || ''));
        }
        if (Array.isArray(v.clips)) {
          v.clips.forEach((c) => {
            if (isForeignForTarget(c.src)) c.src = '';
            // Smart Multi-Video Resolver: Mendukung c.videoIndex (1 atau 2) atau c.src dari Gemini
            if (validVideos.length > 0) {
              if (c.videoIndex === 2 && validVideos.length > 1) {
                c.src = validVideos[1].name;
              } else if (c.videoIndex === 1) {
                c.src = validVideos[0].name;
              } else if (c.src) {
                const sLower = c.src.toLowerCase();
                const matched = validVideos.find(vd => {
                  const base = vd.name.split('/').pop().toLowerCase();
                  return vd.name.toLowerCase().includes(sLower) || base.includes(sLower) || sLower.includes(base);
                });
                c.src = matched ? matched.name : (candidate.videoSource || validVideos[0].name);
              } else {
                c.src = candidate.videoSource || validVideos[0].name;
              }
            } else {
              c.src = c.src || candidate.videoSource || '';
            }

            // Validasi & clamp batas detik terhadap durasi video yang bersangkutan
            const clipVidObj = validVideos.find(vd => vd.name === c.src) || vidObj;
            const clipMaxDur = clipVidObj?.durationSec || maxDur;
            if (clipMaxDur && c.endSec > clipMaxDur) {
              const desiredLen = Math.max(2, c.endSec - c.startSec);
              c.endSec = Math.floor(clipMaxDur * 10) / 10;
              c.startSec = Math.max(0, Math.round((c.endSec - desiredLen) * 10) / 10);
              clampedCount++;
            }
          });
        }
      }
    });

    state.currentProduct = candidate;

    renderProductToForm(candidate);
    el.modalImportGemini.style.display = 'none';

    // Otomatis simpan ke products/<id>.json agar langsung muncul permanen di daftar dropdown
    fetch(`/api/products/${encodeURIComponent(safePid)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(candidate)
    }).then(res => res.json()).then(async () => {
      appendLog(`[IMPORT] JSON disimpan permanen ke products/${safePid}.json`, true);
      await loadProductsList({ preserveActive: true });
      el.selectProduct.value = safePid;
      try { localStorage.setItem('studio_active_product', safePid); } catch (_) { }
    }).catch(err => {
      console.warn('Gagal menyimpan otomatis produk baru:', err);
    });

    if (clampedCount > 0) {
      appendLog(`[AUTO-CLAMP] ${clampedCount} klip otomatis disesuaikan agar tidak melebihi durasi video (${maxDur}s)`, true);
      showToast({ type: 'info', title: 'Auto-Clamp Klip', message: `${clampedCount} klip otomatis disesuaikan dengan durasi video (${maxDur}s).`, duration: 6000 });
    } else {
      appendLog(`[IMPORT] Berhasil menerapkan copywriting & klip Gemini untuk '${candidate.name}'`, true);
    }
  });

  // -------------------------------------------------------------
  // Toast Notification System (Melayang di Pojok Kanan Atas)
  // -------------------------------------------------------------
  function showToast({ type = 'info', title = '', message = '', duration = 4000, actionLabel, onAction, showProgress = false }) {
    if (!el.toastContainer) return null;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    const icons = {
      info: svgIcon('info'),
      success: svgIcon('check'),
      warn: svgIcon('alert'),
      error: svgIcon('x'),
      upload: svgIcon('upload')
    };

    let actionBtnHtml = '';
    if (actionLabel) {
      actionBtnHtml = `<button class="btn small toast-action-btn" style="margin-top: 6px; font-size: 11px; padding: 2px 10px; height: 24px; font-weight: 600;">${escapeHtml(actionLabel)}</button>`;
    }

    let progressHtml = '';
    if (showProgress) {
      progressHtml = `
        <div class="toast-progress-wrap" style="margin-top: 8px;">
          <div style="display: flex; justify-content: space-between; font-size: 11px; margin-bottom: 4px;">
            <span class="toast-progress-status" style="color: var(--text-muted); font-size: 11px;">Mempersiapkan data...</span>
            <span class="toast-progress-pct num" style="color: #34d399; font-weight: 700; font-size: 11px;">0%</span>
          </div>
          <div class="upload-progress-track" style="height: 5px; background: rgba(255, 255, 255, 0.1); border-radius: 999px; overflow: hidden; margin: 0;">
            <div class="toast-progress-fill" style="height: 100%; width: 0%; border-radius: 999px; background: var(--signal); transition: width 150ms ease;"></div>
          </div>
        </div>
      `;
    }

    toast.innerHTML = `
      <div class="toast-icon">${icons[type] || svgIcon('info')}</div>
      <div class="toast-content" style="flex: 1;">
        <div class="toast-title">${escapeHtml(title)}</div>
        <div class="toast-message">${escapeHtml(message)}</div>
        ${progressHtml}
        ${actionBtnHtml}
      </div>
      <button class="toast-close" title="Tutup">${svgIcon('x')}</button>
    `;

    const closeBtn = toast.querySelector('.toast-close');
    closeBtn.addEventListener('click', () => removeToast(toast));

    if (actionLabel && onAction) {
      const actBtn = toast.querySelector('.toast-action-btn');
      if (actBtn) {
        actBtn.addEventListener('click', () => {
          onAction();
          removeToast(toast);
        });
      }
    }

    el.toastContainer.appendChild(toast);

    if (duration > 0) {
      setTimeout(() => removeToast(toast), duration);
    }

    return toast;
  }

  function removeToast(toast) {
    if (!toast || !toast.parentNode) return;
    toast.classList.add('toast-hiding');
    setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 220);
  }

  // -------------------------------------------------------------
  // Custom In-App Confirmation Dialog (Replaces native confirm())
  // -------------------------------------------------------------
  function showConfirmDialog({
    title = 'Konfirmasi Aksi',
    message = 'Apakah Anda yakin ingin melanjutkan?',
    subtext = '',
    confirmText = 'Lanjutkan',
    cancelText = 'Batal',
    isDanger = true
  }) {
    return new Promise(resolve => {
      const modal = $('modalConfirmDialog');
      const titleEl = $('confirmDialogTitle');
      const msgEl = $('confirmDialogMessage');
      const subEl = $('confirmDialogSubtext');
      const okBtn = $('btnConfirmOk');
      const cancelBtn = $('btnConfirmCancel');
      const iconWrap = $('confirmDialogIcon');

      if (!modal) {
        resolve(window.confirm(message.replace(/<[^>]+>/g, '')));
        return;
      }

      titleEl.textContent = title;
      msgEl.innerHTML = message;
      if (subtext) {
        subEl.textContent = subtext;
        subEl.style.display = 'block';
      } else {
        subEl.style.display = 'none';
      }

      okBtn.textContent = confirmText;
      cancelBtn.textContent = cancelText;

      if (isDanger) {
        okBtn.className = 'btn small danger';
        iconWrap.className = 'confirm-icon-wrap';
      } else {
        okBtn.className = 'btn small primary';
        iconWrap.className = 'confirm-icon-wrap info';
      }

      function cleanup(result) {
        modal.style.display = 'none';
        okBtn.removeEventListener('click', onOk);
        cancelBtn.removeEventListener('click', onCancel);
        modal.removeEventListener('click', onBackdrop);
        document.removeEventListener('keydown', onKey);
        resolve(result);
      }

      function onOk() { cleanup(true); }
      function onCancel() { cleanup(false); }
      function onBackdrop(e) { if (e.target === modal) cleanup(false); }
      function onKey(e) {
        if (e.key === 'Escape') {
          e.preventDefault();
          cleanup(false);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          if (document.activeElement === cancelBtn) cleanup(false);
          else cleanup(true);
        }
      }

      okBtn.addEventListener('click', onOk);
      cancelBtn.addEventListener('click', onCancel);
      modal.addEventListener('click', onBackdrop);
      document.addEventListener('keydown', onKey);

      modal.style.display = 'flex';
      okBtn.focus();
    });
  }

  // -------------------------------------------------------------
  // Custom In-App Input Prompt Dialog (Replaces native prompt())
  // -------------------------------------------------------------
  function showPromptDialog({
    title = 'Input Data',
    message = 'Silakan masukkan nilai:',
    defaultValue = '',
    placeholder = '',
    confirmText = 'Simpan',
    cancelText = 'Batal'
  }) {
    return new Promise(resolve => {
      const modal = $('modalPromptDialog');
      const titleEl = $('promptDialogTitle');
      const msgEl = $('promptDialogMessage');
      const inputEl = $('promptDialogInput');
      const okBtn = $('btnPromptOk');
      const cancelBtn = $('btnPromptCancel');

      if (!modal || !inputEl) {
        resolve(window.prompt(message, defaultValue));
        return;
      }

      if (titleEl) titleEl.textContent = title;
      if (msgEl) msgEl.textContent = message;
      inputEl.value = defaultValue || '';
      inputEl.placeholder = placeholder || '';
      if (okBtn) okBtn.textContent = confirmText;
      if (cancelBtn) cancelBtn.textContent = cancelText;

      function cleanup(val) {
        modal.style.display = 'none';
        okBtn?.removeEventListener('click', onOk);
        cancelBtn?.removeEventListener('click', onCancel);
        modal.removeEventListener('click', onBackdrop);
        document.removeEventListener('keydown', onKey);
        resolve(val);
      }

      function onOk() {
        cleanup(inputEl.value.trim());
      }
      function onCancel() {
        cleanup(null);
      }
      function onBackdrop(e) {
        if (e.target === modal) cleanup(null);
      }
      function onKey(e) {
        if (e.key === 'Escape') {
          e.preventDefault();
          cleanup(null);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          if (document.activeElement === cancelBtn) cleanup(null);
          else cleanup(inputEl.value.trim());
        }
      }

      okBtn?.addEventListener('click', onOk);
      cancelBtn?.addEventListener('click', onCancel);
      modal.addEventListener('click', onBackdrop);
      document.addEventListener('keydown', onKey);

      modal.style.display = 'flex';
      setTimeout(() => {
        inputEl.focus();
        inputEl.select();
      }, 50);
    });
  }

  // -------------------------------------------------------------
  // Modal 2: Instant Frame Preview (renderStill) with Rich Progress & Notifications
  // -------------------------------------------------------------
  let stillTimerInterval = null;
  let stillStartTime = 0;
  let activeStillToast = null;

  function setStillLoadingUI(isLoading, stage = '', percent = 0, message = '') {
    if (isLoading) {
      // Button states
      if (el.btnRefreshStill) {
        el.btnRefreshStill.disabled = true;
        if (el.btnRefreshStillIcon) el.btnRefreshStillIcon.innerHTML = svgIcon('refresh');
        if (el.btnRefreshStillText) el.btnRefreshStillText.textContent = 'Merender...';
      }
      if (el.btnPreviewStill) {
        el.btnPreviewStill.disabled = true;
        el.btnPreviewStill.innerHTML = `
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="animation: spin 0.8s linear infinite;">
            <circle cx="12" cy="12" r="10" stroke-opacity="0.25"></circle>
            <path d="M12 2a10 10 0 0 1 10 10"></path>
          </svg>
          Merender Frame...
        `;
      }
      if (el.stillModalStatusPill) {
        el.stillModalStatusPill.textContent = 'Merender Frame';
        el.stillModalStatusPill.className = 'pill amber';
      }

      if (el.stillProgressBox) el.stillProgressBox.style.display = 'block';
      if (el.stillFeedbackBanner) el.stillFeedbackBanner.style.display = 'none';
      if (el.stillEmptyPlaceholder) el.stillEmptyPlaceholder.style.display = 'none';
      if (el.stillLoadingText) el.stillLoadingText.style.display = 'block';
      if (el.btnDownloadStill) el.btnDownloadStill.style.display = 'none';

      updateStillProgress(stage || 'init', percent || 15, message || 'Mempersiapkan render frame...');
    } else {
      // Re-enable buttons
      if (el.btnRefreshStill) {
        el.btnRefreshStill.disabled = false;
        if (el.btnRefreshStillIcon) el.btnRefreshStillIcon.innerHTML = svgIcon('frame');
        if (el.btnRefreshStillText) el.btnRefreshStillText.textContent = 'Render Frame';
      }
      if (el.btnPreviewStill) {
        el.btnPreviewStill.disabled = false;
        el.btnPreviewStill.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-frame"></use></svg> Frame HD`;
      }
    }
  }

  function populateStillPreviewOptions() {
    if (!el.selectPreviewSecond) return;
    if (state.studioSubMode === 'frame' && state.currentFrameProject) {
      if (typeof syncFormToFrameVariant === 'function') syncFormToFrameVariant();
      const fv = state.currentFrameProject.variants?.[state.activeFrameVariantKey] || {};
      const span = Math.max(1, (Number(fv.endSec) || 12) - (Number(fv.startSec) || 0));
      el.selectPreviewSecond.innerHTML = '';
      const checkpoints = [
        { label: 'Awal Hook Masuk', sec: Math.min(0.8, span * 0.2) },
        { label: 'Hook Tampil Penuh', sec: Math.min(2.0, span * 0.4) },
        { label: 'Pertengahan Video', sec: span * 0.55 },
        { label: 'Menjelang Akhir', sec: Math.max(0.5, span - 0.8) },
      ];
      checkpoints.forEach(cp => {
        const f = Math.max(1, Math.round(cp.sec * 60));
        const opt = document.createElement('option');
        opt.value = String(f);
        opt.textContent = `Detik ${cp.sec.toFixed(1)}s (${cp.label})`;
        el.selectPreviewSecond.appendChild(opt);
      });
      if (el.selectPreviewSecond.options[1]) {
        el.selectPreviewSecond.value = el.selectPreviewSecond.options[1].value;
      }
      return;
    }
    syncFormToVariant();
    const v = state.currentProduct?.variants?.[state.activeVariantKey];
    const clips = Array.isArray(v?.clips) && v.clips.length >= 4
      ? v.clips
      : [
          { startSec: 0, endSec: 5 },
          { startSec: 5, endSec: 12 },
          { startSec: 12, endSec: 19 },
          { startSec: 19, endSec: 24 },
        ];
    const babakNames = ['Babak 1: Hook Awal', 'Babak 2: Demo Produk', 'Babak 3: Spesifikasi', 'Babak 4: CTA Akhir'];
    const prevIdx = Math.max(0, el.selectPreviewSecond.selectedIndex);
    el.selectPreviewSecond.innerHTML = '';
    let timelineStart = 0;
    for (let i = 0; i < 4; i++) {
      const c = clips[i] || { startSec: 0, endSec: 5 };
      const dur = Math.max(0.4, (c.endSec || 0) - (c.startSec || 0));
      const offset = i === 0 ? Math.min(1.0, dur * 0.4) : Math.min(1.4, dur * 0.45);
      const sec = Math.max(0.1, timelineStart + offset);
      const frame = Math.max(1, Math.round(sec * 60));
      const opt = document.createElement('option');
      opt.value = String(frame);
      opt.textContent = `Detik ${sec.toFixed(1)}s (${babakNames[i]})`;
      el.selectPreviewSecond.appendChild(opt);
      timelineStart += dur;
    }
    if (el.selectPreviewSecond.options[prevIdx]) {
      el.selectPreviewSecond.value = el.selectPreviewSecond.options[prevIdx].value;
    }
  }

  function updateStillProgress(stage, percent, message) {
    if (el.stillProgressBarFill) el.stillProgressBarFill.style.width = `${Math.min(100, Math.max(0, percent))}%`;
    if (el.stillPercentText) el.stillPercentText.textContent = `${Math.round(percent)}%`;
    if (el.stillProgressStepText) el.stillProgressStepText.textContent = message || 'Sedang memproses...';

    const stageMap = {
      init: 'Tahap 1: Sinkronisasi aset media & naskah...',
      sync: 'Tahap 1: Sinkronisasi folder public/ & naskah...',
      bundle: 'Tahap 2: Menyiapkan Webpack bundle Remotion...',
      select: 'Tahap 3: Memuat komposisi video 1080×1920...',
      render: 'Tahap 4: Chromium Puppeteer sedang menggambar frame...',
      done: 'Selesai: Menampilkan gambar HD...'
    };
    if (el.stillProgressDetailText) {
      el.stillProgressDetailText.textContent = stageMap[stage] || message || 'Memproses...';
    }
    if (el.stillLoadingSubtext) {
      el.stillLoadingSubtext.textContent = message || 'Sedang memproses still frame...';
    }
  }

  function handleStillProgressSSE(data) {
    if (data.isRendering) {
      updateStillProgress(data.step, data.percent, data.message);
    }
  }

  el.btnPreviewStill.addEventListener('click', () => {
    populateStillPreviewOptions();
    el.modalStillPreview.style.display = 'flex';
    requestStillFrame();
  });

  [el.btnCloseStillModal, el.btnCloseStillModal2].forEach(b => {
    b.addEventListener('click', () => {
      el.modalStillPreview.style.display = 'none';
    });
  });

  let currentActiveCover = null;

  function encodeOutPath(relPath) {
    return String(relPath || '').split('/').map(encodeURIComponent).join('/');
  }

  function openCoverPreviewModal({ coverFile, videoName }) {
    if (!coverFile) return;
    currentActiveCover = { coverFile, videoName };
    const coverUrl = `/out/${encodeOutPath(coverFile)}`;
    if (el.coverImagePreview) el.coverImagePreview.src = coverUrl;
    if (el.coverImageTitle) el.coverImageTitle.textContent = coverFile;
    if (el.coverImageMeta) {
      el.coverImageMeta.textContent = `Resolusi: 1080 × 1920 (9:16 Vertical) · Berpasangan dengan: ${videoName || 'Video'}`;
    }
    if (el.btnCoverModalOpenTab) el.btnCoverModalOpenTab.href = coverUrl;
    if (el.btnCoverModalDownload) {
      el.btnCoverModalDownload.href = coverUrl;
      el.btnCoverModalDownload.download = coverFile;
    }
    if (el.modalCoverPreview) el.modalCoverPreview.style.display = 'flex';
  }

  async function triggerRenderCoverForVideo(videoName, triggerEl) {
    if (!videoName) return;
    const origHtml = triggerEl ? triggerEl.innerHTML : '';
    if (triggerEl) {
      triggerEl.disabled = true;
      triggerEl.innerHTML = `<span>⏳</span> <span>Merender...</span>`;
    }

    try {
      showToast({
        type: 'info',
        title: 'Merender Cover...',
        message: `Sedang membuat cover thumbnail 1080×1920 untuk "${videoName}"...`,
        duration: 4000
      });

      const res = await fetch('/api/render-cover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoName })
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Gagal merender cover thumbnail');
      }

      await loadVideos();
      await loadPublicBrowser();

      openCoverPreviewModal({ coverFile: data.coverFileName, videoName });

      showToast({
        type: 'success',
        title: 'Cover Berhasil Dibuat!',
        message: `Thumbnail "${data.coverFileName}" siap digunakan & otomatis terunggah saat upload ke GDrive.`,
        duration: 6000
      });

      if (el.selectOutputVideo && el.selectOutputVideo.value === videoName) {
        playVideo(videoName);
      }
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Gagal Render Cover',
        message: err.message
      });
    } finally {
      if (triggerEl) {
        triggerEl.disabled = false;
        triggerEl.innerHTML = origHtml;
      }
    }
  }

  function closeCoverPreviewModal() {
    if (el.modalCoverPreview) el.modalCoverPreview.style.display = 'none';
  }

  [el.btnCloseCoverModal, el.btnCloseCoverModal2].forEach(b => {
    if (b) b.addEventListener('click', closeCoverPreviewModal);
  });

  if (el.btnCoverModalRerender) {
    el.btnCoverModalRerender.addEventListener('click', async () => {
      if (!currentActiveCover || !currentActiveCover.videoName) {
        // Fallback to active variant/product
        if (state.currentProduct) {
          await triggerRenderCoverForVideo(`${state.currentProduct.name} ${state.activeVariantKey || 'v1'}.mp4`, el.btnCoverModalRerender);
        }
        return;
      }
      await triggerRenderCoverForVideo(currentActiveCover.videoName, el.btnCoverModalRerender);
    });
  }

  if (el.modalCoverPreview) {
    el.modalCoverPreview.addEventListener('click', e => {
      if (e.target === el.modalCoverPreview) closeCoverPreviewModal();
    });
  }

  el.btnRefreshStill.addEventListener('click', requestStillFrame);

  async function requestStillFrame() {
    const isFrameMode = state.studioSubMode === 'frame' && Boolean(state.currentFrameProject);
    if (isFrameMode) {
      if (typeof syncFormToFrameVariant === 'function') syncFormToFrameVariant();
    } else {
      syncFormToVariant();
    }

    const frame = parseInt(el.selectPreviewSecond.value, 10) || 60;
    const sec = Math.round(frame / 60);
    const variantKey = isFrameMode ? (state.activeFrameVariantKey || 'v1') : (state.activeVariantKey || 'v1');
    const activePid = isFrameMode ? state.activeFrameProjectId : state.activeProductId;
    const activePdata = isFrameMode ? state.currentFrameProject : state.currentProduct;

    // Start timer & UI loading
    clearInterval(stillTimerInterval);
    stillStartTime = Date.now();
    if (el.stillTimerText) el.stillTimerText.textContent = '0.0s';
    stillTimerInterval = setInterval(() => {
      const elapsed = ((Date.now() - stillStartTime) / 1000).toFixed(1);
      if (el.stillTimerText) el.stillTimerText.textContent = `${elapsed}s`;
    }, 100);

    setStillLoadingUI(true, 'sync', 15, `Merender Detik ${sec} (${variantKey.toUpperCase()})...`);
    el.stillImagePreview.style.display = 'none';

    // Show floating toast notification
    if (activeStillToast) removeToast(activeStillToast);
    activeStillToast = showToast({
      type: 'info',
      title: 'Merender frame video',
      message: `Sedang memproses Detik ke-${sec} (Variasi ${variantKey.toUpperCase()})...`,
      duration: 3500
    });

    try {
      const res = await fetch('/api/preview-still', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: activePid,
          productData: activePdata,
          variantKey: variantKey,
          frame
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal merender frame');

      const elapsed = ((Date.now() - stillStartTime) / 1000).toFixed(1);
      clearInterval(stillTimerInterval);
      if (el.stillTimerText) el.stillTimerText.textContent = `${elapsed}s`;

      updateStillProgress('done', 100, `Frame berhasil dibuat (${elapsed}s)!`);

      if (el.stillModalStatusPill) {
        el.stillModalStatusPill.textContent = 'Selesai';
        el.stillModalStatusPill.className = 'pill emerald';
      }

      // Load image
      const imgSrc = data.previewUrl && data.previewUrl.startsWith('data:') ? data.previewUrl : `${data.previewUrl}?t=${Date.now()}`;
      el.stillImagePreview.src = imgSrc;
      el.stillImagePreview.onload = () => {
        el.stillLoadingText.style.display = 'none';
        el.stillImagePreview.style.display = 'block';
        if (el.btnDownloadStill) {
          el.btnDownloadStill.href = data.previewUrl;
          el.btnDownloadStill.download = `${state.activeProductId || 'produk'}-${variantKey}-frame-${frame}.png`;
          el.btnDownloadStill.style.display = 'inline-flex';
        }
        if (el.stillMetaInfo) {
          el.stillMetaInfo.textContent = `Varian: ${variantKey.toUpperCase()} · Frame: ${frame} (Detik ${sec}) · Waktu: ${elapsed}s · 1080×1920`;
        }
      };

      // Success floating toast notification
      if (activeStillToast) removeToast(activeStillToast);
      activeStillToast = showToast({
        type: 'success',
        title: 'Pratinjau frame siap',
        message: `Detik ke-${sec} (${variantKey.toUpperCase()}) selesai dalam ${elapsed}s.`,
        duration: 5000,
        actionLabel: 'Lihat Frame',
        onAction: () => {
          el.modalStillPreview.style.display = 'flex';
        }
      });

      appendLog(`[PREVIEW SELESAI] Still frame ${frame} untuk ${variantKey} berhasil dirender dalam ${elapsed}s`, true);
    } catch (err) {
      clearInterval(stillTimerInterval);

      if (el.stillModalStatusPill) {
        el.stillModalStatusPill.textContent = 'Gagal';
        el.stillModalStatusPill.className = 'pill rose';
      }
      if (el.stillLoadingText) el.stillLoadingText.style.display = 'none';
      if (el.stillEmptyPlaceholder) el.stillEmptyPlaceholder.style.display = 'block';

      if (el.stillFeedbackBanner) {
        el.stillFeedbackBanner.style.display = 'block';
        el.stillFeedbackBanner.className = 'feedback-banner error';
        el.stillFeedbackBanner.innerHTML = `<strong>Gagal merender frame:</strong> ${escapeHtml(err.message)}`;
      }

      if (activeStillToast) removeToast(activeStillToast);
      activeStillToast = showToast({
        type: 'error',
        title: 'Gagal merender frame',
        message: err.message,
        duration: 6000
      });

      appendLog(`[ERROR PREVIEW] ${err.message}`);
    } finally {
      setStillLoadingUI(false);
    }
  }

  // -------------------------------------------------------------
  // Google Drive Integration & Automatic Webhook Uploader (Solusi 2)
  // -------------------------------------------------------------
  let currentGDriveUrl = 'https://drive.google.com/drive/my-drive';
  let currentWebhookUrl = '';

  async function loadGDriveLink() {
    try {
      const res = await fetch('/api/gdrive-link');
      if (!res.ok) return;
      const data = await res.json();
      if (data.url) currentGDriveUrl = data.url;
      if (data.webhookUrl !== undefined) currentWebhookUrl = data.webhookUrl;
      if (el.inputGDriveUrl) el.inputGDriveUrl.value = currentGDriveUrl;
      if (el.inputGDriveWebhookUrl) el.inputGDriveWebhookUrl.value = currentWebhookUrl;
      if (el.pillGDriveStatus) {
        if (currentWebhookUrl) {
          el.pillGDriveStatus.textContent = 'Webhook Aktif';
          el.pillGDriveStatus.className = 'pill emerald';
        } else {
          el.pillGDriveStatus.textContent = 'Webhook Belum Diisi';
          el.pillGDriveStatus.className = 'pill rose';
        }
      }
    } catch (_) { }
  }

  async function saveGDriveLink() {
    if (!el.btnSaveGDriveLink) return;
    try {
      el.btnSaveGDriveLink.disabled = true;
      el.btnSaveGDriveLink.innerHTML = `${svgIcon('save')} Menyimpan...`;

      let inputUrl = el.inputGDriveUrl?.value.trim() || '';
      if (!inputUrl) inputUrl = 'https://drive.google.com/drive/my-drive';
      let inputWebhook = el.inputGDriveWebhookUrl?.value.trim() || '';

      const res = await fetch('/api/gdrive-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: inputUrl, webhookUrl: inputWebhook })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        currentGDriveUrl = data.url;
        currentWebhookUrl = data.webhookUrl;
        showToast({
          type: 'success',
          title: 'Pengaturan tersimpan',
          message: 'Konfigurasi Google Drive & Webhook berhasil disimpan!'
        });
        if (el.pillGDriveStatus) {
          el.pillGDriveStatus.textContent = currentWebhookUrl ? 'Webhook Aktif' : 'Webhook Belum Diisi';
          el.pillGDriveStatus.className = currentWebhookUrl ? 'pill emerald' : 'pill rose';
        }
        if (el.gdriveSaveFeedback) {
          el.gdriveSaveFeedback.className = 'feedback-banner success';
          el.gdriveSaveFeedback.style.display = 'block';
          el.gdriveSaveFeedback.textContent = 'Pengaturan Google Drive berhasil disimpan.';
          setTimeout(() => { if (el.gdriveSaveFeedback) el.gdriveSaveFeedback.style.display = 'none'; }, 3000);
        }
      }
    } catch (err) {
      showToast({ type: 'error', title: 'Gagal Menyimpan', message: err.message });
    } finally {
      el.btnSaveGDriveLink.disabled = false;
      el.btnSaveGDriveLink.innerHTML = `${svgIcon('save')} Simpan Pengaturan`;
    }
  }

  function openGDriveFolderInBrowser() {
    const url = currentGDriveUrl || 'https://drive.google.com/drive/my-drive';
    window.open(url, '_blank');
  }

  async function openVideoFileInExplorer(videoName) {
    if (!videoName) {
      showToast({ type: 'warning', title: 'Pilih Video', message: 'Silakan pilih video terlebih dahulu.' });
      return;
    }
    try {
      const res = await fetch('/api/open-file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoName })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast({
          type: 'info',
          title: 'File disorot di laptop',
          message: `File terpilih di Windows Explorer. Tarik (drag & drop) file ke browser Google Drive!`,
          duration: 5000
        });
      } else {
        throw new Error(data.error || 'Gagal membuka file di laptop');
      }
    } catch (err) {
      showToast({ type: 'error', title: 'Gagal Membuka File', message: err.message });
    }
  }

  // GDrive Upload Queue State & Worker
  let gdriveUploadQueue = [];
  let isUploadingToGDrive = false;
  let activeUploadToast = null;
  let activeUploadVideoName = null;
  let currentUploadPercent = 0;
  let currentUploadStep = 'idle';
  let currentUploadMessage = '';
  const gdriveUploadedMap = new Map();
  const supabaseSyncedMap = new Map();

  function updateAllQueueUI() {
    // 1. Update all table row buttons in Gallery
    document.querySelectorAll('.btn-upload-gdrive-row').forEach(btn => {
      const vName = btn.dataset.video;
      if (!vName) return;

      const isCurrent = (vName === activeUploadVideoName);
      const qIdx = gdriveUploadQueue.indexOf(vName);
      const isQueued = (qIdx !== -1);
      const baseVName = vName.split('/').pop() || vName;
      const isUploaded = gdriveUploadedMap.has(vName) || gdriveUploadedMap.has(baseVName);

      if (isCurrent) {
        btn.disabled = true;
        btn.innerHTML = `<span>⏳</span> <span>${currentUploadPercent}%</span>`;
        btn.style.color = '#38bdf8';
        btn.style.background = 'rgba(56, 189, 248, 0.12)';
        btn.style.borderColor = 'rgba(56, 189, 248, 0.35)';
        btn.title = `Sedang diunggah ke Google Drive (${currentUploadPercent}%)`;
      } else if (isQueued) {
        btn.disabled = true;
        btn.innerHTML = `${svgIcon('clock')} <span>Antrean #${qIdx + 1}</span>`;
        btn.style.color = '#fbbf24';
        btn.style.background = 'rgba(245, 158, 11, 0.12)';
        btn.style.borderColor = 'rgba(245, 158, 11, 0.35)';
        btn.title = `Dalam antrean upload ke Google Drive (urutan #${qIdx + 1})`;
      } else if (isUploaded) {
        btn.disabled = false;
        btn.innerHTML = `${svgIcon('check')} <span>Selesai</span>`;
        btn.style.color = '#34d399';
        btn.style.background = 'rgba(16, 185, 129, 0.12)';
        btn.style.borderColor = 'rgba(16, 185, 129, 0.3)';
        btn.title = 'Sudah terunggah di Google Drive (klik untuk unggah ulang)';
      } else {
        btn.disabled = false;
        btn.innerHTML = `${svgIcon('upload')} <span>Upload</span>`;
        btn.style.color = '';
        btn.style.background = '';
        btn.style.borderColor = '';
        btn.title = 'Unggah video ini langsung ke Google Drive';
      }
    });

    // 2. Update Studio player upload button
    if (el.btnUploadToGDrive) {
      const curSel = el.selectOutputVideo?.value;
      if (!curSel) {
        el.btnUploadToGDrive.disabled = false;
        el.btnUploadToGDrive.innerHTML = `${svgIcon('upload')} Upload ke Drive`;
        el.btnUploadToGDrive.style.color = '#34d399';
      } else if (curSel === activeUploadVideoName) {
        el.btnUploadToGDrive.disabled = true;
        el.btnUploadToGDrive.innerHTML = `<span>⏳</span> ${currentUploadPercent}%`;
        el.btnUploadToGDrive.style.color = '#38bdf8';
      } else if (gdriveUploadQueue.includes(curSel)) {
        const qIdx = gdriveUploadQueue.indexOf(curSel);
        el.btnUploadToGDrive.disabled = true;
        el.btnUploadToGDrive.innerHTML = `${svgIcon('clock')} Antrean #${qIdx + 1}`;
        el.btnUploadToGDrive.style.color = '#fbbf24';
      } else if (gdriveUploadedMap.has(curSel)) {
        el.btnUploadToGDrive.disabled = false;
        el.btnUploadToGDrive.innerHTML = `${svgIcon('check')} Selesai`;
        el.btnUploadToGDrive.style.color = '#34d399';
      } else {
        el.btnUploadToGDrive.disabled = false;
        el.btnUploadToGDrive.innerHTML = `${svgIcon('upload')} Upload ke Drive`;
        el.btnUploadToGDrive.style.color = '#34d399';
      }
    }

    // 2b. Update tombol "Ke Drive" pada Kartu Hasil Instan di mode Video Bingkai
    const frameDriveBtn = $('btnFrameResultDrive');
    if (frameDriveBtn) {
      const fVid = frameDriveBtn.dataset.video || '';
      if (fVid && fVid === activeUploadVideoName) {
        frameDriveBtn.disabled = true;
        frameDriveBtn.innerHTML = `<span>⏳</span> <span>${currentUploadPercent}%</span>`;
      } else if (fVid && gdriveUploadQueue.includes(fVid)) {
        const qIdx = gdriveUploadQueue.indexOf(fVid);
        frameDriveBtn.disabled = true;
        frameDriveBtn.innerHTML = `${svgIcon('clock')} <span>#${qIdx + 1}</span>`;
      } else if (fVid && gdriveUploadedMap.has(fVid)) {
        frameDriveBtn.disabled = false;
        frameDriveBtn.innerHTML = `${svgIcon('check')} <span>Terkirim</span>`;
      } else {
        frameDriveBtn.disabled = false;
        frameDriveBtn.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-cloud"></use></svg> <span>Ke Drive</span>`;
      }
    }

    // 3. Update Toolbar "Upload Semua ke Drive" Button
    if (el.btnUploadAllToGDrive) {
      const totalVids = (state.videos || []).length;
      const inQueueCount = gdriveUploadQueue.length + (activeUploadVideoName ? 1 : 0);
      if (totalVids > 0 && inQueueCount >= totalVids) {
        el.btnUploadAllToGDrive.innerHTML = `${svgIcon('check')} Semua Masuk Antrean`;
        el.btnUploadAllToGDrive.style.color = '#34d399';
      } else if (inQueueCount > 0) {
        el.btnUploadAllToGDrive.innerHTML = `${svgIcon('upload')} Tambah ke Antrean (${inQueueCount} aktif)`;
        el.btnUploadAllToGDrive.style.color = '#fbbf24';
      } else {
        el.btnUploadAllToGDrive.innerHTML = `${svgIcon('upload')} Upload Semua ke Drive`;
        el.btnUploadAllToGDrive.style.color = '#34d399';
      }
    }
  }

  function handleGDriveUploadProgressSSE(data) {
    const filename = data.filename || activeUploadVideoName || 'Video';
    const percent = typeof data.percent === 'number' ? data.percent : 0;
    const message = data.message || 'Mengunggah ke Google Drive...';
    const sizeText = (data.sentMB && data.totalMB)
      ? `${data.sentMB} MB / ${data.totalMB} MB`
      : `${percent}%`;

    currentUploadPercent = percent;
    currentUploadStep = data.step;
    currentUploadMessage = message;

    const qRemaining = gdriveUploadQueue.length;
    const queueStatusSuffix = qRemaining > 0 ? ` • Sisa Antrean: ${qRemaining} video` : '';

    // 1. Update Floating Toast Notification (Melayang di atas semua tab)
    if (activeUploadToast) {
      const pctEl = activeUploadToast.querySelector('.toast-progress-pct');
      const fillEl = activeUploadToast.querySelector('.toast-progress-fill');
      const statusEl = activeUploadToast.querySelector('.toast-progress-status');
      if (pctEl) pctEl.textContent = `${percent}%`;
      if (fillEl) fillEl.style.width = `${percent}%`;
      if (statusEl) {
        const baseMsg = (data.sentMB && data.totalMB)
          ? `${message} (${data.sentMB} / ${data.totalMB} MB)`
          : message;
        statusEl.textContent = `${baseMsg}${queueStatusSuffix}`;
      }
    }

    // 2. Helper to sync either progress box (Studio Tab or Gallery Tab)
    function syncProgressBox(box, titleEl, pctEl, fillEl, statusEl, sizeEl, pulseEl, actionsEl, viewBtnEl) {
      if (!box) return;
      box.style.display = 'block';

      if (data.step === 'init' || data.step === 'compress' || data.step === 'compress_done' ||
        data.step === 'packaging' || data.step === 'uploading' || data.step === 'processing' ||
        data.step === 'uploading_cover' || data.step === 'syncing_supabase') {
        if (actionsEl) actionsEl.style.display = 'none';
        if (pulseEl) {
          pulseEl.style.display = 'inline-block';
          pulseEl.style.background = '#34d399';
        }
        if (titleEl) titleEl.textContent = `Mengunggah: ${filename}`;
        if (pctEl) pctEl.textContent = `${percent}%`;
        if (fillEl) {
          fillEl.style.width = `${percent}%`;
          fillEl.style.background = 'linear-gradient(90deg, #10b981, #06b6d4)';
        }
        if (statusEl) statusEl.textContent = `${message}${queueStatusSuffix}`;
        if (sizeEl) sizeEl.textContent = sizeText;
      } else if (data.step === 'done') {
        if (pulseEl) pulseEl.style.background = '#10b981';
        if (pctEl) pctEl.textContent = '100%';
        if (fillEl) {
          fillEl.style.width = '100%';
          fillEl.style.background = '#10b981';
        }
        if (qRemaining > 0) {
          if (titleEl) titleEl.textContent = `Selesai: ${filename}`;
          if (statusEl) statusEl.textContent = `Tersimpan! Mempersiapkan antrean berikutnya (${qRemaining} lagi)...`;
          if (sizeEl) sizeEl.textContent = 'Lanjut Antrean';
        } else {
          if (titleEl) titleEl.textContent = `Semua Upload Selesai`;
          const dbSuffix = data.supabaseSynced
            ? ` dan database Supabase${data.catalogCode ? ` (${data.catalogCode})` : ''}`
            : '';
          if (statusEl) statusEl.textContent = `Video '${filename}' berhasil tersimpan di Google Drive${dbSuffix}.`;
          if (sizeEl) sizeEl.textContent = data.catalogCode ? `DB · ${data.catalogCode}` : '100% Selesai';
          if (actionsEl) actionsEl.style.display = 'flex';
          if (viewBtnEl && data.url) viewBtnEl.href = data.url;
        }
      } else if (data.step === 'error') {
        if (pulseEl) pulseEl.style.background = '#f43f5e';
        if (fillEl) fillEl.style.background = '#f43f5e';
        if (statusEl) statusEl.textContent = `Gagal: ${message}${queueStatusSuffix}`;
        if (actionsEl) actionsEl.style.display = 'flex';
      }
    }

    // Sync Studio Box (Tab 1)
    syncProgressBox(
      el.gdriveUploadProgressBox,
      el.gdriveUploadTitle,
      el.gdriveUploadPercent,
      el.gdriveUploadBarFill,
      el.gdriveUploadStatusText,
      el.gdriveUploadSizeText,
      el.uploadPulseDot,
      el.gdriveUploadSuccessActions,
      el.btnGdriveViewUploaded
    );

    // Sync Gallery Box (Tab 3)
    syncProgressBox(
      el.gdriveGalleryUploadProgressBox,
      el.gdriveGalleryUploadTitle,
      el.gdriveGalleryUploadPercent,
      el.gdriveGalleryUploadBarFill,
      el.gdriveGalleryUploadStatusText,
      el.gdriveGalleryUploadSizeText,
      el.uploadGalleryPulseDot,
      el.gdriveGalleryUploadSuccessActions,
      el.btnGdriveGalleryViewUploaded
    );

    if (data.step === 'done') {
      gdriveUploadedMap.set(filename, data.url || true);
      if (data.supabaseSynced) {
        supabaseSyncedMap.set(filename, {
          synced: true,
          catalogCode: data.catalogCode || ''
        });
      }
      if (activeUploadToast && qRemaining === 0) {
        removeToast(activeUploadToast);
        activeUploadToast = null;
      }
      const dbLabel = data.supabaseSynced
        ? ` serta tercatat di database Supabase${data.catalogCode ? ` (${data.catalogCode})` : ''}`
        : '';
      const successTitle = data.supabaseSynced
        ? 'Tersimpan di Drive & Supabase'
        : (data.coverUploaded ? 'Upload Video & Cover Berhasil' : 'Upload berhasil');
      const successMsg = data.coverUploaded
        ? `Video dan Cover '${filename}' tersimpan di Google Drive${dbLabel}.`
        : `Video '${filename}' tersimpan di Google Drive${dbLabel}.`;
      showToast({
        type: 'success',
        title: successTitle,
        message: successMsg,
        duration: 8000,
        actionLabel: 'Buka video',
        onAction: () => {
          if (data.url) window.open(data.url, '_blank');
        }
      });
      if (typeof loadPublicBrowser === 'function') {
        loadPublicBrowser().catch(() => { });
      }
    } else if (data.step === 'error') {
      if (activeUploadToast && qRemaining === 0) {
        removeToast(activeUploadToast);
        activeUploadToast = null;
      }
      showToast({
        type: 'error',
        title: 'Gagal upload ke Drive',
        message: message,
        duration: 8000
      });
    }

    updateAllQueueUI();
  }

  function enqueueVideoForGDrive(videoName) {
    if (!videoName) {
      showToast({ type: 'warning', title: 'Pilih Video', message: 'Silakan pilih video yang ingin diunggah terlebih dahulu.' });
      return;
    }

    // Jika sedang aktif diunggah
    if (activeUploadVideoName === videoName) {
      showToast({ type: 'warning', title: 'Sedang Berjalan', message: `"${videoName}" saat ini sedang dalam proses unggah.` });
      return;
    }

    // Jika sudah ada di antrean
    if (gdriveUploadQueue.includes(videoName)) {
      const qPos = gdriveUploadQueue.indexOf(videoName) + 1;
      showToast({ type: 'info', title: 'Sudah di Antrean', message: `"${videoName}" sudah ada di dalam antrean (urutan #${qPos}).` });
      return;
    }

    gdriveUploadQueue.push(videoName);
    updateAllQueueUI();

    if (isUploadingToGDrive) {
      const qPos = gdriveUploadQueue.length;
      showToast({
        type: 'info',
        title: 'Masuk Antrean Upload',
        message: `"${videoName}" ditambahkan ke antrean (urutan #${qPos}).`,
        duration: 3500
      });
      if (activeUploadToast) {
        const statusEl = activeUploadToast.querySelector('.toast-progress-status');
        if (statusEl) {
          statusEl.textContent = `${currentUploadMessage} • Sisa Antrean: ${gdriveUploadQueue.length} video`;
        }
      }
    } else {
      processNextInGDriveQueue();
    }
  }

  async function processNextInGDriveQueue() {
    if (isUploadingToGDrive) return;
    if (gdriveUploadQueue.length === 0) {
      activeUploadVideoName = null;
      isUploadingToGDrive = false;
      updateAllQueueUI();
      return;
    }

    const nextVideo = gdriveUploadQueue.shift();
    activeUploadVideoName = nextVideo;
    isUploadingToGDrive = true;
    currentUploadPercent = 5;
    currentUploadStep = 'init';
    currentUploadMessage = 'Menyiapkan berkas video...';

    updateAllQueueUI();

    // Show floating toast
    if (activeUploadToast) {
      removeToast(activeUploadToast);
      activeUploadToast = null;
    }
    const qCount = gdriveUploadQueue.length;
    activeUploadToast = showToast({
      type: 'upload',
      title: 'Mengunggah ke Google Drive...',
      message: qCount > 0 ? `${nextVideo} (Sisa antrean: ${qCount})` : nextVideo,
      duration: 0,
      showProgress: true
    });

    handleGDriveUploadProgressSSE({
      filename: nextVideo,
      step: 'init',
      percent: 5,
      message: 'Menyiapkan berkas video...'
    });

    try {
      const res = await fetch('/api/gdrive-upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoName: nextVideo
        })
      });
      const data = await res.json();

      if (res.ok && data.success) {
        gdriveUploadedMap.set(nextVideo, data.url || true);
        if (data.supabaseSynced) {
          supabaseSyncedMap.set(nextVideo, {
            synced: true,
            catalogCode: data.catalogCode || ''
          });
        }
        if (currentUploadStep !== 'done') {
          handleGDriveUploadProgressSSE({
            filename: nextVideo,
            step: 'done',
            percent: 100,
            url: data.url,
            coverUploaded: data.coverUploaded,
            supabaseSynced: data.supabaseSynced,
            catalogCode: data.catalogCode
          });
        }
      } else {
        throw new Error(data.error || 'Gagal mengunggah ke Google Drive');
      }
    } catch (err) {
      handleGDriveUploadProgressSSE({
        filename: nextVideo,
        step: 'error',
        percent: 0,
        message: err.message
      });
    } finally {
      isUploadingToGDrive = false;
      updateAllQueueUI();

      if (gdriveUploadQueue.length > 0) {
        setTimeout(() => {
          processNextInGDriveQueue();
        }, 600);
      } else {
        activeUploadVideoName = null;
        updateAllQueueUI();
      }
    }
  }

  function enqueueAllVideosForGDrive() {
    const videos = state.videos || [];
    if (videos.length === 0) {
      showToast({ type: 'warning', title: 'Belum Ada Video', message: 'Tidak ada video di folder out/ yang dapat diunggah.' });
      return;
    }

    let enqueuedCount = 0;
    videos.forEach(v => {
      const vName = v.name;
      if (vName !== activeUploadVideoName && !gdriveUploadQueue.includes(vName)) {
        gdriveUploadQueue.push(vName);
        enqueuedCount++;
      }
    });

    if (enqueuedCount === 0) {
      showToast({ type: 'info', title: 'Semua Sudah di Antrean', message: 'Semua video sudah ada di dalam antrean atau sedang diunggah.' });
      return;
    }

    showToast({
      type: 'success',
      title: 'Semua Video Masuk Antrean',
      message: `${enqueuedCount} video berhasil dimasukkan ke antrean upload Google Drive!`,
      duration: 5000
    });

    updateAllQueueUI();

    if (!isUploadingToGDrive) {
      processNextInGDriveQueue();
    }
  }

  // Dismiss button for Studio GDrive upload progress box
  if (el.btnGdriveDismissProgress) {
    el.btnGdriveDismissProgress.addEventListener('click', () => {
      if (el.gdriveUploadProgressBox) el.gdriveUploadProgressBox.style.display = 'none';
    });
  }

  // Dismiss button for Gallery GDrive upload progress box
  if (el.btnGdriveGalleryDismissProgress) {
    el.btnGdriveGalleryDismissProgress.addEventListener('click', () => {
      if (el.gdriveGalleryUploadProgressBox) el.gdriveGalleryUploadProgressBox.style.display = 'none';
    });
  }

  // Header GDrive Button
  if (el.btnOpenGDriveModal) {
    el.btnOpenGDriveModal.addEventListener('click', () => {
      if (el.modalGDriveConfig) el.modalGDriveConfig.style.display = 'flex';
      loadGDriveLink();
    });
  }
  if (el.btnCloseGDriveModal) {
    el.btnCloseGDriveModal.addEventListener('click', () => {
      if (el.modalGDriveConfig) el.modalGDriveConfig.style.display = 'none';
    });
  }
  if (el.btnCloseGDriveModal2) {
    el.btnCloseGDriveModal2.addEventListener('click', () => {
      if (el.modalGDriveConfig) el.modalGDriveConfig.style.display = 'none';
    });
  }
  if (el.btnTestGDriveLink) {
    el.btnTestGDriveLink.addEventListener('click', () => {
      const url = el.inputGDriveUrl?.value.trim() || currentGDriveUrl || 'https://drive.google.com/drive/my-drive';
      window.open(url, '_blank');
    });
  }
  if (el.btnSaveGDriveLink) {
    el.btnSaveGDriveLink.addEventListener('click', saveGDriveLink);
  }

  // Player Buttons (Upload ke Drive)
  if (el.btnUploadToGDrive) {
    el.btnUploadToGDrive.addEventListener('click', () => {
      const vid = el.selectOutputVideo?.value;
      enqueueVideoForGDrive(vid);
    });
  }

  // Toolbar Button: Upload Semua ke Drive
  if (el.btnUploadAllToGDrive) {
    el.btnUploadAllToGDrive.addEventListener('click', () => {
      enqueueAllVideosForGDrive();
    });
  }

  let isSyncingSupabase = false;
  async function syncGDriveVideosToSupabase(videoName = '') {
    if (isSyncingSupabase) return;
    isSyncingSupabase = true;
    const prevBtnHtml = el.btnSyncGDriveToSupabase ? el.btnSyncGDriveToSupabase.innerHTML : '';
    if (el.btnSyncGDriveToSupabase) {
      el.btnSyncGDriveToSupabase.disabled = true;
      el.btnSyncGDriveToSupabase.innerHTML = `${svgIcon('refresh')} Menyinkronkan...`;
    }

    try {
      const res = await fetch('/api/supabase-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(videoName ? { videoName, forceAll: true } : { forceAll: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) {
        throw new Error(data.error || `Gagal menyinkronkan ke Supabase (HTTP ${res.status})`);
      }

      if (data.history && typeof data.history === 'object') {
        Object.entries(data.history).forEach(([fname, info]) => {
          if (info?.url) gdriveUploadedMap.set(fname, info.url);
          if (info?.supabaseSynced) {
            supabaseSyncedMap.set(fname, {
              synced: true,
              catalogCode: info.catalogCode || '',
            });
          }
        });
      }

      updateAllQueueUI();
      if (typeof loadPublicBrowser === 'function') {
        await loadPublicBrowser();
      }

      if (data.totalProcessed === 0) {
        showToast({
          type: 'info',
          title: 'Belum Ada Video di Drive',
          message: 'Unggah video hasil render ke Google Drive terlebih dahulu agar dapat disinkronkan ke Supabase.',
        });
      } else {
        showToast({
          type: 'success',
          title: 'Sinkronisasi Supabase Selesai',
          message: `${data.insertedCount} video baru ditambahkan dan ${data.updatedCount} video diperbarui di database affiliate-list-video.`,
          duration: 6500,
        });
      }
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Sinkronisasi Supabase Gagal',
        message: err.message,
        duration: 7500,
      });
    } finally {
      isSyncingSupabase = false;
      if (el.btnSyncGDriveToSupabase) {
        el.btnSyncGDriveToSupabase.disabled = false;
        el.btnSyncGDriveToSupabase.innerHTML = prevBtnHtml;
      }
    }
  }

  if (el.btnSyncGDriveToSupabase) {
    el.btnSyncGDriveToSupabase.addEventListener('click', () => {
      syncGDriveVideosToSupabase('');
    });
  }

  // Action Delegation for Gallery Video Rows
  document.addEventListener('click', e => {
    const btnUpload = e.target.closest('.btn-upload-gdrive-row');
    if (btnUpload && btnUpload.dataset.video) {
      enqueueVideoForGDrive(btnUpload.dataset.video);
      return;
    }
    const btnSyncRow = e.target.closest('.btn-sync-supabase-row');
    if (btnSyncRow && btnSyncRow.dataset.video) {
      syncGDriveVideosToSupabase(btnSyncRow.dataset.video);
      return;
    }
  });

  // -------------------------------------------------------------
  // Direct Media Upload (public/ folder)
  // -------------------------------------------------------------
  el.fileDropzone.addEventListener('click', () => el.fileUploadInput.click());

  el.fileDropzone.addEventListener('dragover', e => {
    e.preventDefault();
    el.fileDropzone.classList.add('dragover');
  });

  el.fileDropzone.addEventListener('dragleave', () => {
    el.fileDropzone.classList.remove('dragover');
  });

  el.fileDropzone.addEventListener('drop', e => {
    e.preventDefault();
    el.fileDropzone.classList.remove('dragover');
    if (e.dataTransfer.files.length > 0) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  });

  el.fileUploadInput.addEventListener('change', () => {
    if (el.fileUploadInput.files.length > 0) {
      handleFileUpload(el.fileUploadInput.files[0]);
    }
  });

  async function handleFileUpload(file) {
    if (!file) return;
    el.uploadStatusBox.style.display = 'block';
    el.uploadStatusBox.className = 'feedback-banner warn';
    el.uploadStatusBox.textContent = `Mengunggah ${file.name} (${formatBytes(file.size)})...`;

    try {
      const uploadToProduct = el.chkUploadToProductFolder ? el.chkUploadToProductFolder.checked : true;
      const pidParam = (uploadToProduct && state.activeProductId) ? `&productId=${encodeURIComponent(state.activeProductId)}` : '';
      const data = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', `/api/upload?filename=${encodeURIComponent(file.name)}${pidParam}`);
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable && el.uploadStatusBox) {
            const pct = Math.min(99, Math.round((ev.loaded / ev.total) * 100));
            el.uploadStatusBox.textContent = `Mengunggah ${file.name} (${pct}% • ${formatBytes(ev.loaded)} / ${formatBytes(ev.total)})...`;
          }
        };
        xhr.onload = () => {
          let parsed = {};
          try { parsed = JSON.parse(xhr.responseText || '{}'); } catch (_) { }
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(parsed);
          } else {
            reject(new Error(parsed.error || `Gagal mengunggah (${xhr.status})`));
          }
        };
        xhr.onerror = () => reject(new Error('Koneksi terputus saat mengunggah file'));
        xhr.send(file);
      });

      el.uploadStatusBox.className = 'feedback-banner success';
      el.uploadStatusBox.innerHTML = `Berhasil mengunggah <strong>public/${escapeHtml(data.filename)}</strong> (${data.sizeMB} MB).`;
      appendLog(`[UPLOAD SELESAI] File public/${data.filename} siap digunakan!`, true);

      await loadAssets();
      if (typeof loadPublicBrowser === 'function') {
        await loadPublicBrowser();
      }

      // If image file, auto-select as cover image
      if (/\.(jpe?g|png|webp)$/i.test(file.name) && el.selectCoverImage) {
        el.selectCoverImage.value = data.filename;
        syncFormToVariant();
        triggerAutoSave();
      }

      // If video file, auto-select as product video
      if (/\.(mp4|mov|mkv|webm)$/i.test(file.name)) {
        el.selectProductVideo.value = data.filename;
        if (state.currentProduct) {
          state.currentProduct.videoSource = data.filename;
          ['v1', 'v2'].forEach(vk => {
            const v = state.currentProduct.variants?.[vk];
            if (v && v.clips) {
              v.clips.forEach(c => { c.src = data.filename; });
            }
          });
        }
        syncFormToVariant();
        if (state.activeProductId && state.currentProduct) {
          fetch(`/api/products/${encodeURIComponent(state.activeProductId)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(state.currentProduct)
          }).catch(console.error);
        }
      }

      // If audio file, auto-select for active variant and offer auto-transcribe
      if (/\.(mp3|wav|m4a|aac)$/i.test(file.name)) {
        el.selectVoiceOver.value = data.filename;
        const v = state.currentProduct?.variants?.[state.activeVariantKey];
        if (v) {
          v.voiceOver = data.filename;
          checkDurationMatch(v);
        }
        updateVoiceOverStatusPill(data.filename);
        syncFormToVariant();

        // Auto-save product so change is immediately persisted
        if (state.activeProductId && state.currentProduct) {
          fetch(`/api/products/${encodeURIComponent(state.activeProductId)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(state.currentProduct)
          }).catch(console.error);
        }

        const okTranscribe = await showConfirmDialog({
          title: 'Transkrip Otomatis Whisper AI',
          message: `File audio <strong>${escapeHtml(file.name)}</strong> berhasil diunggah dan otomatis dipilih untuk ${state.activeVariantKey.toUpperCase()}.`,
          subtext: 'Apakah Anda ingin langsung menjalankan transkripsi kata otomatis via Whisper AI sekarang?',
          confirmText: 'Transkrip Sekarang',
          cancelText: 'Nanti Saja',
          isDanger: false
        });
        if (okTranscribe) {
          triggerTranscribe(data.filename || file.name);
        }
      }
    } catch (err) {
      el.uploadStatusBox.className = 'feedback-banner error';
      el.uploadStatusBox.textContent = 'Gagal unggah: ' + err.message;
    }
  }

  // -------------------------------------------------------------
  // Supercharged Whisper Subtitle Editor (Merge, Split, Delete)
  // -------------------------------------------------------------
  async function triggerTranscribe(filename) {
    appendLog(`[WHISPER] Menjalankan transkripsi otomatis untuk public/${filename}...`);
    try {
      const res = await fetch('/api/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memulai transkripsi');
      showToast({ type: 'info', title: 'Transkripsi Dimulai', message: `Whisper AI sedang memproses ${filename}... Pantau di monitor log.` });
    } catch (err) {
      showToast({ type: 'error', title: 'Gagal Transkripsi', message: err.message });
    }
  }

  el.btnTranscribeCurrentVO.addEventListener('click', () => {
    const vo = el.selectVoiceOver.value;
    if (!vo) {
      showToast({ type: 'warn', title: 'Pilih Audio', message: 'Pilih file voice over terlebih dahulu pada dropdown di atas.' });
      return;
    }
    triggerTranscribe(vo);
  });

  async function loadTranscript(filename) {
    if (!filename) return;
    state.activeTranscriptFile = filename;
    el.wordsTableBody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding: 25px;">Memuat kata subtitle...</td></tr>';

    // Link audio player to exact matching audio if available
    const baseAudioName = filename.replace(/\.[^/.]+$/, '');
    const matchingAudio = (state.assets.voiceOvers || []).find(
      vo => vo.name.replace(/\.[^/.]+$/, '') === baseAudioName
    );
    if (matchingAudio) {
      el.subtitleAudioPlayer.src = `/public/${encodePublicPath(matchingAudio.name)}`;
    } else {
      el.subtitleAudioPlayer.pause();
      el.subtitleAudioPlayer.removeAttribute('src');
      el.subtitleAudioPlayer.load();
    }

    try {
      const res = await fetch(`/api/transcript?file=${encodeURIComponent(filename)}`);
      if (!res.ok) throw new Error('Gagal memuat subtitle');
      const words = await res.json();
      state.activeTranscriptWords = words;
      renderWordsTable();
    } catch (err) {
      el.wordsTableBody.innerHTML = `<tr><td colspan="6" style="text-align:center; color: var(--accent-rose);">Error: ${escapeHtml(err.message)}</td></tr>`;
    }
  }

  function renderWordsTable() {
    const words = state.activeTranscriptWords;
    el.wordsTableBody.innerHTML = '';

    if (!Array.isArray(words) || words.length === 0) {
      el.wordsTableBody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding: 20px;">Tidak ada kata dalam subtitle ini.</td></tr>';
      return;
    }

    words.forEach((w, idx) => {
      const startSec = (w.startMs / 1000).toFixed(2);
      const endSec = (w.endMs / 1000).toFixed(2);
      const durMs = Math.round(w.endMs - w.startMs);
      const tr = document.createElement('tr');
      tr.id = `wordRow_${idx}`;

      const isLast = idx === words.length - 1;

      tr.innerHTML = `
        <td class="num" style="text-align: center; color: var(--text-faint);">${idx + 1}</td>
        <td class="num">
          <button class="btn small icon-only btn-seek-start" data-time="${startSec}" title="Putar dari Mulai" style="width: auto; padding: 0 6px; font-family: var(--font-mono);">
            ▶ ${startSec}s
          </button>
        </td>
        <td class="num">
          <button class="btn small icon-only btn-seek-end" data-time="${endSec}" title="Putar ke Selesai" style="width: auto; padding: 0 6px; font-family: var(--font-mono);">
            ${endSec}s
          </button>
        </td>
        <td class="num" style="color: var(--text-muted); font-size: 11px;">${durMs}ms</td>
        <td>
          <input type="text" class="word-edit-input" data-index="${idx}" value="${escapeHtml(String(w.text || '').trim())}">
        </td>
        <td>
          <div class="btn-action-cell">
            <button class="btn small btn-merge-word" data-index="${idx}" ${isLast ? 'disabled' : ''} title="Satukan dengan baris bawah">
              Gabung ke bawah
            </button>
            <button class="btn small btn-split-word" data-index="${idx}" title="Pisahkan menjadi 2 kata">
              Pisah
            </button>
            <button class="btn small danger btn-delete-word" data-index="${idx}" title="Hapus kata ini" aria-label="Hapus kata">
              ${svgIcon('x')}
            </button>
          </div>
        </td>
      `;
      el.wordsTableBody.appendChild(tr);
    });
  }

  el.selectTranscriptFile.addEventListener('change', () => {
    loadTranscript(el.selectTranscriptFile.value);
  });

  // Inline Word Edit (selalu jaga spasi depan sesuai standar token @remotion/captions)
  el.wordsTableBody.addEventListener('input', e => {
    const inp = e.target.closest('.word-edit-input');
    if (!inp) return;
    const idx = parseInt(inp.dataset.index, 10);
    if (state.activeTranscriptWords[idx]) {
      const clean = inp.value.trim();
      state.activeTranscriptWords[idx].text = clean ? ' ' + clean : '';
    }
  });

  // Table Action Buttons: Merge, Split, Delete, Audio Seek
  el.wordsTableBody.addEventListener('click', async e => {
    // 1. Audio Seek / Play
    const btnSeek = e.target.closest('.btn-seek-start, .btn-seek-end');
    if (btnSeek && btnSeek.dataset.time) {
      const sec = parseFloat(btnSeek.dataset.time);
      if (!isNaN(sec) && el.subtitleAudioPlayer.src) {
        el.subtitleAudioPlayer.currentTime = sec;
        el.subtitleAudioPlayer.play().catch(() => { });
      }
      return;
    }

    // 2. Word Merge (Join with Next Row)
    const btnMerge = e.target.closest('.btn-merge-word');
    if (btnMerge) {
      const idx = parseInt(btnMerge.dataset.index, 10);
      if (isNaN(idx) || !state.activeTranscriptFile) return;

      btnMerge.disabled = true;
      btnMerge.textContent = 'Menggabung...';

      try {
        const res = await fetch('/api/transcript/merge', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            filename: state.activeTranscriptFile,
            index: idx,
            words: state.activeTranscriptWords
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal menggabungkan kata');

        state.activeTranscriptWords = data.words;
        renderWordsTable();
        appendLog(`[SUBTITLE] Kata baris #${idx + 1} berhasil digabungkan dengan baris bawah di ${state.activeTranscriptFile}`, true);
      } catch (err) {
        showToast({ type: 'error', title: 'Gagal Gabung Kata', message: err.message });
        renderWordsTable();
      }
      return;
    }

    // 3. Word Split
    const btnSplit = e.target.closest('.btn-split-word');
    if (btnSplit) {
      const idx = parseInt(btnSplit.dataset.index, 10);
      if (isNaN(idx) || !state.activeTranscriptFile) return;

      const currentWord = state.activeTranscriptWords[idx]?.text || '';
      const parts = currentWord.trim().split(/\s+/);
      let p1 = parts[0] || '';
      let p2 = parts.slice(1).join(' ') || '';

      const userInput = await showPromptDialog({
        title: 'Pisahkan Kata Subtitle',
        message: `Pisahkan kata "${currentWord}" menjadi 2 bagian (dipisahkan spasi):`,
        defaultValue: `${p1} ${p2}`.trim(),
        placeholder: 'kata_pertama kata_kedua',
        confirmText: 'Pisahkan',
        cancelText: 'Batal'
      });
      if (!userInput) return;

      const userParts = userInput.trim().split(/\s+/);
      p1 = userParts[0] || '';
      p2 = userParts.slice(1).join(' ') || '';

      try {
        const res = await fetch('/api/transcript/split', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            filename: state.activeTranscriptFile,
            index: idx,
            part1: p1,
            part2: p2,
            words: state.activeTranscriptWords
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal memisahkan kata');

        state.activeTranscriptWords = data.words;
        renderWordsTable();
        appendLog(`[SUBTITLE] Kata baris #${idx + 1} berhasil dipisahkan menjadi "${p1}" dan "${p2}"`, true);
      } catch (err) {
        showToast({ type: 'error', title: 'Gagal Pisah Kata', message: err.message });
      }
      return;
    }

    // 4. Word Delete
    const btnDel = e.target.closest('.btn-delete-word');
    if (btnDel) {
      const idx = parseInt(btnDel.dataset.index, 10);
      if (isNaN(idx) || !state.activeTranscriptFile) return;

      const currentWord = state.activeTranscriptWords[idx]?.text || '';
      const ok = await showConfirmDialog({
        title: 'Hapus Kata Subtitle?',
        message: `Hapus kata #${idx + 1}: <strong>"${escapeHtml(currentWord)}"</strong>?`,
        subtext: 'Kata ini akan dihapus dari file transkrip JSON.',
        confirmText: 'Hapus Kata',
        isDanger: true
      });
      if (!ok) return;

      try {
        const res = await fetch('/api/transcript/delete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            filename: state.activeTranscriptFile,
            index: idx,
            words: state.activeTranscriptWords
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal menghapus kata');

        state.activeTranscriptWords = data.words;
        renderWordsTable();
        appendLog(`[SUBTITLE] Kata baris #${idx + 1} berhasil dihapus dari ${state.activeTranscriptFile}`, true);
      } catch (err) {
        showToast({ type: 'error', title: 'Gagal Hapus Kata', message: err.message });
      }
      return;
    }
  });

  // Save All Modified Words
  el.btnSaveSubtitles.addEventListener('click', async () => {
    if (!state.activeTranscriptFile || !state.activeTranscriptWords) return;
    try {
      el.btnSaveSubtitles.disabled = true;
      el.btnSaveSubtitles.innerHTML = `${svgIcon('save')} Menyimpan...`;
      const res = await fetch('/api/transcript', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: state.activeTranscriptFile,
          words: state.activeTranscriptWords
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan');
      appendLog(`[SUBTITLE] Berhasil menyimpan ${data.count} kata ke ${state.activeTranscriptFile}`, true);
      showToast({ type: 'success', title: 'Subtitle Tersimpan', message: 'Perubahan kata subtitle berhasil disimpan!' });
    } catch (err) {
      showToast({ type: 'error', title: 'Gagal Menyimpan', message: err.message });
    } finally {
      el.btnSaveSubtitles.disabled = false;
      el.btnSaveSubtitles.innerHTML = `${svgIcon('save')} Simpan perubahan`;
    }
  });

  // Kosongkan Naskah Acuan
  if (el.btnClearReferenceScript) {
    el.btnClearReferenceScript.addEventListener('click', () => {
      if (el.inputReferenceScript) {
        el.inputReferenceScript.value = '';
        syncFormToVariant();
        triggerAutoSave();
        el.inputReferenceScript.focus();
        showToast({ type: 'info', title: 'Naskah Dikosongkan', message: 'Kolom naskah narasi acuan telah dibersihkan.' });
      }
    });
  }

  // Auto-Correct Subtitles via Reference Script (Ground-Truth Gemini)
  el.btnAutoCorrectSubtitles.addEventListener('click', async () => {
    if (!state.activeTranscriptFile) {
      showToast({ type: 'warn', title: 'Pilih Transkrip', message: 'Pilih file transkrip JSON terlebih dahulu di atas.' });
      return;
    }

    const script = el.inputReferenceScript.value.trim();
    if (!script) {
      showToast({ type: 'warn', title: 'Naskah Acuan Kosong', message: 'Tempelkan naskah voice over asli dari Gemini ke kotak naskah acuan terlebih dahulu.' });
      return;
    }

    try {
      el.btnAutoCorrectSubtitles.disabled = true;
      el.btnAutoCorrectSubtitles.innerHTML = `${svgIcon('wand')} Mengoreksi...`;
      el.autoCorrectFeedback.style.display = 'none';

      const res = await fetch('/api/transcript/auto-correct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: state.activeTranscriptFile,
          referenceScript: script
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengoreksi subtitle');

      state.activeTranscriptWords = data.words;
      renderWordsTable();

      const st = data.stats || {};
      el.autoCorrectFeedback.style.display = 'block';
      el.autoCorrectFeedback.innerHTML = `<strong>Auto-correct berhasil:</strong> ${st.correctedCount || 0} kata dikoreksi (${st.mergedCount || 0} kata digabung, ${st.splitCount || 0} dipisah) dengan timing suara tetap presisi!`;

      appendLog(`[AUTO-CORRECT] Berhasil menyelaraskan ${data.words.length} kata pada ${state.activeTranscriptFile} berdasarkan naskah narasi Gemini`, true);
    } catch (err) {
      showToast({ type: 'error', title: 'Gagal Koreksi Otomatis', message: err.message });
    } finally {
      el.btnAutoCorrectSubtitles.disabled = false;
      el.btnAutoCorrectSubtitles.innerHTML = `${svgIcon('wand')} Auto-correct dari naskah`;
    }
  });

  // -------------------------------------------------------------
  // Render Execution & Realtime SSE Stream (With Confirmation Modal)
  // -------------------------------------------------------------
  function syncRenderModalTargetDisplay(target) {
    const isFrameMode = state.studioSubMode === 'frame' && Boolean(state.currentFrameProject);
    const activeObj = isFrameMode ? state.currentFrameProject : state.currentProduct;
    if (!el.renderModalOutputName || !activeObj) return;
    const rawOutInput = isFrameMode
      ? ($('inputFrameOutputName')?.value.trim() || '')
      : (el.inputCustomOutputName?.value.trim() || '');
    const rawName = (rawOutInput || activeObj.name || 'video').replace(/[/\\?%*:|"<>]/g, '-').trim();
    const effectiveTarget = target || document.querySelector('input[name="renderTargetOption"]:checked')?.value || 'all';

    if (effectiveTarget === 'v1') {
      el.renderModalOutputName.textContent = `out/${rawName} v1.mp4`;
    } else if (effectiveTarget === 'v2') {
      el.renderModalOutputName.textContent = `out/${rawName} v2.mp4`;
    } else {
      el.renderModalOutputName.textContent = `out/${rawName} v1.mp4 & v2.mp4`;
    }
    el.renderModalOutputName.title = el.renderModalOutputName.textContent;
  }

  function updateRenderScopeCards(selectedVal) {
    document.querySelectorAll('.render-scope-card').forEach(card => {
      const radio = card.querySelector('input[type="radio"]');
      const isMatch = radio && radio.value === selectedVal;
      card.classList.toggle('active', isMatch);
      if (isMatch && radio) radio.checked = true;
    });
    syncRenderModalTargetDisplay(selectedVal);
  }

  // Handle clicking radio cards inside Render Modal
  document.addEventListener('click', e => {
    const card = e.target.closest('.render-scope-card');
    if (card) {
      const radio = card.querySelector('input[type="radio"]');
      if (radio) {
        radio.checked = true;
        updateRenderScopeCards(radio.value);
      }
    }
  });

  // Open Render Confirmation Modal
  el.btnStartRender.addEventListener('click', () => {
    if (state.isRendering) {
      if (el.consoleBox) {
        el.consoleBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    if (state.studioSubMode === 'frame') {
      $('btnFrameStartRender')?.click();
      return;
    }

    syncFormToVariant();
    if (!state.currentProduct) {
      showToast({ type: 'warn', title: 'Pilih Produk', message: 'Silakan pilih atau simpan produk terlebih dahulu.' });
      return;
    }

    // Safety guard: Jika nilai inputCustomOutputName terdeteksi milik produk lain di state.products, reset ke produk aktif
    const currentName = state.currentProduct.name || '';
    const currentOut = el.inputCustomOutputName?.value.trim() || '';
    if (currentOut && currentOut !== currentName && Array.isArray(state.products)) {
      const matchOther = state.products.find(p => p.id !== state.activeProductId && (p.name.trim().toLowerCase() === currentOut.toLowerCase() || p.id === currentOut));
      if (matchOther && state.currentProduct.customOutputName !== currentOut) {
        console.warn(`[SAFETY] Menolak stale customOutputName "${currentOut}" (milik ${matchOther.name}). Mengembalikan ke "${currentName}".`);
        el.inputCustomOutputName.value = currentName;
      }
    }

    // Populate Modal Info
    if (el.renderModalProductName) {
      el.renderModalProductName.textContent = state.currentProduct.name || 'Produk';
    }
    if (el.renderModalFps && el.selectFps) {
      el.renderModalFps.value = el.selectFps.value || '60';
    }

    const v1Title = state.currentProduct.variants?.v1?.title || 'Problem-Solution (Pastel)';
    const v2Title = state.currentProduct.variants?.v2?.title || 'Value & Quality (Bold)';
    if (el.renderModalV1Title) el.renderModalV1Title.textContent = `${v1Title} • Pastel Aesthetic`;
    if (el.renderModalV2Title) el.renderModalV2Title.textContent = `${v2Title} • Editorial Minimal`;

    // Default select active variant card
    const activeKey = state.activeVariantKey || 'v1';
    const targetRadio = document.querySelector(`input[name="renderTargetOption"][value="${activeKey}"]`);
    if (targetRadio) {
      targetRadio.checked = true;
      updateRenderScopeCards(activeKey);
    } else {
      updateRenderScopeCards('all');
    }

    if (el.modalRenderConfirm) {
      el.modalRenderConfirm.style.display = 'flex';
    }
  });

  // Close Render Modal Handlers
  if (el.btnCloseRenderConfirmModal) {
    el.btnCloseRenderConfirmModal.addEventListener('click', () => {
      if (el.modalRenderConfirm) el.modalRenderConfirm.style.display = 'none';
    });
  }
  if (el.btnCancelRenderConfirm) {
    el.btnCancelRenderConfirm.addEventListener('click', () => {
      if (el.modalRenderConfirm) el.modalRenderConfirm.style.display = 'none';
    });
  }
  if (el.modalRenderConfirm) {
    el.modalRenderConfirm.addEventListener('click', e => {
      if (e.target === el.modalRenderConfirm) {
        el.modalRenderConfirm.style.display = 'none';
      }
    });
  }

  // GPU Render Toggle Listener
  if (el.chkGpuRender) {
    el.chkGpuRender.addEventListener('change', async () => {
      const isGpu = el.chkGpuRender.checked;
      if (el.gpuRenderToggleRow) {
        el.gpuRenderToggleRow.classList.toggle('gpu-active', isGpu);
      }
      try {
        await fetch('/api/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ enableGpuRender: isGpu })
        });
        showToast({
          type: 'info',
          title: isGpu ? 'GPU Render Aktif' : 'CPU Render Aktif',
          message: isGpu
            ? 'AMD Radeon GPU (AMF h264) akan digunakan untuk proses render.'
            : 'Render akan menggunakan CPU (libx264).'
        });
      } catch (_) { }
    });
  }

  // Execute Render from Confirmation Modal
  if (el.btnExecuteRenderConfirm) {
    el.btnExecuteRenderConfirm.addEventListener('click', async () => {
      if (state.isRendering) return;
      if (el.modalRenderConfirm) el.modalRenderConfirm.style.display = 'none';

      const target = document.querySelector('input[name="renderTargetOption"]:checked')?.value || 'all';
      const fps = el.renderModalFps?.value || el.selectFps?.value || '60';
      if (el.selectFps) el.selectFps.value = fps;
      const quality = el.renderModalQuality?.value || 'balanced';

      const useGpu = el.chkGpuRender ? el.chkGpuRender.checked : false;
      const isFrameMode = state.studioSubMode === 'frame' && Boolean(state.currentFrameProject);
      if (isFrameMode && typeof syncFormToFrameVariant === 'function') {
        syncFormToFrameVariant();
      }
      const activeObj = isFrameMode ? state.currentFrameProject : state.currentProduct;
      const activePid = isFrameMode ? state.activeFrameProjectId : state.activeProductId;
      let customOutputName = isFrameMode
        ? ($('inputFrameOutputName')?.value.trim() || activeObj.name)
        : (el.inputCustomOutputName?.value.trim() || activeObj.name);

      // Final check: Pastikan customOutputName tidak tertukar dengan produk lain (khusus Mode 1)
      if (!isFrameMode && customOutputName && customOutputName !== state.currentProduct.name && Array.isArray(state.products)) {
        const matchOther = state.products.find(p => p.id !== state.activeProductId && (p.name.trim().toLowerCase() === customOutputName.toLowerCase() || p.id === customOutputName));
        if (matchOther && state.currentProduct.customOutputName !== customOutputName) {
          console.warn(`[SAFETY] customOutputName "${customOutputName}" dibatalkan karena nama produk lain (${matchOther.name}). Menggunakan "${state.currentProduct.name}".`);
          customOutputName = state.currentProduct.name;
        }
      }

      // Scroll smoothly down to Monitor Render Real-Time (khusus Mode 1)
      if (!isFrameMode && el.consoleBox) {
        el.consoleBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }

      try {
        el.btnStartRender.disabled = true;
        el.btnCancelRender.style.display = 'inline-flex';
        const frameStartBtn = $('btnFrameStartRender');
        const frameCancelBtn = $('btnFrameCancelInline');
        if (frameStartBtn) {
          frameStartBtn.disabled = true;
          frameStartBtn.innerHTML = `<span>⏳</span> <span>Menyiapkan Render...</span>`;
        }
        if (frameCancelBtn) frameCancelBtn.style.display = 'inline-flex';
        if ($('frameResultCard')) $('frameResultCard').style.display = 'none';
        el.renderStatusPill.textContent = 'Merender';
        el.renderStatusPill.className = 'pill amber';

        if (el.headerProgressStrip) {
          el.headerProgressStrip.style.display = 'block';
          if (el.headerProgressFill) el.headerProgressFill.style.width = '4%';
        }

        const labelTarget = target === 'all'
          ? 'Kedua Versi (V1 & V2)'
          : (target === 'v2' ? 'Hanya Versi 2 (V2)' : 'Hanya Versi 1 (V1)');
        const engineLabel = useGpu ? 'GPU AMD Radeon' : 'CPU';
        const qLabel = quality === 'high' ? 'Tinggi (CRF 17)' : (quality === 'eco' ? 'Hemat (CRF 24)' : 'Standar (CRF 20)');
        appendLog(`[STUDIO] Memulai render [${engineLabel}]: ${labelTarget} (${fps}fps, ${qLabel}) dengan judul "${customOutputName}"...`, true);

        const res = await fetch('/api/render', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productId: activePid,
            productData: activeObj,
            target,
            fps,
            quality,
            customOutputName,
            useGpu,
            autoRenderCover: el.chkAutoRenderCover ? el.chkAutoRenderCover.checked : true
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal memulai render');
      } catch (err) {
        showToast({ type: 'error', title: 'Gagal Render', message: err.message });
        el.btnStartRender.disabled = false;
        el.btnCancelRender.style.display = 'none';
        const frameStartBtn = $('btnFrameStartRender');
        const frameCancelBtn = $('btnFrameCancelInline');
        if (frameStartBtn) {
          frameStartBtn.disabled = false;
          frameStartBtn.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-play"></use></svg> <span>Render Video MP4</span>`;
        }
        if (frameCancelBtn) frameCancelBtn.style.display = 'none';
        el.renderStatusPill.textContent = 'Gagal';
        el.renderStatusPill.className = 'pill rose';
        if (el.headerProgressStrip) el.headerProgressStrip.style.display = 'none';
      }
    });
  }

  el.btnCancelRender.addEventListener('click', async () => {
    const ok = await showConfirmDialog({
      title: 'Batalkan Proses Render?',
      message: 'Apakah Anda yakin ingin membatalkan proses render video yang sedang berjalan?',
      subtext: 'Proses render Chromium akan dihentikan seketika.',
      confirmText: 'Ya, Batalkan Render',
      isDanger: true
    });
    if (!ok) return;
    try {
      await fetch('/api/cancel', { method: 'POST' });
    } catch (err) {
      console.error(err);
    }
  });

  // SSE Stream Listener
  function initSSE() {
    const es = new EventSource('/api/events');

    es.addEventListener('log', e => {
      const data = JSON.parse(e.data);
      appendLog(data.text);
    });

    es.addEventListener('render_queue', e => {
      try {
        const qData = JSON.parse(e.data);
        state.renderQueue.activeJob = qData.activeJob || null;
        state.renderQueue.queue = Array.isArray(qData.queue) ? qData.queue : [];
        if (typeof qData.isRendering === 'boolean') state.isRendering = qData.isRendering;
        if (!state.renderQueue.activeJob) {
          state.renderQueue.activePercent = 0;
          state.renderQueue.activeEta = '';
        }
        if (typeof syncFrameRenderButtonUI === 'function') syncFrameRenderButtonUI();
        if (typeof renderFrameRenderQueueCard === 'function') renderFrameRenderQueueCard();
        if (typeof renderFrameQuickSwitchBar === 'function') renderFrameQuickSwitchBar();
      } catch (_) { }
    });

    es.addEventListener('status', e => {
      const data = JSON.parse(e.data);
      state.isRendering = data.isRendering;
      if ('activeJob' in data) state.renderQueue.activeJob = data.activeJob || null;
      if (Array.isArray(data.queue)) state.renderQueue.queue = data.queue;
      el.btnCancelRender.style.display = data.isRendering ? 'inline-flex' : 'none';
      const frameCancelBtn = $('btnFrameCancelInline');
      if (frameCancelBtn) frameCancelBtn.style.display = data.isRendering ? 'inline-flex' : 'none';
      if (!data.isRendering) {
        el.btnStartRender.disabled = false;
        el.renderStatusPill.textContent = 'Siap';
        el.renderStatusPill.className = 'pill emerald';
        if (el.headerProgressStrip) el.headerProgressStrip.style.display = 'none';
        if (el.btnStartRender) {
          el.btnStartRender.innerHTML = `
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <polygon points="5 3 19 12 5 21 5 3"></polygon>
            </svg>
            Mulai Render Video
          `;
        }
      }
      if (typeof syncFrameRenderButtonUI === 'function') syncFrameRenderButtonUI();
      if (typeof renderFrameRenderQueueCard === 'function') renderFrameRenderQueueCard();
      if (typeof renderFrameQuickSwitchBar === 'function') renderFrameQuickSwitchBar();
    });

    es.addEventListener('frame_enhance_progress', e => {
      try {
        const p = JSON.parse(e.data);
        const pct = Math.min(100, Math.max(0, Number(p.percent) || 0));
        const box = $('frameEnhanceProgressBox');
        const txt = $('frameEnhanceProgressText');
        const pctEl = $('frameEnhanceProgressPct');
        const fill = $('frameEnhanceProgressFill');
        const btnFast = $('btnFrameEnhanceFast');
        const btnAi = $('btnFrameEnhanceAi');
        if (box) box.style.display = 'flex';
        if (txt && p.message) txt.textContent = p.message;
        if (pctEl) pctEl.textContent = `${pct}%`;
        if (fill) fill.style.width = `${pct}%`;
        if (p.mode === 'fast' && btnFast && btnFast.disabled) {
          btnFast.innerHTML = `<span>⏳ ${pct}%</span>`;
        } else if (btnAi && btnAi.disabled) {
          btnAi.innerHTML = `<span>⏳ ${pct}%</span>`;
        }
      } catch (_) { }
    });

    es.addEventListener('progress', e => {
      const p = JSON.parse(e.data);
      const pct = Math.min(100, Math.max(0, p.percent || 0));
      el.progressStep.textContent = `Status: ${p.step || 'Merender Frame'}`;
      el.progressPercent.textContent = `${pct.toFixed(1)}%`;
      el.progressBarFill.style.width = `${pct}%`;
      el.progressFrames.textContent = `${p.frame || 0} / ${p.totalFrames || 0} frame`;
      el.progressEta.textContent = `Estimasi: ${p.eta || '-'}`;

      // Update monitor drawer inline preview
      const monInline = $('monitorInline');
      const monMiniFill = $('monitorMiniFill');
      const monDrawer = $('monitorDrawer');
      if (monInline) monInline.textContent = `${p.step || 'Merender'} · ${pct.toFixed(0)}%`;
      if (monMiniFill) monMiniFill.style.width = `${pct}%`;
      if (monDrawer) {
        monDrawer.dataset.rendering = 'true';
        if (monDrawer.dataset.open !== 'true') {
          monDrawer.dataset.open = 'true';
          const btn = $('monitorToggle');
          if (btn) btn.setAttribute('aria-expanded', 'true');
        }
      }

      // Floating Mini-Progress Bar under Header
      if (el.headerProgressStrip) {
        el.headerProgressStrip.style.display = 'block';
        if (el.headerProgressFill) el.headerProgressFill.style.width = `${pct}%`;
      }

      // Live progress on master header button
      if (el.btnStartRender) {
        el.btnStartRender.disabled = false;
        el.btnStartRender.innerHTML = `
          <span style="animation: spin 0.8s linear infinite; display: inline-block;">⏳</span>
          Merender ${Math.round(pct)}% (${p.frame || 0}/${p.totalFrames || 0})
        `;
      }
      const paneBtn = $('btnPaneStartRender');
      if (paneBtn) {
        paneBtn.disabled = true;
        paneBtn.innerHTML = `⏳ Merender ${Math.round(pct)}%`;
      }
      state.renderQueue.activePercent = Math.round(pct);
      state.renderQueue.activeEta = (p.eta && p.eta !== '-') ? p.eta : '';
      if (typeof syncFrameRenderButtonUI === 'function') syncFrameRenderButtonUI();
      if (typeof renderFrameRenderQueueCard === 'function') renderFrameRenderQueueCard();
      if (typeof renderFrameQuickSwitchBar === 'function') renderFrameQuickSwitchBar();
      const frameCancelBtn = $('btnFrameCancelInline');
      if (frameCancelBtn) frameCancelBtn.style.display = 'inline-flex';
      if (el.renderStatusPill) {
        const qCount = state.renderQueue.queue.length;
        el.renderStatusPill.textContent = qCount > 0 ? `Merender ${Math.round(pct)}% (+${qCount} antre)` : `Merender ${Math.round(pct)}%`;
        el.renderStatusPill.className = 'pill amber';
      }
    });

    es.addEventListener('done', e => {
      const data = JSON.parse(e.data);
      const hasMoreQueue = Number(data.remainingQueue || 0) > 0;
      state.isRendering = false;
      state.renderQueue.activeJob = null;
      state.renderQueue.activePercent = 0;
      state.renderQueue.activeEta = '';
      el.btnStartRender.disabled = false;
      if (!hasMoreQueue) el.btnCancelRender.style.display = 'none';

      // Finish floating mini progress bar smoothly
      if (el.headerProgressFill) el.headerProgressFill.style.width = '100%';
      if (!hasMoreQueue) {
        setTimeout(() => {
          if (!state.isRendering && el.headerProgressStrip) el.headerProgressStrip.style.display = 'none';
          if (!state.isRendering && el.headerProgressFill) el.headerProgressFill.style.width = '0%';
        }, 1400);
      }

      // Reset master render button
      if (el.btnStartRender) {
        el.btnStartRender.innerHTML = `
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <polygon points="5 3 19 12 5 21 5 3"></polygon>
          </svg>
          Mulai Render Video
        `;
      }
      const paneBtn = $('btnPaneStartRender');
      if (paneBtn) {
        paneBtn.disabled = false;
        paneBtn.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-play"></use></svg> Mulai Render Video`;
      }
      if (typeof syncFrameRenderButtonUI === 'function') syncFrameRenderButtonUI();
      if (typeof renderFrameRenderQueueCard === 'function') renderFrameRenderQueueCard();
      if (typeof renderFrameQuickSwitchBar === 'function') renderFrameQuickSwitchBar();

      if (data.cancelled) {
        el.renderStatusPill.textContent = hasMoreQueue ? 'Lanjut Antrean' : 'Dibatalkan';
        el.renderStatusPill.className = 'pill neutral';
        appendLog('[CANCEL] Render dibatalkan oleh pengguna.');
      } else if (data.code === 0) {
        el.renderStatusPill.textContent = hasMoreQueue ? 'Lanjut Antrean' : 'Selesai';
        el.renderStatusPill.className = 'pill emerald';
        el.progressBarFill.style.width = '100%';
        appendLog('[FINISH] Render selesai sempurna! Video siap diputar di galeri.', true);
        loadVideos();

        const firstOut = data.outputs?.[0];
        const isFrameOutput = data.studioMode === 'frame' || String(firstOut || '').startsWith('video-bingkai/');
        let autoDriveTriggered = false;
        if (isFrameOutput) {
          // Di mode Video Bingkai, pertahankan kanvas bersih & tampilkan Kartu Hasil Instan di bawah kanvas
          const resCard = $('frameResultCard');
          const resTitle = $('frameResultFileName');
          const resDl = $('btnFrameResultDownload');
          const resOpen = $('btnFrameResultOpen');
          const resDrive = $('btnFrameResultDrive');
          if (resCard && firstOut) {
            const outUrl = `/out/${encodeOutPath(firstOut)}`;
            const cleanName = String(firstOut).split('/').pop() || firstOut;
            if (resTitle) {
              resTitle.textContent = cleanName;
              resTitle.title = `out/${firstOut}`;
            }
            if (resDl) {
              resDl.href = outUrl;
              resDl.download = cleanName;
            }
            if (resOpen) resOpen.href = outUrl;
            if (resDrive) resDrive.dataset.video = firstOut;
            resCard.dataset.projectId = data.productId || state.activeFrameProjectId || '';
            resCard.style.display = 'flex';
            updateAllQueueUI();
            if ($('chkFrameAutoUploadDrive')?.checked) {
              autoDriveTriggered = true;
              enqueueVideoForGDrive(firstOut);
            }
          }
        } else {
          // Mode 1 (4 Babak): Switch Layar HP ke Mode Render dan putar video output yang baru selesai
          const modeSeg = $('playerModeSeg');
          if (modeSeg) {
            const rBtn = modeSeg.querySelector('button[data-mode="render"]');
            if (rBtn) rBtn.click();
          }
          if (firstOut) {
            playVideo(firstOut);
          }
        }
        showToast({
          type: 'success',
          title: 'Render selesai',
          message: autoDriveTriggered
            ? 'Video siap & otomatis masuk antrean upload Google Drive!'
            : 'Video siap! Klik tombol untuk langsung upload ke Google Drive.',
          duration: 10000,
          actionLabel: autoDriveTriggered ? 'Buka Folder Drive' : 'Upload ke Drive',
          onAction: () => {
            if (autoDriveTriggered) openGDriveFolderInBrowser();
            else if (firstOut) enqueueVideoForGDrive(firstOut);
            else openGDriveFolderInBrowser();
          }
        });
      } else {
        el.renderStatusPill.textContent = 'Gagal';
        el.renderStatusPill.className = 'pill rose';
        appendLog(`[ERROR] Render gagal dengan error: ${data.error || 'Unknown error'}`);
      }
    });

    es.addEventListener('transcribe-done', async e => {
      const data = JSON.parse(e.data);
      appendLog(`[TRANSKRIBSI SELESAI] File ${data.jsonFile} (${data.wordsCount} kata)`, true);
      await loadAssets();
      updateVoiceOverStatusPill(el.selectVoiceOver?.value);
      if (el.btnSmartProcessVO) {
        el.btnSmartProcessVO.disabled = false;
        el.btnSmartProcessVO.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-sparkles"></use></svg> Proses Pintar VO`;
      }
      showToast({
        type: 'success',
        title: 'Pemrosesan VO Selesai',
        message: `File ${data.jsonFile} (${data.wordsCount} kata) berhasil diproses dan siap digunakan.`,
        duration: 4000
      });
      const curVoJson = el.selectVoiceOver?.value ? el.selectVoiceOver.value.replace(/\.[^/.]+$/, '.json') : '';
      const isSubTabActive = el.tabSubtitles?.classList.contains('active');
      if (
        data.jsonFile &&
        (state.activeTranscriptFile === data.jsonFile ||
          (isSubTabActive && (!state.activeTranscriptFile || curVoJson === data.jsonFile)))
      ) {
        if (el.selectTranscriptFile) el.selectTranscriptFile.value = data.jsonFile;
        loadTranscript(data.jsonFile);
      }
    });

    es.addEventListener('transcribe-error', e => {
      const data = JSON.parse(e.data);
      if (el.btnSmartProcessVO) {
        el.btnSmartProcessVO.disabled = false;
        el.btnSmartProcessVO.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-sparkles"></use></svg> Proses Pintar VO`;
      }
      showToast({
        type: 'error',
        title: 'Pemrosesan VO Gagal',
        message: data.error || 'Gagal memproses audio dengan Whisper AI.'
      });
    });

    es.addEventListener('still_progress', e => {
      const data = JSON.parse(e.data);
      handleStillProgressSSE(data);
    });

    es.addEventListener('gdrive_upload_progress', e => {
      const data = JSON.parse(e.data);
      handleGDriveUploadProgressSSE(data);
    });

    es.addEventListener('merger_progress', e => {
      try {
        const data = JSON.parse(e.data);
        const stepEl = $('mergerProgressStep');
        const pctEl = $('mergerProgressPct');
        const fillEl = $('mergerProgressFill');
        if (stepEl && data.step) stepEl.textContent = data.step;
        if (typeof data.percent === 'number') {
          if (pctEl) pctEl.textContent = `${data.percent}%`;
          if (fillEl) fillEl.style.width = `${data.percent}%`;
        }
      } catch (_) { }
    });

    es.addEventListener('frame_download_progress', e => {
      try {
        const data = JSON.parse(e.data);
        const banner = $('frameDownloadBanner');
        if (!banner) return;
        banner.style.display = 'block';
        if (data.step === 'error') {
          banner.className = 'feedback-banner error';
          banner.textContent = data.message || 'Gagal mengunduh video.';
        } else if (data.step === 'done') {
          banner.className = 'feedback-banner success';
          banner.textContent = data.message || 'Video berhasil diunduh!';
        } else {
          banner.className = 'feedback-banner warn';
          banner.textContent = data.message || 'Mengunduh video...';
        }
      } catch (_) { }
    });

    es.addEventListener('files_changed', e => {
      try {
        const data = JSON.parse(e.data);
        handleFilesChanged(data);
      } catch (err) {
        console.error(err);
      }
    });

    es.onopen = () => {
      // Re-sync saat koneksi SSE aktif / pulih
      handleFilesChanged({ scopes: ['assets', 'products', 'videos'] });
    };

    es.onerror = () => {
      // Reconnection handled automatically by browser
    };
  }

  // Sinkronisasi otomatis saat berkas ditambah / dihapus / diubah tanpa perlu refresh (F5)
  let filesChangedDebounceTimer = null;
  function handleFilesChanged(data) {
    if (filesChangedDebounceTimer) clearTimeout(filesChangedDebounceTimer);
    filesChangedDebounceTimer = setTimeout(async () => {
      const scopes = data?.scopes || ['assets', 'products', 'videos'];
      try {
        if (scopes.includes('assets')) {
          await loadAssets();
          if (state.activeFrameProjectId && typeof loadFrameAssets === 'function') {
            await loadFrameAssets(state.activeFrameProjectId);
          }
          if (typeof populateFrameAssetSelectors === 'function') {
            populateFrameAssetSelectors();
          }
          if (typeof loadPublicBrowser === 'function') {
            await loadPublicBrowser();
          }
        }
        if (scopes.includes('frame_projects') && typeof loadFrameProjectsList === 'function') {
          await loadFrameProjectsList({ preserveActive: true });
        }
        if (scopes.includes('products')) {
          await loadProductsList({ preserveActive: true });
        }
        if (scopes.includes('videos')) {
          await loadVideos();
          if (typeof loadPublicBrowser === 'function') {
            await loadPublicBrowser();
          }
        }
      } catch (err) {
        console.warn('[SYNC ERROR]', err);
      }
    }, 180);
  }

  // Sinkronisasi otomatis saat user berpindah dari Windows Explorer kembali ke jendela browser
  window.addEventListener('focus', () => {
    handleFilesChanged({ scopes: ['assets', 'products', 'videos'] });
  });

  // -------------------------------------------------------------
  // Video Output Selector & Player
  // -------------------------------------------------------------
  async function loadVideos() {
    try {
      const prevVal = el.selectOutputVideo?.value;
      const res = await fetch('/api/videos');
      if (!res.ok) throw new Error('Gagal memuat galeri video');
      const videos = await res.json();
      state.videos = videos;

      el.selectOutputVideo.innerHTML = '<option value="">Pilih video yang sudah dirender...</option>';
      videos.forEach(v => {
        const opt = document.createElement('option');
        opt.value = v.name;
        opt.textContent = `${v.name} (${formatBytes(v.size)})`;
        el.selectOutputVideo.appendChild(opt);
      });
      if (prevVal && Array.from(el.selectOutputVideo.options).some(o => o.value === prevVal)) {
        el.selectOutputVideo.value = prevVal;
      }
      updateAllQueueUI();
    } catch (err) {
      console.error(err);
    }
  }

  function playVideo(videoName) {
    if (!videoName) {
      el.videoPreview.pause();
      el.videoPreview.removeAttribute('src');
      el.videoPreview.load();
      el.playerEmptyMsg.style.display = 'flex';
      el.videoMetaText.textContent = '-';
      el.btnOpenExternal.style.display = 'none';
      el.btnDownloadVideo.style.display = 'none';
      if (el.btnViewCoverPlayer) el.btnViewCoverPlayer.style.display = 'none';
      if (el.btnRenderCoverPlayer) el.btnRenderCoverPlayer.style.display = 'none';
      if (el.btnDownloadCover) el.btnDownloadCover.style.display = 'none';
      if (el.btnUploadToGDrive) el.btnUploadToGDrive.style.display = 'none';
      return;
    }

    const modeSeg = $('playerModeSeg');
    if (modeSeg) {
      const rBtn = modeSeg.querySelector('button[data-mode="render"]');
      if (rBtn && !rBtn.classList.contains('active')) rBtn.click();
    }
    if (el.playerStillImage) el.playerStillImage.style.display = 'none';
    if (el.btnExitStillView) el.btnExitStillView.style.display = 'none';
    el.videoPreview.style.display = 'block';

    const videoUrl = `/out/${encodeOutPath(videoName)}`;
    el.videoPreview.src = videoUrl;
    el.playerEmptyMsg.style.display = 'none';
    el.videoPreview.play().catch(() => { });

    el.selectOutputVideo.value = videoName;
    el.btnOpenExternal.style.display = 'inline-flex';
    el.btnOpenExternal.href = videoUrl;
    el.btnDownloadVideo.style.display = 'inline-flex';
    el.btnDownloadVideo.href = videoUrl;
    el.btnDownloadVideo.download = String(videoName).split('/').pop() || videoName;
    if (el.btnUploadToGDrive) {
      el.btnUploadToGDrive.style.display = 'inline-flex';
      updateAllQueueUI();
    }

    const vidObj = (state.videos || []).find(v => v.name === videoName);
    if (vidObj?.coverFile) {
      if (el.btnViewCoverPlayer) {
        el.btnViewCoverPlayer.style.display = 'inline-flex';
        el.btnViewCoverPlayer.onclick = () => {
          openCoverPreviewModal({ coverFile: vidObj.coverFile, videoName: vidObj.name });
        };
      }
      if (el.btnDownloadCover) {
        el.btnDownloadCover.style.display = 'inline-flex';
        el.btnDownloadCover.href = `/out/${encodeOutPath(vidObj.coverFile)}`;
        el.btnDownloadCover.download = String(vidObj.coverFile).split('/').pop() || vidObj.coverFile;
      }
      if (el.btnRenderCoverPlayer) el.btnRenderCoverPlayer.style.display = 'none';
    } else {
      if (el.btnViewCoverPlayer) el.btnViewCoverPlayer.style.display = 'none';
      if (el.btnDownloadCover) el.btnDownloadCover.style.display = 'none';
      if (el.btnRenderCoverPlayer) {
        el.btnRenderCoverPlayer.style.display = 'inline-flex';
        el.btnRenderCoverPlayer.onclick = () => {
          triggerRenderCoverForVideo(vidObj ? vidObj.name : videoName, el.btnRenderCoverPlayer);
        };
      }
    }
    el.videoMetaText.textContent = vidObj ? `${videoName} · ${formatBytes(vidObj.size)}${vidObj.coverFile ? ' · +Cover JPG' : ''}` : videoName;
  }

  el.selectOutputVideo.addEventListener('change', () => playVideo(el.selectOutputVideo.value));

  // -------------------------------------------------------------
  // Galeri Video & Berkas Media (Previews, Videos, Raw Assets)
  // -------------------------------------------------------------
  let publicState = {
    previews: [],
    videos: [],
    media: [],
    sfx: []
  };

  async function loadPublicBrowser() {
    try {
      const [resPreviews, resVideos, resRaw] = await Promise.all([
        fetch('/api/previews').then(r => r.ok ? r.json() : []).catch(() => []),
        fetch('/api/videos').then(r => r.ok ? r.json() : []).catch(() => []),
        fetch('/api/public-files').then(r => r.ok ? r.json() : []).catch(() => [])
      ]);

      const reviewVideos = resVideos.filter(v => v.category !== 'frame');
      const frameVideos = resVideos.filter(v => v.category === 'frame');
      const mediaFiles = resRaw.filter(f => f.category !== 'SFX Audio' && f.category !== 'BGM Music');
      const sfxFiles = resRaw.filter(f => f.category === 'SFX Audio' || f.category === 'BGM Music');

      publicState.previews = resPreviews;
      publicState.videos = reviewVideos;
      publicState.frameVideos = frameVideos;
      publicState.media = mediaFiles;
      publicState.sfx = sfxFiles;

      if (el.countPublicPreviews) el.countPublicPreviews.textContent = resPreviews.length;
      if (el.countPublicVideos) el.countPublicVideos.textContent = reviewVideos.length;
      if (el.countPublicFrameVideos) el.countPublicFrameVideos.textContent = frameVideos.length;
      if (el.countPublicMedia) el.countPublicMedia.textContent = mediaFiles.length;
      if (el.countPublicSfx) el.countPublicSfx.textContent = sfxFiles.length;
      if (el.headerPublicCount) el.headerPublicCount.textContent = resPreviews.length + resVideos.length + mediaFiles.length;

      // Render 1: Still Previews Grid
      if (el.publicPreviewsGrid) {
        el.publicPreviewsGrid.innerHTML = '';
        if (resPreviews.length === 0) {
          el.publicPreviewsGrid.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 40px 20px; color: var(--text-faint); background: var(--bg-surface); border-radius: var(--radius-card); border: 1px dashed var(--border-subtle);">
              <div style="margin-bottom: 8px; color: var(--text-faint);">${svgIcon('frame')}</div>
              <p style="font-weight: 500; color: var(--text-muted); margin-bottom: 4px;">Belum ada frame pratinjau yang dirender</p>
              <p style="font-size: 12px; color: var(--text-faint);">Klik tombol <strong>"Lihat Frame"</strong> di kanan atas studio untuk menghasilkan still frame resolusi penuh.</p>
            </div>
          `;
        } else {
          resPreviews.forEach(p => {
            const dateStr = new Date(p.mtime).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });
            const card = document.createElement('div');
            card.className = 'preview-card';
            card.innerHTML = `
              <div class="preview-card-img-wrap" data-img="${escapeHtml(p.url)}" title="Klik untuk memperbesar">
                <img class="preview-card-img" src="${escapeHtml(p.url)}" alt="${escapeHtml(p.name)}" loading="lazy">
                <span class="preview-card-badge">STILL FRAME</span>
              </div>
              <div class="preview-card-info">
                <div class="preview-card-name" title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</div>
                <div class="preview-card-meta">
                  <span>${formatBytes(p.size)}</span>
                  <span>${dateStr}</span>
                </div>
                <div class="preview-card-actions">
                  <button class="btn small btn-preview-card-view" data-url="${escapeHtml(p.url)}" data-name="${escapeHtml(p.name)}">Lihat Frame</button>
                  <button class="btn small danger btn-preview-card-del" data-name="${escapeHtml(p.name)}" title="Hapus preview">Hapus</button>
                </div>
              </div>
            `;
            el.publicPreviewsGrid.appendChild(card);
          });
        }
      }

      // Helper untuk merender baris tabel video (dipakai oleh Video Review 4 Babak & Video Bingkai)
      const renderVideoTableRows = (tbody, list, emptyMsg, isFrameList = false) => {
        if (!tbody) return;
        tbody.innerHTML = '';
        if (list.length === 0) {
          tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding: 24px; color: var(--text-faint);">${emptyMsg}</td></tr>`;
          return;
        }
        list.forEach(v => {
          const displayName = v.displayName || String(v.name).split('/').pop() || v.name;
          const isV1 = displayName.includes('v1');
          const isV2 = displayName.includes('v2');
          const variantPill = isFrameList
            ? '<span class="pill amber">Video Bingkai · IG</span>'
            : (isV1
              ? '<span class="pill" style="background: rgba(56, 189, 248, 0.15); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.35); font-weight: 700;">Versi 1 (V1)</span>'
              : (isV2 ? '<span class="pill" style="background: rgba(168, 85, 247, 0.15); color: #c084fc; border: 1px solid rgba(168, 85, 247, 0.35); font-weight: 700;">Versi 2 (V2)</span>' : '<span class="pill neutral">Video MP4</span>'));
          const dateStr = new Date(v.mtime).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'medium' });

          const isCurrent = (v.name === activeUploadVideoName);
          const qIdx = gdriveUploadQueue.indexOf(v.name);
          const isQueued = (qIdx !== -1);
          const isUploaded = gdriveUploadedMap.has(v.name) || gdriveUploadedMap.has(displayName);

          let gdriveBtnHtml = `${svgIcon('upload')} <span>Upload</span>`;
          let gdriveBtnStyle = '';
          let gdriveBtnDisabled = '';
          let gdriveBtnTitle = 'Unggah video ini ke Google Drive dan simpan otomatis ke database Supabase';

          if (isCurrent) {
            gdriveBtnHtml = `<span>⏳</span> <span>${currentUploadPercent}%</span>`;
            gdriveBtnStyle = 'color: #38bdf8; background: rgba(56, 189, 248, 0.12); border-color: rgba(56, 189, 248, 0.35);';
            gdriveBtnDisabled = 'disabled';
            gdriveBtnTitle = `Sedang diunggah ke Google Drive (${currentUploadPercent}%)`;
          } else if (isQueued) {
            gdriveBtnHtml = `${svgIcon('clock')} <span>Antrean #${qIdx + 1}</span>`;
            gdriveBtnStyle = 'color: #fbbf24; background: rgba(245, 158, 11, 0.12); border-color: rgba(245, 158, 11, 0.35);';
            gdriveBtnDisabled = 'disabled';
            gdriveBtnTitle = `Dalam antrean upload ke Google Drive (urutan #${qIdx + 1})`;
          } else if (isUploaded) {
            gdriveBtnHtml = `${svgIcon('check')} <span>Selesai</span>`;
            gdriveBtnStyle = 'color: #34d399; background: rgba(16, 185, 129, 0.12); border-color: rgba(16, 185, 129, 0.3);';
            gdriveBtnTitle = 'Sudah terunggah di Google Drive (klik untuk unggah ulang dan perbarui database)';
          }

          const tr = document.createElement('tr');
          tr.innerHTML = `
            <td style="font-weight: 500;" title="out/${escapeHtml(v.name)}">${escapeHtml(displayName)}</td>
            <td>${variantPill}</td>
            <td class="num" style="text-align: right;">${formatBytes(v.size)}</td>
            <td class="num" style="text-align: right;">${dateStr}</td>
            <td class="col-actions">
              <div class="row-actions">
                <button class="btn small btn-play-public-video" data-video="${escapeHtml(v.name)}" title="Putar di pemutar video">
                  <svg class="ic" aria-hidden="true"><use href="#i-frame-play"></use></svg>
                  <span>Putar</span>
                </button>
                <button class="btn small btn-upload-gdrive-row" data-video="${escapeHtml(v.name)}" ${gdriveBtnDisabled} style="${gdriveBtnStyle}" title="${gdriveBtnTitle}">
                  ${gdriveBtnHtml}
                </button>
                <a class="btn small" href="/out/${encodeOutPath(v.name)}" download="${escapeHtml(displayName)}" title="Unduh video MP4">
                  <svg class="ic" aria-hidden="true"><use href="#i-download"></use></svg>
                  <span>MP4</span>
                </a>
                ${v.coverFile ? `
                <button type="button" class="btn small btn-action-cover btn-view-cover-modal" data-cover="${escapeHtml(v.coverFile)}" data-video="${escapeHtml(v.name)}" title="Lihat Cover JPG langsung tanpa perlu unduh">
                  <svg class="ic" aria-hidden="true"><use href="#i-eye"></use></svg>
                  <span>Cover</span>
                </button>` : (isFrameList ? '' : `
                <button type="button" class="btn small btn-render-cover-row" data-video="${escapeHtml(v.name)}" title="Render Cover Thumbnail JPG untuk video ini">
                  <svg class="ic" aria-hidden="true"><use href="#i-sparkles"></use></svg>
                  <span>+Cover</span>
                </button>`)}
                <button class="btn small danger icon-only btn-del-public-video" data-video="${escapeHtml(v.name)}" title="Hapus file video ini">
                  <svg class="ic" aria-hidden="true"><use href="#i-trash"></use></svg>
                </button>
              </div>
            </td>
          `;
          tbody.appendChild(tr);
        });
      };

      // Render 2: Video Review 4 Babak (out/) & Video Bingkai (out/video-bingkai/)
      renderVideoTableRows(el.publicVideosTableBody, reviewVideos, 'Belum ada video review 4 babak di folder out/', false);
      renderVideoTableRows(el.publicFrameVideosTableBody, frameVideos, 'Belum ada video bingkai di folder out/video-bingkai/', true);

      // Render 3: Berkas Media Produk (Video Mentah, Voiceover, Transkrip)
      if (el.publicMediaTableBody) {
        el.publicMediaTableBody.innerHTML = '';
        if (mediaFiles.length === 0) {
          el.publicMediaTableBody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 24px; color: var(--text-faint);">Tidak ada berkas media di folder public/</td></tr>';
        } else {
          mediaFiles.forEach(f => {
            let catPill = '<span class="pill neutral">Berkas</span>';
            let actionHtml = `
              <div class="row-actions">
                <a class="btn small" href="${escapeHtml(f.url)}" target="_blank" download="${escapeHtml(f.name)}" title="Unduh berkas">
                  <svg class="ic" aria-hidden="true"><use href="#i-download"></use></svg> Unduh
                </a>
                <button class="btn small danger icon-only btn-del-public-file" data-file="${escapeHtml(f.name)}" title="Hapus berkas ini">
                  <svg class="ic" aria-hidden="true"><use href="#i-trash"></use></svg>
                </button>
              </div>
            `;

            if (f.category.includes('Video')) {
              catPill = '<span class="pill rose">Video Mentah</span>';
              actionHtml = `
                <div class="row-actions">
                  <a class="btn small" href="${escapeHtml(f.url)}" target="_blank" title="Lihat video di tab baru">
                    <svg class="ic" aria-hidden="true"><use href="#i-eye"></use></svg> Lihat
                  </a>
                  <a class="btn small primary" href="${escapeHtml(f.url)}" download="${escapeHtml(f.name)}" title="Unduh video mentah">
                    <svg class="ic" aria-hidden="true"><use href="#i-download"></use></svg> Unduh
                  </a>
                  <button class="btn small danger icon-only btn-del-public-file" data-file="${escapeHtml(f.name)}" title="Hapus video ini">
                    <svg class="ic" aria-hidden="true"><use href="#i-trash"></use></svg>
                  </button>
                </div>
              `;
            } else if (f.category.includes('Audio')) {
              catPill = '<span class="pill emerald">Voiceover Audio</span>';
              actionHtml = `
                <div class="row-actions">
                  <button class="btn small btn-play-audio-preview" data-src="${escapeHtml(f.url)}" title="Putar audio">
                    <svg class="ic" aria-hidden="true"><use href="#i-volume"></use></svg> Putar
                  </button>
                  <a class="btn small primary" href="${escapeHtml(f.url)}" download="${escapeHtml(f.name)}" title="Unduh audio">
                    <svg class="ic" aria-hidden="true"><use href="#i-download"></use></svg> Unduh
                  </a>
                  <button class="btn small danger icon-only btn-del-public-file" data-file="${escapeHtml(f.name)}" title="Hapus audio ini">
                    <svg class="ic" aria-hidden="true"><use href="#i-trash"></use></svg>
                  </button>
                </div>
              `;
            } else if (f.category.includes('Transkrip')) {
              catPill = '<span class="pill amber">Transkrip JSON</span>';
              actionHtml = `
                <div class="row-actions">
                  <a class="btn small" href="${escapeHtml(f.url)}" target="_blank" title="Buka berkas JSON">
                    <svg class="ic" aria-hidden="true"><use href="#i-note"></use></svg> Buka
                  </a>
                  <a class="btn small primary" href="${escapeHtml(f.url)}" download="${escapeHtml(f.name)}" title="Unduh berkas JSON">
                    <svg class="ic" aria-hidden="true"><use href="#i-download"></use></svg> Unduh
                  </a>
                  <button class="btn small danger icon-only btn-del-public-file" data-file="${escapeHtml(f.name)}" title="Hapus transkrip ini">
                    <svg class="ic" aria-hidden="true"><use href="#i-trash"></use></svg>
                  </button>
                </div>
              `;
            }

            const dateStr = new Date(f.mtime).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });
            const tr = document.createElement('tr');
            tr.innerHTML = `
              <td style="font-weight: 500; word-break: break-all;">${escapeHtml(f.name)}</td>
              <td>${catPill}</td>
              <td class="num" style="text-align: right;">${formatBytes(f.size)}</td>
              <td class="num" style="text-align: right;">${dateStr}</td>
              <td class="col-actions">${actionHtml}</td>
            `;
            el.publicMediaTableBody.appendChild(tr);
          });
        }
      }

      // Render 4: Efek Suara SFX (public/sfx/)
      if (el.publicSfxTableBody) {
        el.publicSfxTableBody.innerHTML = '';
        if (sfxFiles.length === 0) {
          el.publicSfxTableBody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 24px; color: var(--text-faint);">Folder public/sfx/ kosong</td></tr>';
        } else {
          sfxFiles.forEach(f => {
            const cleanName = f.name.replace(/^sfx\//, '');
            const tr = document.createElement('tr');
            tr.innerHTML = `
              <td style="font-weight: 500;">
                <span style="color: var(--signal); margin-right: 6px;">${svgIcon('volume')}</span>
                ${escapeHtml(cleanName)}
              </td>
              <td><span class="pill neutral">Sound FX (WAV)</span></td>
              <td class="num" style="text-align: right;">${formatBytes(f.size)}</td>
              <td style="text-align: center;">
                <button class="btn small btn-play-audio-preview" data-src="${escapeHtml(f.url)}" style="margin: 0 auto;" title="Putar efek suara">
                  <svg class="ic" aria-hidden="true"><use href="#i-volume"></use></svg> Tes Suara
                </button>
              </td>
              <td class="col-actions">
                <div class="row-actions">
                  <a class="btn small" href="${escapeHtml(f.url)}" download="${escapeHtml(cleanName)}" title="Unduh efek suara">
                    <svg class="ic" aria-hidden="true"><use href="#i-download"></use></svg> Unduh
                  </a>
                  <button class="btn small danger icon-only btn-del-public-file" data-file="${escapeHtml(f.name)}" title="Hapus efek suara">
                    <svg class="ic" aria-hidden="true"><use href="#i-trash"></use></svg>
                  </button>
                </div>
              </td>
            `;
            el.publicSfxTableBody.appendChild(tr);
          });
        }
      }

      filterPublicBrowser();
    } catch (err) {
      console.error('Error loading public browser:', err);
    }
  }

  // Segmented view filter for Menu Public
  function switchPublicGalleryView(view) {
    const targetView = view || 'videos';
    document.querySelectorAll('.public-view-filter').forEach(b => {
      const isMatch = b.dataset.view === targetView;
      b.classList.toggle('primary', isMatch);
      b.classList.toggle('active', isMatch);
    });
    if (el.publicVideosView) el.publicVideosView.style.display = targetView === 'videos' ? 'block' : 'none';
    if (el.publicFrameVideosView) el.publicFrameVideosView.style.display = targetView === 'frame_videos' ? 'block' : 'none';
    if (el.publicPreviewsView) el.publicPreviewsView.style.display = targetView === 'previews' ? 'block' : 'none';
    if (el.publicMediaView) el.publicMediaView.style.display = targetView === 'media' ? 'block' : 'none';
    if (el.publicSfxView) el.publicSfxView.style.display = targetView === 'sfx' ? 'block' : 'none';
    filterPublicBrowser();
  }

  document.querySelectorAll('.public-view-filter').forEach(btn => {
    btn.addEventListener('click', () => {
      switchPublicGalleryView(btn.dataset.view);
    });
  });

  // Instant Search Filter for Menu Public (Videos, Previews, Media, SFX)
  function filterPublicBrowser() {
    const q = (el.inputPublicSearch ? el.inputPublicSearch.value : '').trim().toLowerCase();
    if (el.btnClearPublicSearch) {
      el.btnClearPublicSearch.style.display = q ? 'block' : 'none';
    }

    // Filter Videos Table & Frame Videos Table
    [el.publicVideosTableBody, el.publicFrameVideosTableBody].forEach(tbody => {
      if (!tbody) return;
      let visible = 0;
      tbody.querySelectorAll('tr').forEach(tr => {
        if (tr.classList.contains('no-search-results')) return;
        if (tr.querySelector('td[colspan]')) return;
        const match = tr.textContent.toLowerCase().includes(q);
        tr.style.display = match ? '' : 'none';
        if (match) visible++;
      });
      let noRes = tbody.querySelector('.no-search-results');
      if (visible === 0 && q) {
        if (!noRes) {
          noRes = document.createElement('tr');
          noRes.className = 'no-search-results';
          tbody.appendChild(noRes);
        }
        noRes.innerHTML = `<td colspan="5" style="text-align:center; padding: 24px; color: var(--text-faint);">Tidak ada video yang cocok dengan "<strong>${escapeHtml(q)}</strong>"</td>`;
        noRes.style.display = '';
      } else if (noRes) {
        noRes.style.display = 'none';
      }
    });

    // Filter Previews Grid
    if (el.publicPreviewsGrid) {
      let visible = 0;
      el.publicPreviewsGrid.querySelectorAll('.preview-card').forEach(card => {
        const match = card.textContent.toLowerCase().includes(q);
        card.style.display = match ? '' : 'none';
        if (match) visible++;
      });
      let noRes = el.publicPreviewsGrid.querySelector('.no-search-results-grid');
      if (visible === 0 && q) {
        if (!noRes) {
          noRes = document.createElement('div');
          noRes.className = 'no-search-results-grid';
          noRes.style.cssText = 'grid-column: 1 / -1; text-align: center; padding: 30px; color: var(--text-faint);';
          el.publicPreviewsGrid.appendChild(noRes);
        }
        noRes.innerHTML = `Tidak ada preview frame yang cocok dengan "<strong>${escapeHtml(q)}</strong>"`;
        noRes.style.display = '';
      } else if (noRes) {
        noRes.style.display = 'none';
      }
    }

    // Filter Media Table
    if (el.publicMediaTableBody) {
      let visible = 0;
      el.publicMediaTableBody.querySelectorAll('tr').forEach(tr => {
        if (tr.classList.contains('no-search-results')) return;
        if (tr.querySelector('td[colspan]')) return;
        const match = tr.textContent.toLowerCase().includes(q);
        tr.style.display = match ? '' : 'none';
        if (match) visible++;
      });
      let noRes = el.publicMediaTableBody.querySelector('.no-search-results');
      if (visible === 0 && q) {
        if (!noRes) {
          noRes = document.createElement('tr');
          noRes.className = 'no-search-results';
          el.publicMediaTableBody.appendChild(noRes);
        }
        noRes.innerHTML = `<td colspan="5" style="text-align:center; padding: 24px; color: var(--text-faint);">Tidak ada berkas media yang cocok dengan "<strong>${escapeHtml(q)}</strong>"</td>`;
        noRes.style.display = '';
      } else if (noRes) {
        noRes.style.display = 'none';
      }
    }

    // Filter SFX Table
    if (el.publicSfxTableBody) {
      let visible = 0;
      el.publicSfxTableBody.querySelectorAll('tr').forEach(tr => {
        if (tr.classList.contains('no-search-results')) return;
        if (tr.querySelector('td[colspan]')) return;
        const match = tr.textContent.toLowerCase().includes(q);
        tr.style.display = match ? '' : 'none';
        if (match) visible++;
      });
      let noRes = el.publicSfxTableBody.querySelector('.no-search-results');
      if (visible === 0 && q) {
        if (!noRes) {
          noRes = document.createElement('tr');
          noRes.className = 'no-search-results';
          el.publicSfxTableBody.appendChild(noRes);
        }
        noRes.innerHTML = `<td colspan="5" style="text-align:center; padding: 24px; color: var(--text-faint);">Tidak ada efek suara SFX yang cocok dengan "<strong>${escapeHtml(q)}</strong>"</td>`;
        noRes.style.display = '';
      } else if (noRes) {
        noRes.style.display = 'none';
      }
    }
  }

  if (el.inputPublicSearch) {
    el.inputPublicSearch.addEventListener('input', filterPublicBrowser);
  }
  if (el.btnClearPublicSearch) {
    el.btnClearPublicSearch.addEventListener('click', () => {
      if (el.inputPublicSearch) {
        el.inputPublicSearch.value = '';
        filterPublicBrowser();
        el.inputPublicSearch.focus();
      }
    });
  }

  // Global Audio Preview Player (for voiceover & SFX preview in tables)
  let activePreviewAudio = null;
  let activePreviewBtn = null;

  document.addEventListener('click', e => {
    const playBtn = e.target.closest('.btn-play-audio-preview');
    if (playBtn && playBtn.dataset.src) {
      const src = playBtn.dataset.src;
      if (activePreviewAudio && activePreviewBtn === playBtn && !activePreviewAudio.paused) {
        activePreviewAudio.pause();
        activePreviewBtn.innerHTML = '▶️ Putar';
        return;
      }

      if (activePreviewAudio) {
        activePreviewAudio.pause();
        if (activePreviewBtn) activePreviewBtn.innerHTML = '▶️ Putar';
      }

      activePreviewAudio = new Audio(src);
      activePreviewBtn = playBtn;
      playBtn.innerHTML = '⏸️ Berhenti';

      activePreviewAudio.play().catch(() => { });
      activePreviewAudio.onended = () => {
        playBtn.innerHTML = '▶️ Putar';
      };
      activePreviewAudio.onerror = () => {
        playBtn.innerHTML = '▶️ Putar';
      };
    }
  });

  // Action Delegation for Previews Grid (Perbesar & Hapus)
  if (el.publicPreviewsGrid) {
    el.publicPreviewsGrid.addEventListener('click', async e => {
      const imgWrap = e.target.closest('.preview-card-img-wrap');
      const viewBtn = e.target.closest('.btn-preview-card-view');
      if (imgWrap || viewBtn) {
        const url = (imgWrap ? imgWrap.dataset.img : null) || (viewBtn ? viewBtn.dataset.url : null);
        if (url) {
          el.stillImagePreview.src = url;
          el.stillImagePreview.style.display = 'block';
          el.stillLoadingText.style.display = 'none';
          el.stillEmptyPlaceholder.style.display = 'none';
          if (el.btnDownloadStill) {
            el.btnDownloadStill.style.display = 'inline-flex';
            el.btnDownloadStill.href = url;
          }
          el.stillFeedbackBanner.style.display = 'none';
          el.modalStillPreview.style.display = 'flex';
        }
        return;
      }

      const delBtn = e.target.closest('.btn-preview-card-del');
      if (delBtn && delBtn.dataset.name) {
        const previewName = delBtn.dataset.name;
        const ok = await showConfirmDialog({
          title: 'Hapus Frame Pratinjau?',
          message: `Hapus gambar frame <strong>${escapeHtml(previewName)}</strong>?`,
          subtext: 'Berkas gambar ini akan dihapus permanen dari out/previews/.',
          confirmText: 'Hapus Frame',
          isDanger: true
        });
        if (!ok) return;
        try {
          const res = await fetch(`/api/previews?file=${encodeURIComponent(previewName)}`, { method: 'DELETE' });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Gagal menghapus frame');
          showToast({ type: 'success', title: 'Frame Dihapus', message: `${previewName} telah dihapus.` });
          await loadPublicBrowser();
        } catch (err) {
          showToast({ type: 'error', title: 'Gagal Hapus', message: err.message });
        }
      }
    });
  }

  // Modal Pemutar Video Inline (agar tombol Putar di Galeri tidak memicu download browser/IDM)
  function openInlineVideoModal(videoRel) {
    const modal = $('modalInlineVideoPlayer');
    const vidEl = $('inlineVideoPlayerEl');
    const titleEl = $('modalInlineVideoTitle');
    const dlBtn = $('btnInlineVideoDownload');
    if (!modal || !vidEl || !videoRel) return;
    const cleanName = String(videoRel).split('/').pop() || videoRel;
    const url = `/out/${encodeOutPath(videoRel)}`;
    if (titleEl) {
      titleEl.textContent = cleanName;
      titleEl.title = `out/${videoRel}`;
    }
    if (dlBtn) {
      dlBtn.href = url;
      dlBtn.download = cleanName;
    }
    vidEl.src = url;
    modal.style.display = 'flex';
    vidEl.play().catch(() => { });
  }

  function closeInlineVideoModal() {
    const modal = $('modalInlineVideoPlayer');
    const vidEl = $('inlineVideoPlayerEl');
    if (vidEl) {
      vidEl.pause();
      vidEl.removeAttribute('src');
      vidEl.load();
    }
    if (modal) modal.style.display = 'none';
  }

  $('btnCloseInlineVideoModal')?.addEventListener('click', closeInlineVideoModal);
  $('btnCloseInlineVideoModal2')?.addEventListener('click', closeInlineVideoModal);
  $('modalInlineVideoPlayer')?.addEventListener('click', e => {
    if (e.target === $('modalInlineVideoPlayer')) closeInlineVideoModal();
  });

  // Action Delegation for Public Videos Tables (Video Review 4 Babak & Video Bingkai)
  [el.publicVideosTableBody, el.publicFrameVideosTableBody].filter(Boolean).forEach(tbody => {
    tbody.addEventListener('click', async e => {
      const playBtn = e.target.closest('.btn-play-public-video');
      if (playBtn && playBtn.dataset.video) {
        const vName = playBtn.dataset.video;
        if (vName.startsWith('video-bingkai/')) {
          openInlineVideoModal(vName);
          return;
        }
        switchTab('studio');
        playVideo(vName);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const coverBtn = e.target.closest('.btn-view-cover-modal');
      if (coverBtn && coverBtn.dataset.cover) {
        openCoverPreviewModal({
          coverFile: coverBtn.dataset.cover,
          videoName: coverBtn.dataset.video
        });
        return;
      }

      const renderCoverBtn = e.target.closest('.btn-render-cover-row');
      if (renderCoverBtn && renderCoverBtn.dataset.video) {
        await triggerRenderCoverForVideo(renderCoverBtn.dataset.video, renderCoverBtn);
        return;
      }

      const delBtn = e.target.closest('.btn-del-public-video');
      if (delBtn && delBtn.dataset.video) {
        const videoName = delBtn.dataset.video;
        const cleanDisplay = String(videoName).split('/').pop() || videoName;
        const ok = await showConfirmDialog({
          title: 'Hapus Video Hasil Render?',
          message: `Hapus berkas video <strong>${escapeHtml(cleanDisplay)}</strong>?`,
          subtext: `Berkas video MP4 ini akan dihapus permanen dari folder out/${videoName.startsWith('video-bingkai/') ? 'video-bingkai/' : ''} dan tidak dapat dipulihkan.`,
          confirmText: 'Hapus Video',
          isDanger: true
        });
        if (!ok) return;
        try {
          if ((el.selectOutputVideo && el.selectOutputVideo.value === videoName) || (el.videoPreview?.src || '').includes(encodeOutPath(videoName))) {
            playVideo('');
            await new Promise(r => setTimeout(r, 120));
          }
          const res = await fetch(`/api/videos?file=${encodeURIComponent(videoName)}`, { method: 'DELETE' });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || `Gagal menghapus video (HTTP ${res.status})`);
          showToast({ type: 'success', title: 'Video Dihapus', message: `${cleanDisplay} berhasil dihapus.` });
          await loadVideos();
          await loadPublicBrowser();
        } catch (err) {
          showToast({ type: 'error', title: 'Gagal Hapus', message: err.message });
        }
      }
    });
  });

  // Action Delegation for Deleting Public Media & SFX Files
  async function handlePublicFileDelete(fileName) {
    const ok = await showConfirmDialog({
      title: 'Hapus Berkas Media?',
      message: `Apakah Anda yakin ingin menghapus <strong>${escapeHtml(fileName)}</strong>?`,
      subtext: 'Berkas ini akan dihapus permanen dari folder public/ dan tidak dapat dipulihkan.',
      confirmText: 'Hapus Berkas',
      isDanger: true
    });
    if (!ok) return;
    try {
      const encPath = encodePublicPath(fileName);
      let releasedMedia = false;
      [$('scrubberVideo'), $('coverSourceVideo'), $('frameLiveVideo'), $('frameLiveBgVideo'), el.subtitleAudioPlayer].forEach(mediaEl => {
        if (mediaEl && (mediaEl.getAttribute('src') || '').includes(encPath)) {
          mediaEl.pause();
          mediaEl.removeAttribute('src');
          mediaEl.removeAttribute('data-loaded-src');
          mediaEl.load();
          releasedMedia = true;
        }
      });
      if (releasedMedia) {
        await new Promise(r => setTimeout(r, 120));
      }
      const res = await fetch(`/api/public-files?file=${encodeURIComponent(fileName)}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Gagal menghapus berkas (HTTP ${res.status})`);
      showToast({ type: 'success', title: 'Berkas Dihapus', message: `${fileName} berhasil dihapus dari folder public/` });
      await loadAssets();
      if (typeof loadPublicBrowser === 'function') {
        await loadPublicBrowser();
      }
    } catch (err) {
      showToast({ type: 'error', title: 'Gagal Hapus', message: err.message });
    }
  }

  if (el.publicMediaTableBody) {
    el.publicMediaTableBody.addEventListener('click', async e => {
      const delBtn = e.target.closest('.btn-del-public-file');
      if (delBtn && delBtn.dataset.file) {
        await handlePublicFileDelete(delBtn.dataset.file);
      }
    });
  }

  if (el.publicSfxTableBody) {
    el.publicSfxTableBody.addEventListener('click', async e => {
      const delBtn = e.target.closest('.btn-del-public-file');
      if (delBtn && delBtn.dataset.file) {
        await handlePublicFileDelete(delBtn.dataset.file);
      }
    });
  }

  // Open Folder Handlers (Windows Explorer)
  if (el.btnOpenOutFolder) {
    el.btnOpenOutFolder.addEventListener('click', async () => {
      try {
        await fetch('/api/open-folder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ folder: 'out' })
        });
        showToast({ type: 'info', title: 'Folder out/ Dibuka', message: 'Membuka folder out/ di Windows File Explorer.' });
      } catch (err) {
        showToast({ type: 'error', title: 'Gagal Membuka Folder', message: err.message });
      }
    });
  }

  if (el.btnOpenOutFrameFolder) {
    el.btnOpenOutFrameFolder.addEventListener('click', async () => {
      try {
        await fetch('/api/open-folder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ folder: 'out-frame' })
        });
        showToast({ type: 'info', title: 'Folder Video Bingkai Dibuka', message: 'Membuka folder out/video-bingkai/ di Windows File Explorer.' });
      } catch (err) {
        showToast({ type: 'error', title: 'Gagal Membuka Folder', message: err.message });
      }
    });
  }

  if (el.btnOpenPublicFolder) {
    el.btnOpenPublicFolder.addEventListener('click', async () => {
      try {
        await fetch('/api/open-folder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ folder: 'public' })
        });
        showToast({ type: 'info', title: 'Folder public/ Dibuka', message: 'Membuka folder public/ di Windows File Explorer.' });
      } catch (err) {
        showToast({ type: 'error', title: 'Gagal Membuka Folder', message: err.message });
      }
    });
  }

  if (el.btnRefreshPublicBrowser) {
    el.btnRefreshPublicBrowser.addEventListener('click', async () => {
      await loadPublicBrowser();
      showToast({ type: 'info', title: 'Data Diperbarui', message: 'Menu Public telah disegarkan.' });
    });
  }

  // -------------------------------------------------------------
  // Custom Select Dropdown System (Anti-Slop Modern Studio Design)
  // -------------------------------------------------------------
  function upgradeSelectToCustom(selectEl) {
    if (!selectEl || selectEl.dataset.customized === 'true') return;
    selectEl.dataset.customized = 'true';

    // Create wrapper
    const wrap = document.createElement('div');
    wrap.className = 'custom-select-wrap';
    if (selectEl.id) wrap.id = 'customWrap_' + selectEl.id;

    // Inherit inline styling / layout properties
    if (selectEl.style.width) wrap.style.width = selectEl.style.width;
    if (selectEl.style.flex) wrap.style.flex = selectEl.style.flex;
    if (selectEl.style.maxWidth) wrap.style.maxWidth = selectEl.style.maxWidth;
    wrap.style.minWidth = '0';

    // Create trigger button
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'custom-select-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    if (selectEl.id) {
      const assocLabel = document.querySelector(`label[for="${selectEl.id}"]`);
      if (assocLabel && assocLabel.textContent.trim()) {
        trigger.setAttribute('aria-label', assocLabel.textContent.replace(/\s+/g, ' ').trim());
      }
    } else if (selectEl.title) {
      trigger.setAttribute('aria-label', selectEl.title);
    }
    if (selectEl.style.height) trigger.style.height = selectEl.style.height;
    if (selectEl.style.fontSize) trigger.style.fontSize = selectEl.style.fontSize;
    if (selectEl.disabled) trigger.disabled = true;

    const valueSpan = document.createElement('span');
    valueSpan.className = 'custom-select-value';

    const arrowSpan = document.createElement('span');
    arrowSpan.className = 'custom-select-arrow';
    arrowSpan.setAttribute('aria-hidden', 'true');
    arrowSpan.innerHTML = `
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="6 9 12 15 18 9"></polyline>
      </svg>
    `;

    trigger.appendChild(valueSpan);
    trigger.appendChild(arrowSpan);

    // Create dropdown menu
    const dropdown = document.createElement('div');
    dropdown.className = 'custom-select-dropdown';

    const optionsList = document.createElement('div');
    optionsList.className = 'custom-select-options';
    optionsList.setAttribute('role', 'listbox');
    dropdown.appendChild(optionsList);

    let focusedIdx = -1;

    function setFocusedOption(idx) {
      const items = Array.from(optionsList.querySelectorAll('.custom-select-option'));
      if (items.length === 0) {
        focusedIdx = -1;
        return;
      }
      const clamped = Math.max(0, Math.min(items.length - 1, idx));
      focusedIdx = clamped;
      items.forEach((it, i) => it.classList.toggle('is-focused', i === clamped));
      items[clamped]?.scrollIntoView({ block: 'nearest' });
    }

    function renderTriggerValue(match) {
      if (match && match.dataset.color) {
        valueSpan.innerHTML = `<span class="custom-select-swatch" style="width:11px;height:11px;display:inline-block;margin-right:7px;background:${match.dataset.color};color:${match.dataset.color};border-radius:50%;vertical-align:middle;box-shadow:0 0 6px currentColor;"></span><span>${escapeHtml(match.textContent)}</span>`;
      } else if (match && match.dataset.orderNum) {
        valueSpan.innerHTML = `<span class="custom-select-num">${escapeHtml(match.dataset.orderNum)}</span><span class="custom-select-val-text">${escapeHtml(match.textContent)}</span>`;
      } else if (match && match.dataset.shape) {
        valueSpan.textContent = match.textContent;
      } else {
        valueSpan.textContent = match ? match.textContent : (selectEl.value || '-- Pilih --');
      }
      const titleTxt = match
        ? (match.dataset.orderNum ? `#${match.dataset.orderNum} · ${match.textContent}` : match.textContent)
        : (selectEl.value || '');
      valueSpan.title = titleTxt;
      trigger.title = titleTxt;
    }

    function rebuildOptions() {
      optionsList.innerHTML = '';
      const opts = Array.from(selectEl.options);

      const selectedOpt = selectEl.options[selectEl.selectedIndex] || opts[0];
      renderTriggerValue(selectedOpt);

      if (opts.length === 0) {
        const emptyItem = document.createElement('div');
        emptyItem.className = 'custom-select-empty';
        emptyItem.textContent = '(Tidak ada pilihan)';
        optionsList.appendChild(emptyItem);
        return;
      }

      opts.forEach((opt, optIdx) => {
        const item = document.createElement('div');
        const isSelected = opt.value === selectEl.value || (!selectEl.value && opt === selectedOpt);
        item.className = 'custom-select-option' + (isSelected ? ' is-selected' : '');
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', isSelected ? 'true' : 'false');
        item.dataset.value = opt.value;
        item.dataset.index = String(optIdx);

        if (opt.dataset.color || opt.dataset.sub || opt.dataset.shape) {
          item.classList.add('has-rich-meta');
          const richLeft = document.createElement('div');
          richLeft.className = 'custom-select-rich-left';

          if (opt.dataset.color) {
            const swatch = document.createElement('span');
            swatch.className = 'custom-select-swatch';
            swatch.style.background = opt.dataset.color;
            swatch.style.color = opt.dataset.color;
            if (opt.dataset.bg === '#F8FAFC') {
              swatch.style.borderColor = '#cbd5e1';
            }
            richLeft.appendChild(swatch);
          } else if (opt.dataset.shape) {
          }

          const labelBox = document.createElement('div');
          labelBox.className = 'custom-select-label-box';

          const mainLabel = document.createElement('span');
          mainLabel.className = 'custom-select-main-label';
          mainLabel.textContent = opt.textContent;
          labelBox.appendChild(mainLabel);

          if (opt.dataset.sub) {
            const subLabel = document.createElement('span');
            subLabel.className = 'custom-select-sub-label';
            subLabel.textContent = opt.dataset.sub;
            labelBox.appendChild(subLabel);
          }

          richLeft.appendChild(labelBox);
          item.appendChild(richLeft);
        } else if (opt.dataset.orderNum) {
          const numberedWrap = document.createElement('span');
          numberedWrap.className = 'custom-select-opt-numbered';
          const numBadge = document.createElement('span');
          numBadge.className = 'custom-select-num';
          numBadge.textContent = opt.dataset.orderNum;
          const textSpan = document.createElement('span');
          textSpan.className = 'custom-select-opt-text';
          textSpan.textContent = opt.textContent;
          numberedWrap.appendChild(numBadge);
          numberedWrap.appendChild(textSpan);
          item.appendChild(numberedWrap);
        } else {
          const textSpan = document.createElement('span');
          textSpan.textContent = opt.textContent;
          item.appendChild(textSpan);
        }

        if (isSelected) {
          const checkSpan = document.createElement('span');
          checkSpan.className = 'custom-select-check';
          checkSpan.innerHTML = svgIcon('check');
          item.appendChild(checkSpan);
        }

        item.addEventListener('click', e => {
          e.stopPropagation();
          selectEl.value = opt.value;
          syncState();
          selectEl.dispatchEvent(new Event('change', { bubbles: true }));
          closeDropdown();
        });

        optionsList.appendChild(item);
      });
    }

    function syncState() {
      const opts = Array.from(selectEl.options);
      let match = opts.find(o => o.value === selectEl.value);
      if (!match && selectEl.selectedIndex >= 0) match = selectEl.options[selectEl.selectedIndex];

      renderTriggerValue(match);
      trigger.disabled = selectEl.disabled;

      optionsList.querySelectorAll('.custom-select-option').forEach(item => {
        const isMatch = item.dataset.value === String(selectEl.value);
        item.classList.toggle('is-selected', isMatch);
        item.setAttribute('aria-selected', isMatch ? 'true' : 'false');
        let check = item.querySelector('.custom-select-check');
        if (isMatch && !check) {
          const c = document.createElement('span');
          c.className = 'custom-select-check';
          c.innerHTML = svgIcon('check');
          item.appendChild(c);
        } else if (!isMatch && check) {
          check.remove();
        }
      });
    }

    selectEl._syncCustomSelect = syncState;
    selectEl._rebuildCustomSelect = rebuildOptions;

    // Observe changes to select's children (<option> additions/removals)
    const observer = new MutationObserver(() => {
      rebuildOptions();
      syncState();
    });
    observer.observe(selectEl, { childList: true, subtree: true });

    // Intercept property setter for .value so programmatic assignments sync trigger
    const valDescriptor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
    if (valDescriptor && !selectEl._valueIntercepted) {
      selectEl._valueIntercepted = true;
      Object.defineProperty(selectEl, 'value', {
        get() {
          return valDescriptor.get.call(this);
        },
        set(v) {
          valDescriptor.set.call(this, v);
          syncState();
        }
      });
    }

    function openDropdown() {
      document.querySelectorAll('.custom-select-wrap.is-open').forEach(w => {
        if (w !== wrap) {
          w.classList.remove('is-open');
          w.querySelector('.custom-select-trigger')?.setAttribute('aria-expanded', 'false');
        }
      });
      syncState();
      wrap.classList.add('is-open');
      trigger.setAttribute('aria-expanded', 'true');
      setFocusedOption(selectEl.selectedIndex >= 0 ? selectEl.selectedIndex : 0);
    }

    function closeDropdown() {
      wrap.classList.remove('is-open');
      trigger.setAttribute('aria-expanded', 'false');
      optionsList.querySelectorAll('.custom-select-option.is-focused').forEach(it => it.classList.remove('is-focused'));
      focusedIdx = -1;
    }

    function toggleDropdown() {
      if (wrap.classList.contains('is-open')) {
        closeDropdown();
      } else {
        openDropdown();
      }
    }

    trigger.addEventListener('click', e => {
      e.stopPropagation();
      toggleDropdown();
    });

    trigger.addEventListener('keydown', e => {
      const isOpen = wrap.classList.contains('is-open');
      const optCount = selectEl.options.length;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (!isOpen) openDropdown();
        else setFocusedOption(focusedIdx + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (!isOpen) openDropdown();
        else setFocusedOption(focusedIdx - 1);
      } else if (e.key === 'Home' && isOpen) {
        e.preventDefault();
        setFocusedOption(0);
      } else if (e.key === 'End' && isOpen) {
        e.preventDefault();
        setFocusedOption(optCount - 1);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!isOpen) {
          openDropdown();
        } else {
          if (focusedIdx >= 0 && selectEl.options[focusedIdx]) {
            const nextVal = selectEl.options[focusedIdx].value;
            selectEl.value = nextVal;
            syncState();
            selectEl.dispatchEvent(new Event('change', { bubbles: true }));
          }
          closeDropdown();
        }
      } else if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        e.stopPropagation();
        closeDropdown();
      } else if (e.key === 'Tab' && isOpen) {
        closeDropdown();
      }
    });

    selectEl.addEventListener('change', () => {
      syncState();
    });

    // Hide native select visually but keep in DOM for forms
    selectEl.style.position = 'absolute';
    selectEl.style.opacity = '0';
    selectEl.style.pointerEvents = 'none';
    selectEl.style.width = '1px';
    selectEl.style.height = '1px';
    selectEl.style.overflow = 'hidden';
    selectEl.style.clip = 'rect(0 0 0 0)';
    selectEl.tabIndex = -1;

    // Insert into DOM
    selectEl.parentNode.insertBefore(wrap, selectEl);
    wrap.appendChild(selectEl);
    wrap.appendChild(trigger);
    wrap.appendChild(dropdown);

    rebuildOptions();
  }

  // Global click-outside closer for custom selects
  document.addEventListener('click', e => {
    if (!e.target.closest('.custom-select-wrap')) {
      document.querySelectorAll('.custom-select-wrap.is-open').forEach(w => w.classList.remove('is-open'));
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      const openSelects = document.querySelectorAll('.custom-select-wrap.is-open');
      if (openSelects.length > 0) {
        openSelects.forEach(w => {
          w.classList.remove('is-open');
          w.querySelector('.custom-select-trigger')?.setAttribute('aria-expanded', 'false');
        });
        return;
      }
      const toolsWrap = $('headerToolsWrap');
      if (toolsWrap?.classList.contains('is-open')) {
        toolsWrap.classList.remove('is-open');
        $('btnToggleHeaderTools')?.setAttribute('aria-expanded', 'false');
        return;
      }
      const confirmOpen = $('modalConfirmDialog')?.style.display === 'flex';
      const promptOpen = $('modalPromptDialog')?.style.display === 'flex';
      if (!confirmOpen && !promptOpen) {
        [
          el.modalImportGemini,
          el.modalBatchRender,
          el.modalGDriveSettings,
          $('modalGDriveConfig'),
          el.modalCoverPreview,
          el.modalStillPreview,
          $('modalRenderConfirm'),
        ].forEach(m => {
          if (m && m.style.display === 'flex') m.style.display = 'none';
        });
      }
    }
  });

  function initAllCustomSelects() {
    document.querySelectorAll('select.input, select').forEach(sel => {
      if (sel.getAttribute('aria-hidden') === 'true' || sel.style.display === 'none') return;
      upgradeSelectToCustom(sel);
    });
  }

  async function loadAppConfig() {
    try {
      const res = await fetch('/api/config');
      if (res.ok) {
        const cfg = await res.json();
        if (cfg.defaultWatermark) {
          state.defaultWatermark = cfg.defaultWatermark;
        }
        // Sync GPU render toggle checkbox dengan nilai dari config.json
        const gpuEnabled = !!cfg.enableGpuRender;
        const chk = document.getElementById('chkGpuRender');
        const row = document.getElementById('gpuRenderToggleRow');
        if (chk) chk.checked = gpuEnabled;
        if (row) row.classList.toggle('gpu-active', gpuEnabled);
      }
    } catch (_) { }
  }

  // -------------------------------------------------------------
  // Fitur Pintar VO: Pipeline 1-Klik (Trim Napas + Whisper + Auto-Correct Naskah)
  // -------------------------------------------------------------
  el.btnSmartProcessVO?.addEventListener('click', async () => {
    const filename = el.selectVoiceOver?.value;
    if (!filename) {
      showToast({ type: 'warn', title: 'Pilih Audio', message: 'Pilih file audio Voice Over terlebih dahulu pada dropdown.' });
      return;
    }
    syncFormToVariant();
    const v = state.currentProduct?.variants?.[state.activeVariantKey];
    const referenceScript = el.inputReferenceScript?.value.trim() || v?.voiceOverScript || '';

    const origHtml = el.btnSmartProcessVO.innerHTML;
    el.btnSmartProcessVO.disabled = true;
    el.btnSmartProcessVO.innerHTML = `<span style="display:inline-block; animation:spin 0.8s linear infinite;">⏳</span> Memproses VO...`;

    // Lepas lock audio di browser agar Windows tidak memblokir penimpaan file
    try {
      if (el.subtitleAudioPlayer) {
        el.subtitleAudioPlayer.pause();
        el.subtitleAudioPlayer.removeAttribute('src');
        el.subtitleAudioPlayer.load();
      }
    } catch (_) { }

    try {
      const res = await fetch('/api/smart-process-vo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename,
          model: 'small',
          referenceScript,
          doTrim: true
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memulai pemrosesan pintar VO');

      showToast({
        type: 'info',
        title: '⚡ Pipeline Cerdas VO Dimulai',
        message: 'Tahap: 1. Pangkas hening → 2. Whisper transkrip → 3. Auto-koreksi naskah. Pantau di monitor log.',
        duration: 5000
      });
    } catch (err) {
      showToast({ type: 'error', title: 'Gagal Memproses VO', message: err.message });
      el.btnSmartProcessVO.disabled = false;
      el.btnSmartProcessVO.innerHTML = origHtml;
    }
  });

  // -------------------------------------------------------------
  // Fitur 3: Auto-Cut Jeda Napas (Silence Remover via FFmpeg)
  // -------------------------------------------------------------
  el.btnTrimSilence?.addEventListener('click', async () => {
    const filename = el.selectVoiceOver?.value;
    if (!filename) {
      showToast({ type: 'warn', title: 'Pilih Audio', message: 'Pilih file audio Voice Over terlebih dahulu.' });
      return;
    }
    const origHtml = el.btnTrimSilence.innerHTML;
    el.btnTrimSilence.disabled = true;
    el.btnTrimSilence.innerHTML = `${svgIcon('scissors')} Memotong jeda...`;

    // Lepas lock audio di browser agar Windows tidak memblokir penimpaan file
    try {
      if (el.subtitleAudioPlayer) {
        el.subtitleAudioPlayer.pause();
        el.subtitleAudioPlayer.removeAttribute('src');
        el.subtitleAudioPlayer.load();
      }
    } catch (_) { }

    try {
      const res = await fetch('/api/trim-silence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memotong jeda napas');

      await loadAssets();
      if (typeof loadPublicBrowser === 'function') {
        await loadPublicBrowser();
      }
      showToast({
        type: 'success',
        title: 'Jeda Napas Dipangkas!',
        message: `Durasi: ${data.oldDuration}s → ${data.newDuration}s (hemat ${data.savedSec}s).`,
      });

      const okRetranscribe = await showConfirmDialog({
        title: 'Sinkronkan Ulang Subtitle Whisper?',
        message: `Durasi audio berubah dari <strong>${data.oldDuration}s</strong> menjadi <strong>${data.newDuration}s</strong>.`,
        subtext: 'Jalankan transkrip ulang otomatis agar timing kata subtitle karaoke pas 100% dengan audio baru?',
        confirmText: 'Ya, Transkrip Ulang',
        cancelText: 'Nanti Saja',
      });
      if (okRetranscribe) {
        await fetch('/api/transcribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename: data.filename }),
        });
        showToast({ type: 'info', title: 'Transkripsi Berjalan', message: 'Whisper AI sedang menyelaraskan ulang subtitle...' });
      }
    } catch (err) {
      showToast({ type: 'error', title: 'Gagal Memotong Audio', message: err.message });
    } finally {
      el.btnTrimSilence.disabled = false;
      el.btnTrimSilence.innerHTML = origHtml;
    }
  });

  // -------------------------------------------------------------
  // Fitur 6: Paket Siap Posting — Caption TikTok Singkat & Padat
  // -------------------------------------------------------------
  function buildAutoTiktokCaption(prod, v) {
    const hook = v?.hookHighlight || v?.hookLine1 || prod?.name || 'Solusi praktis terbaik';
    const isV2 = state.activeVariantKey === 'v2';
    // Alternatif CTA interaktif & engagement tanpa repetisi "cek keranjang kuning"
    const callout = isV2
      ? 'Save dulu videonya biar gak kelupaan pas butuh nanti ya! 📌'
      : 'Kalian ada yang punya masalah sama juga? Coba sharing di komen yuk! 👇';
    const slugTag = (prod?.id || 'racuntiktok').replace(/[^a-z0-9]/gi, '').toLowerCase();
    return `${hook}! ✨\n${callout}\n#${slugTag} #racuntiktok #fyp`;
  }

  el.btnAutoGenCaption?.addEventListener('click', () => {
    if (!state.currentProduct) return;
    syncFormToVariant();
    const v = state.currentProduct.variants?.[state.activeVariantKey];
    if (!v) return;
    const generated = buildAutoTiktokCaption(state.currentProduct, v);
    if (el.inputTiktokCaption) {
      el.inputTiktokCaption.value = generated;
    }
    v.tiktokCaption = generated;
    triggerAutoSave();
    showToast({ type: 'success', title: 'Caption TikTok Dibuat', message: 'Caption & hashtag otomatis telah dirangkai.' });
  });

  el.btnCopyTiktokCaption?.addEventListener('click', async () => {
    const v = state.currentProduct?.variants?.[state.activeVariantKey];
    let text = el.inputTiktokCaption?.value.trim();
    if (!text && state.currentProduct && v) {
      text = buildAutoTiktokCaption(state.currentProduct, v);
      if (el.inputTiktokCaption) el.inputTiktokCaption.value = text;
    }
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      showToast({ type: 'success', title: 'Caption Tersalin!', message: 'Siap di-paste langsung saat posting di TikTok.' });
    } catch (_) {
      el.inputTiktokCaption?.select();
      document.execCommand('copy');
      showToast({ type: 'success', title: 'Caption Tersalin!', message: 'Siap di-paste ke TikTok.' });
    }
  });

  el.inputTiktokCaption?.addEventListener('input', () => {
    syncFormToVariant();
    triggerAutoSave();
  });

  // -------------------------------------------------------------
  // Fitur 5: Antrean Render Multi-Produk (Batch Render Queue)
  // -------------------------------------------------------------
  function renderBatchProductCheckboxes() {
    if (!el.batchProductList) return;
    el.batchProductList.innerHTML = '';
    const list = state.products || [];
    if (list.length === 0) {
      el.batchProductList.innerHTML = '<div style="font-size: 12px; color: var(--text-faint); padding: 8px;">Belum ada produk di folder products/.</div>';
      return;
    }
    list.forEach(p => {
      const row = document.createElement('label');
      row.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding: 8px 10px; border-radius: 6px; background: rgba(255,255,255,0.03); cursor: pointer; font-size: 12px;';
      row.innerHTML = `
        <div style="display: flex; align-items: center; gap: 8px;">
          <input type="checkbox" class="batch-prod-chk" value="${escapeHtml(p.id)}" checked>
          <strong style="color: #fff;">${escapeHtml(p.name)}</strong>
          <code style="font-size: 11px; color: var(--text-faint);">${escapeHtml(p.id)}</code>
        </div>
        <span class="pill emerald" style="font-size: 10px;">${p.variantsCount || 2} varian</span>
      `;
      el.batchProductList.appendChild(row);
    });
  }

  el.btnOpenBatchModal?.addEventListener('click', async () => {
    await flushPendingAutoSave();
    await loadProductsList({ preserveActive: true });
    renderBatchProductCheckboxes();
    if (el.batchQueueStatus) el.batchQueueStatus.style.display = 'none';
    if (el.modalBatchRender) el.modalBatchRender.style.display = 'flex';
  });

  const closeBatchModal = () => {
    if (el.modalBatchRender) el.modalBatchRender.style.display = 'none';
  };
  el.btnCloseBatchModal?.addEventListener('click', closeBatchModal);
  el.btnCancelBatchModal?.addEventListener('click', closeBatchModal);

  el.btnBatchSelectAll?.addEventListener('click', () => {
    document.querySelectorAll('.batch-prod-chk').forEach(c => { c.checked = true; });
  });
  el.btnBatchSelectNone?.addEventListener('click', () => {
    document.querySelectorAll('.batch-prod-chk').forEach(c => { c.checked = false; });
  });

  function waitForRenderComplete() {
    return new Promise((resolve, reject) => {
      const checkInterval = setInterval(async () => {
        try {
          const res = await fetch('/api/status');
          if (!res.ok) return;
          const st = await res.json();
          if (!st.isRendering) {
            clearInterval(checkInterval);
            if (st.cancelled || st.progress?.step === 'cancelled' || st.step === 'cancelled') {
              reject(new Error('Render dibatalkan oleh pengguna'));
            } else if (st.lastError || st.progress?.step === 'error' || st.step === 'error') {
              reject(new Error(st.lastError || st.progress?.step || st.error || 'Render gagal'));
            } else {
              resolve(st);
            }
          }
        } catch (_) { }
      }, 1500);
    });
  }

  el.btnStartBatchRender?.addEventListener('click', async () => {
    const selectedIds = Array.from(document.querySelectorAll('.batch-prod-chk:checked')).map(c => c.value);
    if (selectedIds.length === 0) {
      showToast({ type: 'warn', title: 'Antrean Kosong', message: 'Pilih minimal 1 produk untuk dirender.' });
      return;
    }

    const variantScope = el.selectBatchVariants?.value || 'both';
    const fps = parseInt(el.selectBatchFps?.value || '60', 10);
    const quality = el.selectBatchQuality?.value || 'balanced';
    const autoUploadGdrive = Boolean(el.chkBatchUploadGdrive?.checked);

    el.btnStartBatchRender.disabled = true;
    if (el.batchQueueStatus) {
      el.batchQueueStatus.style.display = 'block';
      el.batchQueueStatus.className = 'feedback-banner warn';
    }

    let successCount = 0;
    try {
      for (let i = 0; i < selectedIds.length; i++) {
        const pid = selectedIds[i];
        const qLabel = quality === 'high' ? 'Tinggi' : (quality === 'eco' ? 'Hemat' : 'Standar');
        if (el.batchQueueStatus) {
          el.batchQueueStatus.textContent = `Memproses (${i + 1}/${selectedIds.length}): Merender "${pid}" (${variantScope.toUpperCase()}, ${fps}fps, ${qLabel})...`;
        }
        appendLog(`[BATCH QUEUE] (${i + 1}/${selectedIds.length}) Memulai render '${pid}' (${fps}fps, ${qLabel})...`, true);

        const res = await fetch('/api/render', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productId: pid,
            target: variantScope === 'both' ? 'all' : variantScope,
            fps,
            quality,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `Gagal memulai render ${pid}`);

        // Tunggu hingga proses render produk ini selesai
        const renderStatus = await waitForRenderComplete();
        successCount++;

        // Jika opsi auto-upload GDrive dicentang, unggah SEMUA video hasil render (v1 & v2)
        if (autoUploadGdrive) {
          await loadVideos();

          // Kumpulkan semua file video yang dihasilkan untuk produk ini
          let videosToUpload = [];
          if (Array.isArray(renderStatus?.lastOutputs) && renderStatus.lastOutputs.length > 0) {
            videosToUpload = [...renderStatus.lastOutputs];
          } else {
            // Fallback cerdas: cari video yang sesuai dari state.videos (tanpa mengunggah video produk lain)
            const prod = (state.products || []).find(p => p.id === pid);
            const titlePrefix = (prod?.name || pid).toLowerCase().slice(0, 15);
            const matchingVids = (state.videos || []).filter(v =>
              v.name.toLowerCase().includes(pid.toLowerCase()) ||
              v.name.toLowerCase().includes(titlePrefix)
            );
            if (matchingVids.length > 0) {
              if (variantScope === 'both') {
                videosToUpload = matchingVids.slice(0, 2).map(v => v.name).reverse();
              } else {
                videosToUpload = [matchingVids[0].name];
              }
            }
          }

          appendLog(`[BATCH GDRIVE] Total ${videosToUpload.length} varian video disiapkan untuk diunggah ke Google Drive: ${videosToUpload.join(', ')}`, true);

          for (let vi = 0; vi < videosToUpload.length; vi++) {
            const vidName = videosToUpload[vi];
            if (el.batchQueueStatus) {
              el.batchQueueStatus.textContent = `☁️ [${i + 1}/${selectedIds.length}] Mengunggah varian (${vi + 1}/${videosToUpload.length}): "${vidName}" ke Google Drive...`;
            }
            appendLog(`[BATCH GDRIVE] Mengunggah (${vi + 1}/${videosToUpload.length}) "${vidName}" ke Google Drive...`, true);

            try {
              const upRes = await fetch('/api/gdrive-upload', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ videoName: vidName }),
              });
              const upData = await upRes.json().catch(() => ({}));
              if (!upRes.ok || upData.error) {
                appendLog(`[BATCH GDRIVE WARN] Gagal mengunggah "${vidName}": ${upData.error || 'Terjadi kesalahan saat upload'}`);
              } else {
                appendLog(`[BATCH GDRIVE OK] Sukses terunggah: "${vidName}"`);
              }
            } catch (upErr) {
              appendLog(`[BATCH GDRIVE ERROR] Error saat upload "${vidName}": ${upErr.message}`);
            }
          }
        }
      }

      if (el.batchQueueStatus) {
        el.batchQueueStatus.className = 'feedback-banner success';
        el.batchQueueStatus.textContent = `✅ Selesai! ${successCount} dari ${selectedIds.length} produk berhasil dirender.`;
      }
      showToast({
        type: 'success',
        title: 'Antrean Batch Selesai!',
        message: `${successCount} produk telah selesai dirender.`,
      });
      await loadVideos();
    } catch (err) {
      if (el.batchQueueStatus) {
        el.batchQueueStatus.className = 'feedback-banner error';
        el.batchQueueStatus.textContent = `❌ Terhenti pada antrean: ${err.message}`;
      }
    } finally {
      el.btnStartBatchRender.disabled = false;
    }
  });

  // ===========================================================================
  // REDESIGN UI/UX HANDLERS:
  // 1. Sub-Tab Alur Kerja (1. Audio & Desain -> 2. Storyboard -> 3. Output)
  // 2. Pemutar Layar HP (Mode Live Frame ⇄ Mode Video Render)
  // 3. Visual Source Scrubber (Klip Video Mentah Trimmer)
  // 4. Monitor Render Drawer (Auto-Expanding)
  // ===========================================================================

  function initWorkflowSubTabs() {
    const tabs = $('workflowTabs');
    if (!tabs) return;

    function setPane(paneId) {
      document.querySelectorAll('#workflowTabs .wf-tab').forEach(b => {
        b.classList.toggle('active', b.dataset.pane === paneId);
      });
      document.querySelectorAll('.wf-pane').forEach(p => {
        p.classList.toggle('active', p.dataset.pane === paneId);
      });
      try { localStorage.setItem('studio.activeWorkflowPane', paneId); } catch (_) { }
    }

    tabs.addEventListener('click', e => {
      const b = e.target.closest('.wf-tab');
      if (b && b.dataset.pane) setPane(b.dataset.pane);
    });

    document.addEventListener('click', e => {
      const nextBtn = e.target.closest('[data-goto-pane]');
      if (nextBtn && nextBtn.dataset.gotoPane) {
        setPane(nextBtn.dataset.gotoPane);
      }
    });

    $('btnPaneStartRender')?.addEventListener('click', () => {
      if (el.btnStartRender) el.btnStartRender.click();
    });

    const saved = (() => {
      try { return localStorage.getItem('studio.activeWorkflowPane'); } catch (_) { return null; }
    })() || 'design';
    setPane(saved);
  }

  function initPlayerModeSwitcher() {
    const seg = $('playerModeSeg');
    if (!seg) return;

    seg.addEventListener('click', e => {
      const b = e.target.closest('button[data-mode]');
      if (!b) return;
      const mode = b.dataset.mode;
      seg.querySelectorAll('button').forEach(btn => {
        btn.classList.toggle('active', btn === b);
      });
      document.querySelectorAll('.player-mode-pane').forEach(p => {
        p.classList.toggle('active', p.dataset.mode === mode);
      });
      try { localStorage.setItem('studio.playerMode', mode); } catch (_) { }
    });

    const savedMode = (() => {
      try { return localStorage.getItem('studio.playerMode'); } catch (_) { return null; }
    })() || 'live';
    const activeBtn = seg.querySelector(`button[data-mode="${savedMode}"]`);
    if (activeBtn) activeBtn.click();
  }

  function initSourceScrubber() {
    const video = $('scrubberVideo');
    const emptyMsg = $('scrubberEmpty');
    const range = $('scrubberRange');
    const timeEl = $('scrubberTime');
    const durEl = $('scrubberDur');
    const playBtn = $('scrubberPlay');
    const clipSeg = $('scrubberClipSeg');
    const btnSetStart = $('scrubberSetStart');
    const btnSetEnd = $('scrubberSetEnd');
    const btnSetUnmuteStart = $('scrubberSetUnmuteStart');
    const btnSetUnmuteEnd = $('scrubberSetUnmuteEnd');
    const btnJump = $('scrubberJump');

    if (!video || !range) return;

    let targetClipIdx = 0;

    function formatScrubTime(sec) {
      if (!isFinite(sec) || sec < 0) sec = 0;
      const m = Math.floor(sec / 60);
      const s = (sec % 60).toFixed(1).padStart(4, '0');
      return `${m}:${s}`;
    }

    function resolveActiveScrubberVideo() {
      const v = state.currentProduct?.variants?.[state.activeVariantKey];
      const clipSrc = v?.clips?.[targetClipIdx]?.src;
      return clipSrc || el.selectProductVideo?.value || state.currentProduct?.videoSource || '';
    }

    function syncScrubberSource() {
      const vidName = resolveActiveScrubberVideo();
      if (!vidName) {
        video.pause();
        video.removeAttribute('src');
        video.removeAttribute('data-loaded-src');
        video.load();
        if (emptyMsg) {
          emptyMsg.style.display = 'flex';
          emptyMsg.textContent = 'Pilih file video produk mentah di panel atas.';
        }
        range.max = '0';
        range.value = '0';
        if (durEl) durEl.textContent = '/ 0:00.0';
        if (timeEl) timeEl.textContent = '0:00.0';
        for (let i = 0; i < 4; i++) {
          const m = $(`smClip${i}`);
          if (m) m.style.display = 'none';
        }
        return;
      }

      const encodedUrl = `/public/${encodePublicPath(vidName)}`;
      if (video.getAttribute('data-loaded-src') !== encodedUrl) {
        video.setAttribute('data-loaded-src', encodedUrl);
        video.src = encodedUrl;
        video.load();
        if (emptyMsg) emptyMsg.style.display = 'none';
      }
    }

    function updateScrubberMarkers() {
      const v = state.currentProduct?.variants?.[state.activeVariantKey];
      const clips = v?.clips || [];
      const activeVid = resolveActiveScrubberVideo();
      const fallbackMain = el.selectProductVideo?.value || state.currentProduct?.videoSource || '';
      const totalDur = video.duration || 0;
      if (totalDur <= 0 || !activeVid) {
        for (let i = 0; i < 4; i++) {
          const m = $(`smClip${i}`);
          if (m) m.style.display = 'none';
        }
        return;
      }

      for (let i = 0; i < 4; i++) {
        const m = $(`smClip${i}`);
        if (!m) continue;
        const c = clips[i];
        const cVid = c?.src || fallbackMain;
        if (c && cVid === activeVid && c.endSec > c.startSec) {
          const leftPct = Math.max(0, Math.min(100, (c.startSec / totalDur) * 100));
          const widthPct = Math.max(0.5, Math.min(100 - leftPct, ((c.endSec - c.startSec) / totalDur) * 100));
          m.style.left = `${leftPct}%`;
          m.style.width = `${widthPct}%`;
          m.style.display = 'block';
        } else {
          m.style.display = 'none';
        }
      }
    }

    video.addEventListener('loadedmetadata', () => {
      range.max = String(video.duration || 0);
      if (durEl) durEl.textContent = `/ ${formatScrubTime(video.duration || 0)}`;
      range.value = String(video.currentTime || 0);
      if (timeEl) timeEl.textContent = formatScrubTime(video.currentTime || 0);
      updateScrubberMarkers();
    });

    video.addEventListener('timeupdate', () => {
      range.value = String(video.currentTime || 0);
      if (timeEl) timeEl.textContent = formatScrubTime(video.currentTime || 0);
    });

    video.addEventListener('play', () => {
      if (playBtn) playBtn.textContent = '||';
    });

    video.addEventListener('pause', () => {
      if (playBtn) playBtn.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-play"></use></svg>`;
    });

    range.addEventListener('input', () => {
      const t = parseFloat(range.value) || 0;
      video.currentTime = t;
      if (timeEl) timeEl.textContent = formatScrubTime(t);
    });

    playBtn?.addEventListener('click', () => {
      if (video.paused) video.play().catch(() => { });
      else video.pause();
    });

    $('scrubberBack')?.addEventListener('click', () => {
      video.currentTime = Math.max(0, video.currentTime - 1);
    });
    $('scrubberStepBack')?.addEventListener('click', () => {
      video.currentTime = Math.max(0, video.currentTime - 0.1);
    });
    $('scrubberStepFwd')?.addEventListener('click', () => {
      video.currentTime = Math.min(video.duration || 0, video.currentTime + 0.1);
    });
    $('scrubberFwd')?.addEventListener('click', () => {
      video.currentTime = Math.min(video.duration || 0, video.currentTime + 1);
    });

    clipSeg?.addEventListener('click', e => {
      const b = e.target.closest('button[data-clip]');
      if (!b) return;
      targetClipIdx = parseInt(b.dataset.clip, 10);
      clipSeg.querySelectorAll('button').forEach(btn => btn.classList.toggle('active', btn === b));
      syncScrubberSource();
      updateScrubberMarkers();
    });

    btnSetStart?.addEventListener('click', () => {
      const cur = parseFloat(video.currentTime.toFixed(1)) || 0;
      const startInp = document.querySelector(`.clip-time-input[data-clip="${targetClipIdx}"][data-field="start"]`);
      if (startInp) {
        startInp.value = formatTimeDisplay(cur);
        startInp.dispatchEvent(new Event('change', { bubbles: true }));
        showToast({
          type: 'success',
          title: `Babak ${targetClipIdx + 1} Mulai Di-set`,
          message: `Detik mulai diatur ke ${cur.toFixed(1)}s`,
          duration: 2500
        });
      }
    });

    btnSetEnd?.addEventListener('click', () => {
      const cur = parseFloat(video.currentTime.toFixed(1)) || 0;
      const endInp = document.querySelector(`.clip-time-input[data-clip="${targetClipIdx}"][data-field="end"]`);
      if (endInp) {
        endInp.value = formatTimeDisplay(cur);
        endInp.dispatchEvent(new Event('change', { bubbles: true }));
        showToast({
          type: 'success',
          title: `Babak ${targetClipIdx + 1} Selesai Di-set`,
          message: `Detik selesai diatur ke ${cur.toFixed(1)}s`,
          duration: 2500
        });
      }
    });

    btnSetUnmuteStart?.addEventListener('click', () => {
      const cur = parseFloat(video.currentTime.toFixed(1)) || 0;
      const uStartInp = document.querySelector(`.clip-unmute-start[data-clip="${targetClipIdx}"]`);
      const audioToggle = document.querySelector(`.clip-audio-toggle[data-clip="${targetClipIdx}"]`);
      if (audioToggle && audioToggle.dataset.muted !== 'false') {
        audioToggle.click(); // otomatis aktifkan suara asli babak ini
      }
      if (uStartInp) {
        uStartInp.value = cur.toFixed(1);
        uStartInp.dispatchEvent(new Event('change', { bubbles: true }));
        showToast({
          type: 'success',
          title: `Babak ${targetClipIdx + 1} Unmute Mulai`,
          message: `Suara asli aktif mulai detik ${cur.toFixed(1)}s`,
          duration: 2500
        });
      }
    });

    btnSetUnmuteEnd?.addEventListener('click', () => {
      const cur = parseFloat(video.currentTime.toFixed(1)) || 0;
      const uEndInp = document.querySelector(`.clip-unmute-end[data-clip="${targetClipIdx}"]`);
      if (uEndInp) {
        uEndInp.value = cur.toFixed(1);
        uEndInp.dispatchEvent(new Event('change', { bubbles: true }));
        showToast({
          type: 'success',
          title: `Babak ${targetClipIdx + 1} Unmute Selesai`,
          message: `Suara asli selesai di detik ${cur.toFixed(1)}s`,
          duration: 2500
        });
      }
    });

    btnJump?.addEventListener('click', () => {
      const v = state.currentProduct?.variants?.[state.activeVariantKey];
      const clip = v?.clips?.[targetClipIdx];
      if (clip) {
        video.currentTime = clip.startSec || 0;
        video.play().catch(() => { });
      }
    });

    // Keyboard shortcuts inside scrubber
    $('sourceScrubber')?.addEventListener('keydown', e => {
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        playBtn?.click();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        video.currentTime = Math.max(0, video.currentTime - 1);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        video.currentTime = Math.min(video.duration || 0, video.currentTime + 1);
      } else if (e.key === 'i' || e.key === 'I') {
        e.preventDefault();
        btnSetStart?.click();
      } else if (e.key === 'o' || e.key === 'O') {
        e.preventDefault();
        btnSetEnd?.click();
      }
    });

    // Klik langsung pada marker babak di scrubber timeline
    for (let i = 0; i < 4; i++) {
      const m = $(`smClip${i}`);
      m?.addEventListener('click', e => {
        e.stopPropagation();
        targetClipIdx = i;
        clipSeg?.querySelectorAll('button').forEach(btn => {
          btn.classList.toggle('active', parseInt(btn.dataset.clip, 10) === i);
        });
        const v = state.currentProduct?.variants?.[state.activeVariantKey];
        const clip = v?.clips?.[i];
        if (clip) {
          video.currentTime = clip.startSec || 0;
          if (timeEl) timeEl.textContent = formatScrubTime(video.currentTime);
          range.value = String(video.currentTime);
        }
      });
    }

    document.addEventListener('clipsUpdated', updateScrubberMarkers);
    document.addEventListener('productLoaded', updateScrubberMarkers);
    document.addEventListener('change', e => {
      if (e.target.matches('.clip-video-select')) {
        syncScrubberSource();
        updateScrubberMarkers();
      }
    });

    el.selectProductVideo?.addEventListener('change', syncScrubberSource);
    document.addEventListener('productLoaded', syncScrubberSource);
    setTimeout(syncScrubberSource, 400);
  }

  function initMonitorDrawer() {
    const drawer = $('monitorDrawer');
    const toggle = $('monitorToggle');
    if (!drawer || !toggle) return;

    toggle.addEventListener('click', () => {
      const isOpen = drawer.dataset.open === 'true';
      drawer.dataset.open = isOpen ? 'false' : 'true';
      toggle.setAttribute('aria-expanded', !isOpen);
      try { localStorage.setItem('studio.monitorDrawerOpen', !isOpen ? '1' : '0'); } catch (_) { }
    });

    const saved = (() => {
      try { return localStorage.getItem('studio.monitorDrawerOpen'); } catch (_) { return null; }
    })() || '0';
    drawer.dataset.open = saved === '1' ? 'true' : 'false';
    toggle.setAttribute('aria-expanded', saved === '1');
  }

  // ===========================================================================
  // TAB 4: GABUNG VIDEO (FOLDER TERPISAH merger/inputs & merger/outputs)
  // ===========================================================================
  const mergerState = {
    inputs: [],
    outputs: [],
    searchQuery: '',
    queue: [],
    isMerging: false,
    lastResult: null,
  };

  async function loadMergerSources() {
    const listEl = $('mergerSourceList');
    if (!listEl) return;
    try {
      const res = await fetch('/api/merger/sources');
      const rawText = await res.text();
      if (res.status === 404) {
        throw new Error('Endpoint /api/merger belum aktif di memori server. Silakan restart server.');
      }
      let data = {};
      try { data = JSON.parse(rawText); } catch {
        throw new Error(`Respons server tidak valid (${res.status}): ${rawText.slice(0, 120)}`);
      }
      if (!res.ok) throw new Error(data.error || 'Gagal memuat folder merger');
      mergerState.inputs = Array.isArray(data.inputs) ? data.inputs : [];
      mergerState.outputs = Array.isArray(data.outputs) ? data.outputs : [];
      renderMergerSources();
      renderMergerOutputs();
    } catch (err) {
      listEl.innerHTML = `<div class="merger-empty-state" style="border:none;color:#f87171;">Gagal memuat daftar video: ${escapeHtml(err.message)}</div>`;
    }
  }

  function renderMergerSources() {
    const listEl = $('mergerSourceList');
    if (!listEl) return;
    const q = mergerState.searchQuery.trim().toLowerCase();
    const filtered = mergerState.inputs.filter(item => {
      if (q && !item.fileName.toLowerCase().includes(q)) return false;
      return true;
    });

    if (filtered.length === 0) {
      listEl.innerHTML = mergerState.inputs.length === 0
        ? '<div class="merger-empty-state" style="border:none;">Belum ada klip di <code>merger/inputs/</code>. Klik <strong>Unggah Klip Video</strong> di kanan atas untuk menambahkan video.</div>'
        : '<div class="merger-empty-state" style="border:none;">Tidak ada klip yang cocok dengan kata kunci pencarian.</div>';
      return;
    }

    listEl.innerHTML = filtered.map((item) => {
      const durBadge = item.durationSec ? `${item.durationSec} dtk` : 'Durasi -';
      return `
        <div class="merger-source-row" role="listitem">
          <div class="merger-source-info">
            <div class="merger-source-name" title="merger/inputs/${escapeHtml(item.fileName)}">${escapeHtml(item.fileName)}</div>
            <div class="merger-source-meta">
              <span class="pill emerald" style="font-size:10px;padding:1px 6px;">merger/inputs</span>
              <span class="num">${escapeHtml(durBadge)}</span>
              <span class="num">${item.sizeMB} MB</span>
            </div>
          </div>
          <div class="merger-source-actions">
            <button type="button" class="btn small" data-merger-preview="${escapeHtml(item.fileName)}">
              Putar
            </button>
            <button type="button" class="btn small primary" data-merger-add="${escapeHtml(item.fileName)}">
              + Tambah
            </button>
            <button type="button" class="btn small danger" data-merger-del-in="${escapeHtml(item.fileName)}" title="Hapus dari merger/inputs/">
              Hapus
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderMergerOutputs() {
    const outEl = $('mergerOutputsList');
    if (!outEl) return;
    if (mergerState.outputs.length === 0) {
      outEl.innerHTML = '<div class="merger-empty-state" style="border:none;">Belum ada hasil gabungan di <code>merger/outputs/</code>.</div>';
      return;
    }
    outEl.innerHTML = mergerState.outputs.map((item) => {
      const durBadge = item.durationSec ? `${item.durationSec} dtk` : 'Durasi -';
      return `
        <div class="merger-source-row" role="listitem">
          <div class="merger-source-info">
            <div class="merger-source-name" title="merger/outputs/${escapeHtml(item.fileName)}">${escapeHtml(item.fileName)}</div>
            <div class="merger-source-meta">
              <span class="pill amber" style="font-size:10px;padding:1px 6px;">merger/outputs</span>
              <span class="num">${escapeHtml(durBadge)}</span>
              <span class="num">${item.sizeMB} MB</span>
            </div>
          </div>
          <div class="merger-source-actions">
            <button type="button" class="btn small" data-merger-play-out="${escapeHtml(item.fileName)}">
              Putar
            </button>
            <a class="btn small primary" href="${item.previewUrl}" download="${escapeHtml(item.fileName)}">
              Unduh MP4
            </a>
            <button type="button" class="btn small danger" data-merger-del-out="${escapeHtml(item.fileName)}" title="Hapus dari merger/outputs/">
              Hapus
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  function computeMergerClipEffectiveDur(item) {
    const baseDur = item.durationSec || 0;
    const s = Math.max(0, parseFloat(item.startSec) || 0);
    const hasEnd = item.endSec !== '' && item.endSec !== null && item.endSec !== undefined && !isNaN(parseFloat(item.endSec));
    if (hasEnd) {
      const e = baseDur > 0 ? Math.min(baseDur, parseFloat(item.endSec)) : parseFloat(item.endSec);
      return e > s ? +(e - s).toFixed(1) : 0.2;
    }
    return baseDur > s ? +(baseDur - s).toFixed(1) : baseDur;
  }

  function renderMergerQueue() {
    const qEl = $('mergerQueueList');
    const summaryEl = $('mergerQueueSummary');
    const clearBtn = $('btnMergerClearQueue');
    const runBtn = $('btnRunMergeVideos');
    const runLabel = $('btnRunMergeVideosLabel');
    if (!qEl) return;

    const count = mergerState.queue.length;
    const totalDur = mergerState.queue.reduce((acc, c) => acc + computeMergerClipEffectiveDur(c), 0);

    if (summaryEl) {
      summaryEl.textContent = `${count} klip · ${totalDur.toFixed(1)} dtk`;
    }
    if (clearBtn) {
      clearBtn.disabled = count === 0 || mergerState.isMerging;
    }
    if (runBtn && runLabel) {
      runBtn.disabled = count < 2 || mergerState.isMerging;
      runLabel.textContent = count < 2
        ? 'Gabungkan Video (Pilih minimal 2 klip)'
        : `Gabungkan ${count} Video (${totalDur.toFixed(1)} dtk)`;
    }

    if (count === 0) {
      qEl.innerHTML = `
        <div class="merger-empty-state">
          Unggah atau tambahkan minimal 2 klip dari daftar <code>merger/inputs/</code> di atas untuk mulai menyusun urutan gabungan.
        </div>
      `;
      return;
    }

    qEl.innerHTML = mergerState.queue.map((clip, i) => {
      const orderNum = String(i + 1).padStart(2, '0');
      const effDur = computeMergerClipEffectiveDur(clip);
      const maxHint = clip.durationSec ? clip.durationSec : '';
      return `
        <div class="merger-queue-item" role="listitem" data-qid="${clip.uid}">
          <div class="merger-order-controls">
            <span class="merger-order-badge">${orderNum}</span>
            <div class="merger-order-btns">
              <button type="button" class="merger-order-btn" data-q-action="up" data-q-idx="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Pindah klip ke atas" title="Naikkan urutan">▲</button>
              <button type="button" class="merger-order-btn" data-q-action="down" data-q-idx="${i}" ${i === count - 1 ? 'disabled' : ''} aria-label="Pindah klip ke bawah" title="Turunkan urutan">▼</button>
            </div>
          </div>

          <div class="merger-clip-body">
            <div class="merger-clip-title-row">
              <span class="merger-clip-title">${escapeHtml(clip.fileName)}</span>
              <span class="pill emerald num" style="font-size:10px;padding:1px 6px;">${effDur} dtk</span>
            </div>
            <div class="merger-trim-row">
              <label>Mulai (dtk):
                <input type="number" class="input merger-trim-input" data-q-field="startSec" data-q-idx="${i}" min="0" step="0.1" value="${clip.startSec ?? ''}" placeholder="0">
              </label>
              <label>Selesai (dtk):
                <input type="number" class="input merger-trim-input" data-q-field="endSec" data-q-idx="${i}" min="0" step="0.1" value="${clip.endSec ?? ''}" placeholder="${maxHint || 'Akhir'}">
              </label>
              <button type="button" class="btn small" data-q-action="toggle-mute" data-q-idx="${i}" aria-pressed="${clip.muted ? 'true' : 'false'}">
                Suara: ${clip.muted ? 'Bisu' : 'Aktif'}
              </button>
            </div>
          </div>

          <div class="merger-source-actions">
            <button type="button" class="btn small" data-q-action="preview" data-q-idx="${i}">Putar</button>
            <button type="button" class="btn small danger" data-q-action="remove" data-q-idx="${i}">Lepas</button>
          </div>
        </div>
      `;
    }).join('');
  }

  function previewVideoInMerger(url, labelText) {
    const player = $('mergerPreviewPlayer');
    const cap = $('mergerPlayerCaption');
    if (!player) return;
    player.src = url;
    player.play().catch(() => { });
    if (cap) cap.textContent = labelText || url;
  }

  function addSourceItemToMergerQueue(item) {
    if (!item) return;
    mergerState.queue.push({
      uid: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      fileName: item.fileName,
      durationSec: item.durationSec,
      previewUrl: item.previewUrl,
      startSec: '',
      endSec: '',
      muted: false,
    });
    const outInp = $('inputMergerOutputName');
    if (outInp && !outInp.value.trim()) {
      const base = item.fileName.replace(/\.[^/.]+$/, '');
      outInp.value = `${base}-gabungan`;
    }
    renderMergerQueue();
  }

  async function deleteMergerFile(bucket, fileName) {
    const ok = await showConfirmDialog({
      title: 'Hapus Berkas Merger?',
      message: `Hapus <strong>merger/${escapeHtml(bucket)}/${escapeHtml(fileName)}</strong> secara permanen?`,
      subtext: 'Berkas yang dihapus tidak dapat dikembalikan.',
      confirmText: 'Hapus Berkas',
      cancelText: 'Batal',
      isDanger: true,
    });
    if (!ok) return;
    try {
      const player = $('mergerPreviewPlayer');
      if (player && (player.getAttribute('src') || '').includes(encodeURIComponent(fileName))) {
        player.pause();
        player.removeAttribute('src');
        player.load();
      }
      const res = await fetch('/api/merger/file', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bucket, fileName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus file');
      if (bucket === 'inputs') {
        mergerState.queue = mergerState.queue.filter(q => q.fileName !== fileName);
        renderMergerQueue();
      }
      await loadMergerSources();
      showToast({ type: 'info', title: 'File Dihapus', message: `merger/${bucket}/${fileName} telah dihapus.` });
    } catch (err) {
      showToast({ type: 'error', title: 'Gagal Menghapus', message: err.message });
    }
  }

  function initVideoMerger() {
    if (!$('tabMerger')) return;

    $('btnMergerRefreshSources')?.addEventListener('click', () => {
      loadMergerSources();
    });

    $('inputMergerSearch')?.addEventListener('input', e => {
      mergerState.searchQuery = e.target.value || '';
      renderMergerSources();
    });

    $('selectMergerMode')?.addEventListener('change', e => {
      const normBox = $('mergerNormalizeOptions');
      if (normBox) {
        normBox.style.display = e.target.value === 'fast_copy' ? 'none' : 'block';
      }
    });

    $('mergerSourceList')?.addEventListener('click', e => {
      const addBtn = e.target.closest('[data-merger-add]');
      if (addBtn) {
        const fname = addBtn.dataset.mergerAdd;
        const found = mergerState.inputs.find(s => s.fileName === fname);
        if (found) addSourceItemToMergerQueue(found);
        return;
      }
      const prevBtn = e.target.closest('[data-merger-preview]');
      if (prevBtn) {
        const fname = prevBtn.dataset.mergerPreview;
        const found = mergerState.inputs.find(s => s.fileName === fname);
        if (found) {
          $('mergerResultActions').style.display = 'none';
          previewVideoInMerger(found.previewUrl, `Bahan: ${found.fileName}`);
        }
        return;
      }
      const delBtn = e.target.closest('[data-merger-del-in]');
      if (delBtn) {
        deleteMergerFile('inputs', delBtn.dataset.mergerDelIn);
      }
    });

    $('mergerOutputsList')?.addEventListener('click', e => {
      const playBtn = e.target.closest('[data-merger-play-out]');
      if (playBtn) {
        const fname = playBtn.dataset.mergerPlayOut;
        const found = mergerState.outputs.find(s => s.fileName === fname);
        if (found) {
          const dlBtn = $('btnDownloadMergedVideo');
          if (dlBtn) {
            dlBtn.href = found.previewUrl;
            dlBtn.download = found.fileName;
          }
          $('mergerResultActions').style.display = 'flex';
          previewVideoInMerger(`${found.previewUrl}?t=${Date.now()}`, `Hasil Gabungan: ${found.fileName}`);
        }
        return;
      }
      const delBtn = e.target.closest('[data-merger-del-out]');
      if (delBtn) {
        deleteMergerFile('outputs', delBtn.dataset.mergerDelOut);
      }
    });

    $('mergerQueueList')?.addEventListener('click', e => {
      const btn = e.target.closest('[data-q-action]');
      if (!btn) return;
      const idx = parseInt(btn.dataset.qIdx, 10);
      const act = btn.dataset.qAction;
      if (isNaN(idx) || !mergerState.queue[idx]) return;

      if (act === 'up' && idx > 0) {
        const tmp = mergerState.queue[idx - 1];
        mergerState.queue[idx - 1] = mergerState.queue[idx];
        mergerState.queue[idx] = tmp;
        renderMergerQueue();
      } else if (act === 'down' && idx < mergerState.queue.length - 1) {
        const tmp = mergerState.queue[idx + 1];
        mergerState.queue[idx + 1] = mergerState.queue[idx];
        mergerState.queue[idx] = tmp;
        renderMergerQueue();
      } else if (act === 'remove') {
        mergerState.queue.splice(idx, 1);
        renderMergerQueue();
      } else if (act === 'toggle-mute') {
        mergerState.queue[idx].muted = !mergerState.queue[idx].muted;
        renderMergerQueue();
      } else if (act === 'preview') {
        const clip = mergerState.queue[idx];
        $('mergerResultActions').style.display = 'none';
        previewVideoInMerger(clip.previewUrl, `Urutan #${idx + 1}: ${clip.fileName}`);
      }
    });

    $('mergerQueueList')?.addEventListener('input', e => {
      const inp = e.target.closest('[data-q-field]');
      if (!inp) return;
      const idx = parseInt(inp.dataset.qIdx, 10);
      const field = inp.dataset.qField;
      if (isNaN(idx) || !mergerState.queue[idx]) return;
      mergerState.queue[idx][field] = inp.value;
      const rowItem = inp.closest('.merger-queue-item');
      const durPill = rowItem?.querySelector('.merger-clip-title-row .pill');
      if (durPill) {
        durPill.textContent = `${computeMergerClipEffectiveDur(mergerState.queue[idx])} dtk`;
      }
      const count = mergerState.queue.length;
      const totalDur = mergerState.queue.reduce((acc, c) => acc + computeMergerClipEffectiveDur(c), 0);
      const summaryEl = $('mergerQueueSummary');
      if (summaryEl) summaryEl.textContent = `${count} klip · ${totalDur.toFixed(1)} dtk`;
      const runLabel = $('btnRunMergeVideosLabel');
      if (runLabel && count >= 2) {
        runLabel.textContent = `Gabungkan ${count} Video (${totalDur.toFixed(1)} dtk)`;
      }
    });

    $('btnMergerClearQueue')?.addEventListener('click', () => {
      mergerState.queue = [];
      renderMergerQueue();
    });

    $('btnMergerUploadFiles')?.addEventListener('click', () => {
      $('mergerUploadInput')?.click();
    });

    $('mergerUploadInput')?.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      if (files.length === 0) return;
      const fb = $('mergerUploadFeedback');
      if (fb) {
        fb.style.display = 'block';
        fb.className = 'feedback-banner warn';
      }
      try {
        const uploadedNames = [];
        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          const resData = await new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.open('POST', `/api/merger/upload?filename=${encodeURIComponent(f.name)}`);
            xhr.upload.onprogress = (ev) => {
              if (ev.lengthComputable && fb) {
                const pct = Math.min(99, Math.round((ev.loaded / ev.total) * 100));
                fb.textContent = `Mengunggah ke merger/inputs (${i + 1}/${files.length}): ${f.name} (${pct}%)...`;
              }
            };
            xhr.onload = () => {
              let parsed = {};
              try { parsed = JSON.parse(xhr.responseText || '{}'); } catch (_) { }
              if (xhr.status >= 200 && xhr.status < 300) resolve(parsed);
              else reject(new Error(parsed.error || `Gagal mengunggah ${f.name} (${xhr.status})`));
            };
            xhr.onerror = () => reject(new Error('Koneksi terputus saat mengunggah video'));
            xhr.send(f);
          });
          uploadedNames.push(resData.fileName);
        }
        await loadMergerSources();
        uploadedNames.forEach(fname => {
          const found = mergerState.inputs.find(s => s.fileName === fname);
          if (found) addSourceItemToMergerQueue(found);
        });
        if (fb) {
          fb.className = 'feedback-banner success';
          fb.textContent = `${files.length} video tersimpan di merger/inputs/ dan langsung dimasukkan ke urutan penggabungan.`;
        }
      } catch (err) {
        if (fb) {
          fb.className = 'feedback-banner error';
          fb.textContent = `Gagal mengunggah: ${err.message}`;
        }
      } finally {
        e.target.value = '';
      }
    });

    $('btnRunMergeVideos')?.addEventListener('click', async () => {
      if (mergerState.queue.length < 2 || mergerState.isMerging) return;
      mergerState.isMerging = true;
      renderMergerQueue();

      const progBox = $('mergerProgressBox');
      const progStep = $('mergerProgressStep');
      const progPct = $('mergerProgressPct');
      const progFill = $('mergerProgressFill');
      const resBanner = $('mergerResultBanner');
      const resActions = $('mergerResultActions');

      if (resBanner) resBanner.style.display = 'none';
      if (resActions) resActions.style.display = 'none';
      if (progBox) progBox.style.display = 'block';
      if (progStep) progStep.textContent = 'Menyiapkan proses penggabungan FFmpeg...';
      if (progPct) progPct.textContent = '5%';
      if (progFill) progFill.style.width = '5%';

      try {
        const outputName = $('inputMergerOutputName')?.value.trim() || `gabungan-${Date.now()}`;
        const mode = $('selectMergerMode')?.value || 'smart_normalize';
        const resolution = $('selectMergerResolution')?.value || '1080x1920';
        const fps = parseInt($('selectMergerFps')?.value || '30', 10);
        const fitMode = $('selectMergerFit')?.value || 'cover_crop';

        const res = await fetch('/api/merge-videos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            clips: mergerState.queue.map(c => ({
              fileName: c.fileName,
              startSec: c.startSec,
              endSec: c.endSec,
              muted: c.muted,
            })),
            outputName,
            mode,
            resolution,
            fps,
            fitMode,
          }),
        });
        const rawResText = await res.text();
        if (res.status === 404) {
          throw new Error('Endpoint /api/merge-videos belum termuat. Silakan restart server.');
        }
        let data = {};
        try { data = JSON.parse(rawResText); } catch {
          throw new Error(`Respons server tidak valid (${res.status}): ${rawResText.slice(0, 120)}`);
        }
        if (!res.ok) throw new Error(data.error || 'Gagal menggabungkan video');

        mergerState.lastResult = data;
        if (progStep) progStep.textContent = 'Penggabungan selesai!';
        if (progPct) progPct.textContent = '100%';
        if (progFill) progFill.style.width = '100%';

        if (resBanner) {
          resBanner.style.display = 'block';
          resBanner.className = 'feedback-banner success';
          resBanner.innerHTML = `Berhasil digabung: <strong>${escapeHtml(data.folderPath)}</strong> (${data.sizeMB} MB · ${data.durationSec} dtk).`;
        }

        previewVideoInMerger(`${data.previewUrl}?t=${Date.now()}`, `Hasil Gabungan: ${data.fileName}`);

        const dlBtn = $('btnDownloadMergedVideo');
        if (dlBtn) {
          dlBtn.href = data.previewUrl;
          dlBtn.download = data.fileName;
        }
        if (resActions) {
          resActions.style.display = 'flex';
        }

        await loadMergerSources();

        showToast({
          type: 'success',
          title: 'Video Berhasil Digabung',
          message: `${data.folderPath} (${data.sizeMB} MB) siap diunduh.`,
        });
      } catch (err) {
        if (resBanner) {
          resBanner.style.display = 'block';
          resBanner.className = 'feedback-banner error';
          resBanner.textContent = err.message;
        }
        showToast({ type: 'error', title: 'Gagal Menggabungkan Video', message: err.message });
      } finally {
        mergerState.isMerging = false;
        renderMergerQueue();
      }
    });
  }

  function initUiUxEnhancements() {
    // 1. Header Utility Menu (Link GDrive & Bersihkan Temp)
    const toolsWrap = $('headerToolsWrap');
    const toolsBtn = $('btnToggleHeaderTools');
    const toolsMenu = $('headerToolsMenu');
    if (toolsWrap && toolsBtn && toolsMenu) {
      const setToolsOpen = open => {
        toolsWrap.classList.toggle('is-open', open);
        toolsBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      };
      toolsBtn.addEventListener('click', e => {
        e.stopPropagation();
        setToolsOpen(!toolsWrap.classList.contains('is-open'));
      });
      toolsMenu.addEventListener('click', () => {
        setToolsOpen(false);
      });
      document.addEventListener('click', e => {
        if (!e.target.closest('#headerToolsWrap')) {
          setToolsOpen(false);
        }
      });
    }

    // 2. Quick Upload Video & Voice Over Inline Triggers
    const qVidBtn = $('btnQuickUploadVideo');
    const qVidInp = $('quickVideoUploadInput');
    if (qVidBtn && qVidInp) {
      qVidBtn.addEventListener('click', () => qVidInp.click());
      qVidInp.addEventListener('change', () => {
        if (qVidInp.files && qVidInp.files[0]) {
          handleFileUpload(qVidInp.files[0]);
          qVidInp.value = '';
        }
      });
    }

    const qVoBtn = $('btnQuickUploadVO');
    const qVoInp = $('quickAudioUploadInput');
    if (qVoBtn && qVoInp) {
      qVoBtn.addEventListener('click', () => qVoInp.click());
      qVoInp.addEventListener('change', () => {
        if (qVoInp.files && qVoInp.files[0]) {
          handleFileUpload(qVoInp.files[0]);
          qVoInp.value = '';
        }
      });
    }

    // 3. Storyboard Progressive Disclosure ("Opsi klip")
    document.addEventListener('click', e => {
      const advBtn = e.target.closest('.btn-clip-adv-toggle');
      if (!advBtn) return;
      const clipIdx = advBtn.dataset.clip;
      const advRow = document.querySelector(`.storyboard-timing-advanced[data-clip="${clipIdx}"]`);
      if (!advRow) return;
      const willOpen = !advRow.classList.contains('is-open');
      advRow.classList.toggle('is-open', willOpen);
      advBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });

    document.addEventListener('change', e => {
      const target = e.target;
      if (target.matches('.clip-video-select, .clip-fit-select, .clip-unmute-start, .clip-unmute-end, .clip-auto-duck')) {
        const clipIdx = parseInt(target.dataset.clip, 10);
        if (!isNaN(clipIdx)) syncClipAdvancedBadge(clipIdx);
      }
    });

    document.addEventListener('input', e => {
      const target = e.target;
      if (target.matches('.clip-unmute-start, .clip-unmute-end')) {
        const clipIdx = parseInt(target.dataset.clip, 10);
        if (!isNaN(clipIdx)) syncClipAdvancedBadge(clipIdx);
      }
    });

    // 4. Ctrl+S / Cmd+S Shortcut to Save Immediately
    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        if (el.tabSubtitles?.classList.contains('active') && el.btnSaveSubtitles && !el.btnSaveSubtitles.disabled) {
          el.btnSaveSubtitles.click();
        } else if (state.studioSubMode === 'frame' && $('btnSaveFrameProject')) {
          $('btnSaveFrameProject').click();
        } else if (el.btnSaveProduct && !el.btnSaveProduct.disabled) {
          el.btnSaveProduct.click();
        }
      }
    });

    // 5. Accessible Modal Focus Restoration & Tab Focus Trap
    const focusableSelector = 'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]):not([tabindex="-1"]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const modalOpeners = new WeakMap();

    document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
      let wasOpen = backdrop.style.display === 'flex';
      const obs = new MutationObserver(() => {
        const isOpen = backdrop.style.display === 'flex';
        if (isOpen && !wasOpen) {
          wasOpen = true;
          if (document.activeElement && document.activeElement !== document.body) {
            modalOpeners.set(backdrop, document.activeElement);
          }
          setTimeout(() => {
            if (backdrop.style.display !== 'flex') return;
            if (backdrop.contains(document.activeElement)) return;
            const dialog = backdrop.querySelector('.modal-dialog') || backdrop;
            const first = Array.from(dialog.querySelectorAll(focusableSelector)).find(node => node.offsetParent !== null);
            first?.focus();
          }, 30);
        } else if (!isOpen && wasOpen) {
          wasOpen = false;
          const opener = modalOpeners.get(backdrop);
          if (opener && typeof opener.focus === 'function' && document.contains(opener)) {
            setTimeout(() => opener.focus(), 10);
          }
        }
      });
      obs.observe(backdrop, { attributes: true, attributeFilter: ['style'] });
    });

    document.addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      const openBackdrops = Array.from(document.querySelectorAll('.modal-backdrop')).filter(m => m.style.display === 'flex');
      if (openBackdrops.length === 0) return;
      const topBackdrop = openBackdrops[openBackdrops.length - 1];
      const dialog = topBackdrop.querySelector('.modal-dialog') || topBackdrop;
      const focusables = Array.from(dialog.querySelectorAll(focusableSelector)).filter(node => node.offsetParent !== null);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        e.preventDefault();
        first.focus();
      }
    });
  }

  // =========================================================================
  // STUDIO MODE 2: BINGKAI ESTETIK (TIKTOK / IG REPOST + HOOK + WATERMARK)
  // =========================================================================
  const FRAME_PRESET_META = {
    satin_blush: { cls: 'preset-satin-blush', isDark: false, hookColor: '#3B2F2F', wmColor: '#FFFFFF', img: '/public/backgrounds/satin_blush.jpg' },
    satin_ivory: { cls: 'preset-satin-ivory', isDark: false, hookColor: '#382E25', wmColor: '#FFFFFF', img: '/public/backgrounds/satin_ivory.jpg' },
    linen_cream: { cls: 'preset-linen-cream', isDark: false, hookColor: '#332920', wmColor: '#5C4D3F', img: '/public/backgrounds/linen_cream.jpg' },
    white_marble: { cls: 'preset-white-marble', isDark: false, hookColor: '#27272A', wmColor: '#52525B', img: '/public/backgrounds/white_marble.jpg' },
    rose_mist: { cls: 'preset-rose-mist', isDark: false, hookColor: '#4A2B33', wmColor: '#FFFFFF', img: '' },
    sage_silk: { cls: 'preset-sage-silk', isDark: false, hookColor: '#24332A', wmColor: '#FFFFFF', img: '' },
    mocha_velvet: { cls: 'preset-mocha-velvet', isDark: true, hookColor: '#FAF5EF', wmColor: '#FFF8F0', img: '' },
    midnight_silk: { cls: 'preset-midnight-silk', isDark: true, hookColor: '#F8FAFC', wmColor: '#F8FAFC', img: '' },
  };

  let frameAutoSaveTimer = null;
  let isLoadingFrameForm = false;
  let frameCustomHookColorActive = false;
  let frameCustomHookAccentActive = false;
  let frameCustomBottomWmColorActive = false;
  // -------------------------------------------------------------------------
  // WARNA OTOMATIS (AUTO) HOOK & WATERMARK
  // Mengukur piksel background di ZONA tempat teks benar-benar berada (bukan sekadar
  // bagian atas gambar), lalu mesin di hook-templates.js memilih warna berdasarkan rasio
  // kontras WCAG. Untuk video: beberapa frame disampel, dipilih warna yang aman di semuanya.
  // -------------------------------------------------------------------------
  const HT = window.HookTemplates;
  const FRAME_BG_SAMPLE_W = 108;
  const FRAME_BG_SAMPLE_H = 192;
  const frameBgPixelCache = new Map(); // kunci background -> { frames: [{data,w,h}] }
  const frameBgPixelPending = new Set();
  let frameHookGallerySig = '';
  let frameHookCat = '';

  function frameBgKey(v) {
    if (v?.bgMode === 'custom_image' && v.bgCustomSrc) return `img|${v.bgCustomSrc}`;
    if (v?.bgMode === 'custom_video' && v.bgCustomSrc) return `vid|${v.bgCustomSrc}`;
    if (v?.bgMode === 'blur_video' && v.videoSrc) {
      return `blur|${v.videoSrc}|${Number(v.startSec) || 0}|${Number(v.endSec) || 0}`;
    }
    return '';
  }

  function drawCoverToCtx(ctx, src, sw, sh, zoom) {
    const s = Math.max(FRAME_BG_SAMPLE_W / sw, FRAME_BG_SAMPLE_H / sh) * (zoom || 1);
    ctx.drawImage(src, (FRAME_BG_SAMPLE_W - sw * s) / 2, (FRAME_BG_SAMPLE_H - sh * s) / 2, sw * s, sh * s);
  }

  function snapshotSampleCanvas(ctx) {
    const img = ctx.getImageData(0, 0, FRAME_BG_SAMPLE_W, FRAME_BG_SAMPLE_H);
    return { data: img.data, w: FRAME_BG_SAMPLE_W, h: FRAME_BG_SAMPLE_H };
  }

  function waitMediaEvent(el, okEvent, ms) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { cleanup(); reject(new Error('timeout')); }, ms);
      const ok = () => { cleanup(); resolve(); };
      const bad = () => { cleanup(); reject(new Error('media error')); };
      function cleanup() {
        clearTimeout(timer);
        el.removeEventListener(okEvent, ok);
        el.removeEventListener('error', bad);
      }
      el.addEventListener(okEvent, ok);
      el.addEventListener('error', bad);
    });
  }

  async function sampleFrameBgFrames(v) {
    const canvas = document.createElement('canvas');
    canvas.width = FRAME_BG_SAMPLE_W;
    canvas.height = FRAME_BG_SAMPLE_H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const frames = [];

    if (v.bgMode === 'custom_image') {
      const img = new Image();
      img.src = `/public/${encodePublicPath(v.bgCustomSrc)}`;
      await img.decode();
      drawCoverToCtx(ctx, img, img.naturalWidth, img.naturalHeight, 1);
      frames.push(snapshotSampleCanvas(ctx));
      return frames;
    }

    // custom_video / blur_video: ambil 4 titik waktu supaya warna aman di seluruh durasi
    const isBlur = v.bgMode === 'blur_video';
    const rel = isBlur ? v.videoSrc : v.bgCustomSrc;
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.src = `/public/${encodePublicPath(rel)}`;
    await waitMediaEvent(video, 'loadeddata', 8000);
    const dur = Number.isFinite(video.duration) ? video.duration : 0;
    const t0 = isBlur ? Math.min(Number(v.startSec) || 0, Math.max(0, dur - 0.2)) : 0;
    const t1 = isBlur ? Math.min(Number(v.endSec) || dur, dur) : dur;
    const span = Math.max(0.2, t1 - t0);
    for (const f of [0.05, 0.3, 0.55, 0.8]) {
      const t = Math.min(Math.max(0, t0 + span * f), Math.max(0, dur - 0.05));
      try {
        video.currentTime = t;
        await waitMediaEvent(video, 'seeked', 4000);
      } catch (_) { continue; }
      ctx.clearRect(0, 0, FRAME_BG_SAMPLE_W, FRAME_BG_SAMPLE_H);
      drawCoverToCtx(ctx, video, video.videoWidth || 1080, video.videoHeight || 1920, isBlur ? 1.12 : 1);
      frames.push(snapshotSampleCanvas(ctx));
    }
    video.removeAttribute('src');
    video.load();
    return frames;
  }

  async function ensureFrameBgPixels(v) {
    const key = frameBgKey(v);
    if (!key || frameBgPixelCache.has(key) || frameBgPixelPending.has(key)) return;
    frameBgPixelPending.add(key);
    try {
      frameBgPixelCache.set(key, { frames: await sampleFrameBgFrames(v) });
    } catch (_) {
      frameBgPixelCache.set(key, { frames: [], failed: true });
    } finally {
      frameBgPixelPending.delete(key);
    }
    renderFrameLiveStage();
  }

  /** Palet Auto untuk hook & watermark berdasarkan background aktif (sinkron, memakai cache piksel). */
  function computeFrameAutoPalettes(v) {
    const dim = Number(v?.bgDimOpacity) || 0;
    const key = frameBgKey(v || {});
    const entry = key ? frameBgPixelCache.get(key) : null;
    let hookSamples;
    let wmSamples;
    if (!key) {
      const a = HT.presetAnalysis(v?.bgPreset, dim);
      hookSamples = [a];
      wmSamples = [a];
    } else if (entry && entry.frames.length) {
      const zones = HT.computeZones(v);
      const blur = v.bgMode === 'blur_video';
      const opt = { dim, mul: blur ? 0.92 : 1, stdMul: blur ? 0.35 : 1 };
      hookSamples = entry.frames.map(f => HT.measureZone(f.data, f.w, f.h, zones.hook, opt));
      wmSamples = entry.frames.map(f => HT.measureZone(f.data, f.w, f.h, zones.wm, opt));
    } else {
      // Belum selesai dianalisis (atau gagal): anggap latar gelap netral -> teks terang
      const a = { r: 40, g: 36, b: 34, std: 12 };
      hookSamples = [a];
      wmSamples = [a];
    }
    return {
      hook: HT.buildPalette({ samples: hookSamples }),
      wm: HT.buildPalette({ samples: wmSamples }),
      analyzing: Boolean(key && !entry),
    };
  }

  // Dipertahankan untuk pemanggil lama (sinkronisasi color picker saat ganti background/preset)
  function resolveAutoFrameColors(v, presetInfo) {
    const pal = computeFrameAutoPalettes(v || { bgPreset: presetInfo ? undefined : 'satin_blush' });
    return {
      isDark: pal.hook.mode === 'dark',
      hookColor: pal.hook.text,
      wmColor: pal.wm.text,
      hookPalette: pal.hook,
      wmPalette: pal.wm,
    };
  }

  function setFrameSaveStatus(kind, text) {
    const pill = $('frameSaveStatusPill');
    if (!pill) return;
    pill.dataset.state = kind;
    pill.textContent = text;
  }

  function switchStudioSubMode(mode) {
    const nextMode = mode === 'frame' ? 'frame' : 'storyboard';
    state.studioSubMode = nextMode;
    try { localStorage.setItem('studio.subMode', nextMode); } catch (_) { }
    if (el.tabStudio) {
      el.tabStudio.dataset.submode = nextMode;
    }
    document.body.dataset.studioSubmode = nextMode;

    $('studioSubModeBar')?.querySelectorAll('.studio-submode-btn').forEach(btn => {
      const active = btn.dataset.studioMode === nextMode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    const sbLeft = $('studioLeftStoryboard');
    const frLeft = $('studioLeftFrame');
    if (sbLeft) sbLeft.style.display = nextMode === 'storyboard' ? 'flex' : 'none';
    if (frLeft) frLeft.style.display = nextMode === 'frame' ? 'flex' : 'none';

    if (nextMode === 'frame') {
      // Pastikan pane 'live' aktif agar #frameLivePreview selalu tampil utuh
      const liveBtn = $('playerModeSeg')?.querySelector('button[data-mode="live"]');
      if (liveBtn && !liveBtn.classList.contains('active')) {
        liveBtn.click();
      }
    }

    const sbLive = $('livePreview');
    const frLive = $('frameLivePreview');
    if (sbLive) sbLive.style.display = nextMode === 'storyboard' ? '' : 'none';
    if (frLive) frLive.style.display = nextMode === 'frame' ? 'flex' : 'none';

    // Sembunyikan panel dropzone duplikat saat mode Video Bingkai agar tampilan kanan tetap ringkas
    const directUploadPanel = $('panelDirectUpload');
    if (directUploadPanel) {
      directUploadPanel.style.display = nextMode === 'frame' ? 'none' : '';
    }

    const liveVid = $('frameLiveVideo');
    const liveBgVid = $('frameLiveBgVideo');
    if (nextMode === 'frame') {
      renderFrameLiveStage();
      if (liveVid && liveVid.getAttribute('src')) {
        liveVid.play().catch(() => { });
      }
      if (liveBgVid && liveBgVid.style.display !== 'none' && liveBgVid.getAttribute('src')) {
        liveBgVid.play().catch(() => { });
      }
    } else {
      if (liveVid) liveVid.pause();
      if (liveBgVid) liveBgVid.pause();
    }
  }

  function syncSelectUi(sel) {
    if (sel && typeof sel._syncCustomSelect === 'function') {
      sel._syncCustomSelect();
    }
  }

  async function loadFrameAssets(frameProjectId) {
    try {
      const pid = frameProjectId ?? state.activeFrameProjectId ?? '';
      const res = await fetch(`/api/assets?frameProjectId=${encodeURIComponent(pid)}`);
      if (!res.ok) return;
      const data = await res.json();
      state.frameAssets = {
        videos: Array.isArray(data.videos) ? data.videos : [],
        images: Array.isArray(data.images) ? data.images : [],
        bgVideos: Array.isArray(data.bgVideos) ? data.bgVideos : [],
        bgms: Array.isArray(data.bgms) ? data.bgms : [],
      };
    } catch (_) { }
  }

  function populateFrameAssetSelectors() {
    const selVid = $('selectFrameVideo');
    const selBg = $('selectFrameCustomBg');
    const selBgm = $('selectFrameBgmTrack');
    // Gunakan HANYA state.frameAssets milik proyek bingkai aktif, jangan pernah mencampur state.assets dari Mode 1!
    const videos = state.frameAssets?.videos || [];
    const images = state.frameAssets?.images || [];
    const bgVideos = state.frameAssets?.bgVideos || [];
    const bgms = state.frameAssets?.bgms || [];

    if (selVid) {
      selVid.innerHTML = videos.length > 0
        ? '<option value="">(Pilih video proyek ini)</option>'
        : '<option value="">(Belum ada video, tempel link atau upload MP4)</option>';
      videos.forEach(v => {
        const opt = document.createElement('option');
        opt.value = v.name;
        const durTxt = v.durationSec ? ` (${v.durationSec}s)` : '';
        opt.textContent = `${v.displayName || v.name}${durTxt}`;
        selVid.appendChild(opt);
      });
      const targetVid = state.currentFrameProject?.variants?.[state.activeFrameVariantKey]?.videoSrc
        || state.currentFrameProject?.videoSource
        || '';
      selVid.value = (targetVid && hasSelectOption(selVid, targetVid)) ? targetVid : '';
      syncSelectUi(selVid);
    }

    if (selBg) {
      selBg.innerHTML = '<option value="">Pilih foto (.jpg/.png/.webp) atau video (.mp4/.mov/.webm)...</option>';
      images.forEach(img => {
        const opt = document.createElement('option');
        opt.value = img.name;
        opt.textContent = `Foto · ${img.displayName || img.name}`;
        selBg.appendChild(opt);
      });
      const seenBgVidOpt = new Set();
      [...bgVideos, ...videos].forEach(v => {
        if (!v?.name || seenBgVidOpt.has(v.name)) return;
        seenBgVidOpt.add(v.name);
        const opt = document.createElement('option');
        opt.value = v.name;
        const durTxt = v.durationSec ? ` (${v.durationSec}s · Loop)` : ' (Loop)';
        opt.textContent = `Video · ${v.displayName || v.name}${durTxt}`;
        selBg.appendChild(opt);
      });
      const targetBg = state.currentFrameProject?.variants?.[state.activeFrameVariantKey]?.bgCustomSrc || '';
      selBg.value = (targetBg && hasSelectOption(selBg, targetBg)) ? targetBg : '';
      syncSelectUi(selBg);
      renderFrameCustomBgGallery(selBg.value);
    }

    if (selBgm) {
      selBgm.innerHTML = '<option value="">(Tanpa BGM)</option>';
      bgms.forEach(b => {
        const opt = document.createElement('option');
        opt.value = b.name;
        opt.textContent = b.displayName || b.name;
        selBgm.appendChild(opt);
      });
      const targetBgm = state.currentFrameProject?.variants?.[state.activeFrameVariantKey]?.bgmTrack || '';
      selBgm.value = (targetBgm && hasSelectOption(selBgm, targetBgm)) ? targetBgm : '';
      syncSelectUi(selBgm);
    }
  }

  function renderFrameCustomBgGallery(selectedRel = '') {
    const gallery = $('frameCustomBgGallery');
    if (!gallery) return;
    const images = state.frameAssets?.images || [];
    const bgVideos = state.frameAssets?.bgVideos || [];
    const videos = state.frameAssets?.videos || [];
    const activeVal = selectedRel || $('selectFrameCustomBg')?.value || '';

    gallery.innerHTML = '';

    // Tile 1: Tombol + Upload Foto / Video Latar
    const uploadBtn = document.createElement('button');
    uploadBtn.type = 'button';
    uploadBtn.className = 'frame-bg-upload-tile';
    uploadBtn.id = 'btnFrameUploadBgTile';
    uploadBtn.title = 'Unggah foto (.jpg/.png/.webp) atau video latar (.mp4/.mov/.webm, otomatis looping)';
    uploadBtn.innerHTML = `
      <svg class="ic" style="width: 18px; height: 18px;" aria-hidden="true"><use href="#i-upload"></use></svg>
      <span>Upload Foto/Video</span>
    `;
    uploadBtn.addEventListener('click', () => $('frameBgUploadInput')?.click());
    gallery.appendChild(uploadBtn);

    // Tile Foto
    images.forEach(img => {
      const card = document.createElement('div');
      card.setAttribute('role', 'option');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-selected', img.name === activeVal ? 'true' : 'false');
      card.className = `frame-bg-gallery-item${img.name === activeVal ? ' active' : ''}`;
      card.dataset.bgsrc = img.name;
      card.title = img.displayName || img.name;
      const url = `/public/${encodePublicPath(img.name)}`;
      card.innerHTML = `
        <img src="${escapeHtml(url)}" alt="${escapeHtml(img.displayName || img.name)}" loading="lazy">
        <button type="button" class="frame-bg-gallery-del" data-delbg="${escapeHtml(img.name)}" title="Hapus foto latar ini" aria-label="Hapus ${escapeHtml(img.displayName || img.name)}">&times;</button>
        <span class="frame-bg-gallery-check" aria-hidden="true">✓</span>
      `;
      gallery.appendChild(card);
    });

    // Tile Video (video background bersama di frame-backgrounds/ + video proyek, otomatis looping)
    const seenBgVids = new Set();
    [...bgVideos, ...videos].forEach(v => {
      if (!v?.name || seenBgVids.has(v.name)) return;
      seenBgVids.add(v.name);
      const card = document.createElement('div');
      card.setAttribute('role', 'option');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-selected', v.name === activeVal ? 'true' : 'false');
      card.className = `frame-bg-gallery-item${v.name === activeVal ? ' active' : ''}`;
      card.dataset.bgsrc = v.name;
      const durInfo = v.durationSec ? ` (${v.durationSec}s · Loop otomatis)` : ' (Loop otomatis)';
      card.title = `Video Latar: ${v.displayName || v.name}${durInfo}`;
      const url = `/public/${encodePublicPath(v.name)}`;
      const canDeleteBgVid = String(v.name || '').startsWith('frame-backgrounds/');
      const isBoom = /_loop_boomerang/i.test(v.name || '');
      const isXfade = /_loop_xfade/i.test(v.name || '');
      const tagPrefix = isBoom ? 'Boomerang' : (isXfade ? 'Crossfade' : 'Loop');
      const badgeText = v.durationSec ? `${tagPrefix} · ${v.durationSec}s` : `Video · ${tagPrefix}`;
      card.innerHTML = `
        <video src="${escapeHtml(url)}#t=0.5" muted playsinline preload="metadata"></video>
        ${canDeleteBgVid ? `<button type="button" class="frame-bg-gallery-del" data-delbg="${escapeHtml(v.name)}" title="Hapus video latar ini" aria-label="Hapus ${escapeHtml(v.displayName || v.name)}">&times;</button>` : ''}
        <span class="frame-bg-gallery-badge">${escapeHtml(badgeText)}</span>
        <span class="frame-bg-gallery-check" aria-hidden="true">✓</span>
      `;
      gallery.appendChild(card);
    });

    const smoothBar = $('frameBgSmoothBar');
    if (smoothBar) {
      const isVidSelected = /\.(mp4|mov|webm|mkv)$/i.test(activeVal);
      smoothBar.style.display = isVidSelected ? 'flex' : 'none';
      const statusEl = $('frameBgSmoothStatus');
      if (statusEl && !smoothBar.dataset.busy) {
        if (/_loop_boomerang/i.test(activeVal)) {
          statusEl.textContent = 'Aktif: Boomerang halus';
        } else if (/_loop_xfade/i.test(activeVal)) {
          statusEl.textContent = 'Aktif: Crossfade halus';
        } else {
          statusEl.textContent = isVidSelected ? 'Pilih mode agar transisi tidak patah' : '';
        }
      }
    }
  }

  function syncFrameHookStyleChips(activeStyle = '') {
    const val = activeStyle || $('selectFrameHookFont')?.value || 'serif_editorial';
    $('frameHookStyleGrid')?.querySelectorAll('.frame-hook-style-chip').forEach(btn => {
      const isAct = btn.dataset.hstyle === val;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
    });
  }

  function syncFrameWmFontChips(activeFont = '') {
    const val = HT.getWmFont(activeFont || $('selectFrameWmFont')?.value || 'clean').id;
    $('frameWmFontGrid')?.querySelectorAll('.frame-wm-font-chip').forEach(btn => {
      const isAct = btn.dataset.wmfont === val;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
    });
  }

  async function loadFrameProjectsList({ preserveActive = false, targetId = '' } = {}) {
    try {
      const res = await fetch('/api/frame-projects');
      if (!res.ok) return;
      const list = await res.json();
      state.frameProjects = Array.isArray(list) ? list : [];

      const sel = $('selectFrameProject');
      if (sel) {
        sel.innerHTML = '';
        state.frameProjects.forEach((p, idx) => {
          const opt = document.createElement('option');
          opt.value = p.id;
          opt.dataset.orderNum = String(idx + 1).padStart(2, '0');
          opt.textContent = p.name || p.id;
          sel.appendChild(opt);
        });
      }

      if (state.frameProjects.length > 0) {
        let wantedId = '';
        if (targetId && state.frameProjects.some(p => p.id === targetId)) {
          wantedId = targetId;
        } else if (preserveActive && state.activeFrameProjectId && state.frameProjects.some(p => p.id === state.activeFrameProjectId)) {
          wantedId = state.activeFrameProjectId;
        } else {
          wantedId = state.frameProjects[state.frameProjects.length - 1].id;
        }
        if (sel) {
          sel.value = wantedId;
          syncSelectUi(sel);
        }
        if (!preserveActive || !state.currentFrameProject || state.currentFrameProject.id !== wantedId || state.activeFrameProjectId !== wantedId) {
          await selectFrameProjectById(wantedId);
        }
      }
      renderFrameQuickSwitchBar();
      syncFrameRenderButtonUI();
    } catch (err) {
      console.warn('[FRAME STUDIO] Gagal memuat proyek:', err);
    }
  }

  function syncFrameRenderButtonUI() {
    const frameBtn = $('btnFrameStartRender');
    const frameCancelBtn = $('btnFrameCancelInline');
    const pid = state.activeFrameProjectId || '';
    const activeJob = state.renderQueue?.activeJob || null;
    const queue = state.renderQueue?.queue || [];

    if (frameCancelBtn) {
      frameCancelBtn.style.display = state.isRendering ? 'inline-flex' : 'none';
    }
    if (!frameBtn) return;

    const isCurrentRendering = Boolean(state.isRendering && activeJob && activeJob.productId === pid);
    const queuedIdx = queue.findIndex(q => q.productId === pid);

    if (isCurrentRendering) {
      frameBtn.disabled = true;
      const pct = Number(state.renderQueue.activePercent || 0);
      const etaNote = state.renderQueue.activeEta ? ` · sisa ~${state.renderQueue.activeEta}` : '';
      frameBtn.innerHTML = pct > 0
        ? `<span>⏳</span> <span>Merender ${pct}%${etaNote}</span>`
        : `<span>⏳</span> <span>Menyiapkan Render...</span>`;
    } else if (queuedIdx !== -1) {
      frameBtn.disabled = true;
      frameBtn.innerHTML = `<span>⏳</span> <span>Dalam Antrean #${queuedIdx + 1}</span>`;
    } else if (state.isRendering) {
      frameBtn.disabled = false;
      frameBtn.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-plus"></use></svg> <span>+ Antrean Render</span> <kbd class="kbd-hint kbd-hint-primary" aria-hidden="true">Ctrl+Enter</kbd>`;
    } else {
      frameBtn.disabled = false;
      frameBtn.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-play"></use></svg> <span>Render Video MP4</span> <kbd class="kbd-hint kbd-hint-primary" aria-hidden="true">Ctrl+Enter</kbd>`;
    }
  }

  function renderFrameRenderQueueCard() {
    const card = $('frameRenderQueueCard');
    const titleEl = $('frameRenderQueueTitle');
    const listEl = $('frameRenderQueueList');
    const clearBtn = $('btnFrameClearRenderQueue');
    if (!card || !listEl) return;

    const activeJob = state.renderQueue?.activeJob || null;
    const queue = state.renderQueue?.queue || [];
    if (!activeJob && queue.length === 0) {
      card.style.display = 'none';
      listEl.replaceChildren();
      return;
    }

    card.style.display = 'flex';
    if (titleEl) {
      titleEl.textContent = queue.length > 0
        ? `Antrean Render (${queue.length} menunggu)`
        : 'Sedang Merender';
    }
    if (clearBtn) {
      clearBtn.style.display = queue.length > 0 ? 'inline-flex' : 'none';
    }

    listEl.replaceChildren();
    if (activeJob) {
      const row = document.createElement('div');
      row.className = 'frame-rq-item is-active';
      const pct = Number(state.renderQueue.activePercent || 0);
      row.innerHTML = `
        <div class="frame-rq-item-main">
          <span class="frame-rq-badge">${pct > 0 ? `${pct}%` : 'RUN'}</span>
          <span class="frame-rq-name" title="${escapeHtml(activeJob.productName)}">${escapeHtml(activeJob.productName)}</span>
        </div>
      `;
      listEl.appendChild(row);
    }

    queue.forEach((job, idx) => {
      const row = document.createElement('div');
      row.className = 'frame-rq-item';
      row.innerHTML = `
        <div class="frame-rq-item-main">
          <span class="frame-rq-badge">#${idx + 1}</span>
          <span class="frame-rq-name" title="${escapeHtml(job.productName)}">${escapeHtml(job.productName)}</span>
        </div>
        <button type="button" class="frame-rq-del" data-rmjob="${escapeHtml(job.jobId)}" title="Hapus dari antrean" aria-label="Hapus ${escapeHtml(job.productName)} dari antrean">&times;</button>
      `;
      listEl.appendChild(row);
    });
  }

  function renderFrameQuickSwitchBar() {
    const bar = $('frameQuickSwitchBar');
    if (!bar) return;
    const recent = (state.frameProjects || []).slice(-4).reverse();
    if (recent.length < 2) {
      bar.style.display = 'none';
      bar.replaceChildren();
      return;
    }

    const activeJob = state.renderQueue?.activeJob || null;
    const queue = state.renderQueue?.queue || [];
    bar.style.display = 'flex';
    bar.replaceChildren();

    recent.forEach(p => {
      const isAct = p.id === state.activeFrameProjectId;
      const isRen = Boolean(state.isRendering && activeJob && activeJob.productId === p.id);
      const qIdx = queue.findIndex(q => q.productId === p.id);
      const isReady = Boolean(p.hasVideo || p.videoSource);

      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `frame-quick-chip${isAct ? ' active' : ''}`;
      chip.dataset.fpid = p.id;
      chip.setAttribute('role', 'tab');
      chip.setAttribute('aria-selected', isAct ? 'true' : 'false');
      chip.title = `${p.name || p.id}${isRen ? ' (Sedang dirender)' : (qIdx !== -1 ? ` (Antrean #${qIdx + 1})` : '')}`;

      const dotCls = isRen ? 'is-rendering' : (qIdx !== -1 ? 'is-queued' : (isReady ? 'is-ready' : ''));
      const tagTxt = isRen
        ? `${Number(state.renderQueue.activePercent || 0)}%`
        : (qIdx !== -1 ? `#${qIdx + 1}` : '');
      chip.innerHTML = `
        <span class="fqc-dot ${dotCls}" aria-hidden="true"></span>
        <span class="fqc-name">${escapeHtml(p.name || p.id)}</span>
        ${tagTxt ? `<span class="fqc-tag">${escapeHtml(tagTxt)}</span>` : ''}
      `;
      bar.appendChild(chip);
    });
  }

  let frameProjectLoadSeq = 0;

  async function selectFrameProjectById(id) {
    if (!id) return;
    if (frameAutoSaveTimer) {
      const prevId = state.currentFrameProject?.id || state.activeFrameProjectId;
      clearTimeout(frameAutoSaveTimer);
      frameAutoSaveTimer = null;
      if (prevId && prevId !== id && !isLoadingFrameForm && state.currentFrameProject && state.currentFrameProject.id === state.activeFrameProjectId) {
        await saveCurrentFrameProjectNow({ silent: true });
      }
    }
    const mySeq = ++frameProjectLoadSeq;
    isLoadingFrameForm = true;
    const banner = $('frameDownloadBanner');
    if (banner) banner.style.display = 'none';
    if ($('frameResultCard')) $('frameResultCard').style.display = 'none';

    try {
      const res = await fetch(`/api/frame-projects/${encodeURIComponent(id)}`);
      if (!res.ok) throw new Error('Proyek bingkai tidak ditemukan');
      const proj = await res.json();
      if (mySeq !== frameProjectLoadSeq) return;

      if (!proj.variants?.v1) proj.variants = { v1: {}, v2: {} };
      if (!proj.variants.v2) proj.variants.v2 = JSON.parse(JSON.stringify(proj.variants.v1));

      // Muat daftar video & foto background proyek ini sebelum memindahkan active state & form
      await loadFrameAssets(proj.id);
      if (mySeq !== frameProjectLoadSeq) return;

      // Bersihkan referensi video lama dari Mode 1 (products/...) bila sempat tersimpan sebelumnya
      if (String(proj.videoSource || '').startsWith('products/')) {
        proj.videoSource = '';
      }
      ['v1', 'v2'].forEach(vk => {
        if (proj.variants[vk] && String(proj.variants[vk].videoSrc || '').startsWith('products/')) {
          proj.variants[vk].videoSrc = '';
        }
      });

      state.activeFrameProjectId = proj.id;
      state.currentFrameProject = proj;
      populateFrameAssetSelectors();

      const sel = $('selectFrameProject');
      if (sel && hasSelectOption(sel, proj.id)) {
        sel.value = proj.id;
        syncSelectUi(sel);
      }
      populateFrameFormFromState();
      setFrameSaveStatus('saved', 'Tersimpan otomatis');
      renderFrameQuickSwitchBar();
      syncFrameRenderButtonUI();
    } catch (err) {
      if (mySeq === frameProjectLoadSeq) {
        showToast({ type: 'error', title: 'Gagal Memuat Proyek Bingkai', message: err.message });
      }
    } finally {
      if (mySeq === frameProjectLoadSeq) {
        isLoadingFrameForm = false;
      }
    }
  }

  function setFrameVideoInputVisible(visible) {
    const wrap = $('frameVideoInputWrap');
    const seg = $('frameVideoSourceSeg');
    if (wrap) wrap.style.display = visible ? '' : 'none';
    if (seg) seg.style.display = visible ? '' : 'none';
  }

  function syncFrameProductImagePreview(url) {
    const wrap = $('frameProductImagePreview');
    const img = $('frameProductImagePreviewImg');
    if (!wrap || !img) return;
    const clean = String(url || '').trim();
    if (/^https?:\/\//i.test(clean)) {
      if (img.getAttribute('src') !== clean) img.src = clean;
      wrap.style.display = 'block';
    } else {
      img.removeAttribute('src');
      wrap.style.display = 'none';
    }
  }

  const FRAME_AUTO_AI_KEY = 'studio.frameAutoAi2x';
  const FRAME_AUTO_ENHANCE_MODE_KEY = 'studio.frameAutoEnhanceMode';
  const FRAME_AUTO_DRIVE_KEY = 'studio.frameAutoUploadDrive';
  const FRAME_DEFAULT_STYLE_KEY = 'studio.frameDefaultStyleV1';
  const FRAME_VIDEO_FILTER_CSS = {
    none: 'none',
    clean_bright: 'brightness(1.06) contrast(1.04) saturate(1.06)',
    warm_editorial: 'brightness(1.03) contrast(1.04) saturate(1.08) sepia(0.11)',
    soft_film: 'brightness(1.04) contrast(0.96) saturate(0.94) sepia(0.08)',
    vivid_crisp: 'brightness(1.02) contrast(1.09) saturate(1.16)',
  };
  let frameLiveShowingHook2 = false;
  let frameLivePreviewCtaForceUntil = 0;

  const FRAME_DEFAULT_STYLE_FIELDS = [
    'bgMode', 'bgPreset', 'bgCustomSrc', 'bgDimOpacity', 'bgMotion',
    'hookFont', 'hookColor', 'hookAccentColor', 'hookSize', 'hookAnimation',
    'frameWidthPct', 'frameAspect', 'frameRadius', 'frameBorder', 'frameShadow', 'frameOffsetY', 'showProgressBar',
    'videoFilter', 'playbackRate', 'showEndingCta', 'endingCtaText',
    'bottomWatermark', 'bottomWatermarkFont', 'bottomWatermarkSize', 'bottomWatermarkColor', 'centerWatermark', 'centerWatermarkOpacity',
    'audioMode', 'videoVolume', 'bgmTrack',
  ];

  function loadFrameDefaultStyle() {
    try {
      const raw = localStorage.getItem(FRAME_DEFAULT_STYLE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      const style = parsed?.style && typeof parsed.style === 'object' ? parsed.style : null;
      return style ? { style, savedAt: parsed.savedAt || '' } : null;
    } catch (_) {
      return null;
    }
  }

  function inheritBgFromPreviousVariant(targetVariant, prevVariant) {
    if (!targetVariant || !prevVariant) return;
    const availableBgs = [
      ...(state.frameAssets?.images || []),
      ...(state.frameAssets?.bgVideos || []),
      ...(state.frameAssets?.videos || []),
    ];
    if (prevVariant.bgMode === 'custom_image' || prevVariant.bgMode === 'custom_video') {
      const hasSrc = Boolean(prevVariant.bgCustomSrc) &&
        (availableBgs.length === 0 || availableBgs.some(b => b.name === prevVariant.bgCustomSrc));
      if (hasSrc) {
        targetVariant.bgMode = prevVariant.bgMode;
        targetVariant.bgCustomSrc = prevVariant.bgCustomSrc;
        if (prevVariant.bgPreset) targetVariant.bgPreset = prevVariant.bgPreset;
        if (prevVariant.bgDimOpacity !== undefined) targetVariant.bgDimOpacity = prevVariant.bgDimOpacity;
      }
      return;
    }
    if (prevVariant.bgMode === 'blur_video' || prevVariant.bgMode === 'preset') {
      targetVariant.bgMode = prevVariant.bgMode;
      if (prevVariant.bgPreset) targetVariant.bgPreset = prevVariant.bgPreset;
      targetVariant.bgCustomSrc = prevVariant.bgCustomSrc || '';
      if (prevVariant.bgDimOpacity !== undefined) targetVariant.bgDimOpacity = prevVariant.bgDimOpacity;
    }
  }

  function applyDefaultStyleToVariant(targetVariant) {
    if (!targetVariant || typeof targetVariant !== 'object') return false;
    const saved = loadFrameDefaultStyle();
    if (!saved?.style) return false;
    FRAME_DEFAULT_STYLE_FIELDS.forEach(key => {
      if (Object.prototype.hasOwnProperty.call(saved.style, key)) {
        targetVariant[key] = saved.style[key];
      }
    });
    const availableBgs = [
      ...(state.frameAssets?.images || []),
      ...(state.frameAssets?.bgVideos || []),
      ...(state.frameAssets?.videos || []),
    ];
    if (
      (targetVariant.bgMode === 'custom_image' || targetVariant.bgMode === 'custom_video') &&
      availableBgs.length > 0 &&
      !availableBgs.some(b => b.name === targetVariant.bgCustomSrc)
    ) {
      targetVariant.bgMode = 'preset';
      targetVariant.bgCustomSrc = '';
    }
    return true;
  }

  function syncFrameDefaultStyleUI() {
    const metaEl = $('lblFrameDefaultStyleMeta');
    const applyBtn = $('btnFrameApplyDefaultStyle');
    const saved = loadFrameDefaultStyle();
    if (!saved?.style) {
      if (metaEl) metaEl.textContent = 'Belum disimpan';
      if (applyBtn) applyBtn.style.display = 'none';
      return;
    }
    const presetLabels = {
      satin_blush: 'Blush',
      satin_ivory: 'Ivory',
      linen_cream: 'Linen',
      white_marble: 'Marmer',
      rose_mist: 'Rose',
      sage_silk: 'Sage',
      mocha_velvet: 'Mocha',
      midnight_silk: 'Hitam',
    };
    const s = saved.style;
    const bgLabel = s.bgMode === 'blur_video'
      ? 'Blur Video'
      : s.bgMode === 'custom_video'
        ? 'Video Background'
        : s.bgMode === 'custom_image'
          ? 'Foto Background'
          : (presetLabels[s.bgPreset] || s.bgPreset || 'Preset');
    const wmLabel = s.bottomWatermark ? ` · ${s.bottomWatermark}` : '';
    if (metaEl) metaEl.textContent = `Tersimpan: ${bgLabel}${wmLabel}`;
    if (applyBtn) applyBtn.style.display = 'inline-flex';
  }

  function setFrameProduct2Open(open) {
    const p2Wrap = $('frameProduct2Fields');
    const addBtn = $('btnAddFrameProduct2');
    if (p2Wrap) p2Wrap.style.display = open ? '' : 'none';
    if (addBtn) addBtn.style.display = open ? 'none' : '';
  }

  function syncFrameProductImage2Preview(rawUrl) {
    const wrap = $('frameProductImage2Preview');
    const img = $('frameProductImage2PreviewImg');
    if (!wrap || !img) return;
    const clean = String(rawUrl || '').trim();
    if (!clean) {
      wrap.style.display = 'none';
      img.removeAttribute('src');
      return;
    }
    const gdMatch =
      clean.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/) ||
      clean.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
    const src = gdMatch ? `https://lh3.googleusercontent.com/d/${gdMatch[1]}=w400` : clean;
    img.onerror = () => {
      wrap.style.display = 'none';
    };
    img.onload = () => {
      wrap.style.display = '';
    };
    img.src = src;
  }

  function syncFramePublishDot() {
    const dot = $('framePublishReadyDot');
    if (!dot) return;
    const hasLink = Boolean(
      ($('inputFrameAffiliateUrl')?.value || '').trim() ||
      ($('inputFrameAffiliateUrl2')?.value || '').trim() ||
      ($('inputFrameSecondaryUrl')?.value || '').trim() ||
      ($('inputFrameSecondaryUrl2')?.value || '').trim()
    );
    const hasCap = Boolean(($('inputFrameCaption')?.value || $('inputFrameShopeeCaption')?.value || '').trim());
    dot.classList.toggle('is-ready', hasLink || hasCap);
    dot.title = hasLink && hasCap
      ? 'Link affiliate & caption sudah terisi'
      : hasLink
        ? 'Link affiliate sudah terisi'
        : hasCap
          ? 'Caption sudah terisi'
          : 'Belum ada link atau caption';
  }

  function updateShopeeCaptionCounterEl(inputEl, counterEl, trimBtnEl = null) {
    if (!inputEl || !counterEl) return;
    const len = (inputEl.value || '').length;
    counterEl.textContent = `${len} / 150`;
    counterEl.classList.toggle('is-over', len > 150);
    counterEl.classList.toggle('is-ok', len > 0 && len <= 150);
    if (trimBtnEl) {
      trimBtnEl.style.display = len > 150 ? 'inline-flex' : 'none';
    }
  }

  function updateFrameShopeeCaptionCounter() {
    updateShopeeCaptionCounterEl($('inputFrameShopeeCaption'), $('frameShopeeCapCount'), $('btnTrimFrameShopeeCaption'));
  }

  function trimShopeeCaptionTo150(rawText) {
    const clean = String(rawText || '').replace(/\s*[—–]\s*/g, ', ').replace(/\s*--\s*/g, ', ').trim();
    if (clean.length <= 150) return clean;
    const tags = clean.match(/#[a-z0-9_]+/gi) || [];
    const body = clean.replace(/#[a-z0-9_]+/gi, ' ').replace(/\s+/g, ' ').trim();
    const shortTags = tags.slice(0, 2).join(' ');
    const budget = Math.max(20, 150 - (shortTags ? shortTags.length + 1 : 0));
    let cut = body.slice(0, budget).trim();
    const lastSp = cut.lastIndexOf(' ');
    if (lastSp >= Math.floor(budget * 0.55)) cut = cut.slice(0, lastSp);
    cut = cut.replace(/[,;:\-–—]+$/g, '').trim();
    const composed = shortTags ? `${cut}\n${shortTags}` : cut;
    return composed.length <= 150 ? composed : composed.slice(0, 150).trim();
  }

  function updateFrameVideoDurationBadge(videoRel) {
    const badge = $('frameVideoDurBadge');
    const card = $('frameActiveVideoCard');
    const nameEl = $('frameActiveVideoName');
    if (!videoRel) {
      if (card) card.style.display = 'none';
      if (badge) badge.textContent = 'Belum dipilih';
      setFrameVideoInputVisible(true);
      return;
    }
    const found = (state.frameAssets?.videos || []).find(v => v.name === videoRel);
    const cleanName = String(videoRel).split('/').pop() || videoRel;
    if (nameEl) {
      nameEl.textContent = cleanName;
      nameEl.title = cleanName;
    }
    if (badge) badge.textContent = found?.durationSec ? `${found.durationSec}s` : 'Aktif';
    if (card) card.style.display = 'flex';
    setFrameVideoInputVisible(false);
  }

  function syncFrameColorGroupButtons({ groupSelector, attrName, inputId, isCustomActive, customWrapId, customDotId }) {
    const curVal = ($(inputId)?.value || '').toUpperCase();
    let matchedSwatch = false;
    document.querySelectorAll(`${groupSelector} [data-${attrName}]`).forEach(btn => {
      const target = (btn.dataset[attrName] || '').toUpperCase();
      if (target === 'AUTO') {
        btn.classList.toggle('active', !isCustomActive);
      } else {
        const isMatch = Boolean(isCustomActive && curVal && curVal === target);
        if (isMatch) matchedSwatch = true;
        btn.classList.toggle('active', isMatch);
      }
    });
    const wrap = $(customWrapId);
    const dot = $(customDotId);
    if (wrap) wrap.classList.toggle('active', Boolean(isCustomActive && !matchedSwatch));
    if (dot) dot.style.background = isCustomActive && curVal ? curVal : '';
  }

  function syncFrameHookColorButtons() {
    syncFrameColorGroupButtons({
      groupSelector: '.frame-hook-color-quick',
      attrName: 'hcolor',
      inputId: 'inputFrameHookColor',
      isCustomActive: frameCustomHookColorActive,
      customWrapId: 'wrapFrameHookCustomColor',
      customDotId: 'dotFrameHookCustomColor',
    });
  }

  function syncFrameHookAccentButtons() {
    syncFrameColorGroupButtons({
      groupSelector: '.frame-hook-accent-quick',
      attrName: 'acolor',
      inputId: 'inputFrameHookAccentColor',
      isCustomActive: frameCustomHookAccentActive,
      customWrapId: 'wrapFrameHookAccentCustomColor',
      customDotId: 'dotFrameHookAccentCustomColor',
    });
  }

  function syncFrameWmColorButtons() {
    syncFrameColorGroupButtons({
      groupSelector: '.frame-wm-color-quick',
      attrName: 'wcolor',
      inputId: 'inputFrameBottomWmColor',
      isCustomActive: frameCustomBottomWmColorActive,
      customWrapId: 'wrapFrameWmCustomColor',
      customDotId: 'dotFrameWmCustomColor',
    });
  }

  function populateFrameFormFromState() {
    const proj = state.currentFrameProject;
    if (!proj) return;
    const resCard = $('frameResultCard');
    if (resCard && resCard.dataset.projectId && resCard.dataset.projectId !== proj.id) {
      resCard.style.display = 'none';
    }
    isLoadingFrameForm = true;
    try {
      const vk = state.activeFrameVariantKey || 'v1';
      const v = proj.variants?.[vk] || proj.variants?.v1 || {};
      const presetKey = v.bgPreset || 'satin_blush';
      const presetInfo = FRAME_PRESET_META[presetKey] || FRAME_PRESET_META.satin_blush;

      const bc = $('activeFrameBreadcrumb');
      if (bc) bc.textContent = `products-frame/${proj.id}.json · ${vk.toUpperCase()}`;

      if ($('inputFrameProjectName')) $('inputFrameProjectName').value = proj.name || '';
      if ($('inputFrameOutputName')) $('inputFrameOutputName').value = proj.customOutputName || '';
      if ($('inputFrameSocialUrl')) $('inputFrameSocialUrl').value = proj.socialUrl || '';
      const splitPair = (raw, fallback2 = '') => {
        const parts = String(raw || '')
          .split(/\r?\n|\|/)
          .map(u => u.trim())
          .filter(Boolean);
        return [parts[0] || '', parts[1] || String(fallback2 || '').trim()];
      };
      const [sp1, sp2] = splitPair(proj.affiliateUrl, proj.affiliateUrl2);
      const [tp1, tp2] = splitPair(proj.secondaryAffiliateUrl, proj.secondaryAffiliateUrl2);
      if ($('inputFrameAffiliateUrl')) $('inputFrameAffiliateUrl').value = sp1;
      if ($('inputFrameAffiliateUrl2')) $('inputFrameAffiliateUrl2').value = sp2;
      if ($('inputFrameSecondaryUrl')) $('inputFrameSecondaryUrl').value = tp1;
      if ($('inputFrameSecondaryUrl2')) $('inputFrameSecondaryUrl2').value = tp2;
      if ($('inputFrameCategory')) $('inputFrameCategory').value = proj.productCategory || '';
      if ($('inputFramePrice')) $('inputFramePrice').value = proj.productPrice || '';
      if ($('inputFrameImageUrl')) $('inputFrameImageUrl').value = proj.productImageUrl || '';
      if ($('inputFrameProductName2')) $('inputFrameProductName2').value = proj.productName2 || '';
      if ($('inputFrameCategory2')) $('inputFrameCategory2').value = proj.productCategory2 || '';
      if ($('inputFrameImageUrl2')) $('inputFrameImageUrl2').value = proj.productImageUrl2 || '';
      const hasP2 = Boolean(sp2 || tp2 || proj.productName2 || proj.productCategory2 || proj.productImageUrl2);
      setFrameProduct2Open(hasP2);
      syncFrameProductImage2Preview(proj.productImageUrl2 || '');
      syncFrameProductImagePreview(proj.productImageUrl || '');

      populateFrameAssetSelectors();

      const vidSrc = v.videoSrc || proj.videoSource || '';
      if ($('selectFrameVideo')) {
        $('selectFrameVideo').value = hasSelectOption($('selectFrameVideo'), vidSrc) ? vidSrc : '';
        syncSelectUi($('selectFrameVideo'));
      }
      updateFrameVideoDurationBadge(vidSrc);

      if ($('inputFrameStartSec')) $('inputFrameStartSec').value = Number(v.startSec) || 0;
      if ($('inputFrameEndSec')) $('inputFrameEndSec').value = Number(v.endSec) || 12;

      // Variant tabs
      $('frameVariantSeg')?.querySelectorAll('button[data-fvar]').forEach(btn => {
        const active = btn.dataset.fvar === vk;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      const varBadge = $('frameActiveVarBadge');
      const varText = $('frameActiveVarText');
      if (varBadge) varBadge.className = `variant-concept-pill ${vk}`;
      if (varText) varText.textContent = vk === 'v1' ? 'Variasi 1 · Hook & Background Utama' : 'Variasi 2 · Alternatif Uji Hook / Latar';
      if ($('lblFrameCopyVariant')) $('lblFrameCopyVariant').textContent = vk === 'v1' ? 'Salin V1 ke V2' : 'Salin V2 ke V1';
      if ($('frameLiveVarPill')) {
        $('frameLiveVarPill').textContent = vk === 'v2' ? 'Pratinjau Langsung (Variasi 2)' : 'Pratinjau Langsung';
      }

      // Hook & polish controls
      frameLiveShowingHook2 = false;
      if ($('inputFrameHookText')) $('inputFrameHookText').value = v.hookText ?? '';
      if ($('inputFrameHookText2')) $('inputFrameHookText2').value = v.hookText2 ?? '';
      if ($('selectFrameHookFont')) {
        v.hookFont = HT.resolveId(v.hookFont || 'serif_editorial');
        $('selectFrameHookFont').value = v.hookFont;
        syncSelectUi($('selectFrameHookFont'));
        syncFrameHookStyleChips(v.hookFont);
        frameHookCat = HT.getTemplate(v.hookFont).cat;
        frameHookGallerySig = '';
      }
      if ($('selectFrameHookAnim')) {
        $('selectFrameHookAnim').value = v.hookAnimation || 'fade_in';
        syncSelectUi($('selectFrameHookAnim'));
      }
      if ($('selectFrameBgMotion')) {
        $('selectFrameBgMotion').value = v.bgMotion || 'slow_zoom';
        syncSelectUi($('selectFrameBgMotion'));
      }
      if ($('selectFrameVideoFilter')) {
        $('selectFrameVideoFilter').value = v.videoFilter || 'none';
        syncSelectUi($('selectFrameVideoFilter'));
      }
      if ($('selectFramePlaybackRate')) {
        $('selectFramePlaybackRate').value = String(Number(v.playbackRate) || 1);
        syncSelectUi($('selectFramePlaybackRate'));
      }
      if ($('chkFrameShowProgressBar')) {
        $('chkFrameShowProgressBar').checked = v.showProgressBar !== false;
      }
      if ($('chkFrameShowEndingCta')) {
        $('chkFrameShowEndingCta').checked = v.showEndingCta !== false;
      }
      if ($('inputFrameEndingCtaText')) {
        $('inputFrameEndingCtaText').value = v.endingCtaText ?? '';
      }
      const hSize = Number(v.hookSize) || 58;
      if ($('inputFrameHookSize')) $('inputFrameHookSize').value = String(hSize);
      if ($('lblFrameHookSize')) $('lblFrameHookSize').textContent = `${hSize}px`;

      frameCustomHookColorActive = Boolean(v.hookColor && v.hookColor.trim());
      if ($('inputFrameHookColor')) {
        $('inputFrameHookColor').value = frameCustomHookColorActive ? v.hookColor : presetInfo.hookColor;
      }
      syncFrameHookColorButtons();

      frameCustomHookAccentActive = Boolean(v.hookAccentColor && v.hookAccentColor.trim());
      if ($('inputFrameHookAccentColor')) {
        $('inputFrameHookAccentColor').value = frameCustomHookAccentActive ? v.hookAccentColor : '#8B3A50';
      }
      syncFrameHookAccentButtons();

      // Background
      const uiBgMode = (v.bgMode === 'custom_image' || v.bgMode === 'custom_video') ? 'custom' : (v.bgMode || 'preset');
      $('frameBgModeSeg')?.querySelectorAll('button[data-bgmode]').forEach(b => {
        b.classList.toggle('active', b.dataset.bgmode === uiBgMode);
      });
      if ($('frameBgPresetGrid')) {
        $('frameBgPresetGrid').style.display = uiBgMode === 'preset' ? 'grid' : 'none';
        $('frameBgPresetGrid').querySelectorAll('.frame-bg-card').forEach(card => {
          card.classList.toggle('active', card.dataset.preset === presetKey);
        });
      }
      if ($('frameCustomBgBox')) {
        $('frameCustomBgBox').style.display = uiBgMode === 'custom' ? 'block' : 'none';
      }
      if ($('selectFrameCustomBg') && v.bgCustomSrc && hasSelectOption($('selectFrameCustomBg'), v.bgCustomSrc)) {
        $('selectFrameCustomBg').value = v.bgCustomSrc;
        syncSelectUi($('selectFrameCustomBg'));
      }
      renderFrameCustomBgGallery(v.bgCustomSrc || '');
      const dimPct = Math.round((Number(v.bgDimOpacity) || 0) * 100);
      if ($('inputFrameBgDim')) $('inputFrameBgDim').value = String(dimPct);
      if ($('lblFrameBgDim')) $('lblFrameBgDim').textContent = `${dimPct}%`;

      // Bingkai
      const wPct = Number(v.frameWidthPct) || 85;
      if ($('inputFrameWidthPct')) $('inputFrameWidthPct').value = String(wPct);
      if ($('lblFrameWidthPct')) $('lblFrameWidthPct').textContent = `${wPct}%`;

      if ($('selectFrameAspect')) {
        $('selectFrameAspect').value = v.frameAspect || '9_16';
        syncSelectUi($('selectFrameAspect'));
      }
      if ($('selectFrameRadius')) {
        $('selectFrameRadius').value = String(Number(v.frameRadius) || 0);
        syncSelectUi($('selectFrameRadius'));
      }
      if ($('selectFrameBorder')) {
        $('selectFrameBorder').value = v.frameBorder || 'none';
        syncSelectUi($('selectFrameBorder'));
      }
      if ($('selectFrameShadow')) {
        $('selectFrameShadow').value = v.frameShadow || 'soft';
        syncSelectUi($('selectFrameShadow'));
      }
      const offY = Number(v.frameOffsetY ?? 24);
      if ($('inputFrameOffsetY')) $('inputFrameOffsetY').value = String(offY);
      if ($('lblFrameOffsetY')) $('lblFrameOffsetY').textContent = `${offY >= 0 ? '+' : ''}${offY}px`;

      // Watermark
      if ($('inputFrameBottomWm')) $('inputFrameBottomWm').value = v.bottomWatermark ?? '';
      const wmFontId = HT.getWmFont(v.bottomWatermarkFont || 'clean').id;
      if ($('selectFrameWmFont')) $('selectFrameWmFont').value = wmFontId;
      syncFrameWmFontChips(wmFontId);
      const wmSize = Number(v.bottomWatermarkSize) || 29;
      if ($('inputFrameWmSize')) $('inputFrameWmSize').value = String(wmSize);
      if ($('lblFrameWmSize')) $('lblFrameWmSize').textContent = `${wmSize}px`;
      frameCustomBottomWmColorActive = Boolean(v.bottomWatermarkColor && v.bottomWatermarkColor.trim());
      if ($('inputFrameBottomWmColor')) {
        $('inputFrameBottomWmColor').value = frameCustomBottomWmColorActive ? v.bottomWatermarkColor : presetInfo.wmColor;
      }
      syncFrameWmColorButtons();
      const hasCenterWm = Boolean((v.centerWatermark ?? '').trim()) && Number(v.centerWatermarkOpacity ?? 0.22) > 0;
      if ($('chkFrameAntiRepost')) $('chkFrameAntiRepost').checked = hasCenterWm;
      if ($('inputFrameCenterWm')) {
        $('inputFrameCenterWm').value = (v.centerWatermark && v.centerWatermark !== v.bottomWatermark) ? v.centerWatermark : '';
      }
      const cwmPct = Math.round((Number(v.centerWatermarkOpacity ?? 0.22)) * 100);
      if ($('inputFrameCenterWmOpacity')) $('inputFrameCenterWmOpacity').value = String(cwmPct);
      if ($('lblFrameCenterWmOpacity')) $('lblFrameCenterWmOpacity').textContent = `${cwmPct}%`;

      // Audio & Caption
      if ($('selectFrameAudioMode')) {
        $('selectFrameAudioMode').value = v.audioMode || 'original';
        syncSelectUi($('selectFrameAudioMode'));
      }
      const vVolPct = Math.round((Number(v.videoVolume ?? 1)) * 100);
      if ($('inputFrameVideoVol')) $('inputFrameVideoVol').value = String(vVolPct);
      if ($('lblFrameVideoVol')) $('lblFrameVideoVol').textContent = `${vVolPct}%`;

      if ($('selectFrameBgmTrack')) {
        $('selectFrameBgmTrack').value = (v.bgmTrack && hasSelectOption($('selectFrameBgmTrack'), v.bgmTrack)) ? v.bgmTrack : '';
        syncSelectUi($('selectFrameBgmTrack'));
      }
      if ($('inputFrameCaption')) $('inputFrameCaption').value = v.tiktokCaption || '';
      if ($('inputFrameShopeeCaption')) $('inputFrameShopeeCaption').value = v.shopeeCaption || '';
      updateFrameShopeeCaptionCounter();

      syncFramePublishDot();
      renderFrameLiveStage();
    } finally {
      isLoadingFrameForm = false;
    }
  }

  function syncFormToFrameVariant() {
    if (isLoadingFrameForm || !state.currentFrameProject) return;
    const proj = state.currentFrameProject;
    proj.studioMode = 'frame';
    proj.name = $('inputFrameProjectName')?.value.trim() || proj.name || 'Bingkai Estetik';
    proj.customOutputName = $('inputFrameOutputName')?.value.trim() || '';
    proj.socialUrl = $('inputFrameSocialUrl')?.value.trim() || '';
    const sp1Val = $('inputFrameAffiliateUrl')?.value.trim() || '';
    const sp2Val = $('inputFrameAffiliateUrl2')?.value.trim() || '';
    const tp1Val = $('inputFrameSecondaryUrl')?.value.trim() || '';
    const tp2Val = $('inputFrameSecondaryUrl2')?.value.trim() || '';
    proj.affiliateUrl = [sp1Val, sp2Val].filter(Boolean).join('\n');
    proj.affiliateUrl2 = sp2Val;
    proj.secondaryAffiliateUrl = [tp1Val, tp2Val].filter(Boolean).join('\n');
    proj.secondaryAffiliateUrl2 = tp2Val;
    proj.productCategory = $('inputFrameCategory')?.value.trim() || '';
    proj.productPrice = $('inputFramePrice')?.value.trim() || '';
    proj.productImageUrl = $('inputFrameImageUrl')?.value.trim() || '';
    proj.productName2 = $('inputFrameProductName2')?.value.trim() || '';
    proj.productCategory2 = $('inputFrameCategory2')?.value.trim() || '';
    proj.productImageUrl2 = $('inputFrameImageUrl2')?.value.trim() || '';
    syncFrameProductImage2Preview(proj.productImageUrl2);
    syncFrameProductImagePreview(proj.productImageUrl);
    syncFramePublishDot();

    const vk = 'v1';
    if (!proj.variants) proj.variants = { v1: {} };
    if (!proj.variants[vk]) proj.variants[vk] = {};
    if (proj.variants.v2) delete proj.variants.v2;
    const v = proj.variants[vk];

    const selectedVid = $('selectFrameVideo')?.value || '';
    v.videoSrc = selectedVid;
    proj.videoSource = selectedVid;

    v.startSec = Math.max(0, parseFloat($('inputFrameStartSec')?.value) || 0);
    v.endSec = Math.max(v.startSec + 0.5, parseFloat($('inputFrameEndSec')?.value) || 12);

    v.hookText = $('inputFrameHookText')?.value ?? '';
    v.hookText2 = $('inputFrameHookText2')?.value ?? '';
    v.hookFont = $('selectFrameHookFont')?.value || 'serif_editorial';
    v.hookAnimation = $('selectFrameHookAnim')?.value || v.hookAnimation || 'fade_in';
    v.bgMotion = $('selectFrameBgMotion')?.value || v.bgMotion || 'slow_zoom';
    v.videoFilter = $('selectFrameVideoFilter')?.value || v.videoFilter || 'none';
    v.playbackRate = Math.min(1.5, Math.max(0.75, parseFloat($('selectFramePlaybackRate')?.value) || Number(v.playbackRate) || 1));
    v.showProgressBar = $('chkFrameShowProgressBar') ? $('chkFrameShowProgressBar').checked : (v.showProgressBar !== false);
    v.showEndingCta = $('chkFrameShowEndingCta') ? $('chkFrameShowEndingCta').checked : (v.showEndingCta !== false);
    v.endingCtaText = $('inputFrameEndingCtaText')?.value ?? '';
    v.hookSize = parseInt($('inputFrameHookSize')?.value || String(v.hookSize || 58), 10);
    v.hookColor = frameCustomHookColorActive ? ($('inputFrameHookColor')?.value || '') : '';
    v.hookAccentColor = frameCustomHookAccentActive ? ($('inputFrameHookAccentColor')?.value || '') : '';

    const activeBgBtn = $('frameBgModeSeg')?.querySelector('button.active');
    const uiBgMode = activeBgBtn?.dataset.bgmode || 'preset';
    const activePresetCard = $('frameBgPresetGrid')?.querySelector('.frame-bg-card.active');
    v.bgPreset = activePresetCard?.dataset.preset || v.bgPreset || 'satin_blush';

    if (uiBgMode === 'custom') {
      const selBg = $('selectFrameCustomBg');
      const selectedVal = selBg?.value || '';
      const canTrustEmpty = !selBg || selBg.options.length > 1 || !v.bgCustomSrc;
      const customSrc = selectedVal || (canTrustEmpty ? '' : (v.bgCustomSrc || ''));
      v.bgCustomSrc = customSrc;
      v.bgMode = /\.(mp4|mov|webm|mkv)$/i.test(customSrc) ? 'custom_video' : 'custom_image';
    } else if (uiBgMode === 'blur_video') {
      v.bgMode = 'blur_video';
    } else {
      v.bgMode = 'preset';
    }
    v.bgDimOpacity = $('inputFrameBgDim')
      ? Math.round((parseInt($('inputFrameBgDim').value || '0', 10) / 100) * 100) / 100
      : (v.bgDimOpacity ?? 0);

    v.frameWidthPct = parseInt($('inputFrameWidthPct')?.value || String(v.frameWidthPct || 85), 10);
    v.frameAspect = $('selectFrameAspect')?.value || v.frameAspect || '9_16';
    v.frameRadius = parseInt($('selectFrameRadius')?.value ?? String(v.frameRadius ?? 0), 10);
    v.frameBorder = $('selectFrameBorder')?.value || v.frameBorder || 'none';
    v.frameShadow = $('selectFrameShadow')?.value || v.frameShadow || 'soft';
    v.frameOffsetY = $('inputFrameOffsetY') ? parseInt($('inputFrameOffsetY').value || '24', 10) : (v.frameOffsetY ?? 24);

    v.bottomWatermark = $('inputFrameBottomWm')?.value ?? '';
    v.bottomWatermarkFont = HT.getWmFont($('selectFrameWmFont')?.value || v.bottomWatermarkFont || 'clean').id;
    v.bottomWatermarkSize = parseInt($('inputFrameWmSize')?.value || String(v.bottomWatermarkSize || 29), 10);
    v.bottomWatermarkColor = frameCustomBottomWmColorActive ? ($('inputFrameBottomWmColor')?.value || '') : '';
    const antiRepostOn = $('chkFrameAntiRepost') ? $('chkFrameAntiRepost').checked : true;
    const customCenterTxt = $('inputFrameCenterWm')?.value.trim() || '';
    v.centerWatermark = antiRepostOn ? (customCenterTxt || v.bottomWatermark) : '';
    const rawOpacityPct = $('inputFrameCenterWmOpacity')
      ? parseInt($('inputFrameCenterWmOpacity').value || '22', 10)
      : Math.round((v.centerWatermarkOpacity || 0.22) * 100);
    v.centerWatermarkOpacity = antiRepostOn ? (Math.max(4, rawOpacityPct) / 100) : 0;

    v.audioMode = $('selectFrameAudioMode')?.value || v.audioMode || 'original';
    v.videoVolume = $('inputFrameVideoVol')
      ? Math.round((parseInt($('inputFrameVideoVol').value || '100', 10) / 100) * 100) / 100
      : (v.videoVolume ?? 1);
    v.bgmTrack = $('selectFrameBgmTrack')?.value ?? (v.bgmTrack || '');
    v.tiktokCaption = $('inputFrameCaption') ? $('inputFrameCaption').value : (v.tiktokCaption || '');
    v.shopeeCaption = $('inputFrameShopeeCaption') ? $('inputFrameShopeeCaption').value : (v.shopeeCaption || '');
  }

  async function persistVideoForBackgroundFrameProject(projectId, { filename, durationSec, isEnhance = false } = {}) {
    if (!projectId || !filename) return null;
    try {
      const res = await fetch(`/api/frame-projects/${encodeURIComponent(projectId)}`);
      if (!res.ok) return null;
      const proj = await res.json();
      if (!proj || proj.id !== projectId) return null;
      proj.videoSource = filename;
      if (!proj.variants) proj.variants = { v1: {} };
      if (!proj.variants.v1) proj.variants.v1 = {};
      proj.variants.v1.videoSrc = filename;
      if (!isEnhance) {
        proj.variants.v1.startSec = 0;
        if (durationSec) proj.variants.v1.endSec = durationSec;
      }
      await fetch(`/api/frame-projects/${encodeURIComponent(projectId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(proj),
      });
      return proj;
    } catch (_) {
      return null;
    }
  }

  async function saveCurrentFrameProjectNow({ silent = false } = {}) {
    if (isLoadingFrameForm || !state.currentFrameProject || !state.activeFrameProjectId) return;
    if (state.currentFrameProject.id && state.currentFrameProject.id !== state.activeFrameProjectId) {
      console.warn('[SAFETY] Skip saveCurrentFrameProjectNow karena ID proyek sedang berubah.');
      return;
    }
    const targetId = state.currentFrameProject.id || state.activeFrameProjectId;
    syncFormToFrameVariant();
    const payload = JSON.parse(JSON.stringify(state.currentFrameProject));
    payload.id = targetId;
    setFrameSaveStatus('saving', 'Menyimpan...');
    try {
      const res = await fetch(`/api/frame-projects/${encodeURIComponent(targetId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan proyek bingkai');
      if (state.activeFrameProjectId === targetId) {
        setFrameSaveStatus('saved', 'Tersimpan otomatis');
      }
      const sel = $('selectFrameProject');
      if (sel) {
        const opt = Array.from(sel.options).find(o => o.value === targetId);
        if (opt) opt.textContent = payload.name || targetId;
        if (typeof sel._rebuildCustomSelect === 'function') sel._rebuildCustomSelect();
        syncSelectUi(sel);
      }
      if (!silent) {
        showToast({ type: 'success', title: 'Proyek Bingkai Tersimpan', message: `"${payload.name}" berhasil disimpan.` });
      }
    } catch (err) {
      if (state.activeFrameProjectId === targetId) {
        setFrameSaveStatus('error', 'Gagal menyimpan');
      }
      if (!silent) {
        showToast({ type: 'error', title: 'Gagal Menyimpan', message: err.message });
      }
    }
  }

  function flushPendingFrameSaveKeepalive() {
    if (!frameAutoSaveTimer || isLoadingFrameForm || !state.currentFrameProject || !state.activeFrameProjectId) return;
    if (state.currentFrameProject.id && state.currentFrameProject.id !== state.activeFrameProjectId) return;
    const targetId = state.currentFrameProject.id || state.activeFrameProjectId;
    clearTimeout(frameAutoSaveTimer);
    frameAutoSaveTimer = null;
    syncFormToFrameVariant();
    const payload = JSON.parse(JSON.stringify(state.currentFrameProject));
    payload.id = targetId;
    try {
      fetch(`/api/frame-projects/${encodeURIComponent(targetId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => { });
    } catch (_) { }
  }

  function triggerFrameAutoSave({ immediate = false } = {}) {
    if (isLoadingFrameForm || !state.currentFrameProject) return;
    setFrameSaveStatus('saving', 'Menyimpan...');
    if (frameAutoSaveTimer) clearTimeout(frameAutoSaveTimer);
    if (immediate) {
      frameAutoSaveTimer = null;
      saveCurrentFrameProjectNow({ silent: true });
      return;
    }
    frameAutoSaveTimer = setTimeout(() => {
      frameAutoSaveTimer = null;
      saveCurrentFrameProjectNow({ silent: true });
    }, 650);
  }

  window.addEventListener('pagehide', flushPendingFrameSaveKeepalive);
  window.addEventListener('beforeunload', flushPendingFrameSaveKeepalive);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPendingFrameSaveKeepalive();
  });

  // -------------------------------------------------------------------------
  // GALERI TEMPLATE HOOK (24 gaya) + INFO WARNA AUTO
  // -------------------------------------------------------------------------
  function initFrameHookTemplates() {
    const sel = $('selectFrameHookFont');
    if (sel && !sel.options.length) {
      HT.templates.forEach(t => {
        const opt = document.createElement('option');
        opt.value = t.id;
        opt.textContent = t.name;
        sel.appendChild(opt);
      });
    }
    $('frameHookCatTabs')?.addEventListener('click', e => {
      const tab = e.target.closest('button[data-cat]');
      if (!tab) return;
      frameHookCat = tab.dataset.cat;
      frameHookGallerySig = '';
      renderFrameLiveStage();
    });

    const wmFontGrid = $('frameWmFontGrid');
    if (wmFontGrid && !wmFontGrid.children.length && Array.isArray(HT.wmFonts)) {
      HT.wmFonts.forEach(wf => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'frame-wm-font-chip';
        chip.dataset.wmfont = wf.id;
        chip.title = wf.desc;
        chip.setAttribute('role', 'option');
        chip.textContent = wf.name;
        chip.style.fontFamily = wf.fontFamily;
        chip.style.fontWeight = wf.fontWeight;
        chip.style.fontStyle = wf.fontStyle;
        chip.style.letterSpacing = wf.letterSpacing;
        if (wf.textTransform === 'uppercase') chip.style.fontSize = '10.5px';
        wmFontGrid.appendChild(chip);
      });
      syncFrameWmFontChips($('selectFrameWmFont')?.value || 'clean');
      wmFontGrid.addEventListener('click', e => {
        const chip = e.target.closest('.frame-wm-font-chip[data-wmfont]');
        if (!chip) return;
        const nextFont = chip.dataset.wmfont || 'clean';
        if ($('selectFrameWmFont')) $('selectFrameWmFont').value = nextFont;
        syncFrameWmFontChips(nextFont);
        syncFormToFrameVariant();
        renderFrameLiveStage();
        triggerFrameAutoSave();
      });
    }
  }

  function renderFrameHookAutoInfo(pal) {
    const box = $('frameHookAutoInfo');
    if (!box) return;
    box.style.display = 'flex';
    box.replaceChildren();
    if (frameCustomHookColorActive || frameCustomHookAccentActive) {
      const hexMain = frameCustomHookColorActive ? ($('inputFrameHookColor')?.value || '').toUpperCase() : '';
      const hexAcc = frameCustomHookAccentActive ? ($('inputFrameHookAccentColor')?.value || '').toUpperCase() : '';
      if (hexMain) {
        const dot = document.createElement('span');
        dot.className = 'fai-dot';
        dot.style.background = hexMain;
        dot.title = `Warna utama ${hexMain}`;
        box.appendChild(dot);
      }
      if (hexAcc) {
        const dot2 = document.createElement('span');
        dot2.className = 'fai-dot';
        dot2.style.background = hexAcc;
        dot2.title = `Warna aksen ${hexAcc}`;
        box.appendChild(dot2);
      }
      const parts = [];
      if (hexMain) parts.push(`Utama ${hexMain}`);
      if (hexAcc) parts.push(`Aksen ${hexAcc}`);
      const t = document.createElement('span');
      t.className = 'fai-text';
      t.textContent = `Manual (${parts.join(' · ')}). Klik “Auto” untuk mengikuti background.`;
      box.appendChild(t);
      return;
    }
    [['Teks', pal.hook.text], ['Aksen', pal.hook.ink], ['Isian', pal.hook.fillLight]].forEach(([label, color]) => {
      const dot = document.createElement('span');
      dot.className = 'fai-dot';
      dot.style.background = color;
      dot.title = `${label} otomatis ${color}`;
      box.appendChild(dot);
    });
    const text = document.createElement('span');
    text.className = 'fai-text';
    text.textContent = pal.analyzing ? 'Menganalisis background…' : HT.describePalette(pal.hook);
    box.appendChild(text);
  }

  function renderFrameHookGallery(v, pal, presetInfo) {
    const grid = $('frameHookStyleGrid');
    const tabs = $('frameHookCatTabs');
    if (!grid || !tabs) return;
    const activeId = HT.resolveId(v.hookFont || $('selectFrameHookFont')?.value);
    const activeCat = HT.getTemplate(activeId).cat;
    if (!frameHookCat || !HT.categories.some(c => c.id === frameHookCat)) frameHookCat = activeCat;

    const isPresetBg = !frameBgKey(v);
    const stageBg = isPresetBg ? presetInfo.cls : '';
    const userHookColor = frameCustomHookColorActive ? (v.hookColor || $('inputFrameHookColor')?.value || '') : '';
    const userAccentColor = frameCustomHookAccentActive ? (v.hookAccentColor || $('inputFrameHookAccentColor')?.value || '') : '';
    const sig = [frameHookCat, activeId, pal.hook.text, pal.hook.ink, pal.hook.fillLight, pal.hook.bg, pal.hook.boost, stageBg, userHookColor, userAccentColor].join('|');
    if (sig === frameHookGallerySig) return;
    frameHookGallerySig = sig;

    tabs.replaceChildren();
    HT.categories.forEach(cat => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'frame-hook-cat-tab' + (cat.id === frameHookCat ? ' active' : '');
      b.dataset.cat = cat.id;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', cat.id === frameHookCat ? 'true' : 'false');
      const count = HT.templates.filter(t => t.cat === cat.id).length;
      b.textContent = `${cat.name} (${count})`;
      tabs.appendChild(b);
    });

    grid.replaceChildren();
    const sample = ['Spill outfit', 'hari ini'];
    HT.templates.filter(t => t.cat === frameHookCat).forEach(t => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'frame-hook-style-chip' + (t.id === activeId ? ' active' : '');
      chip.dataset.hstyle = t.id;
      chip.title = t.desc;
      chip.setAttribute('role', 'option');
      chip.setAttribute('aria-selected', t.id === activeId ? 'true' : 'false');

      const stage = document.createElement('span');
      stage.className = 'fhs-stage' + (stageBg ? ` ${stageBg}` : '');
      if (!stageBg) stage.style.background = pal.hook.bg;

      const spec = HT.render(t.id, { lines: sample, size: 58, scale: 0.21, palette: pal.hook, userColor: userHookColor, accentColor: userAccentColor });
      const hook = document.createElement('span');
      hook.className = 'fhs-hook';
      Object.assign(hook.style, spec.box);
      spec.lines.forEach(line => {
        const row = document.createElement('span');
        row.style.display = 'block';
        const inner = document.createElement('span');
        Object.assign(inner.style, line.style);
        line.parts.forEach(part => {
          const piece = document.createElement('span');
          piece.textContent = part.text;
          if (part.style) Object.assign(piece.style, part.style);
          inner.appendChild(piece);
        });
        row.appendChild(inner);
        hook.appendChild(row);
      });
      stage.appendChild(hook);

      const name = document.createElement('span');
      name.className = 'fhs-name';
      name.textContent = t.name;
      chip.append(stage, name);
      grid.appendChild(chip);
    });
  }

  function renderFrameLiveStage() {
    const stage = $('frameLiveStage');
    if (!stage || !state.currentFrameProject) return;
    const vk = state.activeFrameVariantKey || 'v1';
    const v = state.currentFrameProject.variants?.[vk] || {};

    const stageWidth = stage.clientWidth || 270;
    const scale = stageWidth / 1080;

    const presetKey = v.bgPreset || 'satin_blush';
    const presetInfo = FRAME_PRESET_META[presetKey] || FRAME_PRESET_META.satin_blush;

    const bgImg = $('frameLiveBgImg');
    const bgVid = $('frameLiveBgVideo');
    const mainVid = $('frameLiveVideo');
    const emptyMsg = $('frameLiveEmpty');

    const mainVidUrl = v.videoSrc ? `/public/${encodePublicPath(v.videoSrc)}` : '';

    // Background layer — tampilkan tepat 1 layer (jangan tumpuk preset di belakang foto/video)
    const useCustomImg = Boolean(v.bgMode === 'custom_image' && v.bgCustomSrc && bgImg);
    const useCustomVid = Boolean(v.bgMode === 'custom_video' && v.bgCustomSrc && bgVid);
    const useBlurVid = Boolean(v.bgMode === 'blur_video' && mainVidUrl && bgVid);
    const hasMediaBg = useCustomImg || useCustomVid || useBlurVid;

    Object.values(FRAME_PRESET_META).forEach(m => stage.classList.remove(m.cls));
    if (hasMediaBg) {
      stage.style.background = '#0d0e11';
    } else {
      stage.style.background = '';
      stage.classList.add(presetInfo.cls);
    }

    if (bgImg) bgImg.style.display = 'none';
    if (bgVid) {
      bgVid.style.display = 'none';
      bgVid.classList.remove('is-blurred');
      if (!useCustomVid && !useBlurVid) bgVid.pause();
    }

    if (bgImg) {
      bgImg.classList.remove('bg-motion-slow_zoom', 'bg-motion-gentle_pan');
      const bgMot = v.bgMotion || 'slow_zoom';
      if (bgMot === 'slow_zoom' || bgMot === 'gentle_pan') {
        bgImg.classList.add(`bg-motion-${bgMot}`);
      }
    }
    if (useCustomImg) {
      const targetUrl = `/public/${encodePublicPath(v.bgCustomSrc)}`;
      if (bgImg.getAttribute('src') !== targetUrl) {
        bgImg.src = targetUrl;
      }
      bgImg.style.display = 'block';
    } else if (useCustomVid) {
      const targetUrl = `/public/${encodePublicPath(v.bgCustomSrc)}`;
      bgVid.loop = true;
      bgVid.muted = true;
      if (bgVid.getAttribute('src') !== targetUrl) {
        bgVid.src = targetUrl;
      }
      bgVid.style.display = 'block';
      if (bgVid.paused && state.studioSubMode === 'frame') {
        bgVid.play().catch(() => { });
      }
    } else if (useBlurVid) {
      bgVid.loop = true;
      bgVid.muted = true;
      if (bgVid.getAttribute('src') !== mainVidUrl) {
        bgVid.src = mainVidUrl;
      }
      bgVid.classList.add('is-blurred');
      bgVid.style.display = 'block';
      if (bgVid.paused && state.studioSubMode === 'frame') {
        bgVid.play().catch(() => { });
      }
    }

    // Analisis piksel background (foto / video / blur) untuk warna Auto; hasilnya di-cache
    if (frameBgKey(v)) ensureFrameBgPixels(v);

    const dimEl = $('frameLiveDim');
    if (dimEl) {
      dimEl.style.background = `rgba(18, 15, 14, ${Number(v.bgDimOpacity) || 0})`;
    }

    const contentEl = $('frameLiveContent');
    if (contentEl) {
      const offY = Math.round((Number(v.frameOffsetY ?? 24)) * scale);
      contentEl.style.transform = `translateY(${offY}px)`;
    }

    // Palet Auto dari background aktif; disimpan di variant supaya ikut tersimpan & dipakai render MP4
    const pal = computeFrameAutoPalettes(v);
    const palChanged =
      JSON.stringify(v.autoHookPalette || null) !== JSON.stringify(pal.hook) ||
      JSON.stringify(v.autoWmPalette || null) !== JSON.stringify(pal.wm);
    v.autoHookPalette = pal.hook;
    v.autoWmPalette = pal.wm;
    v.autoHookColor = pal.hook.text;
    v.autoWatermarkColor = pal.wm.text;
    if (palChanged && !pal.analyzing) triggerFrameAutoSave();
    if (!frameCustomHookColorActive && $('inputFrameHookColor')) $('inputFrameHookColor').value = pal.hook.text;
    if (!frameCustomHookAccentActive && $('inputFrameHookAccentColor')) $('inputFrameHookAccentColor').value = pal.hook.ink;
    if (!frameCustomBottomWmColorActive && $('inputFrameBottomWmColor')) $('inputFrameBottomWmColor').value = pal.wm.text;
    syncFrameHookColorButtons();
    syncFrameHookAccentButtons();
    syncFrameWmColorButtons();
    const activeTpl = HT.getTemplate(v.hookFont);
    if ($('frameHookAccentRow')) $('frameHookAccentRow').style.display = activeTpl.hasAccent ? 'flex' : 'none';

    // Template hook dirender dari modul bersama yang sama dengan Remotion (mendukung Hook tahap 2)
    const hookEl = $('frameLiveHook');
    if (hookEl) {
      const useSecondHook = Boolean(frameLiveShowingHook2 && String(v.hookText2 ?? '').trim());
      const activeRawStr = useSecondHook ? String(v.hookText2 ?? '') : String(v.hookText ?? '');
      const rawHook = activeRawStr.trim();
      hookEl.style.cssText = '';
      hookEl.replaceChildren();
      hookEl.style.display = rawHook ? 'block' : 'none';
      if (rawHook) {
        const hookLines = activeRawStr
          .split(/\r?\n/)
          .map(l => l.trim())
          .filter((l, i, arr) => l.length > 0 || arr.length === 1);
        const spec = HT.render(v.hookFont, {
          lines: hookLines,
          size: Number(v.hookSize) || 58,
          scale,
          palette: pal.hook,
          userColor: frameCustomHookColorActive ? (v.hookColor || '') : '',
          accentColor: frameCustomHookAccentActive ? (v.hookAccentColor || '') : '',
        });
        hookEl.style.marginBottom = `${Math.max(6, Math.round(34 * scale))}px`;
        Object.assign(hookEl.style, spec.box);
        spec.lines.forEach(line => {
          const row = document.createElement('div');
          const span = document.createElement('span');
          Object.assign(span.style, line.style);
          line.parts.forEach(part => {
            const piece = document.createElement('span');
            piece.textContent = part.text;
            if (part.style) Object.assign(piece.style, part.style);
            span.appendChild(piece);
          });
          row.appendChild(span);
          hookEl.appendChild(row);
        });
      }
    }
    renderFrameHookAutoInfo(pal);
    renderFrameHookGallery(v, pal, presetInfo);

    // Center video box (rumus dimensi identik 1:1 dengan FrameAffiliateVideo.tsx)
    const boxEl = $('frameLiveBox');
    if (boxEl) {
      const wPct = Math.max(48, Math.min(92, Number(v.frameWidthPct) || 85));
      const ratioMap = { '9_16': 9 / 16, '4_5': 4 / 5, '3_4': 3 / 4, '1_1': 1 };
      const ratio = ratioMap[v.frameAspect] || (9 / 16);
      const maxBoxH = Math.round(1920 * 0.72);
      let boxW = Math.round((1080 * wPct) / 100);
      let boxH = Math.round(boxW / ratio);
      if (boxH > maxBoxH) {
        boxH = maxBoxH;
        boxW = Math.round(boxH * ratio);
      }
      boxEl.style.width = `${(boxW * scale).toFixed(1)}px`;
      boxEl.style.height = `${(boxH * scale).toFixed(1)}px`;
      boxEl.style.maxHeight = 'none';
      boxEl.style.aspectRatio = 'auto';
      boxEl.style.borderRadius = `${Math.round((Number(v.frameRadius) || 0) * scale)}px`;

      const isPolaroid = v.frameBorder === 'polaroid';
      boxEl.classList.toggle('is-polaroid', isPolaroid);
      boxEl.style.border = 'none';
      boxEl.style.outline = 'none';
      if (v.frameBorder === 'thin_white') {
        boxEl.style.border = '1.5px solid rgba(255,255,255,0.88)';
      } else if (v.frameBorder === 'warm_cream') {
        boxEl.style.border = `${Math.max(2, Math.round(6 * scale))}px solid #FAF5EE`;
      } else if (v.frameBorder === 'glass') {
        boxEl.style.border = '1px solid rgba(255,255,255,0.55)';
        boxEl.style.outline = `${Math.max(2, Math.round(7 * scale))}px solid rgba(255,255,255,0.16)`;
      }

      boxEl.style.boxShadow = v.frameShadow === 'deep'
        ? '0 10px 26px rgba(24,16,14,0.34)'
        : (v.frameShadow === 'soft' ? '0 6px 16px rgba(42,28,26,0.16)' : 'none');

      const polaroidChin = $('frameLivePolaroidChin');
      if (polaroidChin) {
        if (isPolaroid) {
          const vidNo = typeof getActiveFrameVideoNumber === 'function' ? getActiveFrameVideoNumber() : '';
          polaroidChin.style.display = 'flex';
          polaroidChin.innerHTML = `<span>${escapeHtml((v.bottomWatermark || '@spillbyna').trim())}</span><span>${vidNo ? `NO. ${escapeHtml(vidNo)}` : ''}</span>`;
        } else {
          polaroidChin.style.display = 'none';
        }
      }

      const progBar = $('frameLiveProgressBar');
      if (progBar) {
        progBar.style.display = v.showProgressBar !== false ? 'block' : 'none';
      }
    }

    const filterCss = FRAME_VIDEO_FILTER_CSS[v.videoFilter || 'none'] || 'none';
    const rate = Math.min(1.5, Math.max(0.75, Number(v.playbackRate) || 1));
    if (bgVid) {
      try { bgVid.playbackRate = useBlurVid ? rate : 1; } catch (_) { }
    }
    if (mainVid && emptyMsg) {
      mainVid.style.filter = filterCss;
      try { mainVid.playbackRate = rate; } catch (_) { }
      if (mainVidUrl) {
        emptyMsg.style.display = 'none';
        mainVid.style.display = 'block';
        if (mainVid.getAttribute('src') !== mainVidUrl) {
          mainVid.src = mainVidUrl;
          mainVid.currentTime = Number(v.startSec) || 0;
          try { mainVid.playbackRate = rate; } catch (_) { }
          if (state.studioSubMode === 'frame') {
            mainVid.play().catch(() => { });
          }
        }
      } else {
        mainVid.pause();
        mainVid.removeAttribute('src');
        mainVid.style.display = 'none';
        emptyMsg.style.display = 'flex';
      }
    }

    // Watermarks
    const cwmEl = $('frameLiveCenterWm');
    const wmPx = Number(v.bottomWatermarkSize) || 29;
    const wmStyle = HT.watermarkStyle(
      pal.wm,
      frameCustomBottomWmColorActive ? (v.bottomWatermarkColor || '') : '',
      scale,
      v.bottomWatermarkFont || 'clean',
    );
    const wmScaledPx = wmPx * (wmStyle.fontScale || 1);
    if (cwmEl) {
      const cwmTxt = String(v.centerWatermark ?? '').trim();
      const op = Number(v.centerWatermarkOpacity ?? 0.22);
      cwmEl.style.display = (cwmTxt && op > 0) ? 'flex' : 'none';
      cwmEl.textContent = cwmTxt;
      cwmEl.style.fontFamily = wmStyle.fontFamily;
      cwmEl.style.fontWeight = wmStyle.fontWeight;
      cwmEl.style.fontStyle = wmStyle.fontStyle;
      cwmEl.style.letterSpacing = wmStyle.letterSpacing;
      cwmEl.style.textTransform = wmStyle.textTransform;
      cwmEl.style.fontSize = `${Math.max(6, (wmScaledPx * 1.04) * scale).toFixed(1)}px`;
      cwmEl.style.color = `rgba(255, 255, 255, ${op})`;
    }

    const ctaEl = $('frameLiveEndingCta');
    if (ctaEl) {
      const vidNo = typeof getActiveFrameVideoNumber === 'function' ? getActiveFrameVideoNumber() : '';
      const ctaText = String(v.endingCtaText || '').trim() || (vidNo ? `Link di bio · No. ${vidNo}` : 'Link ada di bio');
      const ctaDark = !pal.wm?.isDarkBg;
      ctaEl.textContent = ctaText;
      ctaEl.style.fontSize = `${Math.max(6.5, (24 * scale)).toFixed(1)}px`;
      ctaEl.style.marginTop = `${Math.max(4, Math.round(20 * scale))}px`;
      ctaEl.style.background = ctaDark ? 'rgba(24, 20, 18, 0.78)' : 'rgba(255, 255, 255, 0.90)';
      ctaEl.style.color = ctaDark ? '#FAF7F2' : '#1E1A18';
      ctaEl.style.border = ctaDark ? '1px solid rgba(255,255,255,0.16)' : '1px solid rgba(24,20,18,0.12)';
      const showNow = v.showEndingCta !== false && (Date.now() < frameLivePreviewCtaForceUntil);
      if (v.showEndingCta === false) {
        ctaEl.style.display = 'none';
      } else if (showNow) {
        ctaEl.style.display = 'inline-block';
        ctaEl.style.opacity = '1';
      }
    }

    const bwmEl = $('frameLiveBottomWm');
    if (bwmEl) {
      const bwmTxt = String(v.bottomWatermark ?? '').trim();
      bwmEl.style.display = (bwmTxt && v.frameBorder !== 'polaroid') ? 'block' : 'none';
      bwmEl.textContent = bwmTxt;
      bwmEl.style.fontFamily = wmStyle.fontFamily;
      bwmEl.style.fontWeight = wmStyle.fontWeight;
      bwmEl.style.fontStyle = wmStyle.fontStyle;
      bwmEl.style.letterSpacing = wmStyle.letterSpacing;
      bwmEl.style.textTransform = wmStyle.textTransform;
      bwmEl.style.fontSize = `${Math.max(6, wmScaledPx * scale).toFixed(1)}px`;
      bwmEl.style.marginTop = `${Math.max(4, Math.round(26 * scale))}px`;
      bwmEl.style.color = wmStyle.color;
      bwmEl.style.textShadow = wmStyle.textShadow;
    }
  }

  async function uploadAssetForFrameStudio(file, kind = 'video') {
    if (!file) return;
    const banner = $('frameDownloadBanner');
    if (banner) {
      banner.style.display = 'block';
      banner.className = 'feedback-banner warn';
      banner.textContent = `Mengunggah ${file.name} (${formatBytes(file.size)})...`;
    }
    try {
      const uploadQuery = kind === 'bg'
        ? `filename=${encodeURIComponent(file.name)}&folder=frame-backgrounds`
        : `filename=${encodeURIComponent(file.name)}&folder=frame-studio${state.activeFrameProjectId ? `&frameProjectId=${encodeURIComponent(state.activeFrameProjectId)}` : ''}`;
      const res = await fetch(`/api/upload?${uploadQuery}`, {
        method: 'POST',
        body: file,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengunggah file');

      await loadFrameAssets(state.activeFrameProjectId);
      populateFrameAssetSelectors();

      if (kind === 'video') {
        if ($('selectFrameVideo')) {
          $('selectFrameVideo').value = data.filename;
          syncSelectUi($('selectFrameVideo'));
        }
        const foundVid = (state.frameAssets?.videos || []).find(v => v.name === data.filename);
        const dur = foundVid?.durationSec || 12;
        if ($('inputFrameStartSec')) $('inputFrameStartSec').value = '0';
        if ($('inputFrameEndSec')) $('inputFrameEndSec').value = String(dur);
        updateFrameVideoDurationBadge(data.filename);
      } else {
        if ($('selectFrameCustomBg')) {
          $('selectFrameCustomBg').value = data.filename;
          syncSelectUi($('selectFrameCustomBg'));
        }
        renderFrameCustomBgGallery(data.filename);
      }

      syncFormToFrameVariant();
      renderFrameLiveStage();
      triggerFrameAutoSave();

      if (banner) {
        banner.className = 'feedback-banner success';
        banner.textContent = `Berhasil mengunggah ${file.name} (${data.sizeMB} MB).`;
      }
      return data.filename || null;
    } catch (err) {
      if (banner) {
        banner.className = 'feedback-banner error';
        banner.textContent = `Gagal mengunggah: ${err.message}`;
      }
      showToast({ type: 'error', title: 'Gagal Mengunggah', message: err.message });
      return null;
    }
  }

  function initFrameStudio() {
    initFrameHookTemplates();
    // Restore workflow automation toggles & default signature preset UI
    try {
      const autoAiChk = $('chkFrameAutoAiEnhance');
      if (autoAiChk) {
        autoAiChk.checked = localStorage.getItem(FRAME_AUTO_AI_KEY) === '1';
        autoAiChk.addEventListener('change', () => {
          try {
            localStorage.setItem(FRAME_AUTO_AI_KEY, autoAiChk.checked ? '1' : '0');
          } catch (_) { }
        });
      }
      const autoModeBtn = $('btnFrameAutoEnhanceMode');
      const syncAutoModeBtn = (modeVal) => {
        if (!autoModeBtn) return;
        const m = modeVal === 'ai' ? 'ai' : 'fast';
        autoModeBtn.dataset.mode = m;
        autoModeBtn.textContent = m === 'ai' ? 'AI 2x' : 'HD Kilat';
      };
      if (autoModeBtn) {
        syncAutoModeBtn(localStorage.getItem(FRAME_AUTO_ENHANCE_MODE_KEY) || 'fast');
        autoModeBtn.addEventListener('click', () => {
          const nextMode = autoModeBtn.dataset.mode === 'ai' ? 'fast' : 'ai';
          syncAutoModeBtn(nextMode);
          try {
            localStorage.setItem(FRAME_AUTO_ENHANCE_MODE_KEY, nextMode);
          } catch (_) { }
        });
      }
      const autoDriveChk = $('chkFrameAutoUploadDrive');
      if (autoDriveChk) {
        autoDriveChk.checked = localStorage.getItem(FRAME_AUTO_DRIVE_KEY) === '1';
        autoDriveChk.addEventListener('change', () => {
          try {
            localStorage.setItem(FRAME_AUTO_DRIVE_KEY, autoDriveChk.checked ? '1' : '0');
          } catch (_) { }
        });
      }
    } catch (_) { }
    syncFrameDefaultStyleUI();

    $('btnFrameSaveDefaultStyle')?.addEventListener('click', () => {
      if (!state.currentFrameProject) {
        showToast({ type: 'warn', title: 'Belum Ada Proyek', message: 'Pilih atau buat proyek terlebih dahulu.' });
        return;
      }
      syncFormToFrameVariant();
      const v1 = state.currentFrameProject?.variants?.v1;
      if (!v1) return;
      const style = {};
      FRAME_DEFAULT_STYLE_FIELDS.forEach(key => {
        style[key] = v1[key];
      });
      try {
        localStorage.setItem(FRAME_DEFAULT_STYLE_KEY, JSON.stringify({
          savedAt: new Date().toISOString(),
          style,
        }));
      } catch (err) {
        showToast({ type: 'error', title: 'Gagal Menyimpan Default', message: err.message });
        return;
      }
      syncFrameDefaultStyleUI();
      showToast({
        type: 'success',
        title: 'Gaya Default Disimpan',
        message: 'Background, hook, bingkai, watermark & audio sekarang otomatis dipakai di semua proyek baru.',
      });
    });

    $('btnFrameApplyDefaultStyle')?.addEventListener('click', () => {
      const proj = state.currentFrameProject;
      if (!proj) return;
      if (!proj.variants) proj.variants = { v1: {} };
      if (!proj.variants.v1) proj.variants.v1 = {};
      if (!applyDefaultStyleToVariant(proj.variants.v1)) {
        showToast({ type: 'info', title: 'Belum Ada Default', message: 'Klik "Jadikan Default" dulu untuk menyimpan gaya favoritmu.' });
        return;
      }
      populateFrameFormFromState();
      syncFormToFrameVariant();
      renderFrameLiveStage();
      triggerFrameAutoSave();
      showToast({
        type: 'success',
        title: 'Gaya Default Diterapkan',
        message: 'Desain proyek aktif disesuaikan ke gaya default tersimpan.',
      });
    });

    // 1. Sub-mode switcher (Storyboard vs Bingkai Estetik)
    $('studioSubModeBar')?.addEventListener('click', e => {
      const btn = e.target.closest('.studio-submode-btn');
      if (!btn) return;
      switchStudioSubMode(btn.dataset.studioMode);
    });

    // Sync Safe Area TikTok button also with #frameLiveStage
    el.btnToggleSafeArea?.addEventListener('click', () => {
      setTimeout(() => {
        const isSafeActive = el.tiktokSafeAreaOverlay?.classList.contains('active')
          || $('livePreviewStage')?.classList.contains('show-safe');
        $('frameLiveStage')?.classList.toggle('show-safe', Boolean(isSafeActive));
      }, 10);
    });

    // 2. Project CRUD
    $('selectFrameProject')?.addEventListener('change', e => {
      selectFrameProjectById(e.target.value);
    });
    $('btnRefreshFrameProjects')?.addEventListener('click', () => {
      loadFrameProjectsList({ preserveActive: true });
    });
    $('btnSaveFrameProject')?.addEventListener('click', () => {
      saveCurrentFrameProjectNow({ silent: false });
    });
    $('btnNewFrameProject')?.addEventListener('click', async () => {
      const name = await showPromptDialog({
        title: 'Proyek Bingkai Estetik Baru',
        message: 'Masukkan nama proyek / konten affiliate baru:',
        defaultValue: '',
        placeholder: 'Contoh: Cardigan Knit Bestie',
        confirmText: 'Buat Proyek',
        cancelText: 'Batal',
      });
      if (!name) return;
      const slug = name.toLowerCase().replace(/[^a-z0-9_-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || `bingkai-${Date.now()}`;
      const baseWm = (state.defaultWatermark || '@spillbyna').split('|')[0].trim() || '@spillbyna';
      const newProj = {
        id: slug,
        studioMode: 'frame',
        name,
        customOutputName: '',
        videoSource: '',
        socialUrl: '',
        variants: {
          v1: {
            title: 'Variasi 1',
            videoSrc: '',
            startSec: 0,
            endSec: 12,
            bgMode: 'preset',
            bgPreset: 'satin_blush',
            bgCustomSrc: '',
            bgDimOpacity: 0,
            hookText: '',
            hookFont: 'serif_editorial',
            hookColor: '',
            hookSize: 58,
            hookAnimation: 'soft_float',
            frameWidthPct: 85,
            frameAspect: '9_16',
            frameRadius: 0,
            frameBorder: 'none',
            frameShadow: 'soft',
            frameOffsetY: 24,
            bottomWatermark: baseWm,
            bottomWatermarkColor: '',
            centerWatermark: baseWm,
            centerWatermarkOpacity: 0.22,
            audioMode: 'original',
            videoVolume: 1,
            bgmTrack: '',
            tiktokCaption: '',
          shopeeCaption: '',
          },
          v2: {
            title: 'Variasi 2',
            videoSrc: '',
            startSec: 0,
            endSec: 12,
            bgMode: 'preset',
            bgPreset: 'satin_ivory',
            bgCustomSrc: '',
            bgDimOpacity: 0,
            hookText: '',
            hookFont: 'italic_grace',
            hookColor: '',
            hookSize: 58,
            hookAnimation: 'gentle_pop',
            frameWidthPct: 85,
            frameAspect: '9_16',
            frameRadius: 16,
            frameBorder: 'thin_white',
            frameShadow: 'soft',
            frameOffsetY: 24,
            bottomWatermark: baseWm,
            bottomWatermarkColor: '',
            centerWatermark: baseWm,
            centerWatermarkOpacity: 0.22,
            audioMode: 'original',
            videoVolume: 1,
            bgmTrack: '',
            tiktokCaption: '',
          shopeeCaption: '',
          },
        },
      };
      const prevV = state.currentFrameProject?.variants?.v1;
      applyDefaultStyleToVariant(newProj.variants.v1);
      inheritBgFromPreviousVariant(newProj.variants.v1, prevV);
      await fetch(`/api/frame-projects/${encodeURIComponent(slug)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newProj),
      });
      state.activeFrameProjectId = slug;
      await loadFrameProjectsList({ preserveActive: true });
      await selectFrameProjectById(slug);
      showToast({ type: 'success', title: 'Proyek Dibuat', message: `Proyek "${name}" siap diedit.` });
    });

    $('btnDeleteFrameProject')?.addEventListener('click', async () => {
      if (!state.activeFrameProjectId || !state.currentFrameProject) return;
      const ok = await showConfirmDialog({
        title: 'Hapus Proyek Bingkai?',
        message: `Hapus proyek <strong>"${escapeHtml(state.currentFrameProject.name)}"</strong>?`,
        subtext: 'File video yang sudah diunduh di public/frame-studio tetap aman.',
        confirmText: 'Ya, Hapus',
        isDanger: true,
      });
      if (!ok) return;
      await fetch(`/api/frame-projects/${encodeURIComponent(state.activeFrameProjectId)}?deleteAssets=true`, { method: 'DELETE' });
      state.activeFrameProjectId = null;
      state.currentFrameProject = null;
      await loadFrameProjectsList({ preserveActive: false });
      showToast({ type: 'info', title: 'Proyek Dihapus', message: 'Proyek bingkai berhasil dihapus.' });
    });

    // 3. Download Video via Link TikTok / Instagram (yt-dlp)
    $('btnDownloadSocialUrl')?.addEventListener('click', async () => {
      const urlInp = $('inputFrameSocialUrl');
      const btn = $('btnDownloadSocialUrl');
      const banner = $('frameDownloadBanner');
      const rawUrl = urlInp?.value.trim() || '';
      if (!rawUrl) {
        showToast({ type: 'warn', title: 'Link Kosong', message: 'Tempel link video TikTok atau Instagram terlebih dahulu.' });
        urlInp?.focus();
        return;
      }
      const origHtml = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = `<span>⏳</span> <span>Mengunduh...</span>`;
      if (banner) {
        banner.style.display = 'block';
        banner.className = 'feedback-banner warn';
        banner.textContent = 'Mengambil video HD tanpa watermark...';
      }
      const originProjectId = state.currentFrameProject?.id || state.activeFrameProjectId || '';
      const originProjectName = state.currentFrameProject?.name || originProjectId;
      try {
        const res = await fetch('/api/frame/download-url', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: rawUrl, projectId: originProjectId }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Gagal mengunduh video dari link tersebut.');
        }

        const stillSameProject = Boolean(originProjectId) && state.activeFrameProjectId === originProjectId && state.currentFrameProject?.id === originProjectId;
        if (stillSameProject) {
          await loadFrameAssets(originProjectId);
          if (state.activeFrameProjectId === originProjectId && state.currentFrameProject?.id === originProjectId) {
            populateFrameAssetSelectors();
            if ($('selectFrameVideo')) {
              $('selectFrameVideo').value = data.filename;
              syncSelectUi($('selectFrameVideo'));
            }
            if ($('inputFrameStartSec')) $('inputFrameStartSec').value = '0';
            if ($('inputFrameEndSec')) $('inputFrameEndSec').value = String(data.durationSec || 12);
            updateFrameVideoDurationBadge(data.filename);

            state.currentFrameProject.videoSource = data.filename;
            if (!state.currentFrameProject.variants) state.currentFrameProject.variants = { v1: {} };
            if (!state.currentFrameProject.variants.v1) state.currentFrameProject.variants.v1 = {};
            state.currentFrameProject.variants.v1.videoSrc = data.filename;
            state.currentFrameProject.variants.v1.startSec = 0;
            state.currentFrameProject.variants.v1.endSec = data.durationSec || 12;
            syncFormToFrameVariant();
            renderFrameLiveStage();
            triggerFrameAutoSave({ immediate: true });
          } else {
            await persistVideoForBackgroundFrameProject(originProjectId, { filename: data.filename, durationSec: data.durationSec });
          }
        } else {
          await persistVideoForBackgroundFrameProject(originProjectId, { filename: data.filename, durationSec: data.durationSec });
        }

        showToast({
          type: 'success',
          title: stillSameProject ? 'Video Berhasil Diambil' : `Video Selesai (${originProjectName})`,
          message: `Tersimpan di public/${data.filename} (${data.sizeMB} MB · ${data.durationSec}s).`,
        });
        if ($('chkFrameAutoAiEnhance')?.checked && !/(_hd|_aihd)\.mp4$/i.test(String(data.filename || ''))) {
          const autoMode = $('btnFrameAutoEnhanceMode')?.dataset.mode === 'ai' ? 'ai' : 'fast';
          await runFrameVideoEnhance(autoMode, { videoSrc: data.filename, projectId: originProjectId, projectName: originProjectName });
        }
      } catch (err) {
        if (banner) {
          banner.style.display = 'block';
          banner.className = 'feedback-banner error';
          banner.textContent = err.message;
        }
        showToast({ type: 'error', title: 'Gagal Mengambil Video', message: err.message });
      } finally {
        btn.disabled = false;
        btn.innerHTML = origHtml;
      }
    });

    // 4. Local Video & Custom Background Uploads
    $('btnFrameUploadVideo')?.addEventListener('click', () => $('frameVideoUploadInput')?.click());
    $('frameVideoUploadInput')?.addEventListener('change', async e => {
      const file = e.target.files?.[0];
      if (file) {
        e.target.value = '';
        const uploadedName = await uploadAssetForFrameStudio(file, 'video');
        if (uploadedName && $('chkFrameAutoAiEnhance')?.checked && !/(_hd|_aihd)\.mp4$/i.test(String(uploadedName))) {
          const autoMode = $('btnFrameAutoEnhanceMode')?.dataset.mode === 'ai' ? 'ai' : 'fast';
          await runFrameVideoEnhance(autoMode);
        }
      }
    });

    $('btnFrameUploadBg')?.addEventListener('click', () => $('frameBgUploadInput')?.click());
    $('frameBgUploadInput')?.addEventListener('change', e => {
      if (e.target.files?.[0]) {
        uploadAssetForFrameStudio(e.target.files[0], 'bg');
        e.target.value = '';
      }
    });

    $('selectFrameVideo')?.addEventListener('change', e => {
      const val = e.target.value;
      const found = (state.frameAssets?.videos || []).find(v => v.name === val);
      if (found?.durationSec) {
        if ($('inputFrameStartSec')) $('inputFrameStartSec').value = '0';
        if ($('inputFrameEndSec')) $('inputFrameEndSec').value = String(found.durationSec);
      }
      updateFrameVideoDurationBadge(val);
      syncFormToFrameVariant();
      renderFrameLiveStage();
      triggerFrameAutoSave();
    });

    $('btnFrameUseFullDuration')?.addEventListener('click', () => {
      const val = $('selectFrameVideo')?.value || '';
      const found = (state.frameAssets?.videos || []).find(v => v.name === val);
      if (!found?.durationSec) {
        showToast({ type: 'info', title: 'Pilih Video', message: 'Pilih video terlebih dahulu untuk membaca durasi penuhnya.' });
        return;
      }
      if ($('inputFrameStartSec')) $('inputFrameStartSec').value = '0';
      if ($('inputFrameEndSec')) $('inputFrameEndSec').value = String(found.durationSec);
      syncFormToFrameVariant();
      renderFrameLiveStage();
      triggerFrameAutoSave();
    });

    // 5. Variant V1 / V2 Switch & Copy
    $('frameVariantSeg')?.addEventListener('click', e => {
      const btn = e.target.closest('button[data-fvar]');
      if (!btn) return;
      syncFormToFrameVariant();
      state.activeFrameVariantKey = btn.dataset.fvar;
      populateFrameFormFromState();
    });

    $('btnFrameCopyVariant')?.addEventListener('click', () => {
      if (!state.currentFrameProject) return;
      syncFormToFrameVariant();
      const srcKey = state.activeFrameVariantKey || 'v1';
      const dstKey = srcKey === 'v1' ? 'v2' : 'v1';
      state.currentFrameProject.variants[dstKey] = JSON.parse(JSON.stringify(state.currentFrameProject.variants[srcKey]));
      triggerFrameAutoSave();
      showToast({
        type: 'success',
        title: 'Variasi Disalin',
        message: `Pengaturan ${srcKey.toUpperCase()} berhasil disalin ke ${dstKey.toUpperCase()}.`,
      });
    });

    // 6. Sub-Tab Desain vs Link & Caption, Toggle Gaya Watermark, Sumber Video, & Kartu Aktif
    $('frameWorkspaceTabs')?.addEventListener('click', e => {
      const btn = e.target.closest('button[data-ftab]');
      if (!btn) return;
      const targetTab = btn.dataset.ftab;
      $('frameWorkspaceTabs').querySelectorAll('button[data-ftab]').forEach(b => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      document.querySelectorAll('#studioLeftFrame .frame-workspace-pane').forEach(pane => {
        pane.classList.toggle('active', pane.dataset.ftab === targetTab);
      });
    });

    $('btnToggleFrameWmStyle')?.addEventListener('click', () => {
      const panel = $('frameWmStylePanel');
      const btn = $('btnToggleFrameWmStyle');
      if (!panel || !btn) return;
      const isOpen = panel.style.display !== 'none';
      panel.style.display = isOpen ? 'none' : '';
      btn.setAttribute('aria-expanded', isOpen ? 'false' : 'true');
    });

    $('frameVideoSourceSeg')?.addEventListener('click', e => {
      const btn = e.target.closest('button[data-vsrc]');
      if (!btn) return;
      const mode = btn.dataset.vsrc;
      $('frameVideoSourceSeg').querySelectorAll('button[data-vsrc]').forEach(b => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      if ($('frameVideoPaneUrl')) $('frameVideoPaneUrl').style.display = mode === 'url' ? 'block' : 'none';
      if ($('frameVideoPaneFile')) $('frameVideoPaneFile').style.display = mode === 'file' ? 'block' : 'none';
    });

    $('btnFrameQuickTrim')?.addEventListener('click', () => {
      const adv = $('frameAdvDrawer');
      if (adv) {
        adv.open = true;
        adv.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      setTimeout(() => $('inputFrameStartSec')?.focus(), 120);
    });

    $('btnFrameQuickChange')?.addEventListener('click', () => {
      const wrap = $('frameVideoInputWrap');
      const isHidden = wrap && wrap.style.display === 'none';
      if (isHidden) {
        setFrameVideoInputVisible(true);
        const isFileTab = $('frameVideoPaneFile')?.style.display !== 'none';
        if (!isFileTab) {
          const urlInp = $('inputFrameSocialUrl');
          if (urlInp) {
            urlInp.focus();
            urlInp.select();
          }
        }
        return;
      }
      const isFileTab = $('frameVideoPaneFile')?.style.display !== 'none';
      if (isFileTab) {
        $('btnFrameUploadVideo')?.click();
      } else {
        setFrameVideoInputVisible(false);
      }
    });

    async function runFrameVideoEnhance(mode, opts = {}) {
      const originProjectId = opts.projectId || state.currentFrameProject?.id || state.activeFrameProjectId || '';
      const originProjectName = opts.projectName || state.currentFrameProject?.name || originProjectId;
      const currentVid = opts.videoSrc || $('selectFrameVideo')?.value || state.currentFrameProject?.variants?.v1?.videoSrc || '';
      if (!currentVid) {
        showToast({ type: 'warn', title: 'Belum Ada Video', message: 'Ambil link atau unggah video MP4 terlebih dahulu.' });
        return;
      }
      const btnFast = $('btnFrameEnhanceFast');
      const btnAi = $('btnFrameEnhanceAi');
      const banner = $('frameDownloadBanner');
      const progBox = $('frameEnhanceProgressBox');
      const progTxt = $('frameEnhanceProgressText');
      const progPct = $('frameEnhanceProgressPct');
      const progFill = $('frameEnhanceProgressFill');
      const origFast = btnFast?.innerHTML || '';
      const origAi = btnAi?.innerHTML || '';

      if (btnFast) btnFast.disabled = true;
      if (btnAi) btnAi.disabled = true;
      if (mode === 'fast' && btnFast) btnFast.innerHTML = '<span>⏳ 0%</span>';
      if (mode === 'ai' && btnAi) btnAi.innerHTML = '<span>⏳ 0%</span>';

      if (banner) banner.style.display = 'none';
      if (progBox) {
        progBox.style.display = 'flex';
        if (progTxt) {
          progTxt.textContent = mode === 'ai'
            ? 'Tahap 1/3 · Menyiapkan AI 2x...'
            : 'Menjernihkan video via GPU Shader FSRCNNX...';
        }
        if (progPct) progPct.textContent = '2%';
        if (progFill) progFill.style.width = '2%';
      }
      if (banner) {
        banner.style.display = 'block';
        banner.className = 'feedback-banner warn';
        banner.textContent = mode === 'ai'
          ? 'AI Upscale 2x (Real-ESRGAN RX 6600) sedang memproses video...'
          : 'HD Kilat (GPU Shader FSRCNNX + AMD AMF) sedang berjalan (~2 sampai 6 detik)...';
      }

      // Lepas kunci file pada player browser hanya jika proyek ini yang sedang aktif di layar
      if (!originProjectId || state.activeFrameProjectId === originProjectId) {
        const liveVidEl = $('frameLiveVideo');
        const liveBgVidEl = $('frameLiveBgVideo');
        [liveVidEl, liveBgVidEl].forEach(vEl => {
          if (vEl && vEl.getAttribute('src')) {
            vEl.pause();
            vEl.removeAttribute('src');
            vEl.load();
          }
        });
        await new Promise(r => setTimeout(r, 150));
      }
      try {
        const res = await fetch('/api/frame/enhance-video', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            videoSrc: currentVid,
            mode,
            frameProjectId: originProjectId,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal menjernihkan video');

        const stillSameProject = Boolean(originProjectId) && state.activeFrameProjectId === originProjectId && state.currentFrameProject?.id === originProjectId;
        if (stillSameProject) {
          await loadFrameAssets(originProjectId);
          if (state.activeFrameProjectId === originProjectId && state.currentFrameProject?.id === originProjectId) {
            populateFrameAssetSelectors();
            if ($('selectFrameVideo')) {
              $('selectFrameVideo').value = data.filename;
              syncSelectUi($('selectFrameVideo'));
            }
            updateFrameVideoDurationBadge(data.filename);
            state.currentFrameProject.videoSource = data.filename;
            if (!state.currentFrameProject.variants) state.currentFrameProject.variants = { v1: {} };
            if (!state.currentFrameProject.variants.v1) state.currentFrameProject.variants.v1 = {};
            state.currentFrameProject.variants.v1.videoSrc = data.filename;
            syncFormToFrameVariant();
            renderFrameLiveStage();
            triggerFrameAutoSave({ immediate: true });
          } else {
            await persistVideoForBackgroundFrameProject(originProjectId, { filename: data.filename, isEnhance: true });
          }
        } else {
          await persistVideoForBackgroundFrameProject(originProjectId, { filename: data.filename, isEnhance: true });
        }

        if (banner) {
          banner.style.display = 'block';
          banner.className = 'feedback-banner success';
          banner.textContent = mode === 'ai'
            ? `AI Upscale 2x selesai dalam ${data.elapsedSec}s! File aktif: ${data.displayName} (${data.sizeMB} MB).`
            : `HD Kilat GPU Shader selesai dalam ${data.elapsedSec}s! File aktif: ${data.displayName} (${data.sizeMB} MB).`;
        }
        showToast({
          type: 'success',
          title: mode === 'ai' ? 'AI Upscale Selesai' : 'HD Kilat Selesai',
          message: `${data.displayName} siap digunakan (${data.sizeMB} MB · ${data.elapsedSec}s).`,
        });
      } catch (err) {
        if (banner) {
          banner.style.display = 'block';
          banner.className = 'feedback-banner error';
          banner.textContent = err.message;
        }
        showToast({ type: 'error', title: 'Gagal Meningkatkan Kualitas', message: err.message });
      } finally {
        if (progBox) progBox.style.display = 'none';
        if (btnFast) {
          btnFast.disabled = false;
          btnFast.innerHTML = origFast;
        }
        if (btnAi) {
          btnAi.disabled = false;
          btnAi.innerHTML = origAi;
        }
      }
    }

    $('btnFrameEnhanceFast')?.addEventListener('click', () => runFrameVideoEnhance('fast'));
    $('btnFrameEnhanceAi')?.addEventListener('click', () => runFrameVideoEnhance('ai'));

    // Kit Bantu Gemini (1-Klik Salin Gambar Kolase 4 Frame)
    let latestGeminiCollageDataUrl = '';
    const closeGeminiModal = () => {
      if ($('modalFrameGeminiHelper')) $('modalFrameGeminiHelper').style.display = 'none';
    };
    $('btnCloseGeminiHelperModal')?.addEventListener('click', closeGeminiModal);
    $('btnCloseGeminiHelperModal2')?.addEventListener('click', closeGeminiModal);
    $('modalFrameGeminiHelper')?.addEventListener('click', e => {
      if (e.target === $('modalFrameGeminiHelper')) closeGeminiModal();
    });

    $('btnFrameGeminiHelper')?.addEventListener('click', async () => {
      const btn = $('btnFrameGeminiHelper');
      const origHtml = btn?.innerHTML || '';
      syncFormToFrameVariant();
      const videoSrc = $('selectFrameVideo')?.value || state.currentFrameProject?.variants?.v1?.videoSrc || '';
      if (!videoSrc) {
        showToast({ type: 'warn', title: 'Belum Ada Video', message: 'Ambil link atau unggah video MP4 terlebih dahulu.' });
        return;
      }

      if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<span>⏳ Menyalin...</span>';
      }

      try {
        const productName = ($('inputFrameProjectName')?.value || state.currentFrameProject?.name || '').trim();
        const category = ($('inputFrameCategory')?.value || state.currentFrameProject?.productCategory || '').trim();
        const spillId = (state.currentFrameProject?.spillId || '').trim();

        const blobPromise = (async () => {
          const res = await fetch('/api/frame/gemini-kit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ videoSrc, productName, category, spillId }),
          });
          const data = await res.json();
          if (!res.ok || !data.imageDataUrl) {
            throw new Error(data.error || 'Gagal membuat gambar kolase video');
          }
          latestGeminiCollageDataUrl = data.imageDataUrl;
          const imgRes = await fetch(data.imageDataUrl);
          return imgRes.blob();
        })();

        if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobPromise })]);
        } else {
          await blobPromise;
          throw new Error('Browser tidak mendukung salin gambar otomatis.');
        }

        showToast({ type: 'success', title: 'Gambar Tersalin', message: 'Kolase 4 frame tersalin. Langsung tekan Ctrl+V di Gemini.' });
        if (btn) {
          btn.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-check"></use></svg> <span>Tersalin</span>';
          setTimeout(() => {
            if (btn) {
              btn.disabled = false;
              btn.innerHTML = origHtml;
            }
          }, 1600);
          return;
        }
      } catch (err) {
        showToast({ type: 'error', title: 'Gagal Salin Gambar', message: err.message });
      }
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = origHtml;
      }
    });

    $('btnGeminiCopyCollage')?.addEventListener('click', async () => {
      if (!latestGeminiCollageDataUrl) return;
      try {
        const resp = await fetch(latestGeminiCollageDataUrl);
        const blob = await resp.blob();
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        showToast({ type: 'success', title: 'Gambar Kolase Tersalin', message: 'Langsung tekan Ctrl+V di kolom chat Gemini.' });
      } catch (_) {
        showToast({ type: 'warn', title: 'Gagal Salin Otomatis', message: 'Klik kanan pada gambar kolase lalu pilih "Copy image".' });
      }
    });

    $('btnGeminiCopyPrompt')?.addEventListener('click', async () => {
      const txt = $('geminiPromptPreview')?.value.trim() || '';
      if (!txt) return;
      try {
        await navigator.clipboard.writeText(txt);
        showToast({ type: 'success', title: 'Prompt Tersalin', message: 'Langsung tekan Ctrl+V di kolom chat Gemini.' });
      } catch (_) { }
    });

    // =========================================================================
    // AI GENERATOR (OPENROUTER ONLY — KHUSUS VIDEO BINGKAI)
    // =========================================================================
    let frameAiConfigState = {
      loaded: false,
      hasApiKey: false,
      apiKeyMasked: '',
      model: 'meta/muse-ember-1.1:free',
    };
    let latestFrameAiResult = null;
    let latestFrameAiProjectId = null;
    let selectedFrameAiHookIndex = 0;

    function closeFrameAiModal() {
      if ($('modalFrameAiGenerator')) $('modalFrameAiGenerator').style.display = 'none';
    }

    function setFrameAiStatus(type, message) {
      const box = $('frameAiStatusBox');
      if (!box) return;
      if (!message) {
        box.style.display = 'none';
        box.textContent = '';
        box.className = 'frame-ai-status';
        return;
      }
      box.style.display = 'block';
      box.className = `frame-ai-status${type === 'error' ? ' is-error' : type === 'loading' ? ' is-loading' : ''}`;
      box.textContent = message;
    }

    function renderFrameAiConfigUi() {
      const badge = $('frameAiKeyBadge');
      const keyInp = $('inputFrameAiApiKey');
      const modelInp = $('inputFrameAiModel');
      const metaEl = $('frameAiActiveModelMeta');
      const clearBtn = $('btnFrameAiClearKey');
      const drawer = $('frameAiConfigDrawer');

      if (badge) {
        badge.textContent = frameAiConfigState.hasApiKey
          ? `Key aktif (${frameAiConfigState.apiKeyMasked || 'tersimpan'})`
          : 'Belum diatur';
        badge.className = `frame-batch-pill ${frameAiConfigState.hasApiKey ? 'ok' : 'warn'}`;
      }
      if (keyInp) {
        keyInp.value = '';
        keyInp.placeholder = frameAiConfigState.hasApiKey
          ? `Tersimpan (${frameAiConfigState.apiKeyMasked}) - kosongkan jika tidak diubah`
          : 'sk-or-v1-... (tersimpan lokal di config.json)';
      }
      if (modelInp) modelInp.value = frameAiConfigState.model || 'meta/muse-ember-1.1:free';
      if (metaEl) metaEl.textContent = `OpenRouter · ${frameAiConfigState.model || 'meta/muse-ember-1.1:free'}`;
      if (clearBtn) clearBtn.style.display = frameAiConfigState.hasApiKey ? 'inline-flex' : 'none';
      if (drawer && !frameAiConfigState.hasApiKey) drawer.open = true;
    }

    async function loadFrameAiConfig(force = false) {
      if (frameAiConfigState.loaded && !force) {
        renderFrameAiConfigUi();
        return frameAiConfigState;
      }
      try {
        const res = await fetch('/api/ai/config');
        if (res.ok) {
          const data = await res.json();
          frameAiConfigState = {
            loaded: true,
            hasApiKey: Boolean(data.hasApiKey),
            apiKeyMasked: data.apiKeyMasked || '',
            model: data.model || 'nvidia/nemotron-3-ultra-550b-a55b:free',
          };
        }
      } catch (_) { }
      renderFrameAiConfigUi();
      return frameAiConfigState;
    }

    function applyFrameAiHook(hookText, index = 0, silent = false) {
      if (!hookText) return;
      selectedFrameAiHookIndex = index;
      if ($('inputFrameHookText')) {
        $('inputFrameHookText').value = hookText;
      }
      syncFormToFrameVariant();
      renderFrameLiveStage();
      triggerFrameAutoSave();
      $('frameAiHooksList')?.querySelectorAll('.frame-ai-hook-card').forEach((card, i) => {
        card.classList.toggle('active', i === index);
      });
      if (!silent) {
        showToast({ type: 'success', title: `Hook ${index + 1} Diterapkan`, message: 'Pratinjau Video Bingkai langsung diperbarui.' });
      }
    }

    function applyFrameAiHook2(hook2Text, silent = false) {
      const val = String(hook2Text || '').trim();
      if ($('inputFrameHookText2')) {
        $('inputFrameHookText2').value = val;
      }
      syncFormToFrameVariant();
      renderFrameLiveStage();
      triggerFrameAutoSave();
      if (!silent) {
        showToast({
          type: val ? 'success' : 'info',
          title: val ? 'Hook Tahap 2 Diterapkan' : 'Hook Tahap 2 Dikosongkan',
          message: val ? 'Teks lanjutan paruh kedua video sudah masuk.' : 'Video akan memakai 1 hook saja.',
        });
      }
    }

    function applyFrameAiStudio(studio, silent = false) {
      if (!studio) return;
      let applied = [];
      if (studio.hookFont) {
        if ($('selectFrameHookFont')) $('selectFrameHookFont').value = studio.hookFont;
        syncFrameHookStyleChips(studio.hookFont);
        applied.push(studio.hookFontLabel || studio.hookFont);
      }
      if (applied.length) {
        syncFormToFrameVariant();
        renderFrameLiveStage();
        triggerFrameAutoSave({ immediate: true });
        if (!silent) {
          showToast({ type: 'success', title: 'Gaya Tulisan Diterapkan', message: applied.join(' · ') });
        }
      }
    }

    function applyFrameAiCaption(silent = false) {
      const captionVal = ($('frameAiCaptionPreview')?.value || '').trim();
      if (!captionVal) return;
      if ($('inputFrameCaption')) {
        $('inputFrameCaption').value = captionVal;
      }
      syncFormToFrameVariant();
      syncFramePublishDot();
      triggerFrameAutoSave();
      if (!silent) {
        showToast({ type: 'success', title: 'Caption IG/TikTok Diterapkan', message: 'Caption masuk ke tab Link & Caption.' });
      }
    }

    function applyFrameAiShopeeCaption(silent = false) {
      const rawShopee = ($('frameAiShopeeCaptionPreview')?.value || '').trim();
      if (!rawShopee) return;
      const finalShopee = rawShopee.length > 150 ? trimShopeeCaptionTo150(rawShopee) : rawShopee;
      if ($('inputFrameShopeeCaption')) {
        $('inputFrameShopeeCaption').value = finalShopee;
      }
      updateFrameShopeeCaptionCounter();
      syncFormToFrameVariant();
      syncFramePublishDot();
      triggerFrameAutoSave();
      if (!silent) {
        showToast({ type: 'success', title: 'Caption Shopee Diterapkan', message: `Caption Shopee Video (${finalShopee.length}/150 huruf) sudah masuk.` });
      }
    }

    function renderFrameAiResult(data) {
      const area = $('frameAiResultArea');
      const applyAllBtn = $('btnFrameAiApplyAll');
      if (!area) return;
      if (!data || !data.parsed) {
        area.style.display = 'none';
        if (applyAllBtn) applyAllBtn.style.display = 'none';
        return;
      }

      const { parsed, videoNo, rawText } = data;
      area.style.display = 'flex';

      const modeBadge = $('frameAiModeBadge');
      if (modeBadge) {
        modeBadge.textContent = videoNo ? `No. ${videoNo}` : 'Mode Teks';
        modeBadge.className = 'frame-batch-pill ok';
      }
      if ($('frameAiObsText')) {
        const sentName = ($('inputFrameProjectName')?.value || state.currentFrameProject?.name || '').trim();
        const sentCat = ($('inputFrameCategory')?.value || state.currentFrameProject?.productCategory || '').trim();
        const sentSummary = [sentName, sentCat ? `Kategori: ${sentCat}` : ''].filter(Boolean).join(' · ');
        $('frameAiObsText').textContent = parsed.observation || sentSummary || 'Analisis selesai.';
      }

      const hooksList = $('frameAiHooksList');
      if (hooksList) {
        hooksList.innerHTML = '';
        selectedFrameAiHookIndex = 0;
        if (!parsed.hooks || !parsed.hooks.length) {
          hooksList.innerHTML = '<div class="form-hint" style="margin: 0;">Tidak ada hook terstruktur yang terbaca. Cek respons mentah di bawah atau coba generate ulang.</div>';
        } else {
          parsed.hooks.forEach((h, idx) => {
            const card = document.createElement('button');
            card.type = 'button';
            card.className = `frame-ai-hook-card${idx === 0 ? ' active' : ''}`;
            card.innerHTML = `
              <div style="min-width: 0; flex: 1;">
                <div class="frame-ai-hook-meta">Hook ${h.index} · ${escapeHtml(h.angle || '')}</div>
                <div class="frame-ai-hook-text">${escapeHtml(h.text)}</div>
              </div>
              <span class="frame-batch-pill">Pakai</span>
            `;
            card.addEventListener('click', () => applyFrameAiHook(h.text, idx));
            hooksList.appendChild(card);
          });
        }
      }

      const hook2Box = $('frameAiHook2Box');
      const hook2Val = String(parsed.hookText2 || '').trim();
      if (hook2Box) {
        hook2Box.style.display = hook2Val ? 'flex' : 'none';
        if ($('frameAiHook2Preview')) $('frameAiHook2Preview').textContent = hook2Val;
      }

      const studioBox = $('frameAiStudioBox');
      const hasStudio = Boolean(parsed.studio && (parsed.studio.hookFont || parsed.studio.hookFontLabel));
      if (studioBox) {
        studioBox.style.display = hasStudio ? 'flex' : 'none';
        if (hasStudio) {
          if ($('frameAiStudioSummary')) $('frameAiStudioSummary').textContent = `Gaya: ${parsed.studio.hookFontLabel || parsed.studio.hookFont}`;
          if ($('frameAiStudioReason')) $('frameAiStudioReason').textContent = parsed.studio.backgroundReason || 'Background aktif tetap dipertahankan.';
        }
      }

      if ($('frameAiCaptionPreview')) {
        $('frameAiCaptionPreview').value = parsed.caption || '';
      }
      if ($('frameAiShopeeCaptionPreview')) {
        $('frameAiShopeeCaptionPreview').value = parsed.shopeeCaption || '';
        updateShopeeCaptionCounterEl($('frameAiShopeeCaptionPreview'), $('frameAiShopeeCapCount'));
      }
      if ($('frameAiRawPreview')) {
        $('frameAiRawPreview').textContent = rawText || '';
      }
      if (applyAllBtn) {
        applyAllBtn.style.display = (parsed.hooks?.length || parsed.caption) ? 'inline-flex' : 'none';
      }
    }

    function getActiveFrameVideoNumber() {
      const savedSpill = (state.currentFrameProject?.spillId || '').trim();
      if (savedSpill) return savedSpill;
      const pid = state.activeFrameProjectId || state.currentFrameProject?.id || '';
      if (pid && Array.isArray(state.frameProjects)) {
        const idx = state.frameProjects.findIndex(p => p.id === pid);
        if (idx >= 0) return String(idx + 1).padStart(3, '0');
      }
      return '';
    }

    function renderLinkInBioCategoryDatalist(categories) {
      const dl = $('frameLinkInBioCategoriesList');
      if (!dl || !Array.isArray(categories)) return;
      dl.innerHTML = categories.map(c => `<option value="${escapeHtml(c)}"></option>`).join('');
    }

    async function loadLinkInBioCategories() {
      try {
        const res = await fetch('/api/link-in-bio/categories');
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data.categories) && data.categories.length) {
          state.linkInBioCategories = data.categories;
          renderLinkInBioCategoryDatalist(data.categories);
        }
      } catch (_) { }
    }
    loadLinkInBioCategories();

    function matchLinkInBioCategory(rawCat, productName = '') {
      const list = Array.isArray(state.linkInBioCategories) && state.linkInBioCategories.length
        ? state.linkInBioCategories
        : ['Fashion Wanita', 'Fashion Muslim', 'Blouse', 'Hijab', 'Abaya', 'One Set', 'Atasan', 'Rok', 'Outer', 'Tunic', 'Mukenah', 'Flatshoes', 'Tas', 'Dompet', 'Aksesoris', 'Parfum', 'Fashion Anak'];
      const clean = String(rawCat || '').trim();
      if (clean) {
        const exact = list.find(c => c.toLowerCase() === clean.toLowerCase());
        if (exact) return exact;
      }
      const low = String(productName || '').toLowerCase();
      const rules = [
        [/\b(abaya|gamis)\b/, 'Abaya'],
        [/\b(hijab|pashmina|shawl|jilbab|khimar|bergo)\b/, 'Hijab'],
        [/\b(mukenah?)\b/, 'Mukenah'],
        [/\b(one\s*set|oneset|setelan)\b/, 'One Set'],
        [/\b(blouse|blus)\b/, 'Blouse'],
        [/\b(tunik|tunic)\b/, 'Tunic'],
        [/\b(outer|cardigan|cardi|blazer|vest|jaket|sweater|knit)\b/, 'Outer'],
        [/\b(rok|skirt)\b/, 'Rok'],
        [/\b(flatshoes|flat\s*shoes|ballerina|sandal|sepatu|heels)\b/, 'Flatshoes'],
        [/\b(dompet|wallet)\b/, 'Dompet'],
        [/\b(tas|bag|sling|tote|pouch|ransel)\b/, 'Tas'],
        [/\b(parfum|edp|edt|perfume)\b/, 'Parfum'],
        [/\b(gantungan|keychain|bros|kalung|gelang|aksesoris|tumbler|tumblr)\b/, 'Aksesoris'],
        [/\b(anak|kids|bayi)\b/, 'Fashion Anak'],
        [/\b(shirt|kemeja|kaos|atasan)\b/, 'Atasan'],
      ];
      for (const [re, target] of rules) {
        if (re.test(low)) {
          const hit = list.find(c => c.toLowerCase() === target.toLowerCase());
          if (hit) return hit;
        }
      }
      return clean || 'Fashion Wanita';
    }

    async function runFrameAiGenerate() {
      const btn = $('btnFrameAiRun');
      const origHtml = btn?.innerHTML || '';
      syncFormToFrameVariant();

      const productName = ($('inputFrameProjectName')?.value || state.currentFrameProject?.name || '').trim();
      const category = ($('inputFrameCategory')?.value || state.currentFrameProject?.productCategory || '').trim();
      const spillId = getActiveFrameVideoNumber();
      const extraNotes = ($('inputFrameAiExtraNotes')?.value || '').trim();

      if (!productName) {
        setFrameAiStatus('error', 'Isi Nama Produk terlebih dahulu agar AI bisa membuat hook & caption.');
        return;
      }

      const inlineKey = ($('inputFrameAiApiKey')?.value || '').trim();
      const uiModel = ($('inputFrameAiModel')?.value || '').trim();

      if (!frameAiConfigState.hasApiKey && !inlineKey) {
        if ($('frameAiConfigDrawer')) $('frameAiConfigDrawer').open = true;
        setFrameAiStatus('error', 'Masukkan OpenRouter API Key di Pengaturan OpenRouter di atas, lalu klik Simpan.');
        $('inputFrameAiApiKey')?.focus();
        return;
      }

      if (inlineKey || (uiModel && uiModel !== frameAiConfigState.model)) {
        await saveFrameAiConfig(true);
      }

      if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<span>Menganalisis...</span>';
      }
      setFrameAiStatus('loading', `Menghubungi OpenRouter (${frameAiConfigState.model})...`);

      try {
        const res = await fetch('/api/frame/ai-generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productName,
            category,
            videoNo: spillId,
            spillId,
            extraNotes,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          if (data.code === 'MISSING_API_KEY' && $('frameAiConfigDrawer')) {
            $('frameAiConfigDrawer').open = true;
          }
          throw new Error(data.error || 'Gagal generate hook & caption dari OpenRouter.');
        }

        if (Array.isArray(data.categories) && data.categories.length) {
          state.linkInBioCategories = data.categories;
          renderLinkInBioCategoryDatalist(data.categories);
        }
        const resolvedCat = (data.resolvedCategory || data.parsed?.detectedCategory || '').trim();
        data.videoNo = spillId || data.videoNo || '';
        data.sentProductName = productName;
        data.sentCategory = resolvedCat || category;

        latestFrameAiResult = data;
        latestFrameAiProjectId = state.activeFrameProjectId;
        setFrameAiStatus('', '');
        renderFrameAiResult(data);

        // Sekali generate langsung isi Hook 1, Hook Tahap 2, Kategori (sesuai web Link-in-Bio), Caption IG/TikTok, & Caption Shopee
        const firstHook = data.parsed?.hooks?.[0]?.text || '';
        const genHook2 = (data.parsed?.hookText2 || '').trim();
        const genCaption = (data.parsed?.caption || '').trim();
        const genShopeeCaption = (data.parsed?.shopeeCaption || '').trim();
        let autoFilled = [];
        if (resolvedCat && $('inputFrameCategory')) {
          const curCat = $('inputFrameCategory').value.trim();
          if (!curCat || curCat.toLowerCase() === resolvedCat.toLowerCase()) {
            $('inputFrameCategory').value = resolvedCat;
            if (state.currentFrameProject) state.currentFrameProject.productCategory = resolvedCat;
            autoFilled.push(`Kategori (${resolvedCat})`);
          }
        }
        if (firstHook) {
          applyFrameAiHook(firstHook, 0, true);
          autoFilled.push('Hook 1');
        }
        if (genHook2) {
          applyFrameAiHook2(genHook2, true);
          autoFilled.push('Hook 2');
        }
        if (genCaption) {
          applyFrameAiCaption(true);
          autoFilled.push('Caption IG');
        }
        if (genShopeeCaption) {
          applyFrameAiShopeeCaption(true);
          autoFilled.push('Caption Shopee');
        }

        if (btn) btn.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-sparkles"></use></svg><span>Generate Ulang</span>';
        showToast({
          type: 'success',
          title: autoFilled.length ? `${autoFilled.join(' & ')} Terisi Otomatis` : 'Generate Selesai',
          message: autoFilled.length
            ? `${data.parsed?.hooks?.length || 0} opsi hook siap dipilih. Klik opsi lain jika ingin ganti.`
            : 'Cek hasil pada jendela AI.',
        });
      } catch (err) {
        setFrameAiStatus('error', err.message || 'Gagal menghubungi OpenRouter.');
      } finally {
        if (btn) {
          btn.disabled = false;
          if (!latestFrameAiResult) btn.innerHTML = origHtml;
        }
      }
    }

    async function saveFrameAiConfig(silent = false) {
      const apiKey = ($('inputFrameAiApiKey')?.value || '').trim();
      const model = ($('inputFrameAiModel')?.value || '').trim() || 'nvidia/nemotron-3-ultra-550b-a55b:free';

      try {
        const res = await fetch('/api/ai/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ apiKey, model }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.error || 'Gagal menyimpan pengaturan OpenRouter.');
        frameAiConfigState = {
          loaded: true,
          hasApiKey: Boolean(data.hasApiKey),
          apiKeyMasked: data.apiKeyMasked || '',
          model: data.model,
        };
        renderFrameAiConfigUi();
        if ($('frameAiConfigDrawer') && frameAiConfigState.hasApiKey) {
          $('frameAiConfigDrawer').open = false;
        }
        setFrameAiStatus('', '');
        if (!silent) {
          showToast({ type: 'success', title: 'Pengaturan OpenRouter Tersimpan', message: `Model aktif: ${data.model}` });
        }
      } catch (err) {
        setFrameAiStatus('error', err.message);
      }
    }

    async function openFrameAiGeneratorModal() {
      const modal = $('modalFrameAiGenerator');
      if (!modal) return;
      modal.style.display = 'flex';
      await loadFrameAiConfig(true);

      // Reset hasil lama jika pindah proyek
      if (latestFrameAiProjectId !== state.activeFrameProjectId) {
        latestFrameAiResult = null;
        renderFrameAiResult(null);
        setFrameAiStatus('', '');
      } else if (latestFrameAiResult) {
        renderFrameAiResult(latestFrameAiResult);
      }

      // 1-klik otomatis generate jika API key sudah tersimpan dan proyek ini belum digenerate
      if (frameAiConfigState.hasApiKey && !latestFrameAiResult) {
        const videoSrc = $('selectFrameVideo')?.value || state.currentFrameProject?.variants?.v1?.videoSrc || '';
        const productName = ($('inputFrameProjectName')?.value || state.currentFrameProject?.name || '').trim();
        if (videoSrc || productName) {
          runFrameAiGenerate();
        }
      }
    }

    $('btnFrameAiGenerate')?.addEventListener('click', openFrameAiGeneratorModal);
    $('btnFrameAiGenerateFromCaption')?.addEventListener('click', openFrameAiGeneratorModal);
    $('btnCloseFrameAiModal')?.addEventListener('click', closeFrameAiModal);
    $('btnCloseFrameAiModal2')?.addEventListener('click', closeFrameAiModal);
    $('modalFrameAiGenerator')?.addEventListener('click', e => {
      if (e.target === $('modalFrameAiGenerator')) closeFrameAiModal();
    });

    $('btnFrameAiSaveConfig')?.addEventListener('click', () => saveFrameAiConfig(false));
    $('btnFrameAiClearKey')?.addEventListener('click', async () => {
      try {
        const res = await fetch('/api/ai/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ clearApiKey: true }),
        });
        const data = await res.json();
        if (res.ok && data.success) {
          frameAiConfigState.hasApiKey = Boolean(data.hasApiKey);
          frameAiConfigState.apiKeyMasked = data.apiKeyMasked || '';
          renderFrameAiConfigUi();
          showToast({ type: 'info', title: 'API Key Dihapus', message: 'API Key OpenRouter telah dihapus dari config.json.' });
        }
      } catch (_) { }
    });

    $('btnFrameAiRun')?.addEventListener('click', runFrameAiGenerate);
    $('btnFrameAiApplyHook2')?.addEventListener('click', () => {
      const h2 = latestFrameAiResult?.parsed?.hookText2 || '';
      if (h2) applyFrameAiHook2(h2, false);
    });
    $('btnFrameAiClearHook2')?.addEventListener('click', () => applyFrameAiHook2('', false));
    $('btnFrameAiApplyStudio')?.addEventListener('click', () => {
      if (latestFrameAiResult?.parsed?.studio) {
        applyFrameAiStudio(latestFrameAiResult.parsed.studio);
      }
    });
    $('btnFrameAiApplyCaption')?.addEventListener('click', () => applyFrameAiCaption(false));
    $('btnFrameAiApplyShopeeCaption')?.addEventListener('click', () => applyFrameAiShopeeCaption(false));
    $('frameAiShopeeCaptionPreview')?.addEventListener('input', () => {
      updateShopeeCaptionCounterEl($('frameAiShopeeCaptionPreview'), $('frameAiShopeeCapCount'));
    });
    $('btnFrameAiApplyAll')?.addEventListener('click', () => {
      const parsed = latestFrameAiResult?.parsed;
      if (!parsed) return;
      const pickedHook = parsed.hooks?.[selectedFrameAiHookIndex] || parsed.hooks?.[0];
      if (pickedHook?.text) applyFrameAiHook(pickedHook.text, selectedFrameAiHookIndex, true);
      if (parsed.hookText2) applyFrameAiHook2(parsed.hookText2, true);
      if (parsed.studio) applyFrameAiStudio(parsed.studio, true);
      applyFrameAiCaption(true);
      applyFrameAiShopeeCaption(true);
      closeFrameAiModal();
      showToast({
        type: 'success',
        title: 'Semua Diterapkan',
        message: 'Hook, Hook Tahap 2, gaya studio, dan kedua caption (IG/TikTok & Shopee) sudah masuk.',
      });
    });

    $('btnFrameAiFallbackGemini')?.addEventListener('click', async () => {
      closeFrameAiModal();
      const modal = $('modalFrameGeminiHelper');
      if (!modal) return;
      modal.style.display = 'flex';
      syncFormToFrameVariant();
      const videoSrc = $('selectFrameVideo')?.value || state.currentFrameProject?.variants?.v1?.videoSrc || '';
      const productName = ($('inputFrameProjectName')?.value || state.currentFrameProject?.name || '').trim();
      const category = ($('inputFrameCategory')?.value || state.currentFrameProject?.productCategory || '').trim();
      const spillId = (state.currentFrameProject?.spillId || '').trim();
      try {
        const res = await fetch('/api/frame/gemini-kit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ videoSrc, productName, category, spillId }),
        });
        const data = await res.json();
        if (res.ok && data.success) {
          latestGeminiCollageDataUrl = data.imageDataUrl || '';
          if ($('geminiCollageImg') && $('geminiCollageEmpty')) {
            if (data.imageDataUrl) {
              $('geminiCollageImg').src = data.imageDataUrl;
              $('geminiCollageImg').style.display = 'block';
              $('geminiCollageEmpty').style.display = 'none';
            } else {
              $('geminiCollageImg').style.display = 'none';
              $('geminiCollageEmpty').style.display = 'block';
            }
          }
          if ($('geminiPromptPreview')) $('geminiPromptPreview').value = data.promptText || '';
        }
      } catch (_) { }
    });

    function adjustFrameHookSize(delta) {
      const inp = $('inputFrameHookSize');
      if (!inp) return;
      const min = parseInt(inp.min || '32', 10);
      const max = parseInt(inp.max || '92', 10);
      const next = Math.min(max, Math.max(min, (parseInt(inp.value || '58', 10) || 58) + delta));
      inp.value = String(next);
      if ($('lblFrameHookSize')) $('lblFrameHookSize').textContent = `${next}px`;
      syncFormToFrameVariant();
      renderFrameLiveStage();
      triggerFrameAutoSave();
    }

    $('btnFrameHookSizeDec')?.addEventListener('click', () => adjustFrameHookSize(-2));
    $('btnFrameHookSizeInc')?.addEventListener('click', () => adjustFrameHookSize(2));

    function bindFrameColorQuick({ groupSelector, attrName, inputId, setActive, resolveAutoHex, syncButtons }) {
      const onPickerChange = () => {
        setActive(true);
        syncButtons();
        syncFormToFrameVariant();
        renderFrameLiveStage();
        triggerFrameAutoSave();
      };
      $(inputId)?.addEventListener('input', onPickerChange);
      $(inputId)?.addEventListener('change', onPickerChange);

      document.querySelector(groupSelector)?.addEventListener('click', e => {
        const btn = e.target.closest(`button[data-${attrName}]`);
        if (!btn) return;
        const val = btn.dataset[attrName];
        if (val === 'auto') {
          setActive(false);
          syncFormToFrameVariant();
          const curV = state.currentFrameProject?.variants?.v1 || {};
          const presetKey = $('frameBgPresetGrid')?.querySelector('.frame-bg-card.active')?.dataset.preset || curV.bgPreset || 'satin_blush';
          const info = FRAME_PRESET_META[presetKey] || FRAME_PRESET_META.satin_blush;
          const autoC = resolveAutoFrameColors(curV, info);
          if ($(inputId)) $(inputId).value = resolveAutoHex(curV, autoC);
        } else {
          setActive(true);
          if ($(inputId)) $(inputId).value = val;
        }
        syncButtons();
        syncFormToFrameVariant();
        renderFrameLiveStage();
        triggerFrameAutoSave();
      });
    }

    bindFrameColorQuick({
      groupSelector: '.frame-hook-color-quick',
      attrName: 'hcolor',
      inputId: 'inputFrameHookColor',
      setActive: v => { frameCustomHookColorActive = v; },
      resolveAutoHex: (_, autoC) => autoC.hookColor,
      syncButtons: syncFrameHookColorButtons,
    });

    bindFrameColorQuick({
      groupSelector: '.frame-hook-accent-quick',
      attrName: 'acolor',
      inputId: 'inputFrameHookAccentColor',
      setActive: v => { frameCustomHookAccentActive = v; },
      resolveAutoHex: curV => curV?.autoHookPalette?.ink || '#8B3A50',
      syncButtons: syncFrameHookAccentButtons,
    });

    bindFrameColorQuick({
      groupSelector: '.frame-wm-color-quick',
      attrName: 'wcolor',
      inputId: 'inputFrameBottomWmColor',
      setActive: v => { frameCustomBottomWmColorActive = v; },
      resolveAutoHex: (_, autoC) => autoC.wmColor,
      syncButtons: syncFrameWmColorButtons,
    });

    function adjustFrameWmSize(delta) {
      const inp = $('inputFrameWmSize');
      if (!inp) return;
      const min = parseInt(inp.min || '18', 10);
      const max = parseInt(inp.max || '56', 10);
      const next = Math.min(max, Math.max(min, (parseInt(inp.value || '29', 10) || 29) + delta));
      inp.value = String(next);
      if ($('lblFrameWmSize')) $('lblFrameWmSize').textContent = `${next}px`;
      syncFormToFrameVariant();
      renderFrameLiveStage();
      triggerFrameAutoSave();
    }

    $('btnFrameWmSizeDec')?.addEventListener('click', () => adjustFrameWmSize(-2));
    $('btnFrameWmSizeInc')?.addEventListener('click', () => adjustFrameWmSize(2));

    // 7. Background Mode, Preset Swatches, Visual Custom BG Gallery & Hook Style Chips
    $('frameHookStyleGrid')?.addEventListener('click', e => {
      const chip = e.target.closest('.frame-hook-style-chip');
      if (!chip || !chip.dataset.hstyle) return;
      const nextStyle = chip.dataset.hstyle;
      if ($('selectFrameHookFont')) $('selectFrameHookFont').value = nextStyle;
      syncFrameHookStyleChips(nextStyle);
      syncFormToFrameVariant();
      renderFrameLiveStage();
      triggerFrameAutoSave();
    });

    $('frameCustomBgGallery')?.addEventListener('click', async e => {
      const delBtn = e.target.closest('.frame-bg-gallery-del[data-delbg]');
      if (delBtn) {
        e.stopPropagation();
        const delRel = delBtn.dataset.delbg || '';
        if (!delRel) return;
        const cleanLabel = delRel.split('/').pop() || delRel;
        const isVidBg = /\.(mp4|mov|webm|mkv)$/i.test(delRel);
        const mediaLabel = isVidBg ? 'Video' : 'Foto';
        const ok = await showConfirmDialog({
          title: `Hapus ${mediaLabel} Background?`,
          message: `Hapus <strong>${escapeHtml(cleanLabel)}</strong> secara permanen dari galeri Foto / Video Background?`,
          confirmText: `Hapus ${mediaLabel}`,
          isDanger: true,
        });
        if (!ok) return;

        try {
          const curImg = $('frameLiveBgImg');
          if (curImg) curImg.removeAttribute('src');
          if (isVidBg) {
            const curBgVid = $('frameLiveBgVideo');
            if (curBgVid && curBgVid.getAttribute('src')) {
              curBgVid.pause();
              curBgVid.removeAttribute('src');
              curBgVid.load();
            }
            const cardVid = delBtn.closest('.frame-bg-gallery-item')?.querySelector('video');
            if (cardVid) {
              cardVid.pause();
              cardVid.removeAttribute('src');
              cardVid.load();
            }
            await new Promise(r => setTimeout(r, 120));
          }
          const res = await fetch(`/api/public-files?file=${encodeURIComponent(delRel)}`, { method: 'DELETE' });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || `Gagal menghapus ${mediaLabel.toLowerCase()} background`);

          const v1 = state.currentFrameProject?.variants?.v1;
          if ($('selectFrameCustomBg')?.value === delRel) {
            $('selectFrameCustomBg').value = '';
          }
          if (v1 && v1.bgCustomSrc === delRel) {
            v1.bgCustomSrc = '';
          }

          await loadFrameAssets(state.activeFrameProjectId);
          populateFrameAssetSelectors();
          syncFormToFrameVariant();
          renderFrameLiveStage();
          triggerFrameAutoSave();
          showToast({ type: 'info', title: `${mediaLabel} Background Dihapus`, message: `${cleanLabel} berhasil dihapus.` });
        } catch (err) {
          showToast({ type: 'error', title: `Gagal Menghapus ${mediaLabel}`, message: err.message });
        }
        return;
      }

      const item = e.target.closest('.frame-bg-gallery-item[data-bgsrc]');
      if (!item) return;
      const rel = item.dataset.bgsrc || '';
      if ($('selectFrameCustomBg')) $('selectFrameCustomBg').value = rel;
      renderFrameCustomBgGallery(rel);
      syncFormToFrameVariant();
      renderFrameLiveStage();
      triggerFrameAutoSave({ immediate: true });
    });

    $('frameCustomBgGallery')?.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (e.target.closest('.frame-bg-gallery-del')) return;
      const item = e.target.closest('.frame-bg-gallery-item[data-bgsrc]');
      if (!item) return;
      e.preventDefault();
      item.click();
    });

    async function runFrameBgSmoothLoop(mode) {
      const bgSrc = $('selectFrameCustomBg')?.value || state.currentFrameProject?.variants?.v1?.bgCustomSrc || '';
      if (!bgSrc || !/\.(mp4|mov|webm|mkv)$/i.test(bgSrc)) {
        showToast({ type: 'info', title: 'Pilih Video Background', message: 'Pilih video latar terlebih dahulu di galeri.' });
        return;
      }
      const smoothBar = $('frameBgSmoothBar');
      const btnXf = $('btnFrameBgCrossfade');
      const btnBm = $('btnFrameBgBoomerang');
      const statusEl = $('frameBgSmoothStatus');
      const slowMo = Boolean($('chkFrameBgSmoothSlow')?.checked);
      const labelMode = mode === 'boomerang' ? 'Boomerang' : 'Crossfade';

      if (smoothBar) smoothBar.dataset.busy = '1';
      if (btnXf) btnXf.disabled = true;
      if (btnBm) btnBm.disabled = true;
      if (statusEl) statusEl.textContent = `Memproses ${labelMode}...`;

      try {
        // Lepas handle video di browser agar Windows tidak EBUSY bila menimpa file loop sebelumnya
        const liveBgVid = $('frameLiveBgVideo');
        if (liveBgVid && liveBgVid.getAttribute('src')) {
          liveBgVid.pause();
          liveBgVid.removeAttribute('src');
          liveBgVid.load();
        }
        await new Promise(r => setTimeout(r, 120));

        const res = await fetch('/api/frame/make-smooth-bg', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ bgSrc, mode, slowMo }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || `Gagal membuat loop ${labelMode}`);

        await loadFrameAssets(state.activeFrameProjectId);
        populateFrameAssetSelectors();
        if ($('selectFrameCustomBg')) {
          $('selectFrameCustomBg').value = data.filename;
          syncSelectUi($('selectFrameCustomBg'));
        }
        if (smoothBar) delete smoothBar.dataset.busy;
        renderFrameCustomBgGallery(data.filename);
        syncFormToFrameVariant();
        renderFrameLiveStage();
        triggerFrameAutoSave({ immediate: true });

        showToast({
          type: 'success',
          title: `Loop ${labelMode} Siap`,
          message: `${data.displayName} (${data.durationSec || '-'}s · ${data.elapsedSec}s proses) langsung aktif.`,
        });
      } catch (err) {
        if (smoothBar) delete smoothBar.dataset.busy;
        if (statusEl) statusEl.textContent = 'Gagal memproses loop';
        renderFrameLiveStage();
        showToast({ type: 'error', title: `Gagal Membuat ${labelMode}`, message: err.message });
      } finally {
        if (smoothBar) delete smoothBar.dataset.busy;
        if (btnXf) btnXf.disabled = false;
        if (btnBm) btnBm.disabled = false;
      }
    }

    $('btnFrameBgCrossfade')?.addEventListener('click', () => runFrameBgSmoothLoop('crossfade'));
    $('btnFrameBgBoomerang')?.addEventListener('click', () => runFrameBgSmoothLoop('boomerang'));

    $('frameBgModeSeg')?.addEventListener('click', e => {
      const btn = e.target.closest('button[data-bgmode]');
      if (!btn) return;
      const mode = btn.dataset.bgmode;
      $('frameBgModeSeg').querySelectorAll('button[data-bgmode]').forEach(b => b.classList.toggle('active', b === btn));
      if ($('frameBgPresetGrid')) $('frameBgPresetGrid').style.display = mode === 'preset' ? 'grid' : 'none';
      if ($('frameCustomBgBox')) $('frameCustomBgBox').style.display = mode === 'custom' ? 'block' : 'none';
      syncFormToFrameVariant();
      const curV = state.currentFrameProject?.variants?.v1 || {};
      const presetKey = $('frameBgPresetGrid')?.querySelector('.frame-bg-card.active')?.dataset.preset || curV.bgPreset || 'satin_blush';
      const info = FRAME_PRESET_META[presetKey] || FRAME_PRESET_META.satin_blush;
      const autoC = resolveAutoFrameColors(curV, info);
      if (!frameCustomHookColorActive && $('inputFrameHookColor')) $('inputFrameHookColor').value = autoC.hookColor;
      if (!frameCustomBottomWmColorActive && $('inputFrameBottomWmColor')) $('inputFrameBottomWmColor').value = autoC.wmColor;
      renderFrameLiveStage();
      triggerFrameAutoSave({ immediate: true });
    });

    $('frameBgPresetGrid')?.addEventListener('click', e => {
      const card = e.target.closest('.frame-bg-card');
      if (!card) return;
      $('frameBgPresetGrid').querySelectorAll('.frame-bg-card').forEach(c => c.classList.toggle('active', c === card));
      const info = FRAME_PRESET_META[card.dataset.preset] || FRAME_PRESET_META.satin_blush;
      if (!frameCustomHookColorActive && $('inputFrameHookColor')) $('inputFrameHookColor').value = info.hookColor;
      if (!frameCustomBottomWmColorActive && $('inputFrameBottomWmColor')) $('inputFrameBottomWmColor').value = info.wmColor;
      syncFormToFrameVariant();
      renderFrameLiveStage();
      triggerFrameAutoSave({ immediate: true });
    });

    // 8. Instant 0ms Sync for All Inputs & Sliders inside #studioLeftFrame
    const sliderLabels = [
      ['inputFrameHookSize', 'lblFrameHookSize', v => `${v}px`],
      ['inputFrameWmSize', 'lblFrameWmSize', v => `${v}px`],
      ['inputFrameBgDim', 'lblFrameBgDim', v => `${v}%`],
      ['inputFrameWidthPct', 'lblFrameWidthPct', v => `${v}%`],
      ['inputFrameOffsetY', 'lblFrameOffsetY', v => `${Number(v) >= 0 ? '+' : ''}${v}px`],
      ['inputFrameCenterWmOpacity', 'lblFrameCenterWmOpacity', v => `${v}%`],
      ['inputFrameVideoVol', 'lblFrameVideoVol', v => `${v}%`],
    ];
    sliderLabels.forEach(([inpId, lblId, fmt]) => {
      $(inpId)?.addEventListener('input', e => {
        if ($(lblId)) $(lblId).textContent = fmt(e.target.value);
      });
    });

    $('studioLeftFrame')?.addEventListener('input', e => {
      if (e.target.id === 'inputFrameHookColor' || e.target.id === 'inputFrameHookAccentColor' || e.target.id === 'inputFrameBottomWmColor') return;
      if (e.target.id === 'inputFrameSocialUrl') {
        syncFormToFrameVariant();
        triggerFrameAutoSave();
        return;
      }
      if (e.target.id === 'inputFrameHookText2') {
        frameLiveShowingHook2 = Boolean(e.target.value.trim());
      } else if (e.target.id === 'inputFrameHookText') {
        frameLiveShowingHook2 = false;
      } else if (e.target.id === 'inputFrameEndingCtaText') {
        frameLivePreviewCtaForceUntil = Date.now() + 3500;
      }
      syncFormToFrameVariant();
      renderFrameLiveStage();
      triggerFrameAutoSave();
    });

    $('studioLeftFrame')?.addEventListener('change', e => {
      if (
        e.target.id === 'selectFrameProject' ||
        e.target.id === 'frameVideoUploadInput' ||
        e.target.id === 'frameBgUploadInput' ||
        e.target.id === 'inputFrameHookColor' ||
        e.target.id === 'inputFrameHookAccentColor' ||
        e.target.id === 'inputFrameBottomWmColor'
      ) return;
      if (e.target.id === 'chkFrameShowEndingCta' && e.target.checked) {
        frameLivePreviewCtaForceUntil = Date.now() + 3500;
      }
      syncFormToFrameVariant();
      renderFrameLiveStage();
      triggerFrameAutoSave();
    });

    // 9. Live Preview Video Play/Pause, Scrubber, Loop Trim & Mute Controls
    const liveVid = $('frameLiveVideo');
    const liveStage = $('frameLiveStage');
    const liveScrubber = $('frameLiveScrubber');
    const liveTimeEl = $('frameLiveTime');

    function formatShortTime(sec) {
      const s = Math.max(0, Math.floor(Number(sec) || 0));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return `${m}:${r < 10 ? '0' : ''}${r}`;
    }

    function syncFramePlayButtonUI() {
      const isPlaying = Boolean(liveVid && liveVid.getAttribute('src') && !liveVid.paused);
      const hasVideo = Boolean(liveVid && liveVid.getAttribute('src'));
      if ($('lblFrameLivePlay')) $('lblFrameLivePlay').textContent = isPlaying ? 'Jeda' : 'Putar';
      if ($('iconFrameLivePlay')) $('iconFrameLivePlay').setAttribute('href', isPlaying ? '#i-pause' : '#i-play');
      if (liveStage) {
        liveStage.classList.toggle('has-video', hasVideo);
        liveStage.classList.toggle('is-paused', !isPlaying);
      }
    }

    function syncFrameMuteButtonUI() {
      const isMuted = liveVid ? liveVid.muted : true;
      if ($('lblFrameLiveMute')) $('lblFrameLiveMute').textContent = isMuted ? 'Bisu' : 'Suara';
      if ($('iconFrameLiveMute')) $('iconFrameLiveMute').setAttribute('href', isMuted ? '#i-volume-x' : '#i-volume');
      if ($('btnFrameLiveMute')) $('btnFrameLiveMute').setAttribute('aria-pressed', isMuted ? 'false' : 'true');
    }

    function syncFrameTimelineUI() {
      if (!liveVid) return;
      const v = state.currentFrameProject?.variants?.[state.activeFrameVariantKey];
      const startSec = Number(v?.startSec) || 0;
      const rawDur = Number.isFinite(liveVid.duration) && liveVid.duration > 0 ? liveVid.duration : 0;
      const endSec = (Number(v?.endSec) > startSec && (rawDur === 0 || Number(v?.endSec) <= rawDur))
        ? Number(v.endSec)
        : (rawDur || Number(v?.endSec) || 0);
      const span = Math.max(0.1, endSec - startSec);
      const curRel = Math.min(span, Math.max(0, (liveVid.currentTime || 0) - startSec));
      if (liveScrubber) {
        liveScrubber.max = String(span.toFixed(1));
        liveScrubber.value = String(curRel.toFixed(1));
      }
      if (liveTimeEl) {
        liveTimeEl.textContent = `${formatShortTime(curRel)} / ${formatShortTime(endSec > startSec ? span : rawDur)}`;
      }
      const progFill = $('frameLiveProgressFill');
      if (progFill && span > 0) {
        progFill.style.width = `${Math.min(100, Math.max(0, (curRel / span) * 100)).toFixed(1)}%`;
      }
      if (v) {
        const rate = Math.min(1.5, Math.max(0.75, Number(v.playbackRate) || 1));
        const effSpan = span / rate;
        const effCur = curRel / rate;

        const hasHook2 = Boolean(String(v.hookText2 || '').trim());
        const switchAt = Math.min(4.5, effSpan * 0.48);
        const wantHook2 = hasHook2 && effCur >= switchAt;
        if (wantHook2 !== frameLiveShowingHook2) {
          frameLiveShowingHook2 = wantHook2;
          renderFrameLiveStage();
        }

        const ctaEl = $('frameLiveEndingCta');
        if (ctaEl && v.showEndingCta !== false) {
          const ctaStart = Math.max(effSpan * 0.45, effSpan - 3.5);
          const showCta = effCur >= ctaStart || Date.now() < frameLivePreviewCtaForceUntil;
          ctaEl.style.display = showCta ? 'inline-block' : 'none';
          ctaEl.style.opacity = showCta ? '1' : '0';
        }
      }
    }

    if (liveVid) {
      liveVid.addEventListener('timeupdate', () => {
        const v = state.currentFrameProject?.variants?.[state.activeFrameVariantKey];
        if (v) {
          const s = Number(v.startSec) || 0;
          const end = Number(v.endSec) || 0;
          if (end > s && liveVid.currentTime >= end) {
            liveVid.currentTime = s;
            liveVid.play().catch(() => { });
          }
        }
        syncFrameTimelineUI();
      });
      liveVid.addEventListener('loadedmetadata', () => {
        syncFramePlayButtonUI();
        syncFrameMuteButtonUI();
        syncFrameTimelineUI();
      });
      liveVid.addEventListener('play', syncFramePlayButtonUI);
      liveVid.addEventListener('pause', syncFramePlayButtonUI);
      liveVid.addEventListener('volumechange', syncFrameMuteButtonUI);
      syncFramePlayButtonUI();
      syncFrameMuteButtonUI();
    }

    liveScrubber?.addEventListener('input', () => {
      if (!liveVid || !liveVid.getAttribute('src')) return;
      const v = state.currentFrameProject?.variants?.[state.activeFrameVariantKey];
      const startSec = Number(v?.startSec) || 0;
      const offset = parseFloat(liveScrubber.value) || 0;
      liveVid.currentTime = startSec + offset;
      syncFrameTimelineUI();
    });

    function toggleFramePlayPause() {
      if (!liveVid || !liveVid.getAttribute('src')) return;
      if (liveVid.paused) liveVid.play().catch(() => { });
      else liveVid.pause();
    }

    $('btnFrameLivePlay')?.addEventListener('click', toggleFramePlayPause);
    liveStage?.addEventListener('click', toggleFramePlayPause);

    $('btnFrameLiveMute')?.addEventListener('click', () => {
      if (!liveVid) return;
      liveVid.muted = !liveVid.muted;
      syncFrameMuteButtonUI();
    });

    // 10. Produk 2 Toggle, Generate Caption Template, Copy Caption, Save Cover JPG, & Trigger Render
    $('btnAddFrameProduct2')?.addEventListener('click', () => {
      setFrameProduct2Open(true);
      $('inputFrameProductName2')?.focus();
    });

    $('btnRemoveFrameProduct2')?.addEventListener('click', () => {
      if ($('inputFrameProductName2')) $('inputFrameProductName2').value = '';
      if ($('inputFrameCategory2')) $('inputFrameCategory2').value = '';
      if ($('inputFrameAffiliateUrl2')) $('inputFrameAffiliateUrl2').value = '';
      if ($('inputFrameSecondaryUrl2')) $('inputFrameSecondaryUrl2').value = '';
      if ($('inputFrameImageUrl2')) $('inputFrameImageUrl2').value = '';
      setFrameProduct2Open(false);
      syncFrameProductImage2Preview('');
      syncFormToFrameVariant();
      triggerFrameAutoSave();
    });

    $('btnGenerateFrameCaption')?.addEventListener('click', () => {
      const capEl = $('inputFrameCaption');
      if (!capEl) return;
      const prodName1 = ($('inputFrameProjectName')?.value || state.currentFrameProject?.name || 'Produk Pilihan').trim();
      const prodName2 = ($('inputFrameProductName2')?.value || state.currentFrameProject?.productName2 || '').trim();
      const prodName = prodName2 ? `${prodName1} & ${prodName2}` : prodName1;
      const rawCat = ($('inputFrameCategory')?.value || state.currentFrameProject?.productCategory || '').trim();
      const cat = matchLinkInBioCategory(rawCat, prodName1);
      if (!rawCat && $('inputFrameCategory')) {
        $('inputFrameCategory').value = cat;
        if (state.currentFrameProject) state.currentFrameProject.productCategory = cat;
      }
      const rawSpillNo = (getActiveFrameVideoNumber() || '[NO]').trim();
      const spillNo = rawSpillNo.includes(',')
        ? rawSpillNo.split(',').map(s => s.trim()).filter(Boolean).join(' & ')
        : rawSpillNo;
      const catLower = cat.toLowerCase();
      let hashtags = '#fashionwanita #outfitwanita #inspooutfit #fashioninspo #ootd';
      let followLine = 'Follow untuk inspo outfit lainnya';
      if (/abaya|mukenah|hijab|fashion muslim|tunic/i.test(catLower)) {
        hashtags = '#fashionmuslim #hijabfashion #outfitmuslimah #inspooutfit #ootd';
      } else if (/tas|dompet/i.test(catLower)) {
        hashtags = '#taswanita #fashionwanita #racunshopee #fashionfinds #ootd';
      } else if (/flatshoes|sepatu/i.test(catLower)) {
        hashtags = '#sepatuwanita #flatshoes #fashionwanita #inspooutfit #ootd';
      } else if (/parfum|skincare|beauty/i.test(catLower)) {
        hashtags = '#parfumwanita #rekomendasiparfum #beautyfinds #racunshopee #dailyessentials';
        followLine = 'Follow untuk inspo barang harian lainnya';
      } else if (/aksesoris|home|rumah/i.test(catLower)) {
        hashtags = '#aksesorislucu #racunshopee #dailyfinds #barangunik #inspoharian';
        followLine = 'Follow untuk inspo barang harian lainnya';
      }
      capEl.value = [
        `${prodName}, nyaman dipakai harian dan gampang dipadukan. Link ada di bio, pilih No. ${spillNo} 🛒`,
        '',
        'Simpan videonya dulu buat referensi pas lagi cari model begini.',
        '',
        `Kategori: ${cat}`,
        '(Sumber: seller)',
        '',
        followLine,
        '',
        hashtags,
      ].join('\n');

      const shopeeCapEl = $('inputFrameShopeeCaption');
      if (shopeeCapEl) {
        const shortTags = hashtags.split(/\s+/).slice(0, 3).join(' ');
        const rawShopee = `${prodName}, nyaman dipakai harian dan gampang dipadukan. Cek keranjang ya 🛒\n${shortTags}`;
        shopeeCapEl.value = trimShopeeCaptionTo150(rawShopee);
        updateFrameShopeeCaptionCounter();
      }

      syncFormToFrameVariant();
      syncFramePublishDot();
      triggerFrameAutoSave();
      showToast({ type: 'success', title: 'Template 2 Caption Diisi', message: `Caption IG/TikTok (No. ${spillNo}) & Shopee (<=150 huruf) otomatis terisi.` });
    });

    $('inputFrameShopeeCaption')?.addEventListener('input', () => {
      updateFrameShopeeCaptionCounter();
      syncFormToFrameVariant();
      syncFramePublishDot();
      triggerFrameAutoSave();
    });

    $('btnTrimFrameShopeeCaption')?.addEventListener('click', () => {
      const elShopee = $('inputFrameShopeeCaption');
      if (!elShopee) return;
      elShopee.value = trimShopeeCaptionTo150(elShopee.value);
      updateFrameShopeeCaptionCounter();
      syncFormToFrameVariant();
      triggerFrameAutoSave();
      showToast({ type: 'info', title: 'Caption Shopee Dirapikan', message: `Panjang sekarang ${elShopee.value.length} / 150 huruf.` });
    });

    $('btnCopyFrameCaption')?.addEventListener('click', async () => {
      const txt = $('inputFrameCaption')?.value.trim() || '';
      if (!txt) {
        showToast({ type: 'info', title: 'Caption Kosong', message: 'Isi caption Instagram / TikTok terlebih dahulu.' });
        return;
      }
      try {
        await navigator.clipboard.writeText(txt);
        showToast({ type: 'success', title: 'Caption IG/TikTok Tersalin', message: 'Siap ditempel saat upload Instagram / TikTok.' });
      } catch (_) { }
    });

    $('btnCopyFrameShopeeCaption')?.addEventListener('click', async () => {
      const txt = $('inputFrameShopeeCaption')?.value.trim() || '';
      if (!txt) {
        showToast({ type: 'info', title: 'Caption Shopee Kosong', message: 'Isi caption Shopee Video terlebih dahulu.' });
        return;
      }
      try {
        await navigator.clipboard.writeText(txt);
        const warnNote = txt.length > 150 ? ` (Perhatian: ${txt.length}/150 huruf)` : ` (${txt.length}/150 huruf)`;
        showToast({ type: 'success', title: 'Caption Shopee Tersalin', message: `Siap ditempel di Shopee Video${warnNote}.` });
      } catch (_) { }
    });

    $('btnFrameSaveCoverJpg')?.addEventListener('click', async () => {
      if (!state.currentFrameProject) return;
      syncFormToFrameVariant();
      const btn = $('btnFrameSaveCoverJpg');
      const orig = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = `⏳ Merender Cover...`;
      try {
        const outName = $('inputFrameOutputName')?.value.trim() || state.currentFrameProject.name;
        const res = await fetch('/api/render-cover', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productId: state.activeFrameProjectId,
            productData: state.currentFrameProject,
            variantKey: state.activeFrameVariantKey || 'v1',
            customOutputName: outName,
          }),
        });
        const data = await res.json();
        if (!res.ok || data.error) throw new Error(data.error || 'Gagal merender cover');
        await loadVideos();
        openCoverPreviewModal({ coverFile: data.coverFileName, videoName: `video-bingkai/${outName}.mp4` });
      } catch (err) {
        showToast({ type: 'error', title: 'Gagal Render Cover', message: err.message });
      } finally {
        btn.disabled = false;
        btn.innerHTML = orig;
      }
    });

    $('btnFrameStartRender')?.addEventListener('click', async () => {
      syncFormToFrameVariant();
      if (!state.currentFrameProject || !state.activeFrameProjectId) {
        showToast({ type: 'warn', title: 'Pilih Proyek', message: 'Buat atau pilih proyek terlebih dahulu.' });
        return;
      }
      const activeJob = state.renderQueue?.activeJob || null;
      const queuedIdx = (state.renderQueue?.queue || []).findIndex(q => q.productId === state.activeFrameProjectId);
      if ((state.isRendering && activeJob && activeJob.productId === state.activeFrameProjectId) || queuedIdx !== -1) {
        return;
      }
      const fv1 = state.currentFrameProject.variants?.v1 || {};
      if (!fv1.videoSrc && !state.currentFrameProject.videoSource) {
        showToast({ type: 'warn', title: 'Video Belum Dipilih', message: 'Tempel link TikTok/IG atau upload file MP4 terlebih dahulu.' });
        return;
      }

      const missingPublish = [
        { ok: Boolean(($('inputFrameCategory')?.value || state.currentFrameProject.productCategory || '').trim()), label: 'Kategori', focusId: 'inputFrameCategory' },
        { ok: Boolean(($('inputFrameCaption')?.value || $('inputFrameShopeeCaption')?.value || fv1.tiktokCaption || fv1.shopeeCaption || '').trim()), label: 'Caption Posting', focusId: 'inputFrameCaption' },
        { ok: Boolean(($('inputFrameImageUrl')?.value || state.currentFrameProject.productImageUrl || '').trim()), label: 'Link Foto Produk', focusId: 'inputFrameImageUrl' },
      ].filter(item => !item.ok);

      if (missingPublish.length > 0) {
        const proceed = await showConfirmDialog({
          title: 'Data Publish Belum Lengkap',
          message: `Kolom berikut belum terisi: <strong>${missingPublish.map(m => m.label).join(', ')}</strong>.`,
          subtext: 'Data ini digunakan untuk sinkronisasi ke katalog Spillbyna & affiliate-list-video. Tetap lanjutkan render sekarang?',
          confirmText: state.isRendering ? 'Tetap Masukkan Antrean' : 'Tetap Render',
          cancelText: 'Lengkapi Dulu',
          isDanger: false,
        });
        if (!proceed) {
          $('frameWorkspaceTabs')?.querySelector('button[data-ftab="publish"]')?.click();
          const firstMissingEl = $(missingPublish[0].focusId);
          if (firstMissingEl) {
            setTimeout(() => {
              firstMissingEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
              firstMissingEl.focus();
            }, 60);
          }
          return;
        }
      }

      await saveCurrentFrameProjectNow({ silent: true });

      const frameStartBtn = $('btnFrameStartRender');
      const customOutputName = (state.currentFrameProject.name || 'Video Bingkai').trim();
      const useGpu = Boolean(el.chkGpuRender?.checked);
      const wasBusy = Boolean(state.isRendering);

      try {
        if (frameStartBtn) {
          frameStartBtn.disabled = true;
          frameStartBtn.innerHTML = wasBusy
            ? `<span>⏳</span> <span>Menambahkan ke Antrean...</span>`
            : `<span>⏳</span> <span>Menyiapkan Render...</span>`;
        }
        if (!wasBusy) {
          if (el.btnStartRender) el.btnStartRender.disabled = true;
          if (el.btnCancelRender) el.btnCancelRender.style.display = 'inline-flex';
          if ($('frameResultCard')) $('frameResultCard').style.display = 'none';
          if (el.renderStatusPill) {
            el.renderStatusPill.textContent = 'Merender';
            el.renderStatusPill.className = 'pill amber';
          }
          if (el.headerProgressStrip) {
            el.headerProgressStrip.style.display = 'block';
            if (el.headerProgressFill) el.headerProgressFill.style.width = '4%';
          }
        }

        const res = await fetch('/api/render', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productId: state.activeFrameProjectId,
            productData: state.currentFrameProject,
            target: 'v1',
            fps: 30,
            quality: 'balanced',
            customOutputName,
            useGpu,
            autoRenderCover: false,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal memulai render');

        if (data.activeJob !== undefined) state.renderQueue.activeJob = data.activeJob;
        if (Array.isArray(data.queue)) state.renderQueue.queue = data.queue;
        if (typeof data.isRendering === 'boolean') state.isRendering = data.isRendering;
        syncFrameRenderButtonUI();
        renderFrameRenderQueueCard();
        renderFrameQuickSwitchBar();

        if (data.queued) {
          showToast({
            type: 'success',
            title: `Masuk Antrean #${data.position || state.renderQueue.queue.length}`,
            message: `"${customOutputName}" akan dirender otomatis setelah antrean sebelumnya selesai.`,
          });
        }
      } catch (err) {
        showToast({ type: 'error', title: 'Gagal Render', message: err.message });
        if (!wasBusy) {
          if (el.btnStartRender) el.btnStartRender.disabled = false;
          if (el.btnCancelRender) el.btnCancelRender.style.display = 'none';
          if (el.renderStatusPill) {
            el.renderStatusPill.textContent = 'Gagal';
            el.renderStatusPill.className = 'pill rose';
          }
          if (el.headerProgressStrip) el.headerProgressStrip.style.display = 'none';
        }
        syncFrameRenderButtonUI();
      }
    });

    $('frameQuickSwitchBar')?.addEventListener('click', e => {
      const chip = e.target.closest('.frame-quick-chip[data-fpid]');
      if (!chip) return;
      const targetId = chip.dataset.fpid;
      if (targetId && targetId !== state.activeFrameProjectId) {
        selectFrameProjectById(targetId);
      }
    });

    $('frameRenderQueueList')?.addEventListener('click', async e => {
      const btn = e.target.closest('.frame-rq-del[data-rmjob]');
      if (!btn) return;
      const jobId = btn.dataset.rmjob;
      if (!jobId) return;
      try {
        const res = await fetch('/api/render-queue/remove', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jobId }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal menghapus antrean');
        state.renderQueue.activeJob = data.activeJob || null;
        state.renderQueue.queue = Array.isArray(data.queue) ? data.queue : [];
        syncFrameRenderButtonUI();
        renderFrameRenderQueueCard();
        renderFrameQuickSwitchBar();
      } catch (err) {
        showToast({ type: 'error', title: 'Gagal Hapus Antrean', message: err.message });
      }
    });

    $('btnFrameClearRenderQueue')?.addEventListener('click', async () => {
      try {
        const res = await fetch('/api/render-queue/clear', { method: 'POST' });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal mengosongkan antrean');
        state.renderQueue.queue = [];
        syncFrameRenderButtonUI();
        renderFrameRenderQueueCard();
        renderFrameQuickSwitchBar();
        showToast({ type: 'info', title: 'Antrean Dikosongkan', message: `${data.cleared || 0} video menunggu dihapus dari antrean.` });
      } catch (err) {
        showToast({ type: 'error', title: 'Gagal', message: err.message });
      }
    });

    // Modal Render Batch Video Bingkai
    let frameBatchFilter = 'ready';
    const frameBatchSelected = new Set();

    function updateFrameBatchConfirmBtn() {
      const count = frameBatchSelected.size;
      const lbl = $('lblFrameBatchSelected');
      const btn = $('btnConfirmFrameBatchRender');
      if (lbl) lbl.textContent = `${count} video dipilih`;
      if (btn) {
        btn.disabled = count === 0;
        btn.textContent = count > 0 ? `Masukkan ${count} Video ke Antrean` : 'Masukkan ke Antrean Render';
      }
    }

    function renderFrameBatchList() {
      const listEl = $('frameBatchList');
      if (!listEl) return;
      const activeJob = state.renderQueue?.activeJob || null;
      const queue = state.renderQueue?.queue || [];
      const projects = [...(state.frameProjects || [])].reverse();
      const filtered = frameBatchFilter === 'ready'
        ? projects.filter(p => Boolean(p.hasVideo || p.videoSource))
        : projects;

      listEl.replaceChildren();
      if (filtered.length === 0) {
        listEl.innerHTML = `<div class="form-hint" style="padding: 18px; text-align: center;">Belum ada proyek yang siap dirender.</div>`;
        updateFrameBatchConfirmBtn();
        return;
      }

      filtered.forEach(p => {
        const hasVid = Boolean(p.hasVideo || p.videoSource);
        const isRen = Boolean(state.isRendering && activeJob && activeJob.productId === p.id);
        const qIdx = queue.findIndex(q => q.productId === p.id);
        const isBusy = isRen || qIdx !== -1;
        const canCheck = hasVid && !isBusy;
        if (!canCheck) frameBatchSelected.delete(p.id);

        const publishComplete = Boolean(p.hasCategory && p.hasCaption && p.hasImageUrl);
        const missingParts = [];
        if (!p.hasCategory) missingParts.push('Kategori');
        if (!p.hasCaption) missingParts.push('Caption');
        if (!p.hasImageUrl) missingParts.push('Foto');

        const row = document.createElement('label');
        row.className = `frame-batch-row${canCheck ? '' : ' is-disabled'}`;
        row.innerHTML = `
          <div class="frame-batch-left">
            <input type="checkbox" data-batchid="${escapeHtml(p.id)}" ${frameBatchSelected.has(p.id) ? 'checked' : ''} ${canCheck ? '' : 'disabled'}>
            <span class="frame-batch-name" title="${escapeHtml(p.name || p.id)}">${escapeHtml(p.name || p.id)}</span>
          </div>
          <div class="frame-batch-badges">
            ${isRen ? '<span class="frame-batch-pill busy">Merender</span>' : (qIdx !== -1 ? `<span class="frame-batch-pill busy">Antre #${qIdx + 1}</span>` : '')}
            <span class="frame-batch-pill ${hasVid ? 'ok' : 'warn'}">${hasVid ? 'Video ✓' : 'Tanpa Video'}</span>
            <span class="frame-batch-pill ${p.hasHook ? 'ok' : 'warn'}">${p.hasHook ? 'Hook ✓' : 'Hook Kosong'}</span>
            <span class="frame-batch-pill ${publishComplete ? 'ok' : 'warn'}" title="${publishComplete ? 'Kategori, Caption, & Foto Produk lengkap' : `Belum diisi: ${missingParts.join(', ')}`}">${publishComplete ? 'Publish ✓' : `Kurang: ${missingParts.join('/')}`}</span>
          </div>
        `;
        listEl.appendChild(row);
      });
      updateFrameBatchConfirmBtn();
    }

    function closeFrameBatchModal() {
      const modal = $('modalFrameBatchRender');
      if (modal) modal.style.display = 'none';
    }

    $('btnFrameBatchRender')?.addEventListener('click', async () => {
      if (state.currentFrameProject && state.activeFrameProjectId) {
        await saveCurrentFrameProjectNow({ silent: true });
      }
      await loadFrameProjectsList({ preserveActive: true });
      frameBatchSelected.clear();
      renderFrameBatchList();
      const modal = $('modalFrameBatchRender');
      if (modal) modal.style.display = 'flex';
    });

    $('btnCloseFrameBatchModal')?.addEventListener('click', closeFrameBatchModal);
    $('btnCancelFrameBatchModal')?.addEventListener('click', closeFrameBatchModal);
    $('modalFrameBatchRender')?.addEventListener('click', e => {
      if (e.target === $('modalFrameBatchRender')) closeFrameBatchModal();
    });

    $('frameBatchFilterSeg')?.addEventListener('click', e => {
      const btn = e.target.closest('button[data-bfilter]');
      if (!btn) return;
      frameBatchFilter = btn.dataset.bfilter || 'ready';
      $('frameBatchFilterSeg').querySelectorAll('button[data-bfilter]').forEach(b => b.classList.toggle('active', b === btn));
      renderFrameBatchList();
    });

    $('frameBatchList')?.addEventListener('change', e => {
      const cb = e.target.closest('input[data-batchid]');
      if (!cb) return;
      const pid = cb.dataset.batchid;
      if (cb.checked) frameBatchSelected.add(pid);
      else frameBatchSelected.delete(pid);
      updateFrameBatchConfirmBtn();
    });

    $('btnFrameBatchSelectAll')?.addEventListener('click', () => {
      $('frameBatchList')?.querySelectorAll('input[data-batchid]:not(:disabled)').forEach(cb => {
        cb.checked = true;
        frameBatchSelected.add(cb.dataset.batchid);
      });
      updateFrameBatchConfirmBtn();
    });

    $('btnFrameBatchSelectNone')?.addEventListener('click', () => {
      frameBatchSelected.clear();
      $('frameBatchList')?.querySelectorAll('input[data-batchid]').forEach(cb => { cb.checked = false; });
      updateFrameBatchConfirmBtn();
    });

    $('btnConfirmFrameBatchRender')?.addEventListener('click', async () => {
      const ids = Array.from(frameBatchSelected);
      if (ids.length === 0) return;
      const btn = $('btnConfirmFrameBatchRender');
      const useGpu = Boolean(el.chkGpuRender?.checked);
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Memasukkan ke Antrean...';
      }
      let addedCount = 0;
      let failedCount = 0;
      for (const pid of ids) {
        try {
          let projData = null;
          if (pid === state.activeFrameProjectId && state.currentFrameProject) {
            syncFormToFrameVariant();
            projData = state.currentFrameProject;
          } else {
            const pRes = await fetch(`/api/frame-projects/${encodeURIComponent(pid)}`);
            if (!pRes.ok) throw new Error('Proyek tidak ditemukan');
            projData = await pRes.json();
          }
          const res = await fetch('/api/render', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              productId: pid,
              productData: projData,
              target: 'v1',
              fps: 30,
              quality: 'balanced',
              customOutputName: (projData.name || pid).trim(),
              useGpu,
              autoRenderCover: false,
            }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Gagal');
          if (data.activeJob !== undefined) state.renderQueue.activeJob = data.activeJob;
          if (Array.isArray(data.queue)) state.renderQueue.queue = data.queue;
          if (typeof data.isRendering === 'boolean') state.isRendering = data.isRendering;
          addedCount++;
        } catch (err) {
          failedCount++;
          console.warn('[BATCH RENDER]', pid, err);
        }
      }
      closeFrameBatchModal();
      syncFrameRenderButtonUI();
      renderFrameRenderQueueCard();
      renderFrameQuickSwitchBar();
      showToast({
        type: failedCount > 0 ? 'warn' : 'success',
        title: 'Batch Render Dimulai',
        message: `${addedCount} video masuk proses/antrean render${failedCount > 0 ? ` (${failedCount} gagal)` : ''}.`,
      });
    });

    $('btnFrameCancelInline')?.addEventListener('click', () => {
      el.btnCancelRender?.click();
    });

    $('btnFrameSafeToggle')?.addEventListener('click', () => {
      const stage = $('frameLiveStage');
      const btn = $('btnFrameSafeToggle');
      if (!stage || !btn) return;
      const next = !stage.classList.contains('show-safe');
      stage.classList.toggle('show-safe', next);
      btn.setAttribute('aria-pressed', next ? 'true' : 'false');
    });

    $('btnFrameResultDrive')?.addEventListener('click', () => {
      const vName = $('btnFrameResultDrive')?.dataset.video;
      if (vName) enqueueVideoForGDrive(vName);
    });

    window.addEventListener('resize', () => {
      if (state.studioSubMode === 'frame') renderFrameLiveStage();
    });

    // 11. Pintasan Keyboard Produksi Cepat (Video Bingkai)
    document.addEventListener('keydown', e => {
      if (state.studioSubMode !== 'frame') return;
      if (!$('tabStudio')?.classList.contains('active')) return;
      const hasOpenModal = Array.from(document.querySelectorAll('.modal-backdrop')).some(
        m => m.style.display === 'flex'
      );
      if (hasOpenModal) return;

      const isMod = e.ctrlKey || e.metaKey;
      const keyLower = String(e.key || '').toLowerCase();

      if (isMod && !e.shiftKey && !e.altKey && keyLower === 'g') {
        const btn = $('btnFrameGeminiHelper');
        if (btn && !btn.disabled) {
          e.preventDefault();
          btn.click();
        }
        return;
      }

      if (isMod && !e.shiftKey && !e.altKey && e.key === 'Enter') {
        const btn = $('btnFrameStartRender');
        if (btn && !btn.disabled) {
          e.preventDefault();
          btn.click();
        }
        return;
      }

      if (!isMod && !e.altKey && (e.code === 'Space' || e.key === ' ')) {
        const target = e.target instanceof Element ? e.target : null;
        const isTyping = Boolean(target && (
          (target.matches('input, textarea, select, [contenteditable="true"]') && target.type !== 'range') ||
          target.closest('[contenteditable="true"]')
        ));
        const isInteractiveControl = Boolean(target && (
          target.matches('button, a, summary, input[type="checkbox"], input[type="radio"], [role="button"], [role="tab"], [role="option"]') ||
          target.closest('button, a, summary, .custom-select-wrap')
        ));
        if (isTyping || isInteractiveControl) return;
        e.preventDefault();
        toggleFramePlayPause();
      }
    });
  }

  // -------------------------------------------------------------
  // Initialization
  // -------------------------------------------------------------
  async function init() {
    initAllCustomSelects();
    initUiUxEnhancements();
    initLivePreview();
    initCapcutPicker();
    initWorkflowSubTabs();
    initPlayerModeSwitcher();
    initSourceScrubber();
    initMonitorDrawer();
    initVideoMerger();
    initFrameStudio();
    initBanks();
    await loadAppConfig();
    await loadAssets();
    await loadProductsList();
    await loadFrameProjectsList();
    await loadVideos();
    try {
      const histRes = await fetch('/api/upload-history');
      if (histRes.ok) {
        const hist = await histRes.json();
        if (hist && typeof hist === 'object') {
          Object.entries(hist).forEach(([fname, info]) => {
            if (info?.url) gdriveUploadedMap.set(fname, info.url);
            else if (info) gdriveUploadedMap.set(fname, true);
            if (info?.supabaseSynced) {
              supabaseSyncedMap.set(fname, {
                synced: true,
                catalogCode: info.catalogCode || ''
              });
            }
          });
          updateAllQueueUI();
        }
      }
    } catch (_) { }
    await loadPublicBrowser();
    await loadGDriveLink();
    initSSE();
    initAllCustomSelects();

    try {
      const savedSubMode = localStorage.getItem('studio.subMode');
      if (savedSubMode === 'frame') {
        switchStudioSubMode('frame');
      }
    } catch (_) { }

    const hash = window.location.hash.replace('#', '');
    if (['studio', 'subtitles', 'public', 'merger'].includes(hash)) {
      switchTab(hash);
    }

    // Import draft from affiliate-list-video (?importDraft=1&productName=...&videoUrl=...)
    try {
      const qs = new URLSearchParams(window.location.search);
      if (qs.get('importDraft') === '1') {
        const productName = (qs.get('productName') || '').trim();
        const videoUrl = (qs.get('videoUrl') || '').trim();
        const rawShopeeUrl = (qs.get('shopeeUrl') || '').trim();
        const shopeeParts = rawShopeeUrl.split(/\r?\n|\|/).map(s => s.trim()).filter(Boolean);
        const shopeeUrl2 = (qs.get('shopeeUrl2') || '').trim() || shopeeParts[1] || '';
        const shopeeUrl = [shopeeParts[0] || '', shopeeUrl2].filter(Boolean).join('\n');
        const rawTokopediaUrl = (qs.get('tokopediaUrl') || '').trim();
        const tokopediaParts = rawTokopediaUrl.split(/\r?\n|\|/).map(s => s.trim()).filter(Boolean);
        const tokopediaUrl2 = (qs.get('tokopediaUrl2') || '').trim() || tokopediaParts[1] || '';
        const tokopediaUrl = [tokopediaParts[0] || '', tokopediaUrl2].filter(Boolean).join('\n');
        const thumbUrl = (qs.get('thumbUrl') || '').trim();
        const productCategory = (qs.get('category') || '').trim();
        const productName2 = (qs.get('productName2') || '').trim();
        const productCategory2 = (qs.get('category2') || '').trim();
        const productImageUrl2 = (qs.get('thumbUrl2') || '').trim();
        const shouldAutoDownload = qs.get('autoDownload') !== '0';

        switchTab('studio');
        switchStudioSubMode('frame');

        if (productName || videoUrl) {
          const baseName = productName || 'Draft Konten';
          const baseSlug = baseName
            .toLowerCase()
            .replace(/[^a-z0-9_-]/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '') || `draft-${Date.now()}`;

          const baseWm = (state.defaultWatermark || '@spillbyna').split('|')[0].trim() || '@spillbyna';
          const existing = (state.frameProjects || []).find(
            p => p.id === baseSlug || String(p.name || '').trim().toLowerCase() === baseName.toLowerCase()
          );

          let targetSlug = baseSlug;
          let targetName = baseName;
          let shouldUpdateExisting = false;

          if (existing) {
            const existingIds = new Set((state.frameProjects || []).map(p => p.id));
            let suffix = 2;
            while (existingIds.has(`${baseSlug}-${suffix}`)) suffix++;
            const nextSlug = `${baseSlug}-${suffix}`;
            const nextName = `${baseName} (${suffix})`;

            const createSeparate = await showConfirmDialog({
              title: 'Nama Produk Sudah Ada',
              message: `Proyek <strong>"${escapeHtml(existing.name || baseName)}"</strong> sudah tersimpan di Video Bingkai.`,
              subtext: `Klik "Buat Proyek Baru" untuk membuat proyek terpisah "${nextName}" tanpa menimpa proyek lama, atau "Perbarui Proyek Lama" untuk memperbarui data proyek yang sudah ada.`,
              confirmText: 'Buat Proyek Baru',
              cancelText: 'Perbarui Proyek Lama',
              isDanger: false,
            });

            if (createSeparate) {
              targetSlug = nextSlug;
              targetName = nextName;
              shouldUpdateExisting = false;
            } else {
              targetSlug = existing.id;
              targetName = baseName;
              shouldUpdateExisting = true;
            }
          }

          if (shouldUpdateExisting && existing) {
            const loaded = await fetch(`/api/frame-projects/${encodeURIComponent(targetSlug)}`).then(r => r.ok ? r.json() : null).catch(() => null);
            if (loaded) {
              const updated = {
                ...loaded,
                studioMode: 'frame',
                name: targetName || loaded.name,
                socialUrl: videoUrl || loaded.socialUrl || '',
                affiliateUrl: shopeeUrl || loaded.affiliateUrl || '',
                secondaryAffiliateUrl: tokopediaUrl || loaded.secondaryAffiliateUrl || '',
                productCategory: productCategory || loaded.productCategory || '',
                productImageUrl: thumbUrl || loaded.productImageUrl || '',
                productName2: productName2 || loaded.productName2 || '',
                productCategory2: productCategory2 || loaded.productCategory2 || '',
                productImageUrl2: productImageUrl2 || loaded.productImageUrl2 || '',
                variants: (loaded.variants && loaded.variants.v1) ? loaded.variants : {
                  v1: {
                    title: 'Variasi 1',
                    videoSrc: loaded.videoSource || '',
                    startSec: 0,
                    endSec: 12,
                    bgMode: 'preset',
                    bgPreset: 'satin_blush',
                    bgCustomSrc: '',
                    bgDimOpacity: 0,
                    hookText: '',
                    hookFont: 'serif_editorial',
                    hookColor: '',
                    hookSize: 58,
                    hookAnimation: 'soft_float',
                    frameWidthPct: 85,
                    frameAspect: '9_16',
                    frameRadius: 0,
                    frameBorder: 'none',
                    frameShadow: 'soft',
                    frameOffsetY: 24,
                    bottomWatermark: baseWm,
                    bottomWatermarkColor: '',
                    centerWatermark: baseWm,
                    centerWatermarkOpacity: 0.22,
                    audioMode: 'original',
                    videoVolume: 1,
                    bgmTrack: '',
                    tiktokCaption: '',
          shopeeCaption: '',
                  },
                },
              };
              await fetch(`/api/frame-projects/${encodeURIComponent(targetSlug)}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updated),
              });
            }
          } else {
            const newProj = {
              id: targetSlug,
              studioMode: 'frame',
              name: targetName,
              customOutputName: '',
              videoSource: '',
              socialUrl: videoUrl,
              affiliateUrl: shopeeUrl,
              secondaryAffiliateUrl: tokopediaUrl,
              productCategory,
              productImageUrl: thumbUrl,
              productName2,
              productCategory2,
              productImageUrl2,
              variants: {
                v1: {
                  title: 'Variasi 1',
                  videoSrc: '',
                  startSec: 0,
                  endSec: 12,
                  bgMode: 'preset',
                  bgPreset: 'satin_blush',
                  bgCustomSrc: '',
                  bgDimOpacity: 0,
                  hookText: '',
                  hookFont: 'serif_editorial',
                  hookColor: '',
                  hookSize: 58,
                  hookAnimation: 'soft_float',
                  frameWidthPct: 85,
                  frameAspect: '9_16',
                  frameRadius: 0,
                  frameBorder: 'none',
                  frameShadow: 'soft',
                  frameOffsetY: 24,
                  bottomWatermark: baseWm,
                  bottomWatermarkColor: '',
                  centerWatermark: baseWm,
                  centerWatermarkOpacity: 0.22,
                  audioMode: 'original',
                  videoVolume: 1,
                  bgmTrack: '',
                  tiktokCaption: '',
          shopeeCaption: '',
                },
              },
            };
            const prevV = state.currentFrameProject?.variants?.v1;
            applyDefaultStyleToVariant(newProj.variants.v1);
            inheritBgFromPreviousVariant(newProj.variants.v1, prevV);
            await fetch(`/api/frame-projects/${encodeURIComponent(targetSlug)}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(newProj),
            });
          }

          // Pastikan auto-save proyek sebelumnya tidak menimpa proyek draft baru
          if (frameAutoSaveTimer) {
            clearTimeout(frameAutoSaveTimer);
            frameAutoSaveTimer = null;
          }
          await loadFrameProjectsList({ targetId: targetSlug });

          const hasLocalVid = Boolean(
            state.currentFrameProject?.variants?.v1?.videoSrc ||
            state.currentFrameProject?.videoSource
          );
          if (shouldAutoDownload && videoUrl && !hasLocalVid) {
            showToast({
              type: 'success',
              title: 'Draft Masuk ke Video Bingkai',
              message: `${targetName} dimuat. Mengambil video otomatis...`,
            });
            setTimeout(() => {
              $('btnDownloadSocialUrl')?.click();
            }, 120);
          } else {
            showToast({
              type: 'success',
              title: 'Draft Masuk ke Video Bingkai',
              message: `${targetName} siap diedit & di-render.`,
            });
          }
        }

        window.history.replaceState({}, '', window.location.pathname + window.location.hash);
      }
    } catch (err) {
      console.warn('[IMPORT DRAFT]', err);
    }
  }

  init();
})();