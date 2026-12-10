// ==UserScript==
// @name         Lumitu AI Solver
// @namespace    https://azota.vn/
// @version      2.2.0
// @description  Hỗ trợ giải đề AI, Auto điền và tự chuyển tab (hỗ trợ OnTap Tin Học, Azota, YourHomework, DeThiSo...)
// @match        https://trongphuc3007.github.io/OnTap_CuoiKi1_TinHoc*
// @match        https://azota.vn/*
// @match        https://*.azota.vn/*
// @match        http://azota.vn/*
// @match        http://*.azota.vn/*
// @match        https://yourhomework.net/*
// @match        https://*.yourhomework.net/*
// @match        https://dethiso.vn/*
// @match        https://*.dethiso.vn/*
// @match        https://baihocso.com.vn/*
// @match        https://*.baihocso.com.vn/*
// @match        https://baihocso.vn/*
// @match        https://*.baihocso.vn/*
// @match        https://baihocso.edu.vn/*
// @match        https://*.baihocso.edu.vn/*
// @match        https://olm.vn/*
// @match        https://*.olm.vn/*
// @match        https://vietjack.com/*
// @match        https://*.vietjack.com/*
// @match        https://vndoc.com/*
// @match        https://*.vndoc.com/*
// @match        https://tracnghiem.net/*
// @match        https://*.tracnghiem.net/*
// @match        https://hocmai.vn/*
// @match        https://*.hocmai.vn/*
// @match        https://tuyensinh247.com/*
// @match        https://*.tuyensinh247.com/*
// @match        https://shub.edu.vn/*
// @match        https://*.shub.edu.vn/*
// @match        https://docs.google.com/forms/*
// @match        https://quizizz.com/*
// @match        https://*.quizizz.com/*
// @match        https://wayground.com/*
// @match        https://*.wayground.com/*
// @grant        GM_xmlhttpRequest
// @connect      kiraai.vn
// @connect      api.openai.com
// @connect      generativelanguage.googleapis.com
// @connect      *
// @run-at       document-idle
// ==/UserScript==

(() => {
  "use strict";

  if (typeof window.__azotaAiCleanup === "function") {
    try {
      window.__azotaAiCleanup();
    } catch (_err) {
    }
  }

  const OVERLAY_ID = "azota-ai-overlay";
  const STYLE_ID = "azota-ai-styles";
  const HIGHLIGHT_CLASS = "azota-ai-highlighted-option";
  const DOT_CLASS = "azota-ai-correct-dot";
  const DOT_HOST_CLASS = "azota-ai-dot-host";
  const CONFIG_STORAGE_KEY = "azota_ai_solver_config_v1";
  const CACHE_STORAGE_KEY = "azota_ai_solver_cache_v1";
  const MAX_CACHED_ANSWERS = 300;
  const LETTERS = ["A", "B", "C", "D", "E", "F"];
  const SUB_LETTERS = ["a", "b", "c", "d", "e", "f"];
  const MAX_IMAGES_PER_QUESTION = 8;

  const DEFAULT_CONFIG = {
    provider: "kiraai",
    apiBaseUrl: "https://kiraai.vn/api/v1",
    apiKey: "",
    model: "deepseek-v4.1-flash-1017-free",
    autoMode: true,
    autoFill: false
  };

  const MODELS_BY_PROVIDER = {
    kiraai: [
      "deepseek-v4.1-flash-1017-free",
      "kira-3.5-flash",
      "kira-3.5-pro"
    ],
    gemini: [
      "gemini-2.5-flash",
      "gemini-2.5-pro",
      "gemini-2.0-flash"
    ],
    openai: [
      "gpt-4o-mini",
      "gpt-4o",
      "gpt-4.1-mini"
    ]
  };

  const CSS_TEXT = `
#${OVERLAY_ID} {
  position: fixed;
  top: 20px;
  right: 20px;
  width: 365px;
  max-height: 82vh;
  z-index: 2147483647;
  display: flex;
  flex-direction: column;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  font-size: 13px;
  line-height: 1.45;
  color: #e2e8f0;
  background: rgba(15, 23, 42, 0.86);
  backdrop-filter: blur(18px) saturate(180%);
  -webkit-backdrop-filter: blur(18px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 16px;
  box-shadow: 0 20px 45px rgba(2, 6, 23, 0.55);
  overflow: hidden;
  user-select: none;
}

#${OVERLAY_ID}.is-collapsed {
  width: 285px;
}

#${OVERLAY_ID}.is-collapsed .azt-ai-body {
  display: none;
}

#${OVERLAY_ID} * {
  box-sizing: border-box;
}

#${OVERLAY_ID} .azt-ai-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 11px 14px;
  background: rgba(255, 255, 255, 0.05);
  border-bottom: 1px solid rgba(255, 255, 255, 0.09);
  cursor: move;
}

#${OVERLAY_ID} .azt-ai-brand {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex-wrap: wrap;
}

#${OVERLAY_ID} .azt-ai-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #38bdf8;
  box-shadow: 0 0 10px #38bdf8;
  flex-shrink: 0;
}

#${OVERLAY_ID} .azt-ai-title {
  font-weight: 700;
  font-size: 13.5px;
  color: #f8fafc;
}

#${OVERLAY_ID} .azt-ai-site-pill {
  font-size: 10px;
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.16);
  color: #7dd3fc;
  border: 1px solid rgba(56, 189, 248, 0.3);
  max-width: 110px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

#${OVERLAY_ID} .azt-ai-count {
  font-size: 11px;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.18);
  color: #cbd5e1;
}

#${OVERLAY_ID} .azt-ai-auto-pill {
  font-size: 10.5px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(100, 116, 139, 0.25);
  color: #94a3b8;
  border: 1px solid transparent;
  cursor: pointer;
}

#${OVERLAY_ID} .azt-ai-auto-pill.is-on {
  background: rgba(16, 185, 129, 0.2);
  color: #34d399;
  border: 1px solid rgba(16, 185, 129, 0.35);
}

#${OVERLAY_ID} .azt-ai-header-controls {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
}

#${OVERLAY_ID} .azt-ai-icon-btn {
  width: 24px;
  height: 24px;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.06);
  color: #e2e8f0;
  font-size: 13px;
  font-weight: 700;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
}

#${OVERLAY_ID} .azt-ai-icon-btn:hover,
#${OVERLAY_ID} .azt-ai-icon-btn.is-active {
  background: rgba(56, 189, 248, 0.22);
  border-color: rgba(56, 189, 248, 0.45);
}

#${OVERLAY_ID} .azt-ai-body {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  max-height: calc(82vh - 46px);
}

#${OVERLAY_ID} .azt-ai-settings {
  padding: 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.09);
  background: rgba(15, 23, 42, 0.65);
  display: flex;
  flex-direction: column;
  gap: 9px;
}

#${OVERLAY_ID} .azt-ai-settings.is-hidden {
  display: none;
}

#${OVERLAY_ID} .azt-ai-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

#${OVERLAY_ID} .azt-ai-field.is-hidden {
  display: none;
}

#${OVERLAY_ID} .azt-ai-field label {
  font-size: 11px;
  font-weight: 600;
  color: #94a3b8;
  margin: 0;
}

#${OVERLAY_ID} .azt-ai-input,
#${OVERLAY_ID} .azt-ai-select {
  width: 100%;
  padding: 7px 9px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(15, 23, 42, 0.9);
  color: #f8fafc;
  font-size: 12px;
  outline: none;
}

#${OVERLAY_ID} .azt-ai-input:focus,
#${OVERLAY_ID} .azt-ai-select:focus {
  border-color: #38bdf8;
}

#${OVERLAY_ID} .azt-ai-key-row {
  display: flex;
  gap: 6px;
}

#${OVERLAY_ID} .azt-ai-key-row .azt-ai-input {
  flex: 1;
}

#${OVERLAY_ID} .azt-ai-settings-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

#${OVERLAY_ID} .azt-ai-settings-msg {
  font-size: 11px;
  color: #34d399;
}

#${OVERLAY_ID} .azt-ai-toolbar {
  display: flex;
  gap: 8px;
  padding: 10px 12px 8px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}

#${OVERLAY_ID} .azt-ai-toolbar .azt-ai-btn {
  flex: 1;
}

#${OVERLAY_ID} .azt-ai-autofill-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 12px 9px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

#${OVERLAY_ID} .azt-ai-btn-autofill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 5px 10px;
  border-radius: 8px;
  font-size: 11.5px;
  font-weight: 700;
  background: rgba(100, 116, 139, 0.24);
  color: #cbd5e1;
  border: 1px solid rgba(148, 163, 184, 0.25);
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.15s ease;
}

#${OVERLAY_ID} .azt-ai-btn-autofill.is-on {
  background: rgba(16, 185, 129, 0.24);
  color: #34d399;
  border-color: rgba(16, 185, 129, 0.5);
  box-shadow: 0 0 12px rgba(16, 185, 129, 0.18);
}

#${OVERLAY_ID} .azt-ai-autofill-hint {
  font-size: 10.5px;
  color: #94a3b8;
  text-align: right;
  line-height: 1.25;
}

#${OVERLAY_ID} .azt-ai-list {
  overflow-y: auto;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

#${OVERLAY_ID} .azt-ai-list::-webkit-scrollbar {
  width: 6px;
}

#${OVERLAY_ID} .azt-ai-list::-webkit-scrollbar-thumb {
  background: rgba(148, 163, 184, 0.3);
  border-radius: 999px;
}

#${OVERLAY_ID} .azt-ai-empty {
  text-align: center;
  color: #94a3b8;
  font-size: 12px;
  padding: 18px 10px;
}

#${OVERLAY_ID} .azt-ai-card {
  background: rgba(30, 41, 59, 0.65);
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 12px;
  padding: 10px 11px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

#${OVERLAY_ID} .azt-ai-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

#${OVERLAY_ID} .azt-ai-qmeta {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}

#${OVERLAY_ID} .azt-ai-qnum {
  font-weight: 700;
  font-size: 12.5px;
  color: #f8fafc;
}

#${OVERLAY_ID} .azt-ai-qtag {
  font-size: 10px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.16);
  color: #94a3b8;
}

#${OVERLAY_ID} .azt-ai-img-tag {
  font-size: 10px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(168, 85, 247, 0.18);
  color: #d8b4fe;
  border: 1px solid rgba(168, 85, 247, 0.3);
}

#${OVERLAY_ID} .azt-ai-status {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.16);
  color: #cbd5e1;
  max-width: 175px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

#${OVERLAY_ID} .azt-ai-status.is-loading {
  background: rgba(250, 204, 21, 0.16);
  color: #fde047;
}

#${OVERLAY_ID} .azt-ai-status.is-done {
  background: rgba(16, 185, 129, 0.22);
  color: #34d399;
  border: 1px solid rgba(16, 185, 129, 0.4);
  cursor: pointer;
}

#${OVERLAY_ID} .azt-ai-status.is-answered {
  background: rgba(56, 189, 248, 0.2);
  color: #7dd3fc;
  border: 1px solid rgba(56, 189, 248, 0.38);
}

#${OVERLAY_ID} .azt-ai-status.is-error {
  background: rgba(248, 113, 113, 0.2);
  color: #fca5a5;
}

#${OVERLAY_ID} .azt-ai-snippet {
  font-size: 12px;
  color: #cbd5e1;
  word-break: break-word;
}

#${OVERLAY_ID} .azt-ai-essay-answer {
  font-size: 12px;
  color: #dcfce7;
  background: rgba(6, 78, 59, 0.4);
  border-left: 2px solid #34d399;
  padding: 6px 8px;
  border-radius: 6px;
  white-space: pre-wrap;
  max-height: 150px;
  overflow-y: auto;
  user-select: text;
}

#${OVERLAY_ID} .azt-ai-explanation {
  font-size: 11.5px;
  color: #93c5fd;
  background: rgba(15, 23, 42, 0.55);
  border-left: 2px solid #38bdf8;
  padding: 6px 8px;
  border-radius: 6px;
  white-space: pre-wrap;
  user-select: text;
}

#${OVERLAY_ID} .azt-ai-error-text {
  font-size: 11.5px;
  color: #fca5a5;
  user-select: text;
}

#${OVERLAY_ID} .azt-ai-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 2px;
}

#${OVERLAY_ID} .azt-ai-btn {
  padding: 5px 9px;
  border-radius: 8px;
  font-size: 11.5px;
  font-weight: 600;
  border: none;
  cursor: pointer;
  transition: transform 0.1s ease, opacity 0.15s ease;
}

#${OVERLAY_ID} .azt-ai-btn:hover {
  opacity: 0.9;
}

#${OVERLAY_ID} .azt-ai-btn:active {
  transform: scale(0.97);
}

#${OVERLAY_ID} .azt-ai-btn-primary {
  background: linear-gradient(135deg, #0ea5e9, #2563eb);
  color: #ffffff;
}

#${OVERLAY_ID} .azt-ai-btn-secondary {
  background: rgba(255, 255, 255, 0.1);
  color: #f1f5f9;
  border: 1px solid rgba(255, 255, 255, 0.14);
}

#${OVERLAY_ID} .azt-ai-btn-ghost {
  background: transparent;
  color: #94a3b8;
  border: 1px solid rgba(148, 163, 184, 0.22);
}

.${HIGHLIGHT_CLASS} {
  outline: 2px solid #38bdf8 !important;
  box-shadow: 0 0 0 4px rgba(56, 189, 248, 0.22) !important;
  border-radius: 8px !important;
  transition: box-shadow 0.2s ease, outline 0.2s ease !important;
}

.${DOT_HOST_CLASS} {
  position: relative !important;
}

.${DOT_CLASS} {
  position: absolute;
  top: -2px;
  right: -2px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #38bdf8;
  box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.28);
  pointer-events: none;
  z-index: 2147483640;
}

.${DOT_CLASS}.is-row-dot {
  top: 50%;
  right: auto;
  left: -10px;
  transform: translateY(-50%);
}
`;

  function detectSiteProfile() {
    const host = (window.location?.hostname || "").toLowerCase();
    const path = (window.location?.pathname || "").toLowerCase();
    if (host.includes("trongphuc3007.github.io") || path.includes("/ontap_cuoiki1_tinhoc")) {
      return { id: "ontap_tinhoc", label: "Ôn Tập Tin" };
    }
    if (host.includes("azota.vn")) return { id: "azota", label: "Azota" };
    if (host.includes("yourhomework.net")) return { id: "yourhomework", label: "YourHomework" };
    if (host.includes("dethiso.vn")) return { id: "dethiso", label: "DeThiSo" };
    if (host.includes("baihocso.com.vn") || host.includes("baihocso.vn") || host.includes("baihocso.edu.vn")) {
      return { id: "baihocso", label: "Bài Học Số" };
    }
    if (host.includes("docs.google.com")) return { id: "google_forms", label: "Google Forms" };
    if (host.includes("olm.vn")) return { id: "olm", label: "OLM" };
    if (host.includes("vietjack.com")) return { id: "vietjack", label: "VietJack" };
    if (host.includes("vndoc.com")) return { id: "vndoc", label: "VnDoc" };
    if (host.includes("tracnghiem.net")) return { id: "tracnghiem", label: "TracNghiem" };
    if (host.includes("hocmai.vn")) return { id: "hocmai", label: "Hocmai" };
    if (host.includes("tuyensinh247.com")) return { id: "tuyensinh247", label: "TS247" };
    if (host.includes("shub.edu.vn")) return { id: "shub", label: "SHub" };
    if (host.includes("quizizz.com") || host.includes("wayground.com")) return { id: "quizizz", label: "Quizizz" };
    return { id: "generic", label: host.replace(/^www\./, "") || "Web Quiz" };
  }

  function loadConfig() {
    try {
      const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
      if (!raw) {
        return { ...DEFAULT_CONFIG };
      }
      const parsed = JSON.parse(raw);
      return {
        provider: MODELS_BY_PROVIDER[parsed?.provider] ? parsed.provider : DEFAULT_CONFIG.provider,
        apiBaseUrl: String(parsed?.apiBaseUrl || "").trim() || DEFAULT_CONFIG.apiBaseUrl,
        apiKey: String(parsed?.apiKey ?? DEFAULT_CONFIG.apiKey).trim(),
        model: String(parsed?.model || "").trim() || DEFAULT_CONFIG.model,
        autoMode: typeof parsed?.autoMode === "boolean" ? parsed.autoMode : DEFAULT_CONFIG.autoMode,
        autoFill: typeof parsed?.autoFill === "boolean" ? parsed.autoFill : DEFAULT_CONFIG.autoFill
      };
    } catch (_err) {
      return { ...DEFAULT_CONFIG };
    }
  }

  function saveConfigToStorage(cfg) {
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(cfg));
    } catch (_err) {
    }
  }

  function loadPersistedCache() {
    const map = new Map();
    try {
      const raw = window.localStorage?.getItem(CACHE_STORAGE_KEY);
      if (!raw) {
        return map;
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return map;
      }
      for (const entry of parsed) {
        if (entry && typeof entry.k === "string" && entry.data && typeof entry.data === "object") {
          map.set(entry.k, { data: entry.data, ts: Number(entry.ts) || Date.now() });
        }
      }
    } catch (_err) {
      // ignore storage read errors
    }
    return map;
  }

  function savePersistedCache() {
    try {
      const entries = [];
      for (const [k, v] of state.cache.entries()) {
        if (v && v.data && !v.error) {
          entries.push({ k, data: v.data, ts: v.ts || Date.now() });
        }
      }
      entries.sort((a, b) => b.ts - a.ts);
      const trimmed = entries.slice(0, MAX_CACHED_ANSWERS);
      window.localStorage?.setItem(CACHE_STORAGE_KEY, JSON.stringify(trimmed));
    } catch (_err) {
      // ignore quota or storage restrictions
    }
  }

  function clearPersistedCache() {
    state.cache.clear();
    try {
      window.localStorage?.removeItem(CACHE_STORAGE_KEY);
    } catch (_err) {
      // ignore
    }
  }

  function getCachedEntry(q) {
    if (!q) {
      return null;
    }
    const direct = state.cache.get(q.id);
    if (direct) {
      return direct;
    }
    if (q.contentKey) {
      const byContent = state.cache.get(q.contentKey);
      if (byContent) {
        state.cache.set(q.id, byContent);
        return byContent;
      }
    }
    return null;
  }

  function setCachedEntry(q, entry) {
    if (!q) {
      return;
    }
    const stamped = { ...entry, ts: Date.now() };
    state.cache.set(q.id, stamped);
    if (q.contentKey && entry?.data) {
      state.cache.set(q.contentKey, stamped);
    }
    if (entry?.data) {
      savePersistedCache();
    }
  }

  function deleteCachedEntry(q) {
    if (!q) {
      return;
    }
    state.cache.delete(q.id);
    if (q.contentKey) {
      state.cache.delete(q.contentKey);
    }
    savePersistedCache();
  }

  const state = {
    site: detectSiteProfile(),
    config: loadConfig(),
    questions: [],
    lastQuestionSignature: "",
    elementRefs: new Map(),
    cache: loadPersistedCache(),
    domAnswered: new Map(),
    lastAnsweredSignature: "",
    solvingIds: new Set(),
    autoFilledIds: new Set(),
    lastAutoTabbedFromId: "",
    autoTabTimer: null,
    continuousAutoSolve: false,
    autoTabHopCount: 0,
    lastOntapQuizFillAt: 0,
    collapsed: false,
    settingsOpen: false,
    scanTimer: null,
    isInternalMutation: false,
    activeConcurrency: 0,
    pendingQueue: [],
    disposed: false,
    observer: null,
    removeDragListeners: null,
    removeNavListeners: null,
    lastScanDebug: ""
  };

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function hashString(str) {
    let h = 5381;
    for (let i = 0; i < str.length; i += 1) {
      h = ((h << 5) + h) ^ str.charCodeAt(i);
    }
    return (h >>> 0).toString(36);
  }

  function cleanText(text) {
    return String(text || "")
      .replace(/\u00a0/g, " ")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .replace(/[ \t]{2,}/g, " ")
      .trim();
  }

  function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    const chunkSize = 8192;
    let binary = "";
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const chunk = bytes.subarray(i, i + chunkSize);
      binary += String.fromCharCode.apply(null, chunk);
    }
    return btoa(binary);
  }

  function parseDataUrl(dataUrl) {
    const match = /^data:([^;,]+);base64,(.+)$/i.exec(dataUrl);
    if (!match) {
      return null;
    }
    return {
      mimeType: match[1],
      base64: match[2]
    };
  }

  function inferMimeType(url, headerType) {
    if (headerType && headerType.startsWith("image/")) {
      const clean = headerType.split(";")[0].trim().toLowerCase();
      if (clean !== "image/svg+xml") {
        return clean;
      }
    }
    const lower = url.toLowerCase();
    if (lower.includes(".png")) return "image/png";
    if (lower.includes(".webp")) return "image/webp";
    if (lower.includes(".gif")) return "image/gif";
    return "image/jpeg";
  }

  async function fetchWithTimeout(url, options = {}, timeoutMs = 120000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } catch (err) {
      if (err?.name === "AbortError") {
        throw new Error("Quá thời gian chờ phản hồi từ API.");
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  function gmRequest(url, options = {}, responseType = "text", timeoutMs = 120000) {
    return new Promise((resolve, reject) => {
      if (typeof GM_xmlhttpRequest !== "function") {
        reject(new Error("GM_xmlhttpRequest không khả dụng."));
        return;
      }
      GM_xmlhttpRequest({
        method: options.method || "GET",
        url,
        headers: options.headers || {},
        data: options.body,
        responseType,
        timeout: timeoutMs,
        onload: (res) => {
          resolve({
            ok: res.status >= 200 && res.status < 300,
            status: res.status,
            headersText: res.responseHeaders || "",
            response: res.response,
            responseText: res.responseText || ""
          });
        },
        onerror: () => reject(new Error("Lỗi kết nối mạng.")),
        ontimeout: () => reject(new Error("Quá thời gian chờ phản hồi từ API."))
      });
    });
  }

  async function readSseChatResponse(res, idleMs = 45000, maxTotalMs = 150000) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    const contentParts = [];
    const reasoningParts = [];
    let buffer = "";
    const startedAt = Date.now();

    const processLines = (chunkText) => {
      buffer += chunkText;
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || "";
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith("data:")) continue;
        const dataStr = line.slice(5).trim();
        if (!dataStr || dataStr === "[DONE]") continue;
        try {
          const obj = JSON.parse(dataStr);
          const delta = obj?.choices?.[0]?.delta;
          if (delta?.content) contentParts.push(delta.content);
          if (delta?.reasoning_content) reasoningParts.push(delta.reasoning_content);
          const msg = obj?.choices?.[0]?.message;
          if (msg?.content) contentParts.push(msg.content);
        } catch (_err) {
        }
      }
    };

    try {
      while (true) {
        if (Date.now() - startedAt > maxTotalMs) {
          throw new Error("Quá thời gian chờ hoàn tất phản hồi từ API.");
        }
        let idleTimer = null;
        const readPromise = reader.read();
        const timeoutPromise = new Promise((_, reject) => {
          idleTimer = setTimeout(() => reject(new Error("Mất kết nối luồng phản hồi API.")), idleMs);
        });
        const { done, value } = await Promise.race([readPromise, timeoutPromise]).finally(() => {
          if (idleTimer) clearTimeout(idleTimer);
        });
        if (done) {
          processLines(decoder.decode());
          break;
        }
        processLines(decoder.decode(value, { stream: true }));
      }
    } finally {
      try {
        reader.cancel();
      } catch (_err) {
      }
    }

    return JSON.stringify({
      choices: [
        {
          message: {
            content: contentParts.join(""),
            reasoning_content: reasoningParts.join("")
          }
        }
      ]
    });
  }

  async function httpJsonPost(url, headers, bodyObj, timeoutMs = 120000, allowStream = false) {
    const useStream = Boolean(allowStream && typeof ReadableStream !== "undefined");
    const reqBodyObj = useStream ? { ...bodyObj, stream: true } : bodyObj;
    const body = JSON.stringify(reqBodyObj);
    try {
      const res = await fetchWithTimeout(url, { method: "POST", headers, body }, useStream ? 150000 : timeoutMs);
      const ctype = (res.headers?.get?.("content-type") || "").toLowerCase();
      if (res.ok && useStream && ctype.includes("text/event-stream") && res.body?.getReader) {
        const synthesizedJson = await readSseChatResponse(res, 45000, 150000);
        return { ok: true, status: res.status, text: synthesizedJson };
      }
      const text = await res.text();
      return { ok: res.ok, status: res.status, text };
    } catch (fetchErr) {
      if (typeof GM_xmlhttpRequest === "function") {
        const gmRes = await gmRequest(url, { method: "POST", headers, body: JSON.stringify(bodyObj) }, "text", timeoutMs);
        return { ok: gmRes.ok, status: gmRes.status, text: gmRes.responseText };
      }
      throw fetchErr;
    }
  }

  async function loadImageViaCorsCanvas(url) {
    return new Promise((resolve) => {
      if (typeof Image === "undefined") {
        resolve(null);
        return;
      }
      const img = new Image();
      img.crossOrigin = "anonymous";
      const timer = setTimeout(() => resolve(null), 10000);
      img.onload = () => {
        clearTimeout(timer);
        const dataUrl = drawableToDataUrl(img);
        resolve(dataUrl ? parseDataUrl(dataUrl) : null);
      };
      img.onerror = () => {
        clearTimeout(timer);
        resolve(null);
      };
      img.src = url;
    });
  }

  async function fetchBinaryAsBase64(url) {
    const sameOrigin = (() => {
      try {
        return new URL(url, window.location.href).origin === window.location.origin;
      } catch (_e) {
        return false;
      }
    })();

    try {
      const res = await fetchWithTimeout(
        url,
        { method: "GET", credentials: sameOrigin ? "include" : "omit" },
        15000
      );
      if (res.ok) {
        const contentType = res.headers.get("content-type") || "";
        if (contentType.includes("svg")) {
          const svgText = await res.text();
          const pngDataUrl = await svgTextToPngDataUrl(svgText);
          if (pngDataUrl) return parseDataUrl(pngDataUrl);
        } else {
          const buffer = await res.arrayBuffer();
          if (buffer.byteLength > 0 && buffer.byteLength <= 8 * 1024 * 1024) {
            return {
              mimeType: inferMimeType(url, contentType),
              base64: arrayBufferToBase64(buffer)
            };
          }
        }
      }
    } catch (_err) {
    }

    if (typeof GM_xmlhttpRequest === "function") {
      try {
        const gmRes = await gmRequest(url, { method: "GET" }, "arraybuffer", 15000);
        if (gmRes.ok && gmRes.response instanceof ArrayBuffer) {
          if (gmRes.response.byteLength > 0 && gmRes.response.byteLength <= 8 * 1024 * 1024) {
            const ctMatch = /content-type:\s*([^\r\n]+)/i.exec(gmRes.headersText);
            return {
              mimeType: inferMimeType(url, ctMatch ? ctMatch[1] : ""),
              base64: arrayBufferToBase64(gmRes.response)
            };
          }
        }
      } catch (_err) {
      }
    }

    return loadImageViaCorsCanvas(url);
  }

  async function resolveImages(imageEntries) {
    if (!Array.isArray(imageEntries) || imageEntries.length === 0) {
      return [];
    }
    const limited = imageEntries.slice(0, MAX_IMAGES_PER_QUESTION);
    const resolved = [];
    for (const entry of limited) {
      const src = typeof entry === "string" ? entry : entry?.src;
      const label = typeof entry === "string" ? "Hình ảnh đính kèm" : (entry?.label || "Hình ảnh đính kèm");
      if (!src || typeof src !== "string") {
        continue;
      }
      if (src.startsWith("data:image/")) {
        const parsed = parseDataUrl(src);
        if (parsed) {
          resolved.push({ ...parsed, label });
        }
        continue;
      }
      if (src.startsWith("https://") || src.startsWith("http://")) {
        const downloaded = await fetchBinaryAsBase64(src);
        if (downloaded) {
          resolved.push({ ...downloaded, label });
        } else {
          resolved.push({ url: src, label });
        }
      }
    }
    return resolved;
  }

  function buildPrompt(question, resolvedImages = []) {
    const qNum = String(question.questionNumber || "");
    const contextBlock = question.passageText
      ? `Ngữ cảnh / Đoạn văn liên quan:\n${question.passageText}\n\n`
      : "";
    const imageGuide =
      resolvedImages.length > 0
        ? `Hình ảnh đính kèm (${resolvedImages.map((img, i) => `Ảnh ${i + 1}: ${img.label}`).join("; ")}). Hãy đọc kỹ chữ, ký hiệu, mũi tên, số thứ tự [1], [2], [3], [4] trên hình trước khi trả lời.\n\n`
        : "";

    if (question.kind === "tf_group") {
      const stmtLines = Object.entries(question.options || {})
        .map(([k, txt]) => `${k}) ${txt}`)
        .join("\n");
      const sampleKeys = Object.keys(question.options || {}).reduce((acc, k) => {
        acc[k] = "D|S";
        return acc;
      }, {});
      return [
        "Bạn là trợ lý giải đề thi trắc nghiệm Đúng/Sai chính xác.",
        "Hãy phân tích câu dẫn, công thức toán học (nếu có), sơ đồ/hình ảnh đính kèm (nếu có) và đánh giá từng ý là Đúng (D) hay Sai (S).",
        "Chỉ trả về duy nhất một đối tượng JSON hợp lệ theo đúng cấu trúc sau, không thêm văn bản bên ngoài:",
        JSON.stringify({
          question_number: qNum,
          correct_answers: sampleKeys,
          short_explanation: "Giải thích ngắn gọn từng ý bằng tiếng Việt"
        }),
        "",
        `Câu số: ${qNum}`,
        imageGuide + contextBlock + `Nội dung câu hỏi:\n${question.promptText || "(Xem hình ảnh đính kèm)"}`,
        `Các ý cần xét:\n${stmtLines}`
      ].join("\n");
    }

    if (question.kind === "essay") {
      return [
        "Bạn là trợ lý giải bài tập tự luận và trả lời chi tiết chính xác.",
        "Hãy phân tích kỹ đề bài, dữ kiện, sơ đồ/hình ảnh đính kèm (nếu có) và viết câu trả lời tự luận rõ ràng, đầy đủ ý chính, trình bày mạch lạc bằng tiếng Việt (hoặc đúng ngôn ngữ của đề bài).",
        "Chỉ trả về duy nhất một đối tượng JSON hợp lệ theo đúng cấu trúc sau, không thêm văn bản bên ngoài:",
        `{"question_number": "${qNum}", "correct_answer": "Nội dung bài làm tự luận đầy đủ, rõ ràng", "short_explanation": "Tóm tắt ý chính / hướng làm bài"}`,
        "",
        `Câu số: ${qNum}`,
        imageGuide + contextBlock + `Nội dung câu hỏi:\n${question.promptText || "(Xem hình ảnh đính kèm)"}`
      ].join("\n");
    }

    if (question.kind === "short") {
      return [
        "Bạn là trợ lý giải bài tập điền khuyết / trả lời ngắn chính xác.",
        "Hãy phân tích câu hỏi, công thức toán học (nếu có) và sơ đồ/hình ảnh đính kèm (nếu có) để đưa ra đáp án ngắn gọn chính xác nhất (chỉ giá trị, con số, vị trí hoặc từ/cụm từ cần điền; nếu câu hỏi yêu cầu trình bày tự luận thì trả lời đầy đủ).",
        "Chỉ trả về duy nhất một đối tượng JSON hợp lệ theo đúng cấu trúc sau, không thêm văn bản bên ngoài:",
        `{"question_number": "${qNum}", "correct_answer": "đáp án ngắn gọn", "short_explanation": "Giải thích ngắn gọn bằng tiếng Việt"}`,
        "",
        `Câu số: ${qNum}`,
        imageGuide + contextBlock + `Nội dung câu hỏi:\n${question.promptText || "(Xem hình ảnh đính kèm)"}`
      ].join("\n");
    }

    const optionEntries = Object.entries(question.options || {});
    const allowedLetters = optionEntries.map(([letter]) => letter);
    const optionLines = (optionEntries.length > 0 ? optionEntries : ["A", "B", "C", "D"].map((l) => [l, ""]))
      .map(([letter, text]) => `${letter}. ${text || ""}`)
      .join("\n");

    return [
      "Bạn là trợ lý giải đề thi trắc nghiệm chính xác.",
      "Hãy phân tích câu hỏi, công thức toán học (nếu có) và sơ đồ/hình ảnh đính kèm (nếu có) để chọn đáp án đúng nhất.",
      "Chỉ trả về duy nhất một đối tượng JSON hợp lệ theo đúng cấu trúc sau, không thêm văn bản bên ngoài:",
      `{"question_number": "${qNum}", "correct_option": "${allowedLetters.join("|") || "A|B|C|D"}", "short_explanation": "Giải thích ngắn gọn bằng tiếng Việt"}`,
      "",
      `Câu số: ${qNum}`,
      imageGuide + contextBlock + `Nội dung câu hỏi:\n${question.promptText || "(Xem hình ảnh đính kèm)"}`,
      `Các lựa chọn:\n${optionLines}`
    ].join("\n");
  }

  function extractOptionLetterFromValue(val, allowed = LETTERS) {
    const allowedSet = new Set(allowed.map((l) => l.toUpperCase()));
    const s = String(val || "").trim();
    const exact = s.match(/^([A-F])(?:[.):\s]|$)/i);
    if (exact && allowedSet.has(exact[1].toUpperCase())) {
      return exact[1].toUpperCase();
    }
    const word = s.match(/\b([A-F])\b/i);
    if (word && allowedSet.has(word[1].toUpperCase())) {
      return word[1].toUpperCase();
    }
    for (const ch of s.toUpperCase()) {
      if (allowedSet.has(ch)) {
        return ch;
      }
    }
    return null;
  }

  function normalizeTrueFalseToken(val) {
    const s = cleanText(val).toLowerCase();
    if (!s) return null;
    if (["d", "đ", "dung", "đúng", "t", "true", "1", "yes"].includes(s) || s.startsWith("đúng") || s.startsWith("true")) {
      return "D";
    }
    if (["s", "sai", "f", "false", "0", "no"].includes(s) || s.startsWith("sai") || s.startsWith("false")) {
      return "S";
    }
    return null;
  }

  function parseAiJson(rawText, question) {
    const fallbackQuestionNumber = question?.questionNumber || "";
    const kind = question?.kind || "mcq";
    const allowed = Object.keys(question?.options || {});
    const allowedLetters = allowed.length > 0 ? allowed : LETTERS;

    const cleaned = String(rawText || "")
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    let parsed = null;
    try {
      const match = cleaned.match(/\{[\s\S]*\}/);
      const jsonStr = match ? match[0] : cleaned;
      parsed = JSON.parse(jsonStr);
    } catch (_err) {
    }

    if (kind === "tf_group") {
      if (parsed && parsed.correct_answers && typeof parsed.correct_answers === "object") {
        const normalized = {};
        for (const [k, v] of Object.entries(parsed.correct_answers)) {
          const keyLower = k.trim().toLowerCase().charAt(0);
          const tok = normalizeTrueFalseToken(v);
          if (keyLower && tok) {
            normalized[keyLower] = tok;
          }
        }
        if (Object.keys(normalized).length > 0) {
          return {
            kind: "tf_group",
            question_number: parsed.question_number ?? fallbackQuestionNumber,
            correct_answers: normalized,
            short_explanation: String(parsed.short_explanation || "Không có giải thích.").trim()
          };
        }
      }
      const pairMatches = [...cleaned.matchAll(/\b([a-f])\s*[):.-]\s*(đúng|sai|true|false|[đdsf])\b/gi)];
      if (pairMatches.length > 0) {
        const normalized = {};
        for (const m of pairMatches) {
          const tok = normalizeTrueFalseToken(m[2]);
          if (tok) normalized[m[1].toLowerCase()] = tok;
        }
        if (Object.keys(normalized).length > 0) {
          return {
            kind: "tf_group",
            question_number: fallbackQuestionNumber,
            correct_answers: normalized,
            short_explanation: cleaned.slice(0, 220)
          };
        }
      }
      throw new Error("AI không trả về đáp án Đúng/Sai hợp lệ.");
    }

    if (kind === "short" || kind === "essay") {
      const ans = parsed?.correct_answer ?? parsed?.answer ?? parsed?.correct_option;
      if (ans !== undefined && String(ans).trim() !== "") {
        return {
          kind,
          question_number: parsed.question_number ?? fallbackQuestionNumber,
          correct_answer: String(ans).trim(),
          short_explanation: String(parsed.short_explanation || "Không có giải thích.").trim()
        };
      }
      if (cleaned) {
        return {
          kind,
          question_number: fallbackQuestionNumber,
          correct_answer: kind === "essay" ? cleaned : cleaned.split("\n")[0].slice(0, 120).trim(),
          short_explanation: cleaned.slice(0, 220)
        };
      }
      throw new Error("AI không trả về nội dung đáp án.");
    }

    if (parsed) {
      const letter = extractOptionLetterFromValue(parsed.correct_option, allowedLetters);
      if (letter) {
        return {
          kind: "mcq",
          question_number: parsed.question_number ?? fallbackQuestionNumber,
          correct_option: letter,
          short_explanation: String(parsed.short_explanation || "Không có giải thích.").trim()
        };
      }
    }

    const fallbackMatch =
      cleaned.match(/(?:correct_option|đáp án|chọn)\s*[:="*\s]*([A-F])\b/i) ||
      cleaned.match(/^([A-F])(?:[.):\s]|$)/i);
    if (fallbackMatch && allowedLetters.includes(fallbackMatch[1].toUpperCase())) {
      return {
        kind: "mcq",
        question_number: fallbackQuestionNumber,
        correct_option: fallbackMatch[1].toUpperCase(),
        short_explanation: cleaned.slice(0, 180)
      };
    }

    throw new Error("AI không trả về đáp án hợp lệ.");
  }

  function extractAssistantText(choice) {
    const msg = choice?.message;
    if (!msg) {
      return "";
    }
    if (typeof msg.content === "string") {
      return msg.content;
    }
    if (Array.isArray(msg.content)) {
      return msg.content
        .map((part) => (typeof part === "string" ? part : part?.text || ""))
        .join("\n")
        .trim();
    }
    return String(msg.reasoning_content || "");
  }

  async function callGemini(apiKey, model, promptText, images, question) {
    const parts = [{ text: promptText }];
    const unencodedUrls = [];
    for (const img of images) {
      if (img.base64 && img.mimeType) {
        parts.push({ text: `[${img.label || "Hình ảnh đính kèm"}]:` });
        parts.push({
          inline_data: {
            mime_type: img.mimeType,
            data: img.base64
          }
        });
      } else if (img.url) {
        unencodedUrls.push(`${img.label || "Ảnh"}: ${img.url}`);
      }
    }
    if (unencodedUrls.length > 0) {
      parts[0].text += `\n\n(URL ảnh không tải được trực tiếp do CORS: ${unencodedUrls.join(", ")})`;
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await httpJsonPost(
      endpoint,
      { "Content-Type": "application/json" },
      {
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json"
        }
      }
    );

    if (!response.ok) {
      throw new Error(`Gemini API lỗi (${response.status}): ${response.text.slice(0, 200)}`);
    }

    const data = JSON.parse(response.text);
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    if (!text) {
      throw new Error("Gemini không trả về nội dung.");
    }
    return parseAiJson(text, question);
  }

  function buildOpenAIUserContent(promptText, images, includeImages) {
    if (!includeImages || images.length === 0) {
      return promptText;
    }
    const userContent = [{ type: "text", text: promptText }];
    for (const img of images) {
      if (img.base64 && img.mimeType) {
        userContent.push({ type: "text", text: `[${img.label || "Hình ảnh đính kèm"}]:` });
        userContent.push({
          type: "image_url",
          image_url: {
            url: `data:${img.mimeType};base64,${img.base64}`
          }
        });
      } else if (img.url) {
        userContent.push({ type: "text", text: `[${img.label || "Hình ảnh đính kèm"}]:` });
        userContent.push({
          type: "image_url",
          image_url: {
            url: img.url
          }
        });
      }
    }
    return userContent.length > 1 ? userContent : promptText;
  }

  async function sendChatCompletion(endpoint, apiKey, model, promptText, images, useJsonMode, includeImages) {
    const payload = {
      model,
      temperature: 0.1,
      messages: [
        {
          role: "system",
          content: "Bạn là chuyên gia giải đề thi. Luôn trả về duy nhất một JSON hợp lệ đúng theo định dạng người dùng yêu cầu."
        },
        {
          role: "user",
          content: buildOpenAIUserContent(promptText, images, includeImages)
        }
      ]
    };
    if (useJsonMode) {
      payload.response_format = { type: "json_object" };
    }

    return httpJsonPost(
      endpoint,
      {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      payload,
      120000,
      true
    );
  }

  async function callOpenAICompatible(baseUrl, apiKey, model, promptText, images, question, preferJsonMode) {
    const normalizedBase = (baseUrl || "https://api.openai.com/v1").replace(/\/+$/, "");
    const endpoint = `${normalizedBase}/chat/completions`;
    const hasImages = images.length > 0;
    const retryDelays = [1200, 2500, 4000];

    let useJsonMode = Boolean(preferJsonMode);
    let includeImages = hasImages;
    let response = null;

    for (let attempt = 0; attempt <= retryDelays.length; attempt += 1) {
      response = await sendChatCompletion(endpoint, apiKey, model, promptText, images, useJsonMode, includeImages);

      if (response.ok) {
        break;
      }

      if (response.status === 400 || response.status === 422) {
        if (useJsonMode) {
          useJsonMode = false;
          continue;
        }
        if (includeImages) {
          includeImages = false;
          continue;
        }
        break;
      }

      if ((response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504) && attempt < retryDelays.length) {
        await sleep(retryDelays[attempt]);
        continue;
      }

      break;
    }

    if (!response || !response.ok) {
      const status = response ? response.status : 0;
      const errBody = response ? response.text : "Không kết nối được máy chủ.";
      throw new Error(`API lỗi (${status}): ${String(errBody).slice(0, 200)}`);
    }

    const data = JSON.parse(response.text);
    const text = extractAssistantText(data?.choices?.[0]);
    if (!text) {
      throw new Error("API không trả về nội dung.");
    }
    return parseAiJson(text, question);
  }

  async function solveQuestionWithAi(question) {
    const cfg = state.config;
    const apiKey = (cfg.apiKey || "").trim();
    if (!apiKey) {
      throw new Error("Chưa cấu hình API Key trong phần Cài đặt.");
    }

    const provider = cfg.provider || DEFAULT_CONFIG.provider;
    const images = await resolveImages(question.images);
    const promptText = buildPrompt(question, images);

    if (provider === "gemini") {
      const model = (cfg.model || "").trim() || "gemini-2.5-flash";
      return callGemini(apiKey, model, promptText, images, question);
    }

    if (provider === "openai") {
      const model = (cfg.model || "").trim() || "gpt-4o-mini";
      return callOpenAICompatible("https://api.openai.com/v1", apiKey, model, promptText, images, question, true);
    }

    const baseUrl = (cfg.apiBaseUrl || "").trim() || DEFAULT_CONFIG.apiBaseUrl;
    const model = (cfg.model || "").trim() || DEFAULT_CONFIG.model;
    return callOpenAICompatible(baseUrl, apiKey, model, promptText, images, question, false);
  }

  function isExtensionNode(node) {
    if (!node || !(node instanceof Element)) {
      return false;
    }
    return Boolean(node.closest(`#${OVERLAY_ID}`) || node.classList.contains(DOT_CLASS) || node.id === STYLE_ID);
  }

  function isVisible(el) {
    if (!el || !(el instanceof Element)) {
      return false;
    }
    const win = el.ownerDocument?.defaultView || window;
    const style = win.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || parseFloat(style.opacity) === 0) {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function getSearchRoots() {
    const roots = [];
    const queue = [document];
    const visited = new Set();

    while (queue.length > 0) {
      const root = queue.shift();
      if (!root || visited.has(root)) {
        continue;
      }
      visited.add(root);
      roots.push(root);

      const iframes = root.querySelectorAll ? Array.from(root.querySelectorAll("iframe")) : [];
      for (const frame of iframes) {
        try {
          if (frame.contentDocument && !visited.has(frame.contentDocument)) {
            queue.push(frame.contentDocument);
          }
        } catch (_err) {
        }
      }

      const allEls = root.querySelectorAll ? Array.from(root.querySelectorAll("*")) : [];
      for (const el of allEls) {
        if (el.shadowRoot && !visited.has(el.shadowRoot)) {
          queue.push(el.shadowRoot);
        }
      }
    }

    return roots;
  }

  function extractRichText(node) {
    if (!node) {
      return "";
    }
    if (node.nodeType === Node.TEXT_NODE) {
      return node.nodeValue || "";
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return "";
    }

    const el = node;
    const tag = el.tagName.toLowerCase();
    if (tag === "script" || tag === "style" || tag === "noscript" || isExtensionNode(el)) {
      return "";
    }

    if (el.classList.contains("katex")) {
      const texNode = el.querySelector('annotation[encoding="application/x-tex"]');
      if (texNode && texNode.textContent) {
        return ` $${texNode.textContent.trim()}$ `;
      }
      const htmlPart = el.querySelector(".katex-html");
      return htmlPart ? ` ${cleanText(htmlPart.textContent)} ` : "";
    }

    if (el.classList.contains("katex-mathml")) {
      return "";
    }

    if (tag === "mjx-container" || el.classList.contains("MathJax")) {
      const texScript = el.querySelector('script[type*="math/tex"]');
      if (texScript && texScript.textContent) {
        return ` $${texScript.textContent.trim()}$ `;
      }
      const aria = el.getAttribute("aria-label");
      if (aria) {
        return ` $${aria.trim()}$ `;
      }
    }

    if (tag === "math-field") {
      const readOnly =
        el.readOnly === true ||
        el.disabled === true ||
        el.hasAttribute?.("read-only") ||
        el.hasAttribute?.("readonly") ||
        el.hasAttribute?.("disabled") ||
        el.getAttribute?.("contenteditable") === "false";
      if (!readOnly) {
        return " [___] ";
      }
      const val = cleanText(el.value || el.textContent || "");
      return val ? ` $${val}$ ` : "";
    }

    if (tag === "img") {
      const alt = el.getAttribute("alt");
      if (alt && (alt.includes("\\") || el.className.toLowerCase().includes("latex"))) {
        return ` $${alt.trim()}$ `;
      }
      return "";
    }

    if (tag === "br") {
      return "\n";
    }

    if (el.style?.display === "none" || el.hasAttribute?.("hidden")) {
      return "";
    }

    let result = "";
    for (const child of el.childNodes) {
      result += extractRichText(child);
    }

    if (tag === "pre") {
      const codeTxt = result.trim();
      return codeTxt ? `\n\`\`\`\n${codeTxt}\n\`\`\`\n` : "";
    }

    if (tag === "p" || tag === "div" || tag === "li" || tag === "tr") {
      return `${result}\n`;
    }
    return result;
  }

  function drawableToDataUrl(drawable) {
    try {
      const rawW = drawable.naturalWidth || drawable.width || 0;
      const rawH = drawable.naturalHeight || drawable.height || 0;
      if (!rawW || !rawH) {
        return null;
      }
      const maxDim = 1200;
      const scale = Math.min(1, maxDim / Math.max(rawW, rawH));
      const w = Math.max(1, Math.round(rawW * scale));
      const h = Math.max(1, Math.round(rawH * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        return null;
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(drawable, 0, 0, w, h);
      return canvas.toDataURL("image/jpeg", 0.85);
    } catch (_err) {
      return null;
    }
  }

  async function svgTextToPngDataUrl(svgText) {
    return new Promise((resolve) => {
      if (typeof Image === "undefined" || typeof Blob === "undefined" || typeof URL === "undefined") {
        resolve(null);
        return;
      }
      try {
        const blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
          const out = drawableToDataUrl(img);
          URL.revokeObjectURL(url);
          resolve(out);
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          resolve(null);
        };
        img.src = url;
      } catch (_err) {
        resolve(null);
      }
    });
  }

  function resolveSingleImageSrc(img, baseURI) {
    const rawSrc =
      img.currentSrc ||
      img.getAttribute("src") ||
      img.getAttribute("data-src") ||
      img.getAttribute("data-original") ||
      "";
    if (!rawSrc) {
      return null;
    }
    if (rawSrc.startsWith("blob:")) {
      return drawableToDataUrl(img);
    }
    if (rawSrc.startsWith("data:image/")) {
      return rawSrc;
    }
    // If image is already loaded and same-origin, try converting via canvas right away
    try {
      const absUrl = new URL(rawSrc, baseURI).href;
      if (img.complete && (img.naturalWidth || 0) > 0) {
        const sameOrigin = new URL(absUrl).origin === window.location.origin;
        if (sameOrigin) {
          const inlineUrl = drawableToDataUrl(img);
          if (inlineUrl) return inlineUrl;
        }
      }
      return absUrl;
    } catch (_err) {
      if (rawSrc.startsWith("/")) {
        return window.location.origin + rawSrc;
      }
      return rawSrc;
    }
  }

  function extractImagesFromElement(rootEl, labelPrefix, seenSet) {
    if (!rootEl) return [];
    const results = [];
    const baseURI = rootEl.ownerDocument?.baseURI || window.location.href;

    const imgs = Array.from(rootEl.querySelectorAll("img"));
    for (const img of imgs) {
      if (isExtensionNode(img)) continue;
      const w = img.naturalWidth || img.width || 0;
      const h = img.naturalHeight || img.height || 0;
      if (w > 0 && w < 18 && h > 0 && h < 18) continue;
      const resolved = resolveSingleImageSrc(img, baseURI);
      if (resolved && !seenSet.has(resolved)) {
        seenSet.add(resolved);
        results.push({ src: resolved, label: labelPrefix });
      }
    }

    // Also capture rendered <canvas> diagrams if present
    const canvases = Array.from(rootEl.querySelectorAll("canvas"));
    for (const c of canvases) {
      if (isExtensionNode(c)) continue;
      if ((c.width || 0) < 40 || (c.height || 0) < 40) continue;
      try {
        const dataUrl = c.toDataURL("image/png");
        if (dataUrl && !seenSet.has(dataUrl)) {
          seenSet.add(dataUrl);
          results.push({ src: dataUrl, label: labelPrefix });
        }
      } catch (_err) {
      }
    }

    return results;
  }

  function getOptionText(el, letter) {
    if (el.classList?.contains("option-btn") && el.querySelector(".option-key")) {
      const clone = el.cloneNode(true);
      clone.querySelectorAll(".option-key").forEach((k) => k.remove());
      const cleaned = cleanText(extractRichText(clone));
      if (cleaned) return cleaned;
    }
    const contentBox = el.querySelector(".answer-content, .tv-o-nd, .option-text, .choice-text");
    let raw = contentBox
      ? cleanText(extractRichText(contentBox))
      : cleanText(extractRichText(el));
    if (!raw) {
      raw = cleanText(el.getAttribute("aria-label") || el.getAttribute("data-value") || "");
    }
    if (letter) {
      raw = raw.replace(new RegExp(`^${letter}\\s*[.):]?\\s*`, "i"), "").trim();
    }
    return raw;
  }

  function detectOptionLetter(el, indexFallback) {
    const badges = el.querySelectorAll(
      '.tv-o-chu, button.btn, [class*="answer-label"], [class*="option-label"], [class*="choice-label"], [class*="label"], .badge, .rounded-full, strong, b, button, span, div'
    );
    for (const badge of badges) {
      const badgeTxt = cleanText(badge.textContent).toUpperCase();
      if (badgeTxt.length <= 3) {
        const m = badgeTxt.match(/^([A-F])(?:[.):\s]|$)/);
        if (m) {
          return { letter: m[1], badgeEl: badge };
        }
      }
    }

    const text = cleanText(el.textContent).toUpperCase();
    const textMatch = text.match(/^([A-F])(?:\s*[.):]\s*|\s*\n|\s+)/);
    if (textMatch) {
      return { letter: textMatch[1], badgeEl: null };
    }

    const input = el.querySelector('input[type="radio"], input[type="checkbox"]');
    if (input) {
      const val = String(input.value || "").toUpperCase().trim();
      if (LETTERS.includes(val) && !text) {
        return { letter: val, badgeEl: null };
      }
    }
    return { letter: LETTERS[indexFallback] || null, badgeEl: null };
  }

  function findBadgeBasedOptions(questionEl) {
    const doc = questionEl.ownerDocument || document;
    const walker = doc.createTreeWalker(questionEl, NodeFilter.SHOW_TEXT);
    const candidates = [];

    let textNode = walker.nextNode();
    while (textNode) {
      const raw = cleanText(textNode.nodeValue).toUpperCase();
      if (/^[A-F](?:[.):])?$/.test(raw)) {
        const el = textNode.parentElement;
        if (el && !isExtensionNode(el) && isVisible(el)) {
          const rect = el.getBoundingClientRect();
          if (rect.width <= 100 && rect.height <= 100) {
            candidates.push({
              letter: raw.charAt(0),
              badge: el
            });
          }
        }
      }
      textNode = walker.nextNode();
    }

    const groups = [];
    let currentGroup = new Map();
    for (const item of candidates) {
      if (item.letter === "A" && currentGroup.has("A")) {
        if (currentGroup.has("B")) {
          groups.push(currentGroup);
        }
        currentGroup = new Map();
      }
      if (!currentGroup.has(item.letter)) {
        currentGroup.set(item.letter, item.badge);
      }
    }
    if (currentGroup.has("A") && currentGroup.has("B")) {
      groups.push(currentGroup);
    }

    const bestGroup = groups.length > 0 ? groups[groups.length - 1] : null;
    if (!bestGroup) {
      return [];
    }

    const picked = LETTERS.filter((l) => bestGroup.has(l)).map((l) => ({
      letter: l,
      badge: bestGroup.get(l)
    }));
    const otherBadges = (selfBadge) => picked.filter((p) => p.badge !== selfBadge).map((p) => p.badge);

    const rows = [];
    for (const item of picked) {
      const others = otherBadges(item.badge);
      let row = item.badge;
      let bestRow = item.badge;
      for (let step = 0; step < 5 && row && row !== questionEl; step += 1) {
        const parent = row.parentElement;
        if (!parent || parent === questionEl) {
          break;
        }
        if (others.some((ob) => parent.contains(ob))) {
          break;
        }
        bestRow = parent;
        if (cleanText(parent.textContent).length > cleanText(item.badge.textContent).length) {
          break;
        }
        row = parent;
      }
      if (bestRow && !others.some((ob) => bestRow.contains(ob))) {
        rows.push({ letter: item.letter, el: bestRow, badgeEl: item.badge });
      }
    }

    return rows.length >= 2 ? rows : [];
  }

  function findButtonGroupOptions(questionEl) {
    const containers = Array.from(questionEl.querySelectorAll("div.space-y-3, div.space-y-2, div.grid, .options, .options-list, .choices"));
    for (const box of containers) {
      if (isExtensionNode(box) || !isVisible(box)) {
        continue;
      }
      const buttons = Array.from(box.children).filter(
        (el) => el.tagName.toLowerCase() === "button" && !isExtensionNode(el) && isVisible(el)
      );
      if (buttons.length >= 2 && buttons.length <= 6) {
        const hasBadges = buttons.every((btn) => {
          const firstSpan = btn.querySelector("span");
          const txt = cleanText(firstSpan ? firstSpan.textContent : btn.textContent).toUpperCase();
          return /^[A-F](?:[.):\s]|$)/.test(txt) || /^(ĐÚNG|SAI|TRUE|FALSE)$/i.test(txt);
        });
        if (hasBadges || box.classList.contains("space-y-3")) {
          return buttons;
        }
      }
    }
    return [];
  }

  function findOptionElements(questionEl) {
    const selectorCandidates = [
      // Azota
      ".list-answer .item-answer",
      ".item-answer",
      ".row.answers .answer",
      // YourHomework classic & Next.js
      ".quiz-ans .quiz-ans-item",
      ".quiz-ans-item",
      ".yh-mcq-options .ant-radio-wrapper",
      ".yh-mcq-options .ant-checkbox-wrapper",
      // DeThiSo practice mode
      ".tv-luoi > button.tv-o",
      "button.tv-o",
      // OnTap Cuoi Ki Tin Hoc
      ".options-list > button.option-btn",
      "button.option-btn",
      // WordPress / Quiz plugins / VietJack / VnDoc / Hocmai / OLM
      ".wpProQuiz_questionListItem",
      '[class*="answer-item"]',
      '[class*="option-item"]',
      '[class*="choice-item"]',
      '[class*="answer-row"]',
      '[class*="option-row"]',
      '[class*="answer-option"]',
      '[class*="box-answer"]',
      // UI libraries & Google Forms & BaiHocSo (Radix UI RadioGroup / Checkbox)
      '[role="radiogroup"] > div',
      "div:has(> [role='radio'])",
      "div:has(> [role='checkbox'])",
      "mat-radio-button",
      '[role="radio"]',
      '[role="checkbox"]',
      ".ant-radio-wrapper",
      ".ant-checkbox-wrapper",
      'label:has(input[type="radio"])',
      'label:has(input[type="checkbox"])'
    ];

    let rawOptions = [];
    for (const sel of selectorCandidates) {
      try {
        const matched = Array.from(questionEl.querySelectorAll(sel)).filter(
          (node) => !isExtensionNode(node) && isVisible(node)
        );
        const found = matched.filter(
          (node) => !matched.some((other) => other !== node && other.contains(node))
        );
        if (found.length >= 2 && found.length <= 6) {
          rawOptions = found;
          break;
        }
      } catch (_err) {
        continue;
      }
    }

    if (rawOptions.length < 2) {
      rawOptions = findButtonGroupOptions(questionEl);
    }

    // Radix/Shadcn fallback: if matched [role="radio"]/[role="checkbox"] circles hold no option text, promote to parent row
    if (
      rawOptions.length >= 2 &&
      rawOptions.every((el) => {
        const role = el.getAttribute?.("role");
        return (role === "radio" || role === "checkbox") && !cleanText(el.textContent);
      })
    ) {
      const promoted = rawOptions.map((el) => el.parentElement).filter(Boolean);
      const uniqueParents = new Set(promoted);
      if (
        promoted.length === rawOptions.length &&
        uniqueParents.size === rawOptions.length &&
        promoted.every((p) => cleanText(p.textContent))
      ) {
        rawOptions = promoted;
      }
    }

    const optionMap = {};
    const elementMap = {};
    const badgeMap = {};

    if (rawOptions.length >= 2) {
      rawOptions.forEach((optEl, idx) => {
        const detected = detectOptionLetter(optEl, idx);
        const letter = detected.letter;
        if (!letter || elementMap[letter]) {
          return;
        }
        const optText = getOptionText(optEl, letter);
        optionMap[letter] = optText || "(Hình ảnh/Công thức)";
        elementMap[letter] = optEl;
        if (detected.badgeEl) {
          badgeMap[letter] = detected.badgeEl;
        }
      });
      if (Object.keys(optionMap).length >= 2) {
        return { optionMap, elementMap, badgeMap };
      }
    }

    const badgeRows = findBadgeBasedOptions(questionEl);
    if (badgeRows.length >= 2) {
      for (const item of badgeRows) {
        if (elementMap[item.letter]) {
          continue;
        }
        const optText = getOptionText(item.el, item.letter);
        optionMap[item.letter] = optText || "(Hình ảnh/Công thức)";
        elementMap[item.letter] = item.el;
        badgeMap[item.letter] = item.badgeEl;
      }
      return { optionMap, elementMap, badgeMap };
    }

    const radios = Array.from(questionEl.querySelectorAll('input[type="radio"]'));
    if (radios.length >= 2 && radios.length <= 6) {
      radios.forEach((r, idx) => {
        const optEl = r.closest("label, li, div") || r;
        const detected = detectOptionLetter(optEl, idx);
        const letter = detected.letter;
        if (!letter || elementMap[letter]) {
          return;
        }
        const optText = getOptionText(optEl, letter);
        optionMap[letter] = optText || "(Hình ảnh/Công thức)";
        elementMap[letter] = optEl;
      });
    }

    return { optionMap, elementMap, badgeMap };
  }

  function findTrueFalseControlsInRow(row) {
    // Match buttons, labels, spans, or divs (e.g. Azota's circular Đúng/Sai pill badges)
    const nodes = Array.from(row.querySelectorAll('button, label, [role="radio"], a, span, div'));
    const pickExact = (regex) => {
      const matches = nodes.filter((el) => {
        if (isExtensionNode(el) || !isVisible(el)) return false;
        const txt = cleanText(el.textContent);
        if (!regex.test(txt)) return false;
        // Prefer clickable button/label wrapper over inner span (e.g. BaiHocSo button > span)
        const hasChildMatch = Array.from(el.children).some((c) => regex.test(cleanText(c.textContent)));
        return !hasChildMatch || el.tagName === "BUTTON" || el.tagName === "LABEL" || el.getAttribute("role") === "radio";
      });
      return matches.find((el) => el.tagName === "BUTTON" || el.tagName === "LABEL") || matches[0] || null;
    };

    const trueBtn = pickExact(/^(đúng|true|đ|correct)$/i);
    const falseBtn = pickExact(/^(sai|false|s|incorrect)$/i);
    if (!trueBtn || !falseBtn || trueBtn === falseBtn) {
      return null;
    }
    return { trueBtn, falseBtn };
  }

  function findTrueFalseGroupRows(questionEl) {
    const rowSets = [
      Array.from(questionEl.querySelectorAll(".tv-dat > .tv-ds-hang")),
      Array.from(questionEl.querySelectorAll(".tf-items > .tf-row")),
      Array.from(questionEl.querySelectorAll("div.space-y-2 > div.rounded-xl"))
    ];

    let candidateRows = rowSets.find((rows) => rows.length >= 2) || [];
    if (candidateRows.length < 2) {
      // Azota / generic True-False row group: parent holding 2..6 rows, each having a Đúng/True + Sai/False pair
      const containers = Array.from(questionEl.querySelectorAll("div, ul, ol, table, tbody, section"));
      for (const box of [questionEl, ...containers]) {
        if (isExtensionNode(box) || !isVisible(box)) continue;
        const rows = Array.from(box.children).filter((row) => {
          if (isExtensionNode(row) || !isVisible(row)) return false;
          return Boolean(findTrueFalseControlsInRow(row));
        });
        if (rows.length >= 2 && rows.length <= 6) {
          candidateRows = rows;
          break;
        }
      }
    }

    if (candidateRows.length < 2) {
      return null;
    }

    const statementMap = {};
    const elementMap = {};
    candidateRows.forEach((rowEl, idx) => {
      if (!isVisible(rowEl)) return;
      const ctrls = findTrueFalseControlsInRow(rowEl);
      if (!ctrls) return;

      const textBox = rowEl.querySelector(".tv-ds-noi, .tf-row-text") || rowEl;
      const clone = textBox.cloneNode(true);
      if (textBox === rowEl) {
        const origChildren = Array.from(rowEl.querySelectorAll("*"));
        const cloneChildren = Array.from(clone.querySelectorAll("*"));
        origChildren.forEach((orig, cIdx) => {
          if ((orig === ctrls.trueBtn || orig === ctrls.falseBtn || orig.classList.contains("tv-ds-nut")) && cloneChildren[cIdx]) {
            cloneChildren[cIdx].remove();
          }
        });
      }
      const rawStmt = cleanText(extractRichText(clone));
      const letterMatch = rawStmt.match(/^([a-f])\s*[).:]\s*/i);
      const subKey = letterMatch ? letterMatch[1].toLowerCase() : (SUB_LETTERS[idx] || String(idx + 1));
      const stmtText = rawStmt.replace(/^[a-f]\s*[).:]\s*/i, "").trim();
      statementMap[subKey] = stmtText || "(Xem hình/công thức)";
      elementMap[subKey] = { rowEl, trueBtn: ctrls.trueBtn, falseBtn: ctrls.falseBtn };
    });

    if (Object.keys(statementMap).length >= 2) {
      return { statementMap, elementMap };
    }
    return null;
  }

  function isCharBoxGroup(inputs) {
    return (
      Array.isArray(inputs) &&
      inputs.length >= 2 &&
      inputs.length <= 8 &&
      inputs.every((el) => {
        const tag = el.tagName?.toLowerCase();
        const maxLen = el.getAttribute?.("maxlength") || el.maxLength;
        return tag === "input" && String(maxLen) === "1";
      })
    );
  }

  function findShortAnswerInputs(questionEl) {
    const inputs = Array.from(
      questionEl.querySelectorAll(
        'input.tv-o-go, input.quiz-ans-t04, input.quiz-ans-t05, input[type="text"], input[type="number"], input:not([type]), textarea, [contenteditable="true"], math-field'
      )
    ).filter((el) => {
      if (isExtensionNode(el) || !isVisible(el)) return false;
      const tag = el.tagName.toLowerCase();
      if (tag === "math-field") {
        const ro =
          el.readOnly === true ||
          el.disabled === true ||
          el.hasAttribute?.("read-only") ||
          el.hasAttribute?.("readonly") ||
          el.hasAttribute?.("disabled") ||
          el.getAttribute?.("contenteditable") === "false";
        if (ro) return false;
      }
      if (tag === "input") {
        const type = (el.getAttribute("type") || "text").toLowerCase();
        if (["hidden", "radio", "checkbox", "submit", "button", "search", "password", "email", "file"].includes(type)) {
          return false;
        }
      }
      const hint = `${el.getAttribute("name") || ""} ${el.id || ""} ${el.getAttribute("placeholder") || ""} ${el.className || ""}`.toLowerCase();
      if (/(search|tim-kiem|email|password|username|ho-ten|full.?name|phone|sdt)/i.test(hint)) {
        return false;
      }
      return true;
    });
    return inputs;
  }

  function classifyTextQuestionKind(promptText, inputEl) {
    const tag = inputEl?.tagName?.toLowerCase() || "";
    const isRichOrTextarea = tag === "textarea" || inputEl?.getAttribute("contenteditable") === "true";
    const text = cleanText(promptText).toLowerCase();
    const looksShort =
      !isRichOrTextarea ||
      /(số mấy|bao nhiêu|giá trị|tính|kết quả|bằng mấy|vị trí|tọa độ|điền|khoảng cách|tổng|tích|nghiệm|x\s*=|y\s*=|___)/i.test(text);
    const looksEssay =
      isRichOrTextarea &&
      /(tự luận|trình bày|phân tích|chứng minh|giải thích tại sao|giải thích vì sao|viết đoạn|viết bài|cảm nhận|so sánh|nêu ý nghĩa|nêu vai trò)/i.test(text);
    if (looksEssay) return "essay";
    if (looksShort) return "short";
    return isRichOrTextarea ? "essay" : "short";
  }

  function findAnchorsInRoot(root) {
    const doc = root.ownerDocument || root;
    const headerCandidates = [];
    const dividerCandidates = [];
    const seenHeaders = new Set();
    const seenDividers = new Set();
    const bodyRoot = root.body || root;
    if (!bodyRoot) {
      return { headerCandidates, dividerCandidates };
    }

    const walker = doc.createTreeWalker(bodyRoot, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node) {
      const txt = cleanText(node.nodeValue);
      if (/^(?:Câu|Question|Bài)\s+\d+\b/i.test(txt)) {
        const el = node.parentElement;
        if (el && !isExtensionNode(el) && isVisible(el) && !seenHeaders.has(el)) {
          seenHeaders.add(el);
          headerCandidates.push(el);
        }
      } else if (/^(?:Chọn (?:một|các|nhiều) đáp án(?: đúng)?|Chọn đúng hoặc sai|Nhập đáp án|Tự luận)$/i.test(txt)) {
        const el = node.parentElement;
        if (el && !isExtensionNode(el) && isVisible(el) && !seenDividers.has(el)) {
          seenDividers.add(el);
          dividerCandidates.push(el);
        }
      }
      node = walker.nextNode();
    }

    const allEls = Array.from(bodyRoot.querySelectorAll("div, span, p, h1, h2, h3, h4, strong, b"));
    for (const el of allEls) {
      if (seenHeaders.has(el) || isExtensionNode(el) || !isVisible(el)) {
        continue;
      }
      const txt = cleanText(el.textContent);
      if (txt.length > 1200 || !/^(?:Câu|Question|Bài)\s*\d+\b/i.test(txt)) {
        continue;
      }
      const headerMatches = txt.match(/(?:Câu|Question|Bài)\s*\d+\b/gi);
      if (headerMatches && headerMatches.length > 1) {
        continue;
      }
      const hasMatchingChild = Array.from(el.children).some((c) =>
        /^(?:Câu|Question|Bài)\s*\d+\b/i.test(cleanText(c.textContent))
      );
      if (!hasMatchingChild) {
        seenHeaders.add(el);
        headerCandidates.push(el);
      }
    }

    return { headerCandidates, dividerCandidates };
  }

  function containerHasQuestionWidgets(el) {
    if (findTrueFalseGroupRows(el)) return true;
    const { optionMap } = findOptionElements(el);
    if (Object.keys(optionMap).length >= 2) return true;
    return false;
  }

  function findQuestionContainers() {
    const roots = getSearchRoots();
    const allContainers = [];

    const primarySelectors = [
      ".azt-question",
      ".question-standalone-step-container-box",
      '[data-assessment-question="true"]',
      '[class*="max-w-[980px]"]',
      ".quiz-ques-ans",
      ".wpProQuiz_listItem",
      '[id^="question_"]:not([id^="question_render_"])',
      '[class*="question-item"]',
      '[class*="question-wrapper"]',
      '[class*="question-box"]',
      '[class*="question-card"]',
      ".exam-block",
      ".flashcard",
      '[class*="exam-question"]',
      '[class*="quiz-item"]',
      '[role="listitem"]',
      "[data-question-id]"
    ];

    for (const root of roots) {
      let foundPrimary = [];
      for (const sel of primarySelectors) {
        const found = Array.from(root.querySelectorAll(sel)).filter((el) => {
          if (isExtensionNode(el) || !isVisible(el)) {
            return false;
          }
          if (containerHasQuestionWidgets(el)) {
            return true;
          }
          if (sel !== '[role="listitem"]' && findShortAnswerInputs(el).length > 0) {
            return true;
          }
          return false;
        });
        if (found.length > 0) {
          foundPrimary = found.filter((el) => !found.some((other) => other !== el && el.contains(other)));
          break;
        }
      }

      if (foundPrimary.length > 0) {
        allContainers.push(...foundPrimary);
        continue;
      }

      const { headerCandidates, dividerCandidates } = findAnchorsInRoot(root);
      const anchors = headerCandidates.length > 0 ? headerCandidates : dividerCandidates;
      const seenContainers = new Set();
      const rootContainers = [];
      const stopNode = root.body || root;

      for (const anchorEl of anchors) {
        let cur = anchorEl.parentElement;
        for (let depth = 0; depth < 12 && cur && cur !== stopNode; depth += 1) {
          if (headerCandidates.filter((h) => cur.contains(h)).length > 1) {
            break;
          }
          if (dividerCandidates.filter((d) => cur.contains(d)).length > 1) {
            break;
          }
          if (containerHasQuestionWidgets(cur) || (() => {
            const inps = findShortAnswerInputs(cur);
            return inps.length === 1 || isCharBoxGroup(inps);
          })()) {
            if (!seenContainers.has(cur)) {
              seenContainers.add(cur);
              rootContainers.push(cur);
            }
            break;
          }
          cur = cur.parentElement;
        }
      }

      const deduped = rootContainers.filter(
        (el) => !rootContainers.some((other) => other !== el && el.contains(other))
      );
      allContainers.push(...deduped);
    }

    return allContainers;
  }

  function extractPassageContext(container, rawPrompt, seenImageUrls) {
    const partDuoi = container.closest(".quiz-part-duoi");
    if (partDuoi && partDuoi.parentElement) {
      const partRoot = partDuoi.parentElement;
      const titleEl = partRoot.querySelector(".quiz-part-title");
      const infoEl = partRoot.querySelector(".quiz-part-tren, .quiz-part-info");
      const parts = [
        titleEl ? cleanText(extractRichText(titleEl)) : "",
        infoEl ? cleanText(extractRichText(infoEl)) : ""
      ].filter(Boolean);
      const combined = parts.join("\n").trim();
      if (combined) {
        return {
          text: combined.slice(0, 3000),
          images: infoEl ? extractImagesFromElement(infoEl, "Ảnh ngữ cảnh", seenImageUrls) : []
        };
      }
    }

    const needsContext = rawPrompt.length < 90 || /_{2,}|\(\d+\)/.test(rawPrompt);
    if (needsContext) {
      const groupRoot = container.closest('[class*="question-group"], [class*="passage"], section, article');
      if (groupRoot && !groupRoot.isSameNode(container)) {
        const passageEl = groupRoot.querySelector(
          '.quiz-part-info, .reading-passage, .group-passage, [class*="passage"], [class*="group-content"]'
        );
        if (passageEl && !container.contains(passageEl)) {
          const text = cleanText(extractRichText(passageEl)).slice(0, 3000);
          if (text) {
            return {
              text,
              images: extractImagesFromElement(passageEl, "Ảnh ngữ cảnh", seenImageUrls)
            };
          }
        }
      }
    }

    return { text: "", images: [] };
  }

  function extractQuestionData(container, index) {
    // Check True/False group FIRST so 4-row Đúng/Sai is never misread as A/B/C/D MCQ
    const tfGroup = findTrueFalseGroupRows(container);
    const mcqFound = !tfGroup ? findOptionElements(container) : { optionMap: {}, elementMap: {}, badgeMap: {} };
    const hasMcq = !tfGroup && Object.keys(mcqFound.optionMap).length >= 2;
    const shortInputs = !tfGroup && !hasMcq ? findShortAnswerInputs(container) : [];

    if (!tfGroup && !hasMcq && shortInputs.length === 0) {
      return null;
    }

    const stepQuestionBox = container.querySelector(".question-standalone-step-question-box");
    const promptSource = stepQuestionBox || container;
    const clone = promptSource.cloneNode(true);

    if (stepQuestionBox) {
      clone.querySelectorAll(".row.answers, .list-answer").forEach((n) => n.remove());
    } else {
      const originalChildren = Array.from(promptSource.querySelectorAll("*"));
      const cloneChildren = Array.from(clone.querySelectorAll("*"));
      const excludedNodes = new Set();
      if (tfGroup) {
        Object.values(tfGroup.elementMap).forEach((item) => excludedNodes.add(item.rowEl));
      } else if (hasMcq) {
        Object.values(mcqFound.elementMap).forEach((el) => excludedNodes.add(el));
      } else {
        shortInputs.forEach((inp) => excludedNodes.add(inp));
      }
      originalChildren.forEach((orig, idx) => {
        if (excludedNodes.has(orig) && cloneChildren[idx]) {
          cloneChildren[idx].remove();
        }
      });
    }

    const chromeSelectors = [
      ".powerups-bar",
      ".question-actions",
      ".feedback-box",
      ".fc-answer-box",
      ".fc-actions",
      ".tf-explain"
    ];
    if (state.site.id === "ontap_tinhoc") {
      chromeSelectors.push(".question-badges", ".flashcard-header");
    }
    clone.querySelectorAll(chromeSelectors.join(", ")).forEach((n) => n.remove());

    const rawPrompt = cleanText(extractRichText(clone))
      .replace(/Chọn một đáp án đúng/gi, "")
      .replace(/Chọn các đáp án đúng/gi, "")
      .replace(/Chọn đúng hoặc sai/gi, "")
      .replace(/Nhập đáp án/gi, "")
      .trim();

    let questionNumber = "";
    if (state.site.id === "ontap_tinhoc") {
      if (container.closest("#view-quiz")) {
        const pTxt = cleanText(document.querySelector("#quiz-progress-text")?.textContent || "");
        const m = pTxt.match(/(\d+)/);
        if (m) questionNumber = m[1];
      } else if (container.closest("#view-tf")) {
        const pTxt = cleanText(document.querySelector("#tf-progress-text")?.textContent || "");
        const m = pTxt.match(/(\d+)/);
        if (m) questionNumber = m[1];
      } else if (container.closest("#view-flashcard")) {
        const pTxt = cleanText(document.querySelector("#fc-counter")?.textContent || "");
        const m = pTxt.match(/(\d+)/);
        if (m) questionNumber = m[1];
      } else if (container.classList.contains("exam-block")) {
        const bTxt = cleanText(container.querySelector(".question-badges .badge-lesson")?.textContent || "");
        const m = bTxt.match(/(?:Câu|Bài)\s*(\d+)/i);
        if (m) questionNumber = m[1];
      }
    }

    if (!questionNumber) {
      const labelEl = container.querySelector(
        '.question-standalone-label, .quiz-ques-sttcauhoi, button.w-10.h-10.text-blue-500, [data-assessment-question="true"] button.text-blue-500'
      );
      const labelText = labelEl ? cleanText(labelEl.textContent) : rawPrompt;
      const numMatch =
        (labelEl && /^\d+$/.test(labelText) ? [labelText, labelText] : null) ||
        (labelText || rawPrompt).match(/(?:Câu|Question|Bài)\s*(\d+)/i);
      questionNumber = numMatch ? numMatch[1] : String(index + 1);
    }

    // Collect labeled images (question prompt images + per-option images + passage images)
    const seenImageUrls = new Set();
    const collectedImages = [];

    if (hasMcq) {
      // First extract option images with their option letter label
      for (const [letter, optEl] of Object.entries(mcqFound.elementMap)) {
        const optImgs = extractImagesFromElement(optEl, `Ảnh lựa chọn ${letter}`, seenImageUrls);
        collectedImages.push(...optImgs);
      }
      // Then extract prompt images and place them first so Vision AI reads the diagram before options
      const promptImgs = extractImagesFromElement(container, "Ảnh đề bài", seenImageUrls);
      collectedImages.unshift(...promptImgs);
    } else if (tfGroup) {
      const promptImgs = extractImagesFromElement(container, "Ảnh sơ đồ/đề bài", seenImageUrls);
      collectedImages.push(...promptImgs);
    } else {
      const promptImgs = extractImagesFromElement(container, "Ảnh sơ đồ/đề bài", seenImageUrls);
      collectedImages.push(...promptImgs);
    }

    const passage = extractPassageContext(container, rawPrompt, seenImageUrls);
    collectedImages.push(...passage.images);

    let kind = "mcq";
    let finalOptions = mcqFound.optionMap;
    let finalElementMap = mcqFound.elementMap;

    if (tfGroup) {
      kind = "tf_group";
      finalOptions = tfGroup.statementMap;
      finalElementMap = tfGroup.elementMap;
    } else if (!hasMcq && shortInputs.length > 0) {
      const isOntapEssay =
        state.site.id === "ontap_tinhoc" &&
        (container.id?.startsWith("ex-essay-") || container.id === "flashcard");
      kind = isOntapEssay ? "essay" : classifyTextQuestionKind(rawPrompt, shortInputs[0]);
      finalOptions = {};
      finalElementMap = { inputEl: shortInputs[0], inputs: shortInputs };
    }

    const signature = hashString(
      `${kind}|${questionNumber}|${rawPrompt}|${passage.text.slice(0, 200)}|${JSON.stringify(finalOptions)}|${collectedImages.map((i) => i.src).join(",")}`
    );
    const normalizedPromptForKey = cleanText(
      rawPrompt.replace(/^(?:Câu|Question|Bài)\s*\d+(?:\s*\/\s*\d+)?\s*[:.]?\s*/i, "")
    );
    const contentKey = `ck_${hashString(
      `${kind}|${normalizedPromptForKey}|${passage.text.slice(0, 200)}|${JSON.stringify(finalOptions)}|${collectedImages.map((i) => i.src).join(",")}`
    )}`;

    return {
      id: `q_${questionNumber}_${signature}`,
      contentKey,
      kind,
      questionNumber,
      promptText: rawPrompt,
      passageText: passage.text,
      options: finalOptions,
      images: collectedImages,
      elementMap: finalElementMap,
      badgeMap: mcqFound.badgeMap,
      containerEl: container
    };
  }

  function clearDotsInQuestion(refs) {
    if (!refs || !refs.containerEl) {
      return;
    }
    refs.containerEl.querySelectorAll(`.${DOT_CLASS}`).forEach((dot) => dot.remove());
  }

  function attachDot(host, title, isRow) {
    if (!host) return;
    const doc = host.ownerDocument || document;
    const win = doc.defaultView || window;
    if (win.getComputedStyle(host).position === "static") {
      host.classList.add(DOT_HOST_CLASS);
    }
    const dot = doc.createElement("span");
    dot.className = DOT_CLASS;
    if (isRow) {
      dot.classList.add("is-row-dot");
    }
    dot.title = title;
    host.appendChild(dot);
  }

  function markAnswerDots(questionId, result) {
    const refs = state.elementRefs.get(questionId);
    if (!refs || !result) {
      return;
    }

    state.isInternalMutation = true;
    clearDotsInQuestion(refs);

    if (refs.kind === "tf_group" && result.correct_answers) {
      for (const [subKey, ans] of Object.entries(result.correct_answers)) {
        const rowRefs = refs.elementMap[subKey];
        if (!rowRefs) continue;
        const btn = ans === "D" ? rowRefs.trueBtn : rowRefs.falseBtn;
        attachDot(btn, `AI gợi ý ${subKey}): ${ans === "D" ? "Đúng" : "Sai"}`, false);
      }
    } else if (refs.kind === "mcq" && result.correct_option) {
      const optionEl = refs.elementMap[result.correct_option];
      if (optionEl) {
        const host = refs.badgeMap?.[result.correct_option] || optionEl;
        attachDot(host, `AI gợi ý: ${result.correct_option}`, host === optionEl);
      }
    }

    state.isInternalMutation = false;
  }

  const SELECTED_CLASS_RE =
    /(?:^|\s)(?:is-selected|is-active|selected|checked|tv-chon|active-true|active-false|ant-radio-checked|ant-radio-wrapper-checked|ant-checkbox-checked|ant-checkbox-wrapper-checked|mat-radio-checked|mat-checkbox-checked|active-answer|option-selected|answer-selected|bg-state-selected-soft|bg-green-50|bg-red-50|border-green-500|border-red-500)(?=\s|$)/i;

  function hasSelectedAttributeOrClass(node) {
    if (!node || typeof node.getAttribute !== "function") {
      return false;
    }
    if (
      node.checked === true ||
      node.getAttribute("aria-checked") === "true" ||
      node.getAttribute("aria-pressed") === "true" ||
      node.getAttribute("aria-selected") === "true" ||
      node.getAttribute("data-state") === "checked" ||
      node.getAttribute("data-checked") === "true" ||
      node.getAttribute("data-selected") === "true" ||
      node.getAttribute("data-active") === "true"
    ) {
      return true;
    }
    const cls = typeof node.className === "string" ? node.className : "";
    if (cls && !cls.includes(HIGHLIGHT_CLASS) && SELECTED_CLASS_RE.test(cls)) {
      return true;
    }
    return false;
  }

  function parseRgbColor(str) {
    const m = String(str || "").match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/i);
    if (!m) {
      return null;
    }
    const r = Number(m[1]);
    const g = Number(m[2]);
    const b = Number(m[3]);
    const a = m[4] === undefined ? 1 : Number(m[4]);
    if (a <= 0.05) {
      return null;
    }
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    return {
      key: `${r},${g},${b}`,
      chroma: max - min,
      luma: 0.299 * r + 0.587 * g + 0.114 * b
    };
  }

  function getVisualStyleInfo(el) {
    try {
      const style = window.getComputedStyle?.(el);
      if (!style) {
        return null;
      }
      return parseRgbColor(style.backgroundColor);
    } catch (_err) {
      return null;
    }
  }

  function isOptionElementSelected(el, siblingEls = []) {
    if (!el) {
      return false;
    }
    if (el.classList?.contains("option-btn") && (el.classList.contains("correct") || el.classList.contains("wrong"))) {
      return true;
    }
    if (hasSelectedAttributeOrClass(el)) {
      return true;
    }
    if (typeof el.querySelector === "function") {
      const inputs = el.querySelectorAll("input[type='radio'], input[type='checkbox']");
      for (const inp of inputs) {
        if (inp.checked || inp.hasAttribute?.("checked")) {
          return true;
        }
      }
      const markedChild = el.querySelector(
        "[aria-checked='true'], [aria-pressed='true'], [aria-selected='true'], [data-checked='true'], [data-selected='true']"
      );
      if (markedChild) {
        return true;
      }
      const styledNodes = el.querySelectorAll("*");
      for (const child of styledNodes) {
        if (hasSelectedAttributeOrClass(child)) {
          return true;
        }
      }
    }

    if (siblingEls.length > 1) {
      const ownInfo = getVisualStyleInfo(el);
      if (!ownInfo) {
        return false;
      }
      const sibInfos = siblingEls.map((sib) => getVisualStyleInfo(sib));
      const bgCounts = new Map();
      let maxSibChroma = 0;
      for (const info of sibInfos) {
        const k = info ? info.key : "none";
        bgCounts.set(k, (bgCounts.get(k) || 0) + 1);
        if (info && info.chroma > maxSibChroma) {
          maxSibChroma = info.chroma;
        }
      }
      const ownCount = bgCounts.get(ownInfo.key) || 0;
      const maxCount = Math.max(...bgCounts.values());
      if (bgCounts.size < 2 || ownCount >= siblingEls.length) {
        return false;
      }
      // If any sibling is visibly chromatic (e.g. Azota orange/blue active pill), reject neutral white/gray unselected pills
      if (maxSibChroma >= 30) {
        return ownInfo.chroma >= 30 && ownCount <= maxCount;
      }
      // Otherwise (grayscale/dark UI), require being a strict minority color (< maxCount) and not pure white
      return ownCount < maxCount && ownInfo.key !== "255,255,255";
    }
    return false;
  }

  function detectAlreadyAnsweredInDom(q, refs) {
    if (!q || !refs) {
      return null;
    }

    if (q.kind === "mcq" && refs.elementMap) {
      const entries = [];
      for (const letter of LETTERS) {
        const el = refs.elementMap[letter];
        if (el) {
          const badge = refs.badgeMap?.[letter] || null;
          entries.push({ letter, el, badge });
        }
      }
      const rowSiblings = entries.map((e) => e.el);
      const badgeSiblings = entries.map((e) => e.badge).filter(Boolean);
      const selected = [];
      for (const item of entries) {
        const rowSelected = isOptionElementSelected(item.el, rowSiblings);
        const badgeSelected =
          item.badge && item.badge !== item.el
            ? isOptionElementSelected(item.badge, badgeSiblings)
            : false;
        if (rowSelected || badgeSelected) {
          selected.push(item.letter);
        }
      }
      if (selected.length > 0) {
        return {
          kind: "mcq",
          summary: `Đã chọn ${selected.join(",")}`,
          detail: selected.join(", ")
        };
      }
      return null;
    }

    if (q.kind === "tf_group" && refs.elementMap) {
      let totalRows = 0;
      const parts = [];
      for (const key of SUB_LETTERS) {
        const pair = refs.elementMap[key];
        const tBtn = pair?.trueBtn || pair?.dung;
        const fBtn = pair?.falseBtn || pair?.sai;
        if (!tBtn && !fBtn) {
          continue;
        }
        totalRows += 1;
        const sibs = [tBtn, fBtn].filter(Boolean);
        const dungSelected = tBtn ? isOptionElementSelected(tBtn, sibs) : false;
        const saiSelected = fBtn ? isOptionElementSelected(fBtn, sibs) : false;
        if (dungSelected && !saiSelected) {
          parts.push(`${key}-Đ`);
        } else if (saiSelected && !dungSelected) {
          parts.push(`${key}-S`);
        }
      }
      if (totalRows > 0 && parts.length === totalRows) {
        return {
          kind: "tf_group",
          summary: "Đã chọn Đ/S",
          detail: parts.join(" · ")
        };
      }
      return null;
    }

    if ((q.kind === "short" || q.kind === "essay") && refs.containerEl) {
      const charInputs = refs.elementMap?.inputs;
      if (isCharBoxGroup(charInputs)) {
        const joined = charInputs.map((inp) => String(inp.value || "").trim()).join("");
        if (joined.length > 0) {
          return {
            kind: q.kind,
            summary: "Đã điền",
            detail: joined
          };
        }
      }
      const fields = refs.containerEl.querySelectorAll(
        "textarea, input:not([type='radio']):not([type='checkbox']):not([type='hidden']):not([type='button']):not([type='submit']), [contenteditable='true'], math-field"
      );
      for (const field of fields) {
        if (field.closest?.(`#${OVERLAY_ID}`)) {
          continue;
        }
        const val =
          field.getAttribute?.("contenteditable") === "true"
            ? cleanText(field.textContent || "")
            : String(field.value || "").trim();
        if (val.length > 0) {
          return {
            kind: q.kind,
            summary: "Đã điền",
            detail: val.slice(0, 60)
          };
        }
      }
    }

    return null;
  }

  function applyCachedMarks() {
    for (const q of state.questions) {
      const cached = getCachedEntry(q);
      if (cached?.data) {
        markAnswerDots(q.id, cached.data);
      }
    }
  }

  function scanDomQuestions() {
    if (state.disposed) {
      return;
    }
    try {
      const containers = findQuestionContainers();
      const extracted = [];
      const newRefs = new Map();
      const nextDomAnswered = new Map();

      containers.forEach((container, idx) => {
        const q = extractQuestionData(container, idx);
        if (!q) {
          return;
        }
        const refEntry = {
          kind: q.kind,
          containerEl: q.containerEl,
          elementMap: q.elementMap,
          badgeMap: q.badgeMap
        };
        newRefs.set(q.id, refEntry);
        const questionItem = {
          id: q.id,
          contentKey: q.contentKey,
          kind: q.kind,
          questionNumber: q.questionNumber,
          promptText: q.promptText,
          passageText: q.passageText,
          options: q.options,
          images: q.images
        };
        extracted.push(questionItem);

        const answeredInfo = detectAlreadyAnsweredInDom(questionItem, refEntry);
        if (answeredInfo) {
          nextDomAnswered.set(q.id, answeredInfo);
        }
      });

      state.elementRefs = newRefs;
      state.questions = extracted;
      state.domAnswered = nextDomAnswered;
      const newSig = extracted.map((q) => q.id).join("|");
      const newAnsSig = extracted
        .map((q) => `${q.id}:${nextDomAnswered.get(q.id)?.summary || ""}`)
        .join("|");
      const listChanged =
        newSig !== state.lastQuestionSignature ||
        newAnsSig !== state.lastAnsweredSignature ||
        extracted.length === 0;
      state.lastQuestionSignature = newSig;
      state.lastAnsweredSignature = newAnsSig;

      if (extracted.length === 0) {
        const aztQ = document.querySelectorAll(".azt-question").length;
        const yhQ = document.querySelectorAll(".quiz-ques-ans").length;
        const frameCount = document.querySelectorAll("iframe").length;
        state.lastScanDebug = `v2.1 | ${state.site.label} | azt:${aztQ} | yh:${yhQ} | iframes:${frameCount}`;
      } else {
        state.lastScanDebug = "";
      }

      applyCachedMarks();
      if (listChanged) {
        renderQuestionList();
      } else {
        const countEl = document.querySelector(`#${OVERLAY_ID} .azt-ai-count`);
        if (countEl) countEl.textContent = `${state.questions.length} câu`;
      }

      if (state.config.autoMode || (state.config.autoFill && state.continuousAutoSolve)) {
        solveAllUnsolved();
      }

      if (state.config.autoFill && state.continuousAutoSolve && state.questions.length === 1) {
        const singleQ = state.questions[0];
        const cached = getCachedEntry(singleQ);
        if (cached?.data && !state.autoFilledIds.has(singleQ.id)) {
          handleAutoFillForQuestion(singleQ, cached.data);
        } else if (
          !state.autoTabTimer &&
          (state.autoFilledIds.has(singleQ.id) || state.domAnswered.has(singleQ.id)) &&
          state.lastAutoTabbedFromId !== singleQ.id
        ) {
          scheduleAutoAdvanceTab(singleQ.id);
        }
      }
    } catch (err) {
      state.lastScanDebug = `v2.1 | err:${err?.message || err}`;
      renderQuestionList();
    }
  }

  function scheduleScan() {
    if (state.disposed) {
      return;
    }
    if (state.scanTimer) {
      clearTimeout(state.scanTimer);
    }
    state.scanTimer = setTimeout(() => {
      scanDomQuestions();
    }, 550);
  }

  async function processQueue() {
    if (state.disposed || state.activeConcurrency >= 1 || state.pendingQueue.length === 0) {
      return;
    }
    const question = state.pendingQueue.shift();
    if (!question || getCachedEntry(question)) {
      state.solvingIds.delete(question?.id);
      processQueue();
      return;
    }

    state.activeConcurrency += 1;
    try {
      const result = await solveQuestionWithAi(question);
      if (state.disposed) {
        return;
      }
      setCachedEntry(question, { data: result });
      markAnswerDots(question.id, result);
      if (state.config.autoFill && isQuestionCurrentlyActive(question.id)) {
        handleAutoFillForQuestion(question, result);
      }
    } catch (err) {
      if (state.disposed) {
        return;
      }
      setCachedEntry(question, {
        error: err?.message || "Không thể giải câu hỏi này."
      });
    } finally {
      state.activeConcurrency = Math.max(0, state.activeConcurrency - 1);
      state.solvingIds.delete(question.id);
      if (!state.disposed) {
        renderQuestionList();
        setTimeout(processQueue, 350);
      }
    }
  }

  function enqueueSolve(question, force = false) {
    if (!question) {
      return;
    }
    if (force) {
      deleteCachedEntry(question);
    }
    if (getCachedEntry(question) || state.solvingIds.has(question.id)) {
      return;
    }
    state.solvingIds.add(question.id);
    state.pendingQueue.push(question);
    renderQuestionList();
    processQueue();
  }

  function solveAllUnsolved() {
    for (const q of state.questions) {
      if (!getCachedEntry(q) && !state.domAnswered.has(q.id) && !state.solvingIds.has(q.id)) {
        enqueueSolve(q, false);
      }
    }
  }

  function triggerClick(el) {
    if (!el) return;
    const win = el.ownerDocument?.defaultView || window;
    el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, view: win }));
    el.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, view: win }));
    el.click();
  }

  function setNativeInputValue(inputEl, val) {
    if (!inputEl) return;
    if (inputEl.getAttribute?.("contenteditable") === "true") {
      inputEl.textContent = val;
      inputEl.dispatchEvent(new Event("input", { bubbles: true }));
      inputEl.dispatchEvent(new Event("change", { bubbles: true }));
      return;
    }
    const win = inputEl.ownerDocument?.defaultView || window;
    const proto =
      inputEl.tagName.toLowerCase() === "textarea"
        ? win.HTMLTextAreaElement?.prototype
        : win.HTMLInputElement?.prototype;
    const descriptor = proto && Object.getOwnPropertyDescriptor(proto, "value");
    if (descriptor && descriptor.set) {
      descriptor.set.call(inputEl, val);
    } else {
      inputEl.value = val;
    }
    inputEl.dispatchEvent(new Event("input", { bubbles: true }));
    inputEl.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function quickFillAnswer(questionId, result) {
    const refs = state.elementRefs.get(questionId);
    if (!refs || !result) {
      return;
    }

    if (refs.kind === "tf_group" && result.correct_answers) {
      for (const [subKey, ans] of Object.entries(result.correct_answers)) {
        const rowRefs = refs.elementMap[subKey];
        if (!rowRefs) continue;
        const btn = ans === "D" ? rowRefs.trueBtn : rowRefs.falseBtn;
        triggerClick(btn);
      }
      return;
    }

    if ((refs.kind === "short" || refs.kind === "essay") && result.correct_answer) {
      const inputs = refs.elementMap.inputs;
      if (isCharBoxGroup(inputs)) {
        const rawAns = String(result.correct_answer).trim().replace(/\./g, ",");
        const chars = rawAns.split("").filter((ch) => ch !== " ").slice(0, inputs.length);
        inputs.forEach((box, idx) => {
          box.focus?.();
          setNativeInputValue(box, chars[idx] || "");
          box.classList.add(HIGHLIGHT_CLASS);
        });
        return;
      }
      const inp = refs.elementMap.inputEl;
      if (inp) {
        inp.focus?.();
        if (inp.tagName?.toLowerCase() === "math-field") {
          inp.value = result.correct_answer;
          inp.dispatchEvent(new Event("input", { bubbles: true }));
          inp.dispatchEvent(new Event("change", { bubbles: true }));
        } else {
          setNativeInputValue(inp, result.correct_answer);
        }
        inp.classList.add(HIGHLIGHT_CLASS);
      }
      return;
    }

    const optionLetter = result.correct_option;
    const optionEl = refs.elementMap[optionLetter];
    if (!optionEl) {
      return;
    }

    if (
      state.site.id === "ontap_tinhoc" &&
      refs.containerEl?.closest?.("#view-quiz") &&
      optionLetter
    ) {
      document.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: optionLetter.toLowerCase(),
          code: `Key${optionLetter.toUpperCase()}`,
          bubbles: true,
          cancelable: true
        })
      );
      state.lastOntapQuizFillAt = Date.now();
      highlightAnswer(questionId, result, false);
      return;
    }

    let target = optionEl;
    if (optionEl.tagName.toLowerCase() !== "button") {
      const radio = optionEl.querySelector('input[type="radio"], input[type="checkbox"], [role="radio"], [role="checkbox"]');
      const label = optionEl.querySelector("label") || (optionEl.tagName.toLowerCase() === "label" ? optionEl : null);
      if (radio) {
        const rect = radio.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          target = radio;
        } else if (label) {
          target = label;
        }
      } else if (label) {
        target = label;
      }
    }

    triggerClick(target);
    highlightAnswer(questionId, result, false);
  }

  function quickFillAllSolved() {
    for (const q of state.questions) {
      const cached = getCachedEntry(q);
      if (cached?.data) {
        quickFillAnswer(q.id, cached.data);
      }
    }
  }

  function clearAutoTabTimer() {
    if (state.autoTabTimer) {
      clearTimeout(state.autoTabTimer);
      state.autoTabTimer = null;
    }
  }

  function isQuestionCurrentlyActive(questionId) {
    const refs = state.elementRefs.get(questionId);
    if (!refs || !refs.containerEl) return false;
    return refs.containerEl.isConnected && isVisible(refs.containerEl);
  }

  function findNextQuestionTabControl(questionId) {
    const refs = state.elementRefs.get(questionId);
    const currentQ = state.questions.find((item) => item.id === questionId);

    if (state.site.id === "ontap_tinhoc") {
      const viewQuiz = document.getElementById("view-quiz");
      if (viewQuiz?.classList.contains("active")) {
        const nextBtn = document.getElementById("btn-next-question");
        if (nextBtn && isVisible(nextBtn) && !nextBtn.disabled) {
          const txt = cleanText(nextBtn.textContent);
          if (/(xem kết quả|hoàn thành|nộp bài)/i.test(txt)) {
            return { done: true };
          }
          return { nextEl: nextBtn };
        }
        return null;
      }

      const viewTf = document.getElementById("view-tf");
      if (viewTf?.classList.contains("active")) {
        const checkBtn = document.getElementById("btn-tf-check");
        if (checkBtn && isVisible(checkBtn) && !checkBtn.disabled) {
          return { preCheckBtn: checkBtn };
        }
        const nextBtn = document.getElementById("btn-tf-next");
        if (nextBtn && isVisible(nextBtn) && !nextBtn.disabled) {
          const txt = cleanText(nextBtn.textContent);
          if (/(hoàn thành|xem kết quả|nộp bài)/i.test(txt)) {
            return { done: true };
          }
          return { nextEl: nextBtn };
        }
        return null;
      }

      const viewFc = document.getElementById("view-flashcard");
      if (viewFc?.classList.contains("active")) {
        const counterTxt = cleanText(document.getElementById("fc-counter")?.textContent || "");
        const m = counterTxt.match(/(\d+)\s*\/\s*(\d+)/);
        if (m && Number(m[1]) >= Number(m[2])) {
          return { done: true };
        }
        const nextBtn = document.getElementById("fc-next");
        if (nextBtn && isVisible(nextBtn) && !nextBtn.disabled) {
          return { nextEl: nextBtn };
        }
        return null;
      }
    }

    const EXCLUDE_RE =
      /(nộp bài|submit|kết thúc|hoàn thành|xem kết quả|finish|complete|quay lại|câu trước|trước|prev|previous|thoát|hủy|bỏ qua|skip|reset|làm lại)/i;
    const NEXT_TEXT_RE =
      /(?:câu tiếp theo|câu tiếp|câu kế|câu sau|tình huống tiếp theo|trang tiếp|tiếp theo|tiếp tục|next\s*question|next\s*step|next\s*page|^tiếp$|^sau$|^next$)/i;

    const roots = getSearchRoots();
    for (const root of roots) {
      const candidates = Array.from(
        root.querySelectorAll(
          'button, a[role="button"], [role="button"], input[type="button"], input[type="submit"], .btn-next, [class*="next-question"], [class*="nextQuestion"], [data-testid*="next"]'
        )
      );
      for (const el of candidates) {
        if (isExtensionNode(el) || !isVisible(el) || el.disabled || el.getAttribute("aria-disabled") === "true") {
          continue;
        }
        if (refs?.containerEl && refs.containerEl.contains(el)) {
          const isOwnNext = /next|tiếp|sau/i.test(
            `${el.id || ""} ${el.className || ""} ${el.textContent || ""} ${el.getAttribute("aria-label") || ""}`
          );
          if (!isOwnNext) continue;
        }
        const label = cleanText(
          el.textContent || el.value || el.getAttribute("aria-label") || el.getAttribute("title") || ""
        );
        if (!label || EXCLUDE_RE.test(label)) {
          continue;
        }
        if (NEXT_TEXT_RE.test(label)) {
          return { nextEl: el };
        }
      }
    }

    const curNum = parseInt(currentQ?.questionNumber, 10);
    if (Number.isFinite(curNum) && curNum > 0) {
      const targetNum = curNum + 1;
      for (const root of roots) {
        const els = Array.from(root.querySelectorAll('button, a, [role="tab"], [role="button"], li, div, span'));
        const byParent = new Map();
        for (const el of els) {
          if (isExtensionNode(el) || !isVisible(el) || el.disabled) continue;
          if (refs?.containerEl && refs.containerEl.contains(el)) continue;
          const rect = el.getBoundingClientRect();
          if (rect.width < 16 || rect.width > 130 || rect.height < 16 || rect.height > 70) continue;
          const txt = cleanText(el.textContent);
          const m = txt.match(/^(?:câu\s*)?(\d{1,3})$/i);
          if (!m) continue;
          const n = parseInt(m[1], 10);
          const groupKey = el.parentElement?.parentElement || el.parentElement || root;
          if (!byParent.has(groupKey)) byParent.set(groupKey, new Map());
          const numMap = byParent.get(groupKey);
          if (!numMap.has(n)) numMap.set(n, el);
        }
        for (const numMap of byParent.values()) {
          if (numMap.size >= 2 && numMap.has(curNum) && numMap.has(targetNum)) {
            const nextTab = numMap.get(targetNum);
            if (nextTab && !nextTab.disabled && nextTab !== numMap.get(curNum)) {
              return { nextEl: nextTab };
            }
          }
        }
      }
    }

    return null;
  }

  function scheduleAutoAdvanceTab(fromQuestionId, delayMs = 680) {
    if (!state.config.autoFill || state.disposed || state.questions.length !== 1) {
      return;
    }
    if (state.lastAutoTabbedFromId === fromQuestionId) {
      return;
    }
    if (state.autoTabHopCount >= 200) {
      state.continuousAutoSolve = false;
      return;
    }

    clearAutoTabTimer();
    state.autoTabTimer = setTimeout(() => {
      state.autoTabTimer = null;
      if (state.disposed || !state.config.autoFill || state.questions.length !== 1) {
        return;
      }
      if (state.questions[0]?.id !== fromQuestionId) {
        return;
      }
      const ctrl = findNextQuestionTabControl(fromQuestionId);
      if (!ctrl) {
        return;
      }
      if (ctrl.done) {
        state.continuousAutoSolve = false;
        return;
      }
      if (ctrl.preCheckBtn) {
        triggerClick(ctrl.preCheckBtn);
        scheduleAutoAdvanceTab(fromQuestionId, 650);
        return;
      }
      if (ctrl.nextEl) {
        state.lastAutoTabbedFromId = fromQuestionId;
        state.autoTabHopCount += 1;
        triggerClick(ctrl.nextEl);
      }
    }, delayMs);
  }

  function handleAutoFillForQuestion(question, result) {
    if (!question || !result || !state.config.autoFill || state.disposed) {
      return;
    }
    if (state.autoFilledIds.has(question.id)) {
      if (state.questions.length === 1 && state.continuousAutoSolve) {
        scheduleAutoAdvanceTab(question.id);
      }
      return;
    }

    const refs = state.elementRefs.get(question.id);
    const isOntapQuiz =
      state.site.id === "ontap_tinhoc" && Boolean(refs?.containerEl?.closest?.("#view-quiz"));
    const elapsed = Date.now() - (state.lastOntapQuizFillAt || 0);
    const fillDelay = isOntapQuiz && elapsed < 650 ? 650 - elapsed : 0;

    const performFill = () => {
      if (state.disposed || !state.config.autoFill || !isQuestionCurrentlyActive(question.id)) {
        return;
      }
      state.autoFilledIds.add(question.id);
      quickFillAnswer(question.id, result);
      renderQuestionList();
      if (state.questions.length === 1) {
        scheduleAutoAdvanceTab(question.id, isOntapQuiz ? 720 : 650);
      }
    };

    if (fillDelay > 0) {
      setTimeout(performFill, fillDelay);
    } else {
      performFill();
    }
  }

  function highlightAnswer(questionId, result, shouldScroll = true) {
    const refs = state.elementRefs.get(questionId);
    if (!refs || !result) {
      return;
    }
    if (refs.kind === "tf_group") {
      refs.containerEl.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (refs.kind === "short" || refs.kind === "essay") {
      const inp = refs.elementMap.inputEl;
      if (inp) {
        inp.classList.add(HIGHLIGHT_CLASS);
        if (shouldScroll) inp.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }
    const optionLetter = result.correct_option;
    Object.values(refs.elementMap).forEach((el) => {
      if (el && el.classList) el.classList.remove(HIGHLIGHT_CLASS);
    });
    const targetEl = refs.elementMap[optionLetter];
    if (!targetEl) {
      return;
    }
    targetEl.classList.add(HIGHLIGHT_CLASS);
    if (shouldScroll) {
      targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  function formatResultBadge(result) {
    if (!result) return "";
    if (result.kind === "tf_group" && result.correct_answers) {
      return Object.entries(result.correct_answers)
        .map(([k, v]) => `${k}:${v}`)
        .join(" ");
    }
    if (result.kind === "essay") {
      return "Đã soạn tự luận";
    }
    if (result.kind === "short" && result.correct_answer) {
      return result.correct_answer;
    }
    return `Đáp án ${result.correct_option}`;
  }

  function getKindLabel(kind) {
    if (kind === "tf_group") return "Đúng/Sai";
    if (kind === "short") return "Trả lời ngắn";
    if (kind === "essay") return "Tự luận";
    return "Trắc nghiệm";
  }

  function createButton(label, className, onClick) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.tabIndex = -1;
    btn.className = className;
    btn.textContent = label;
    btn.addEventListener("mousedown", (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      onClick(e);
    });
    return btn;
  }

  function renderQuestionList() {
    const overlay = document.getElementById(OVERLAY_ID);
    if (!overlay) {
      return;
    }

    const listEl = overlay.querySelector(".azt-ai-list");
    const countEl = overlay.querySelector(".azt-ai-count");
    const autoBadge = overlay.querySelector(".azt-ai-auto-pill");
    const autoFillBtn = overlay.querySelector(".azt-ai-btn-autofill");
    if (!listEl || !countEl || !autoBadge) {
      return;
    }

    state.isInternalMutation = true;
    countEl.textContent = `${state.questions.length} câu`;
    autoBadge.textContent = state.config.autoMode ? "Auto: ON" : "Auto: OFF";
    autoBadge.classList.toggle("is-on", state.config.autoMode);
    if (autoFillBtn) {
      autoFillBtn.textContent = state.config.autoFill ? "⚡ Auto điền: ON" : "Auto điền: OFF";
      autoFillBtn.classList.toggle("is-on", state.config.autoFill);
    }

    listEl.replaceChildren();
    if (state.questions.length === 0) {
      const empty = document.createElement("div");
      empty.className = "azt-ai-empty";
      empty.textContent = state.lastScanDebug
        ? `Chưa phát hiện câu hỏi (${state.lastScanDebug}).`
        : 'Chưa phát hiện câu hỏi trên trang này. Nhấn "Quét lại" khi đề thi hiển thị.';
      listEl.appendChild(empty);
      state.isInternalMutation = false;
      return;
    }

    for (const q of state.questions) {
      const card = document.createElement("div");
      card.className = "azt-ai-card";

      const topRow = document.createElement("div");
      topRow.className = "azt-ai-card-top";

      const meta = document.createElement("div");
      meta.className = "azt-ai-qmeta";

      const title = document.createElement("span");
      title.className = "azt-ai-qnum";
      title.textContent = `Câu ${q.questionNumber}`;
      meta.appendChild(title);

      const qTag = document.createElement("span");
      qTag.className = "azt-ai-qtag";
      qTag.textContent = getKindLabel(q.kind);
      meta.appendChild(qTag);

      if (q.images && q.images.length > 0) {
        const imgTag = document.createElement("span");
        imgTag.className = "azt-ai-img-tag";
        imgTag.textContent = `${q.images.length} ảnh`;
        meta.appendChild(imgTag);
      }

      const cached = getCachedEntry(q);
      const domAnswered = state.domAnswered.get(q.id);
      const isSolving = state.solvingIds.has(q.id);

      const statusEl = document.createElement("span");
      statusEl.className = "azt-ai-status";
      if (isSolving) {
        statusEl.textContent = "Đang giải...";
        statusEl.classList.add("is-loading");
      } else if (cached?.data) {
        statusEl.textContent = formatResultBadge(cached.data);
        statusEl.classList.add("is-done");
        statusEl.title = "Nhấn để điền nhanh đáp án này";
        statusEl.addEventListener("mousedown", (e) => {
          e.preventDefault();
          e.stopPropagation();
        });
        statusEl.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          quickFillAnswer(q.id, cached.data);
        });
      } else if (domAnswered) {
        statusEl.textContent = domAnswered.summary;
        statusEl.classList.add("is-answered");
        statusEl.title = "Câu này đã có đáp án sẵn trên trang — tự động bỏ qua để không giải lại";
      } else if (cached?.error) {
        statusEl.textContent = "Lỗi";
        statusEl.classList.add("is-error");
      } else {
        statusEl.textContent = "Chờ giải";
      }

      topRow.appendChild(meta);
      topRow.appendChild(statusEl);
      card.appendChild(topRow);

      const snippet = document.createElement("div");
      snippet.className = "azt-ai-snippet";
      const cleanPrompt = q.promptText.replace(/^(?:Câu|Question|Bài)\s*\d+(?:\s*\/\s*\d+)?\s*[:.]?\s*/i, "");
      const displayPrompt = cleanPrompt || (q.passageText ? `[Ngữ cảnh] ${q.passageText}` : "(Câu hỏi hình ảnh)");
      snippet.textContent = displayPrompt.slice(0, 110) + (displayPrompt.length > 110 ? "..." : "");
      card.appendChild(snippet);

      if (cached?.data) {
        if ((cached.data.kind === "essay" || cached.data.kind === "short") && cached.data.correct_answer) {
          if (cached.data.kind === "essay" || cached.data.correct_answer.length > 24) {
            const essayBox = document.createElement("div");
            essayBox.className = "azt-ai-essay-answer";
            essayBox.textContent = cached.data.correct_answer;
            card.appendChild(essayBox);
          }
        }

        const exp = document.createElement("div");
        exp.className = "azt-ai-explanation";
        exp.textContent = cached.data.short_explanation;
        card.appendChild(exp);

        const actions = document.createElement("div");
        actions.className = "azt-ai-actions";
        const fillLabel =
          cached.data.kind === "mcq"
            ? `Điền (${cached.data.correct_option})`
            : "Điền nhanh";
        actions.appendChild(
          createButton(fillLabel, "azt-ai-btn azt-ai-btn-primary", () => {
            quickFillAnswer(q.id, cached.data);
          })
        );
        if (cached.data.correct_answer) {
          actions.appendChild(
            createButton("Copy", "azt-ai-btn azt-ai-btn-secondary", () => {
              try {
                navigator.clipboard?.writeText(cached.data.correct_answer);
              } catch (_err) {
              }
            })
          );
        } else {
          actions.appendChild(
            createButton("Highlight", "azt-ai-btn azt-ai-btn-secondary", () => {
              highlightAnswer(q.id, cached.data, true);
            })
          );
        }
        actions.appendChild(
          createButton("Giải lại", "azt-ai-btn azt-ai-btn-ghost", () => {
            enqueueSolve(q, true);
          })
        );
        card.appendChild(actions);
      } else if (cached?.error) {
        const errBox = document.createElement("div");
        errBox.className = "azt-ai-error-text";
        errBox.textContent = cached.error;
        card.appendChild(errBox);

        const actions = document.createElement("div");
        actions.className = "azt-ai-actions";
        actions.appendChild(
          createButton("Thử lại", "azt-ai-btn azt-ai-btn-secondary", () => {
            enqueueSolve(q, true);
          })
        );
        card.appendChild(actions);
      } else if (domAnswered && !isSolving) {
        if (domAnswered.detail) {
          const exp = document.createElement("div");
          exp.className = "azt-ai-explanation";
          exp.textContent = `Đã làm trên trang: ${domAnswered.detail}`;
          card.appendChild(exp);
        }
        const actions = document.createElement("div");
        actions.className = "azt-ai-actions";
        actions.appendChild(
          createButton("Giải lại bằng AI", "azt-ai-btn azt-ai-btn-ghost", () => {
            enqueueSolve(q, true);
          })
        );
        card.appendChild(actions);
      } else if (!isSolving) {
        const actions = document.createElement("div");
        actions.className = "azt-ai-actions";
        actions.appendChild(
          createButton("Giải câu này", "azt-ai-btn azt-ai-btn-primary", () => {
            enqueueSolve(q, false);
          })
        );
        card.appendChild(actions);
      }

      listEl.appendChild(card);
    }
    state.isInternalMutation = false;
  }

  function buildSettingsPanel() {
    const panel = document.createElement("div");
    panel.className = "azt-ai-settings is-hidden";

    const stopBubble = (el) => {
      el.addEventListener("mousedown", (e) => e.stopPropagation());
      el.addEventListener("keydown", (e) => e.stopPropagation());
    };

    const provField = document.createElement("div");
    provField.className = "azt-ai-field";
    const provLabel = document.createElement("label");
    provLabel.textContent = "Nhà cung cấp AI";
    const provSelect = document.createElement("select");
    provSelect.className = "azt-ai-select";
    [
      ["kiraai", "KiraAI (OpenAI-Compatible)"],
      ["gemini", "Google Gemini"],
      ["openai", "OpenAI"]
    ].forEach(([val, text]) => {
      const opt = document.createElement("option");
      opt.value = val;
      opt.textContent = text;
      provSelect.appendChild(opt);
    });
    provSelect.value = state.config.provider;
    stopBubble(provSelect);
    provField.appendChild(provLabel);
    provField.appendChild(provSelect);

    const baseField = document.createElement("div");
    baseField.className = "azt-ai-field";
    const baseLabel = document.createElement("label");
    baseLabel.textContent = "API Base URL";
    const baseInput = document.createElement("input");
    baseInput.type = "text";
    baseInput.className = "azt-ai-input";
    baseInput.placeholder = DEFAULT_CONFIG.apiBaseUrl;
    baseInput.value = state.config.apiBaseUrl;
    stopBubble(baseInput);
    baseField.appendChild(baseLabel);
    baseField.appendChild(baseInput);

    const modelField = document.createElement("div");
    modelField.className = "azt-ai-field";
    const modelLabel = document.createElement("label");
    modelLabel.textContent = "Model AI";
    const modelInput = document.createElement("input");
    modelInput.type = "text";
    modelInput.className = "azt-ai-input";
    modelInput.setAttribute("list", "azota-ai-model-list");
    const datalist = document.createElement("datalist");
    datalist.id = "azota-ai-model-list";
    stopBubble(modelInput);
    modelField.appendChild(modelLabel);
    modelField.appendChild(modelInput);
    modelField.appendChild(datalist);

    const keyField = document.createElement("div");
    keyField.className = "azt-ai-field";
    const keyLabel = document.createElement("label");
    keyLabel.textContent = "API Key";
    const keyRow = document.createElement("div");
    keyRow.className = "azt-ai-key-row";
    const keyInput = document.createElement("input");
    keyInput.type = "password";
    keyInput.className = "azt-ai-input";
    keyInput.placeholder = "Nhập API Key...";
    keyInput.value = state.config.apiKey;
    stopBubble(keyInput);
    const toggleVisBtn = createButton("Hiện", "azt-ai-btn azt-ai-btn-secondary", () => {
      const isPwd = keyInput.type === "password";
      keyInput.type = isPwd ? "text" : "password";
      toggleVisBtn.textContent = isPwd ? "Ẩn" : "Hiện";
    });
    keyRow.appendChild(keyInput);
    keyRow.appendChild(toggleVisBtn);
    keyField.appendChild(keyLabel);
    keyField.appendChild(keyRow);

    const footer = document.createElement("div");
    footer.className = "azt-ai-settings-footer";
    const msgEl = document.createElement("span");
    msgEl.className = "azt-ai-settings-msg";
    const clearCacheBtn = createButton("Xóa cache", "azt-ai-btn azt-ai-btn-ghost", () => {
      clearPersistedCache();
      renderQuestionList();
      msgEl.textContent = "Đã xóa cache!";
      setTimeout(() => {
        if (!state.disposed) {
          msgEl.textContent = "";
        }
      }, 2000);
    });
    const saveBtn = createButton("Lưu cấu hình", "azt-ai-btn azt-ai-btn-primary", () => {
      state.config = {
        ...state.config,
        provider: provSelect.value,
        apiBaseUrl: baseInput.value.trim() || DEFAULT_CONFIG.apiBaseUrl,
        model: modelInput.value.trim() || (MODELS_BY_PROVIDER[provSelect.value]?.[0] || DEFAULT_CONFIG.model),
        apiKey: keyInput.value.trim()
      };
      saveConfigToStorage(state.config);
      msgEl.textContent = "Đã lưu!";
      setTimeout(() => {
        if (!state.disposed) {
          msgEl.textContent = "";
        }
      }, 2000);
    });
    footer.appendChild(msgEl);
    footer.appendChild(clearCacheBtn);
    footer.appendChild(saveBtn);

    const syncProviderUi = (provider, selectedModel) => {
      baseField.classList.toggle("is-hidden", provider !== "kiraai");
      const list = MODELS_BY_PROVIDER[provider] || MODELS_BY_PROVIDER.kiraai;
      datalist.replaceChildren();
      for (const m of list) {
        const opt = document.createElement("option");
        opt.value = m;
        datalist.appendChild(opt);
      }
      modelInput.value = (selectedModel || "").trim() || list[0];
    };

    provSelect.addEventListener("change", () => {
      if (provSelect.value === "kiraai" && !baseInput.value.trim()) {
        baseInput.value = DEFAULT_CONFIG.apiBaseUrl;
      }
      syncProviderUi(provSelect.value, "");
    });

    syncProviderUi(state.config.provider, state.config.model);

    panel.appendChild(provField);
    panel.appendChild(baseField);
    panel.appendChild(modelField);
    panel.appendChild(keyField);
    panel.appendChild(footer);
    return panel;
  }

  function injectStyles() {
    document.getElementById(STYLE_ID)?.remove();
    const styleEl = document.createElement("style");
    styleEl.id = STYLE_ID;
    styleEl.textContent = CSS_TEXT;
    (document.head || document.documentElement).appendChild(styleEl);
  }

  function buildOverlay() {
    document.getElementById(OVERLAY_ID)?.remove();

    const overlay = document.createElement("div");
    overlay.id = OVERLAY_ID;

    const header = document.createElement("div");
    header.className = "azt-ai-header";

    const brand = document.createElement("div");
    brand.className = "azt-ai-brand";

    const dot = document.createElement("span");
    dot.className = "azt-ai-dot";

    const title = document.createElement("span");
    title.className = "azt-ai-title";
    title.textContent = "Quiz AI";

    const sitePill = document.createElement("span");
    sitePill.className = "azt-ai-site-pill";
    sitePill.textContent = state.site.label;
    sitePill.title = window.location?.hostname || "";

    const countBadge = document.createElement("span");
    countBadge.className = "azt-ai-count";
    countBadge.textContent = "0 câu";

    const autoPill = document.createElement("button");
    autoPill.type = "button";
    autoPill.tabIndex = -1;
    autoPill.className = "azt-ai-auto-pill";
    autoPill.title = "Bật/Tắt tự động giải khi phát hiện câu mới";
    autoPill.textContent = state.config.autoMode ? "Auto: ON" : "Auto: OFF";
    autoPill.classList.toggle("is-on", state.config.autoMode);
    autoPill.addEventListener("mousedown", (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
    autoPill.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      state.config.autoMode = !state.config.autoMode;
      saveConfigToStorage(state.config);
      renderQuestionList();
      if (state.config.autoMode) {
        solveAllUnsolved();
      }
    });

    brand.appendChild(dot);
    brand.appendChild(title);
    brand.appendChild(sitePill);
    brand.appendChild(countBadge);
    brand.appendChild(autoPill);

    const controls = document.createElement("div");
    controls.className = "azt-ai-header-controls";

    const settingsPanel = buildSettingsPanel();

    const settingsBtn = createButton("⚙", "azt-ai-icon-btn", () => {
      state.settingsOpen = !state.settingsOpen;
      settingsPanel.classList.toggle("is-hidden", !state.settingsOpen);
      settingsBtn.classList.toggle("is-active", state.settingsOpen);
    });
    settingsBtn.title = "Cài đặt API / Model";

    const collapseBtn = createButton("—", "azt-ai-icon-btn", () => {
      state.collapsed = !state.collapsed;
      overlay.classList.toggle("is-collapsed", state.collapsed);
      collapseBtn.textContent = state.collapsed ? "+" : "—";
    });
    collapseBtn.title = "Thu gọn / Mở rộng";

    const closeBtn = createButton("×", "azt-ai-icon-btn", () => {
      if (typeof window.__azotaAiCleanup === "function") {
        window.__azotaAiCleanup();
      }
    });
    closeBtn.title = "Đóng Quiz AI";

    controls.appendChild(settingsBtn);
    controls.appendChild(collapseBtn);
    controls.appendChild(closeBtn);
    header.appendChild(brand);
    header.appendChild(controls);

    const toolbar = document.createElement("div");
    toolbar.className = "azt-ai-toolbar";
    toolbar.appendChild(
      createButton("Quét lại", "azt-ai-btn azt-ai-btn-secondary", () => {
        scanDomQuestions();
      })
    );
    toolbar.appendChild(
      createButton("Giải tất cả", "azt-ai-btn azt-ai-btn-primary", () => {
        if (state.questions.length === 0) {
          scanDomQuestions();
        }
        if (state.config.autoFill) {
          state.continuousAutoSolve = true;
          state.autoTabHopCount = 0;
          for (const q of state.questions) {
            const cached = getCachedEntry(q);
            if (cached?.data && !state.autoFilledIds.has(q.id)) {
              handleAutoFillForQuestion(q, cached.data);
            }
          }
          if (state.questions.length === 1) {
            const singleQ = state.questions[0];
            if (state.domAnswered.has(singleQ.id) && !getCachedEntry(singleQ)?.data && state.lastAutoTabbedFromId !== singleQ.id) {
              scheduleAutoAdvanceTab(singleQ.id);
            }
          }
        }
        solveAllUnsolved();
      })
    );
    toolbar.appendChild(
      createButton("Điền hết", "azt-ai-btn azt-ai-btn-ghost", () => {
        quickFillAllSolved();
      })
    );

    const autoFillBar = document.createElement("div");
    autoFillBar.className = "azt-ai-autofill-bar";
    const autoFillBtn = createButton(
      state.config.autoFill ? "⚡ Auto điền: ON" : "Auto điền: OFF",
      `azt-ai-btn-autofill${state.config.autoFill ? " is-on" : ""}`,
      () => {
        state.config.autoFill = !state.config.autoFill;
        saveConfigToStorage(state.config);
        if (!state.config.autoFill) {
          state.continuousAutoSolve = false;
          clearAutoTabTimer();
        } else {
          state.continuousAutoSolve = true;
          state.autoTabHopCount = 0;
          state.lastAutoTabbedFromId = "";
        }
        renderQuestionList();

        if (state.config.autoFill) {
          for (const q of state.questions) {
            const cached = getCachedEntry(q);
            if (cached?.data && !state.autoFilledIds.has(q.id)) {
              handleAutoFillForQuestion(q, cached.data);
            }
          }
          if (state.questions.length === 1) {
            const singleQ = state.questions[0];
            if (state.domAnswered.has(singleQ.id) && !getCachedEntry(singleQ)?.data) {
              scheduleAutoAdvanceTab(singleQ.id);
            }
          }
          if (state.config.autoMode) {
            solveAllUnsolved();
          }
        }
      }
    );
    autoFillBtn.title = "Khi AI trả kết quả câu nào sẽ tự điền luôn; trang 1 tab 1 câu sẽ tự chuyển tab";
    const autoFillHint = document.createElement("span");
    autoFillHint.className = "azt-ai-autofill-hint";
    autoFillHint.textContent = "Tự điền & chuyển tab 1 câu";
    autoFillBar.appendChild(autoFillBtn);
    autoFillBar.appendChild(autoFillHint);

    const body = document.createElement("div");
    body.className = "azt-ai-body";
    const list = document.createElement("div");
    list.className = "azt-ai-list";
    body.appendChild(settingsPanel);
    body.appendChild(toolbar);
    body.appendChild(autoFillBar);
    body.appendChild(list);

    overlay.appendChild(header);
    overlay.appendChild(body);
    document.body.appendChild(overlay);

    let dragging = false;
    let offsetX = 0;
    let offsetY = 0;

    header.addEventListener("mousedown", (e) => {
      if (e.target.closest("button")) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      dragging = true;
      const rect = overlay.getBoundingClientRect();
      offsetX = e.clientX - rect.left;
      offsetY = e.clientY - rect.top;
      overlay.style.right = "auto";
      overlay.style.left = `${rect.left}px`;
      overlay.style.top = `${rect.top}px`;
    });

    const onMouseMove = (e) => {
      if (!dragging) {
        return;
      }
      const maxX = Math.max(0, window.innerWidth - overlay.offsetWidth);
      const maxY = Math.max(0, window.innerHeight - 48);
      const nextX = Math.min(Math.max(0, e.clientX - offsetX), maxX);
      const nextY = Math.min(Math.max(0, e.clientY - offsetY), maxY);
      overlay.style.left = `${nextX}px`;
      overlay.style.top = `${nextY}px`;
    };

    const onMouseUp = () => {
      dragging = false;
    };

    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);

    state.removeDragListeners = () => {
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    };
  }

  function startObserver() {
    const isIgnoredTimerTarget = (el) => {
      if (!el || !(el instanceof Element)) return false;
      return Boolean(el.closest("#exam-timer, #quiz-timer, #event-countdown, #maint-countdown, .timer-badge"));
    };

    const observer = new MutationObserver((mutations) => {
      if (state.isInternalMutation || state.disposed) {
        return;
      }
      const relevant = mutations.some((m) => {
        const target = m.target;
        const el = target instanceof Element ? target : target?.parentElement;
        if (el && (isExtensionNode(el) || isIgnoredTimerTarget(el))) {
          return false;
        }
        if (m.type === "attributes") {
          return Boolean(
            el &&
            (el.classList?.contains("view") || el.id === "fc-essay-panel" || el.id === "fc-wrong-panel")
          );
        }
        return true;
      });
      if (relevant) {
        scheduleScan();
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style"]
    });
    state.observer = observer;

    const onNav = () => scheduleScan();
    window.addEventListener("popstate", onNav);
    window.addEventListener("hashchange", onNav);
    state.removeNavListeners = () => {
      window.removeEventListener("popstate", onNav);
      window.removeEventListener("hashchange", onNav);
    };
  }

  window.__azotaAiCleanup = () => {
    state.disposed = true;
    state.continuousAutoSolve = false;
    clearAutoTabTimer();
    if (state.scanTimer) {
      clearTimeout(state.scanTimer);
    }
    if (state.observer) {
      state.observer.disconnect();
    }
    if (state.removeDragListeners) {
      state.removeDragListeners();
    }
    if (state.removeNavListeners) {
      state.removeNavListeners();
    }
    document.getElementById(OVERLAY_ID)?.remove();
    document.getElementById(STYLE_ID)?.remove();
    document.querySelectorAll(`.${DOT_CLASS}`).forEach((el) => el.remove());
    document.querySelectorAll(`.${HIGHLIGHT_CLASS}`).forEach((el) => el.classList.remove(HIGHLIGHT_CLASS));
    document.querySelectorAll(`.${DOT_HOST_CLASS}`).forEach((el) => el.classList.remove(DOT_HOST_CLASS));
  };

  function init() {
    if (state.disposed || !document.body) {
      return;
    }
    injectStyles();
    buildOverlay();
    scanDomQuestions();
    startObserver();
  }

  if (document.body) {
    init();
  } else {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  }
})();