/* Identity Desk — Reference Layout SPA (Matte Charcoal & Warm Paper)
 * Single unified record selector with stable-ID deduplication drives:
 *   Overview totals/table, Activity Monitor timeline, and Reports findings register.
 * Sample records (source: 'sample') stay strictly separated from actual local checks (source: 'actual').
 * Missing values always render "No data available" — never invented scores, accuracy, or fake success.
 * Entered passwords are NEVER stored, logged, or transmitted.
 */

(function () {
  'use strict';

  var DATA = window.ID_DATA;
  var ENGINE = window.ID_ENGINE;
  var NO_DATA = 'No data available';

  var SETTINGS_KEY = 'identity-desk-v3-settings';
  var HISTORY_KEY = 'identity-desk-v2-history';

  var DEFAULT_SETTINGS = {
    theme: 'light',
    sidebarCollapsed: false,
    density: 'comfortable',
    reduceMotion: false,
    includeSampleRecords: true,
    saveActualHistory: true,
    simulateLoading: false
  };

  var ICONS = {
    overview: '<rect x="3" y="3" width="7" height="7" rx="1.2"/><rect x="14" y="3" width="7" height="7" rx="1.2"/><rect x="3" y="14" width="7" height="7" rx="1.2"/><rect x="14" y="14" width="7" height="7" rx="1.2"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.1 0l2.8-2.8a5 5 0 0 0-7.1-7.1L11.3 4.6"/><path d="M14 11a5 5 0 0 0-7.1 0L4.1 13.8a5 5 0 0 0 7.1 7.1l1.5-1.5"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/><circle cx="12" cy="16" r="1"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM19 14h2v2h-2zM14 19h2v2h-2zM18 18h3v3h-3z"/>',
    activity: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
    report: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h6"/>',
    cpu: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.2.6.8 1 1.5 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    alert: '<path d="M12 4l9 16H3L12 4z"/><path d="M12 10v4M12 17h.01"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8.5 12.2l2.4 2.4 4.8-4.8"/>',
    xcircle: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    upload: '<path d="M12 16V4M8 8l4-4 4 4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
    download: '<path d="M12 4v12M8 12l4 4 4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
    printer: '<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="1.5"/><path d="M7 14h10v6H7z"/>',
    refresh: '<path d="M20 11a8 8 0 1 0 2 5.3"/><path d="M20 4v7h-7"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="1.5"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
    eye: '<path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.6"/>',
    eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c6 0 9.5 6 9.5 6a16.8 16.8 0 0 1-3.3 4"/><path d="M6.4 6.7A16.5 16.5 0 0 0 2.5 12s3.5 6 9.5 6c1.5 0 2.9-.3 4.1-.9"/>',
    empty: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 13h4l2 2h4l2-2h4"/>'
  };

  var ROUTES = [
    { id: 'overview', title: 'Overview', icon: 'overview' },
    { id: 'url', title: 'URL analysis', icon: 'link' },
    { id: 'password', title: 'Password assessment', icon: 'lock' },
    { id: 'qr', title: 'QR scanner', icon: 'qr' },
    { id: 'activity', title: 'Activity monitor', icon: 'activity' },
    { id: 'reports', title: 'Reports', icon: 'report' },
    { id: 'model', title: 'Model information', icon: 'cpu' },
    { id: 'settings', title: 'Settings', icon: 'settings' }
  ];
  var ROUTE_MAP = {};
  ROUTES.forEach(function (r) { ROUTE_MAP[r.id] = r; });

  var state = {
    route: 'overview',
    settings: loadSettings(),
    actualRecords: loadActualRecords(),
    storageError: null,
    previewState: 'normal',

    // Overview table state (ephemeral UI state)
    ovQuery: '',
    ovRisk: 'all',
    ovSortKey: 'id',
    ovSortDir: 'asc',
    ovPage: 1,
    ovPageSize: 5,

    // URL Analysis
    urlInput: '',
    urlLoading: false,
    urlError: null,
    urlResult: null,
    urlIsSampleInput: false,
    urlMlResult: null,
    urlFusionResult: null,
    urlMlError: null,
    urlMlLoading: false,
    apiAvailable: false,

    // Password Assessment (never stored or transmitted)
    pwdVisible: false,
    pwdLoading: false,
    pwdError: null,
    pwdResult: null,
    pwdMlResult: null,
    pwdIsExample: false,
    pwdBrowserWeights: null,

    // QR Scanner
    qrLoading: false,
    qrError: null,
    qrPreviewUrl: null,
    qrFileMeta: null,
    qrResult: null,
    qrMlResult: null,
    qrMlError: null,
    qrMlLoading: false,
    qrIsSampleInput: false,
    qrRev: 0,

    // Activity Monitor filters
    actSource: 'all',
    actCategory: 'all',
    actRisk: 'all',
    actQuery: '',
    actSelectedId: null,
    actLoading: false,

    // Reports filters
    repSource: 'all',
    repRisk: 'all',
    repExpandedId: null,

    // Inline confirmation
    confirmAction: null,

    // Live model artifact & evaluation report verification (all 4 models)
    secModelChecked: false,
    secModels: {},
    secModelVerified: false,
    secModelManifest: null,
    secModelError: null
  };

  // Pure-JS mirror of ml_lab/pwd_estimator.py — executes 100% locally in browser memory.
  // Entered passwords are NEVER transmitted to any server, logged, or stored.
  function predictPwdLocal(raw, w) {
    if (!w || !w.coef || !w.mean || !w.scale || !raw) return null;
    var s = String(raw);
    var n = s.length;
    if (!n) return null;
    var lower = 0, upper = 0, digit = 0, i, j, k;
    var freq = Object.create(null);
    for (i = 0; i < n; i++) {
      var ch = s[i];
      if (ch >= 'a' && ch <= 'z') lower++;
      else if (ch >= 'A' && ch <= 'Z') upper++;
      else if (ch >= '0' && ch <= '9') digit++;
      freq[ch] = (freq[ch] || 0) + 1;
    }
    var symbol = Math.max(0, n - lower - upper - digit);
    var hasL = lower > 0 ? 1 : 0, hasU = upper > 0 ? 1 : 0, hasD = digit > 0 ? 1 : 0, hasS = symbol > 0 ? 1 : 0;
    var keys = Object.keys(freq);
    var uniqRatio = keys.length / n;
    var ent = 0;
    for (i = 0; i < keys.length; i++) { var p = freq[keys[i]] / n; ent -= p * Math.log2(p); }
    var maxRun = 1, cur = 1;
    for (i = 1; i < n; i++) {
      if (s[i] === s[i - 1]) { cur++; if (cur > maxRun) maxRun = cur; } else cur = 1;
    }
    var hasRepBlock = 0;
    for (k = 2; k <= 5 && !hasRepBlock; k++) {
      for (i = 0; i <= n - 2 * k; i++) {
        if (s.slice(i, i + k) === s.slice(i + k, i + 2 * k)) { hasRepBlock = 1; break; }
      }
    }
    var sl = s.toLowerCase();
    var hasSeq = 0;
    for (i = 0; i <= n - 3; i++) {
      var a = sl[i], b = sl[i + 1], c = sl[i + 2];
      var alnum = /^[a-z0-9]{3}$/.test(a + b + c);
      if (alnum) {
        var c0 = a.charCodeAt(0), c1 = b.charCodeAt(0), c2 = c.charCodeAt(0);
        if ((c1 === c0 + 1 && c2 === c1 + 1) || (c1 === c0 - 1 && c2 === c1 - 1)) { hasSeq = 1; break; }
      }
    }
    var hasKbd = (w.kbd_walks || []).some(function (wk) { return sl.indexOf(wk) >= 0; }) ? 1 : 0;
    var folded = sl.replace(/[@4]/g, 'a').replace(/3/g, 'e').replace(/[1!]/g, 'i').replace(/0/g, 'o').replace(/[$5]/g, 's').replace(/7/g, 't');
    var commonHit = (w.common_tokens || []).some(function (tk) { return folded.indexOf(tk) >= 0; }) ? 1 : 0;
    var fx = [
      n, uniqRatio, hasL, hasU, hasD, hasS,
      lower / n, upper / n, digit / n, symbol / n,
      hasL + hasU + hasD + hasS, ent, n * ent,
      maxRun, hasRepBlock, hasSeq, hasKbd, commonHit
    ];
    var z = fx.map(function (v, idx) { return (v - w.mean[idx]) / (w.scale[idx] || 1); });
    var logits = w.coef.map(function (row, ci) {
      var sum = w.intercept[ci];
      for (j = 0; j < row.length; j++) sum += row[j] * z[j];
      return sum;
    });
    var mx = Math.max.apply(null, logits);
    var ex = logits.map(function (v) { return Math.exp(v - mx); });
    var denom = ex.reduce(function (acc, v) { return acc + v; }, 0);
    var probs = ex.map(function (v) { return v / denom; });
    var best = 0;
    for (i = 1; i < probs.length; i++) if (probs[i] > probs[best]) best = i;
    var score100 = 0;
    for (i = 0; i < probs.length; i++) score100 += probs[i] * (i * 25);
    return {
      label: (w.class_labels && w.class_labels[best]) || ('Class ' + best),
      classIndex: best,
      confidence: Math.round(probs[best] * 1000) / 10,
      score100: Math.round(score100 * 10) / 10,
      version: w.version,
      runId: w.run_id
    };
  }

  function verifiedModelCount() {
    var keys = Object.keys(state.secModels || {});
    var n = 0;
    keys.forEach(function (k) { if (state.secModels[k] && state.secModels[k].verified) n++; });
    return n;
  }

  // ---------- Integrity helpers ----------
  function hasValue(v) {
    if (v === null || v === undefined) return false;
    if (typeof v === 'number') return Number.isFinite(v);
    if (typeof v === 'string') return v.trim().length > 0;
    return true;
  }

  function orNoData(v) {
    return hasValue(v) ? String(v) : NO_DATA;
  }

  function dedupeById(records) {
    var seen = new Map();
    var duplicates = 0;
    if (!Array.isArray(records)) return { items: [], duplicatesRemoved: 0 };
    records.forEach(function (rec) {
      if (!rec || typeof rec.id !== 'string' || !rec.id.trim()) return;
      var key = rec.id.trim();
      if (seen.has(key)) {
        duplicates++;
        return;
      }
      seen.set(key, rec);
    });
    return { items: Array.from(seen.values()), duplicatesRemoved: duplicates };
  }

  function getUnifiedDataset() {
    var raw = [];
    // Actual local checks come first so they win if an ID ever collided
    state.actualRecords.forEach(function (r) {
      raw.push(Object.assign({}, r, { source: 'actual' }));
    });
    if (state.settings.includeSampleRecords && Array.isArray(DATA.sampleRecords)) {
      DATA.sampleRecords.forEach(function (r) {
        raw.push(Object.assign({}, r, { source: 'sample' }));
      });
    }
    var deduped = dedupeById(raw);
    deduped.items.sort(function (a, b) {
      var ta = typeof a.timestamp === 'number' && Number.isFinite(a.timestamp) ? a.timestamp : -Infinity;
      var tb = typeof b.timestamp === 'number' && Number.isFinite(b.timestamp) ? b.timestamp : -Infinity;
      return tb - ta;
    });
    var actualCount = 0;
    var sampleCount = 0;
    deduped.items.forEach(function (r) {
      if (r.source === 'actual') actualCount++;
      else if (r.source === 'sample') sampleCount++;
    });
    return {
      records: deduped.items,
      duplicatesRemoved: deduped.duplicatesRemoved,
      actualCount: actualCount,
      sampleCount: sampleCount
    };
  }

  function bucketRisk(r) {
    if (!r || !hasValue(r.risk)) return 'unknown';
    var risk = String(r.risk).toLowerCase();
    if (risk === 'critical') return 'critical';
    if (risk === 'warning') return 'warning';
    if (risk === 'low' || risk === 'normal') return 'low';
    return 'unknown';
  }

  function riskWeight(r) {
    var risk = hasValue(r && r.risk) ? String(r.risk).toLowerCase() : '';
    if (risk === 'critical') return 3;
    if (risk === 'warning') return 2;
    if (risk === 'low') return 1;
    if (risk === 'normal') return 0;
    return -1;
  }

  function compareIds(a, b) {
    var ma = /^([A-Za-z]+)-(\d+)$/.exec(a);
    var mb = /^([A-Za-z]+)-(\d+)$/.exec(b);
    if (ma && mb && ma[1] === mb[1]) return Number(ma[2]) - Number(mb[2]);
    return String(a).localeCompare(String(b));
  }

  function computeCounts(records) {
    var critical = 0, warning = 0, low = 0, unknown = 0;
    records.forEach(function (r) {
      var b = bucketRisk(r);
      if (b === 'critical') critical++;
      else if (b === 'warning') warning++;
      else if (b === 'low') low++;
      else unknown++;
    });
    return { total: records.length, critical: critical, warning: warning, low: low, unknown: unknown };
  }

  function getVerifiedScore() {
    return (typeof DATA.securityScore === 'number' && Number.isFinite(DATA.securityScore) && DATA.securityScore >= 0 && DATA.securityScore <= 100)
      ? DATA.securityScore
      : null;
  }

  function getUniqueModels() {
    return dedupeById(Array.isArray(DATA.models) ? DATA.models : []).items;
  }

  function shortTimeLabel(r) {
    if (hasValue(r.timeLabel)) return String(r.timeLabel).replace(/^Sample · /, '');
    return formatTime(r.timestamp);
  }

  // ---------- Storage ----------
  function loadSettings() {
    var merged = Object.assign({}, DEFAULT_SETTINGS);
    try {
      var raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return merged;
      var p = JSON.parse(raw);
      if (p && typeof p === 'object') {
        if (p.theme === 'dark' || p.theme === 'light' || p.theme === 'system') merged.theme = p.theme;
        if (typeof p.sidebarCollapsed === 'boolean') merged.sidebarCollapsed = p.sidebarCollapsed;
        if (p.density === 'comfortable' || p.density === 'compact') merged.density = p.density;
        if (typeof p.reduceMotion === 'boolean') merged.reduceMotion = p.reduceMotion;
        if (typeof p.includeSampleRecords === 'boolean') merged.includeSampleRecords = p.includeSampleRecords;
        else if (typeof p.showDemoData === 'boolean') merged.includeSampleRecords = p.showDemoData;
        if (typeof p.saveActualHistory === 'boolean') merged.saveActualHistory = p.saveActualHistory;
        if (typeof p.simulateLoading === 'boolean') merged.simulateLoading = p.simulateLoading;
      }
    } catch (e) { /* keep defaults */ }
    return merged;
  }

  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
      state.storageError = null;
    } catch (e) {
      state.storageError = 'Browser storage unavailable; preferences apply to this session only.';
    }
  }

  function loadActualRecords() {
    try {
      var raw = localStorage.getItem(HISTORY_KEY);
      if (!raw) return [];
      var arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return [];
      var valid = arr.filter(function (r) {
        return r && typeof r.id === 'string' && r.id.trim() && (r.category === 'url' || r.category === 'qr') && typeof r.result === 'string';
      });
      return dedupeById(valid).items.slice(0, 30);
    } catch (e) { return []; }
  }

  function saveActualRecords() {
    try {
      var deduped = dedupeById(state.actualRecords).items.slice(0, 30);
      state.actualRecords = deduped;
      localStorage.setItem(HISTORY_KEY, JSON.stringify(deduped));
      state.storageError = null;
    } catch (e) {
      state.storageError = 'Could not save actual check records in browser storage.';
    }
  }

  function recordActualCheck(category, tone, resultText, target, summary, rule) {
    // Hard invariant: never store password entries
    if (category === 'password' || !state.settings.saveActualHistory) return;
    var risk = tone === 'danger' ? 'critical' : tone === 'warn' ? 'warning' : (tone === 'pass' || tone === 'info') ? 'low' : null;
    var ts = Date.now();
    var id = 'ACT-' + ts.toString(36).toUpperCase() + '-' + Math.floor(Math.random() * 100);
    state.actualRecords.unshift({
      id: id,
      source: 'actual',
      category: category,
      checkType: category === 'qr' ? 'QR Scan' : 'URL Analysis',
      result: resultText,
      target: hasValue(target) ? String(target).slice(0, 140) : null,
      risk: risk,
      timeLabel: formatTime(ts),
      timestamp: ts,
      summary: summary || null,
      recommendation: tone === 'danger' || tone === 'warn'
        ? 'Review flagged structural issues before opening the destination.'
        : 'Confirm site ownership if entering sensitive information.',
      rule: rule || null
    });
    saveActualRecords();
  }

  // ---------- DOM helpers ----------
  function icon(name, size) {
    var sz = size || 16;
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', String(sz));
    svg.setAttribute('height', String(sz));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = ICONS[name] || ICONS.info;
    return svg;
  }

  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === undefined || v === null || v === false) return;
        if (k === 'class') n.className = v;
        else if (k === 'text') n.textContent = String(v);
        else if (k.indexOf('on') === 0 && typeof v === 'function') n.addEventListener(k.slice(2).toLowerCase(), v);
        else if (v === true) n.setAttribute(k, '');
        else n.setAttribute(k, String(v));
      });
    }
    if (children !== undefined && children !== null) {
      (Array.isArray(children) ? children : [children]).forEach(function (c) {
        if (c === undefined || c === null || c === false) return;
        n.appendChild((typeof c === 'string' || typeof c === 'number') ? document.createTextNode(String(c)) : c);
      });
    }
    return n;
  }

  function sourceBadge(src) {
    if (src === 'actual') return el('span', { class: 'badge badge-actual', text: 'Actual' });
    return el('span', { class: 'badge badge-sample', text: 'Sample' });
  }

  function riskPill(risk) {
    var b = bucketRisk({ risk: risk });
    var level = hasValue(risk) ? String(risk).toLowerCase() : 'unknown';
    if (b === 'unknown') return el('span', { class: 'risk-pill', 'data-level': 'unknown', text: NO_DATA });
    var label = level === 'critical' ? 'Critical' : level === 'warning' ? 'Warning' : level === 'normal' ? 'Normal' : 'Low';
    return el('span', { class: 'risk-pill', 'data-level': level, text: label });
  }

  function categoryIcon(cat) {
    if (cat === 'url') return 'link';
    if (cat === 'password') return 'lock';
    if (cat === 'qr') return 'qr';
    return 'activity';
  }

  function formatTime(ts) {
    if (typeof ts !== 'number' || !Number.isFinite(ts) || Math.abs(ts) > 8.64e15) return NO_DATA;
    var d = new Date(ts);
    if (isNaN(d.getTime())) return NO_DATA;
    return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function formatBytes(b) {
    if (!Number.isFinite(b) || b < 0) return NO_DATA;
    if (b < 1024) return b + ' B';
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
    return (b / (1024 * 1024)).toFixed(2) + ' MB';
  }

  function csvCell(v) {
    var s = hasValue(v) ? String(v) : NO_DATA;
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function announce(msg) {
    var sr = document.getElementById('sr-status');
    if (!sr) return;
    sr.textContent = '';
    window.setTimeout(function () { sr.textContent = msg; }, 20);
  }

  function toast(msg, tone) {
    var region = document.getElementById('toast-region');
    if (!region) return;
    var t = el('div', { class: 'toast', 'data-tone': tone || 'info' }, [
      icon(tone === 'error' ? 'xcircle' : tone === 'success' ? 'check' : 'info', 14),
      el('span', { text: msg })
    ]);
    region.appendChild(t);
    announce(msg);
    window.setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 3000);
  }

  function copyText(text, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast((label || 'Text') + ' copied.', 'success'); }).catch(function () { fallbackCopy(text, label); });
    } else fallbackCopy(text, label);
  }

  function fallbackCopy(text, label) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      toast(ok ? (label || 'Text') + ' copied.' : 'Clipboard denied.', ok ? 'success' : 'error');
    } catch (e) { toast('Clipboard denied.', 'error'); }
  }

  function downloadFile(name, mime, content) {
    var blob = new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast('Downloaded ' + name, 'success');
  }

  function getDelay() {
    if (!state.settings.simulateLoading || state.settings.reduceMotion) return 0;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;
    return 220;
  }

  function revokeQrPreview() {
    if (state.qrPreviewUrl) { URL.revokeObjectURL(state.qrPreviewUrl); state.qrPreviewUrl = null; }
  }

  function resolvedTheme() {
    if (state.settings.theme === 'system') {
      return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
    }
    return state.settings.theme;
  }

  function applySettingsToDom() {
    var t = resolvedTheme();
    document.documentElement.setAttribute('data-theme', t);
    document.documentElement.setAttribute('data-density', state.settings.density);
    if (state.settings.reduceMotion) document.documentElement.setAttribute('data-motion', 'reduced');
    else document.documentElement.removeAttribute('data-motion');

    document.getElementById('app').setAttribute('data-sidebar', state.settings.sidebarCollapsed ? 'collapsed' : 'expanded');
    var col = document.getElementById('sidebar-collapse');
    col.setAttribute('aria-expanded', String(!state.settings.sidebarCollapsed));
    col.setAttribute('aria-label', state.settings.sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar');
    col.setAttribute('title', state.settings.sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar');

    var tb = document.getElementById('theme-toggle');
    var nextLabel = t === 'light' ? 'Dark mode' : 'Light mode';
    var ariaLbl = t === 'light' ? 'Switch to dark mode' : 'Switch to light mode';
    tb.setAttribute('aria-label', ariaLbl);
    tb.setAttribute('title', ariaLbl);
    var themeLbl = document.getElementById('theme-label');
    if (themeLbl) themeLbl.textContent = nextLabel;

    var pill = document.getElementById('demo-pill');
    var pillText = pill.querySelector('.demo-pill-text');
    if (state.settings.includeSampleRecords) {
      pill.setAttribute('data-mode', 'sample');
      pillText.textContent = 'Sample data';
    } else {
      pill.setAttribute('data-mode', 'actual');
      pillText.textContent = 'Actual local only';
    }

    var ds = state.previewState === 'empty' ? { records: [] } : getUnifiedDataset();
    var stLine = document.getElementById('topbar-status-line');
    var stSub = document.getElementById('topbar-status-sub');
    var sbVer = document.getElementById('sidebar-version');
    if (stLine) stLine.textContent = state.apiAvailable ? 'Local + URL ML' : 'Local rules';
    if (stSub) stSub.textContent = ds.records.length + (ds.records.length === 1 ? ' record' : ' records');
    if (sbVer) sbVer.textContent = state.apiAvailable ? 'API connected' : 'Offline rules';
  }

  function renderSidebar() {
    var nav = document.getElementById('sidebar-nav');
    nav.replaceChildren();
    ROUTES.forEach(function (r) {
      nav.appendChild(el('a', {
        class: 'nav-item',
        href: '#/' + r.id,
        'aria-current': state.route === r.id ? 'page' : null,
        title: r.title,
        onClick: function () { closeMobileNav(false); }
      }, [icon(r.icon, 22), el('span', { class: 'nav-label', text: r.title })]));
    });
  }

  function openMobileNav() {
    document.getElementById('app').classList.add('mobile-nav-open');
    document.getElementById('sidebar-backdrop').hidden = false;
    document.getElementById('mobile-menu').setAttribute('aria-expanded', 'true');
    document.getElementById('sidebar-close-mobile').focus();
  }

  function closeMobileNav(restoreFocus) {
    var app = document.getElementById('app');
    if (!app.classList.contains('mobile-nav-open')) return;
    app.classList.remove('mobile-nav-open');
    document.getElementById('sidebar-backdrop').hidden = true;
    var btn = document.getElementById('mobile-menu');
    btn.setAttribute('aria-expanded', 'false');
    if (restoreFocus) btn.focus();
  }

  function stateBlock(kind, title, copy, actions) {
    return el('div', { class: 'state-block', 'data-state': kind, role: kind === 'error' ? 'alert' : 'status' }, [
      el('div', { class: 'state-icon' }, [kind === 'loading' ? el('span', { class: 'spinner' }) : icon(kind === 'error' ? 'alert' : 'empty', 24)]),
      el('h2', { class: 'state-title', text: title }),
      el('p', { class: 'state-copy', text: copy }),
      actions && actions.length ? el('div', { class: 'row', style: 'justify-content:center;margin-top:4px;' }, actions) : null
    ]);
  }

  function skeletonCard(lines) {
    var kids = [el('div', { class: 'skeleton skeleton-sm' }), el('div', { class: 'skeleton skeleton-lg' })];
    for (var i = 0; i < (lines || 3); i++) kids.push(el('div', { class: 'skeleton', style: 'width:' + (i % 2 === 0 ? '92%' : '72%') + ';' }));
    return el('div', { class: 'card stack-sm', 'aria-busy': 'true', 'aria-label': 'Loading' }, kids);
  }

  function previewBanner() {
    if (state.previewState === 'normal') return null;
    return el('div', { class: 'callout callout-info row-between' }, [
      el('span', null, [el('strong', { text: 'Preview state: ' }), state.previewState]),
      el('button', { type: 'button', class: 'btn btn-sm', text: 'Exit preview', onClick: function () { state.previewState = 'normal'; render(); } })
    ]);
  }

  function makeTablist(items, selectedId, ariaLabel, onSelect) {
    var bar = el('div', { class: 'tabs', role: 'tablist', 'aria-label': ariaLabel });
    items.forEach(function (it, idx) {
      var sel = it.id === selectedId;
      bar.appendChild(el('button', {
        type: 'button',
        class: 'tab-btn',
        role: 'tab',
        'aria-selected': String(sel),
        tabindex: sel ? '0' : '-1',
        text: it.label,
        onClick: function () { onSelect(it.id); },
        onKeydown: function (e) {
          var next = -1;
          if (e.key === 'ArrowRight') next = (idx + 1) % items.length;
          else if (e.key === 'ArrowLeft') next = (idx - 1 + items.length) % items.length;
          else if (e.key === 'Home') next = 0;
          else if (e.key === 'End') next = items.length - 1;
          if (next >= 0) {
            e.preventDefault();
            onSelect(items[next].id);
            window.setTimeout(function () {
              var active = document.querySelector('[role="tablist"][aria-label="' + ariaLabel + '"] [aria-selected="true"]');
              if (active) active.focus();
            }, 0);
          }
        }
      }));
    });
    return bar;
  }

  function techDetails(summaryText, bodyChildren) {
    return el('details', { class: 'tech-details' }, [
      el('summary', { text: summaryText }),
      el('div', { class: 'details-body' }, bodyChildren)
    ]);
  }

  function findingsList(items) {
    return el('ul', { class: 'findings-list' }, items.map(function (f) {
      return el('li', { class: 'finding-item' }, [
        el('span', { class: 'finding-dot', 'data-tone': f.tone, 'aria-hidden': 'true' }),
        el('div', null, [el('p', { class: 'finding-title', text: f.title }), el('p', { class: 'finding-desc', text: f.desc })])
      ]);
    }));
  }

  // ===================== 1. OVERVIEW (Reference Model Layout) =====================
  function filterRecords(list, srcFilter, catFilter, riskFilter, query) {
    var q = (query || '').trim().toLowerCase();
    return list.filter(function (r) {
      if (srcFilter && srcFilter !== 'all' && r.source !== srcFilter) return false;
      if (catFilter && catFilter !== 'all' && r.category !== catFilter) return false;
      if (riskFilter && riskFilter !== 'all' && bucketRisk(r) !== riskFilter) return false;
      if (q) {
        var hay = [r.id, r.checkType, r.result, r.target, r.summary, r.source].filter(hasValue).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function sortOverviewRows(rows) {
    var dir = state.ovSortDir === 'desc' ? -1 : 1;
    return rows.slice().sort(function (a, b) {
      var cmp = state.ovSortKey === 'risk' ? (riskWeight(a) - riskWeight(b)) : compareIds(a.id, b.id);
      if (cmp !== 0) return cmp * dir;
      return compareIds(a.id, b.id);
    });
  }

  function toggleOvSort(key) {
    if (state.ovSortKey === key) state.ovSortDir = state.ovSortDir === 'asc' ? 'desc' : 'asc';
    else { state.ovSortKey = key; state.ovSortDir = key === 'risk' ? 'desc' : 'asc'; }
    state.ovPage = 1;
    updateOverviewTable();
  }

  function fillOverviewTable(mount, allRecords) {
    var filtered = sortOverviewRows(filterRecords(allRecords, 'all', 'all', state.ovRisk, state.ovQuery));
    var total = filtered.length;
    var pageCount = Math.max(1, Math.ceil(total / state.ovPageSize));
    if (state.ovPage > pageCount) state.ovPage = pageCount;
    if (state.ovPage < 1) state.ovPage = 1;
    var start = (state.ovPage - 1) * state.ovPageSize;
    var pageRows = filtered.slice(start, start + state.ovPageSize);
    var shownStart = total === 0 ? 0 : start + 1;
    var shownEnd = Math.min(start + state.ovPageSize, total);

    if (!total) {
      mount.appendChild(stateBlock(
        'empty',
        allRecords.length ? 'No matching activity records' : 'No data available',
        allRecords.length ? 'Adjust the search term or risk filter.' : 'No actual local checks or sample records are active.',
        allRecords.length
          ? [el('button', { type: 'button', class: 'btn btn-sm', text: 'Reset filters', onClick: function () {
              state.ovQuery = ''; state.ovRisk = 'all'; state.ovPage = 1; render();
            } })]
          : [el('a', { class: 'btn btn-primary btn-sm', href: '#/url', text: 'Analyze URL' }),
             el('button', { type: 'button', class: 'btn btn-sm', text: 'Include sample data', onClick: function () {
               state.previewState = 'normal'; state.settings.includeSampleRecords = true; saveSettings(); applySettingsToDom(); render();
             } })]
      ));
      return;
    }

    function sortHeader(label, key) {
      var active = state.ovSortKey === key;
      var arrow = active ? (state.ovSortDir === 'asc' ? ' ▲' : ' ▼') : ' ↕';
      return el('th', { 'aria-sort': active ? (state.ovSortDir === 'asc' ? 'ascending' : 'descending') : 'none' }, [
        el('button', { type: 'button', class: 'th-sort', onClick: function () { toggleOvSort(key); } }, [
          label,
          el('span', { class: 'sort-icon', 'aria-hidden': 'true', style: 'opacity:' + (active ? '1' : '0.65') + ';', text: arrow })
        ])
      ]);
    }

    mount.appendChild(el('div', { class: 'table-wrap table-wrap-bordered' }, [
      el('table', null, [
        el('thead', null, [
          el('tr', null, [
            sortHeader('ID', 'id'),
            el('th', { text: 'Type' }),
            el('th', { text: 'Result' }),
            el('th', { text: 'Source' }),
            sortHeader('Risk', 'risk'),
            el('th', { text: 'Time' })
          ])
        ]),
        el('tbody', null, pageRows.map(function (r) {
          return el('tr', {
            class: 'is-clickable', tabindex: '0',
            onClick: function () {
              state.actSelectedId = r.id; state.actSource = 'all'; state.actRisk = 'all'; state.actCategory = 'all'; state.actQuery = '';
              window.location.hash = '#/activity';
            },
            onKeydown: function (e) {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                state.actSelectedId = r.id; state.actSource = 'all'; state.actRisk = 'all'; state.actCategory = 'all'; state.actQuery = '';
                window.location.hash = '#/activity';
              }
            }
          }, [
            el('td', { class: 'cell-id', text: r.id }),
            el('td', { style: 'white-space:nowrap;', text: orNoData(r.checkType) }),
            el('td', { class: hasValue(r.result) ? '' : 'missing', text: orNoData(r.result) }),
            el('td', { style: 'font-size:var(--text-xs);color:var(--ink-secondary);white-space:nowrap;', text: r.source === 'actual' ? 'Actual' : 'Sample' }),
            el('td', null, [riskPill(r.risk)]),
            el('td', { class: hasValue(r.timeLabel) ? '' : 'missing', style: 'font-size:var(--text-xs);color:var(--ink-muted);white-space:nowrap;', text: shortTimeLabel(r) })
          ]);
        }))
      ])
    ]));

    mount.appendChild(el('div', { class: 'pager' }, [
      el('span', { class: 'tabular', text: 'Showing ' + shownStart + '–' + shownEnd + ' of ' + total + ' records' }),
      el('div', { class: 'row', style: 'gap:8px;' }, [
        el('button', {
          type: 'button', class: 'btn btn-sm', disabled: state.ovPage <= 1, text: '‹ Prev',
          onClick: function () { state.ovPage--; updateOverviewTable(); }
        }),
        el('span', { class: 'tabular', style: 'color:var(--ink-secondary);font-weight:600;', text: shownStart + '–' + shownEnd + ' of ' + total }),
        el('button', {
          type: 'button', class: 'btn btn-sm', disabled: state.ovPage >= pageCount, text: 'Next ›',
          onClick: function () { state.ovPage++; updateOverviewTable(); }
        })
      ])
    ]));
  }

  function updateOverviewTable() {
    var m = document.getElementById('overview-table-mount');
    if (!m) return;
    var ds = state.previewState === 'empty' ? { records: [] } : getUnifiedDataset();
    m.replaceChildren();
    fillOverviewTable(m, ds.records);
  }

  function renderOverview() {
    var frag = el('div', { class: 'stack' });

    if (state.previewState === 'loading') {
      frag.appendChild(skeletonCard(1));
      frag.appendChild(skeletonCard(2));
      frag.appendChild(el('div', { class: 'overview-grid' }, [skeletonCard(5), skeletonCard(4)]));
      return frag;
    }
    if (state.previewState === 'error') {
      frag.appendChild(stateBlock('error', 'Overview failed to load', 'A preview error occurred. Retry or open an individual module.', [
        el('button', { type: 'button', class: 'btn btn-primary', text: 'Retry', onClick: function () { state.previewState = 'normal'; render(); } })
      ]));
      return frag;
    }

    var ds = state.previewState === 'empty'
      ? { records: [], duplicatesRemoved: 0, actualCount: 0, sampleCount: 0 }
      : getUnifiedDataset();
    var counts = computeCounts(ds.records);
    var models = getUniqueModels();
    var trainedCount = models.filter(function (m) { return m.connected === true; }).length;

    function goActivityRisk(risk) {
      state.actSource = 'all'; state.actCategory = 'all'; state.actRisk = risk; state.actQuery = ''; state.actSelectedId = null;
      window.location.hash = '#/activity';
    }

    // 1. Unified Risk Summary Strip + Proportional Segmented Bar
    var barSegs = [];
    if (counts.total === 0) {
      barSegs.push(el('div', { class: 'dist-seg', 'data-tone': 'empty' }));
    } else {
      if (counts.critical > 0) barSegs.push(el('div', { class: 'dist-seg', 'data-tone': 'critical', style: 'width:' + ((counts.critical / counts.total) * 100).toFixed(2) + '%;', title: counts.critical + ' critical' }));
      if (counts.warning > 0) barSegs.push(el('div', { class: 'dist-seg', 'data-tone': 'warning', style: 'width:' + ((counts.warning / counts.total) * 100).toFixed(2) + '%;', title: counts.warning + ' warning' }));
      if (counts.low > 0) barSegs.push(el('div', { class: 'dist-seg', 'data-tone': 'low', style: 'width:' + ((counts.low / counts.total) * 100).toFixed(2) + '%;', title: counts.low + ' low or normal' }));
    }

    frag.appendChild(el('section', { class: 'card summary-bar-card', 'aria-label': 'Risk summary' }, [
      el('a', { class: 'sum-stat', href: '#/activity', onClick: function (e) { e.preventDefault(); goActivityRisk('critical'); } }, [
        el('span', { class: 'sum-val-row' }, [el('span', { class: 'sum-val', 'data-tone': 'critical', text: String(counts.critical) })]),
        el('span', { class: 'sum-label', text: 'Critical' })
      ]),
      el('a', { class: 'sum-stat', href: '#/activity', onClick: function (e) { e.preventDefault(); goActivityRisk('warning'); } }, [
        el('span', { class: 'sum-val-row' }, [
          el('span', { class: 'sum-val', 'data-tone': 'warning', text: String(counts.warning) }),
          counts.warning > 0 ? el('span', { class: 'sum-warn-dot', 'aria-hidden': 'true' }) : null
        ]),
        el('span', { class: 'sum-label', text: 'Warning' })
      ]),
      el('a', { class: 'sum-stat', href: '#/activity', onClick: function (e) { e.preventDefault(); goActivityRisk('low'); } }, [
        el('span', { class: 'sum-val-row' }, [el('span', { class: 'sum-val', 'data-tone': 'low', text: String(counts.low) })]),
        el('span', { class: 'sum-label', text: 'Low or normal' })
      ]),
      el('a', { class: 'sum-stat sum-stat-last', href: '#/activity', onClick: function (e) { e.preventDefault(); goActivityRisk('all'); } }, [
        el('span', { class: 'sum-val-row' }, [el('span', { class: 'sum-val', text: String(counts.total) })]),
        el('span', { class: 'sum-label', text: 'Total' })
      ]),
      el('div', { class: 'dist-bar-wrap' }, [
        el('div', { class: 'dist-bar', role: 'img', 'aria-label': counts.total + ' records: ' + counts.critical + ' critical, ' + counts.warning + ' warning, ' + counts.low + ' low or normal' }, barSegs)
      ])
    ]));

    // 2. Critical Alert Callout Card (or honest neutral state)
    var newestCrit = ds.records.filter(function (r) { return bucketRisk(r) === 'critical'; })[0] || null;
    if (newestCrit) {
      frag.appendChild(el('section', { class: 'alert-card', 'aria-label': 'Critical alert' }, [
        el('h2', { class: 'alert-card-title', text: counts.critical === 1 ? 'Critical threat detected' : counts.critical + ' critical threats detected' }),
        el('p', { class: 'alert-card-copy', text: newestCrit.id + ': ' + orNoData(newestCrit.result) + ' on ' + (newestCrit.source === 'actual' ? 'actual local' : 'sample') + ' dataset.' }),
        el('a', {
          class: 'alert-card-link', href: '#/reports',
          onClick: function () { state.repSource = 'all'; state.repRisk = 'all'; state.repExpandedId = newestCrit.id; }
        }, ['View threat report ', icon('arrowRight', 13)])
      ]));
    } else if (counts.total === 0) {
      frag.appendChild(el('section', { class: 'alert-card', 'aria-label': 'Status' }, [
        el('h2', { class: 'alert-card-title', text: 'No active records' }),
        el('p', { class: 'alert-card-copy', text: 'No actual local checks or sample records are currently enabled.' }),
        el('a', { class: 'alert-card-link', href: '#/url' }, ['Open URL analysis ', icon('arrowRight', 13)])
      ]));
    } else {
      frag.appendChild(el('section', { class: 'alert-card', 'aria-label': 'Status' }, [
        el('h2', { class: 'alert-card-title', text: 'No critical flags in active records' }),
        el('p', { class: 'alert-card-copy', text: 'None of the ' + counts.total + ' active records are flagged critical under local rules.' }),
        el('a', { class: 'alert-card-link', href: '#/reports' }, ['View full report ', icon('arrowRight', 13)])
      ]));
    }

    // 3. Compact Action Row
    frag.appendChild(el('div', { class: 'action-row', role: 'group', 'aria-label': 'Quick security checks' }, [
      el('a', { class: 'btn btn-primary', href: '#/url' }, [icon('link', 18), 'Analyze URL']),
      el('a', { class: 'btn', href: '#/password' }, [icon('lock', 18), 'Check password']),
      el('a', { class: 'btn', href: '#/qr' }, [icon('qr', 18), 'Scan QR code'])
    ]));

    // 4. Asymmetric Bottom Grid: Recent activity + Data sources
    var actSearchInput = el('input', {
      type: 'search', placeholder: 'Search activity…', 'aria-label': 'Search recent activity', value: state.ovQuery,
      onInput: function (e) { state.ovQuery = e.target.value; state.ovPage = 1; updateOverviewTable(); }
    });
    var ovTableMount = el('div', { id: 'overview-table-mount' });
    fillOverviewTable(ovTableMount, ds.records);

    var recentCard = el('section', { class: 'card', 'aria-label': 'Recent activity' }, [
      el('div', { class: 'card-header' }, [
        el('h2', { class: 'card-title', text: 'Recent activity' }),
        el('div', { class: 'row', style: 'gap:10px;flex:1;justify-content:flex-end;min-width:0;' }, [
          el('div', { class: 'global-search' }, [icon('search', 16), actSearchInput]),
          el('select', {
            class: 'select select-compact', 'aria-label': 'Filter recent activity by risk',
            onChange: function (e) { state.ovRisk = e.target.value; state.ovPage = 1; updateOverviewTable(); }
          }, [
            el('option', { value: 'all', selected: state.ovRisk === 'all', text: 'Risk: All' }),
            el('option', { value: 'critical', selected: state.ovRisk === 'critical', text: 'Risk: Critical' }),
            el('option', { value: 'warning', selected: state.ovRisk === 'warning', text: 'Risk: Warning' }),
            el('option', { value: 'low', selected: state.ovRisk === 'low', text: 'Risk: Low / Normal' })
          ])
        ])
      ]),
      ovTableMount
    ]);

    var vCount = verifiedModelCount();
    var modelBadgeText = trainedCount === 0
      ? '0 connected'
      : vCount === trainedCount
        ? (vCount + ' verified')
        : vCount > 0
          ? (vCount + ' / ' + trainedCount + ' verified')
          : 'Verification unavailable';
    var sysStateText = (state.apiAvailable ? 'Local API connected' : 'Offline') +
      ' (' + (vCount > 0 ? (vCount + '/' + trainedCount + ' ML verified + ') : 'local rules + ') +
      (state.settings.includeSampleRecords ? 'sample data)' : 'actual only)');

    var sourcesCard = el('section', { class: 'card', 'aria-label': 'Data sources' }, [
      el('div', { class: 'card-header' }, [
        el('h2', { class: 'card-title', text: 'Data sources' })
      ]),
      el('ul', { class: 'sources-list' }, [
        el('li', null, ['Actual records', el('span', { class: 'source-pill', 'data-strong': 'true', text: String(ds.actualCount) })]),
        el('li', null, ['Sample records', el('span', { class: 'source-pill', 'data-strong': 'true', text: state.settings.includeSampleRecords ? String(ds.sampleCount) : '0 (hidden)' })]),
        el('li', null, ['Trained models', el('span', { class: 'source-pill', 'data-ok': vCount > 0 ? 'true' : null, text: modelBadgeText })]),
        el('li', null, ['Threat feed', el('span', { class: 'source-pill', text: 'Disconnected' })]),
        el('li', null, ['Breach lookup', el('span', { class: 'source-pill', text: 'Disconnected' })])
      ]),
      el('div', { class: 'sys-state-box' }, [
        el('strong', { text: 'System state:' }),
        sysStateText
      ])
    ]);

    frag.appendChild(el('div', { class: 'overview-grid' }, [recentCard, sourcesCard]));
    return frag;
  }

  // ===================== 2. URL ANALYSIS =====================
  function renderUrlAnalysis() {
    var frag = el('div', { class: 'stack' });
    frag.appendChild(el('div', { class: 'page-lead' }, [
      el('p', { text: 'Inspect URL syntax locally in your browser without sending network requests.' })
    ]));

    if (state.previewState === 'loading') { frag.appendChild(el('div', { class: 'grid-tool' }, [skeletonCard(3), skeletonCard(4)])); return frag; }
    if (state.previewState === 'error') {
      frag.appendChild(stateBlock('error', 'URL inspector error', 'Preview error state.', [el('button', { type: 'button', class: 'btn btn-primary', text: 'Retry', onClick: function () { state.previewState = 'normal'; render(); } })]));
      return frag;
    }

    function runCheck(rawVal, isSample) {
      state.urlInput = String(rawVal == null ? '' : rawVal);
      state.urlError = null;
      state.urlMlResult = null;
      state.urlFusionResult = null;
      state.urlMlError = null;
      var delay = isSample ? 0 : getDelay();
      function queryMlModel(targetUrl) {
        if (!state.apiAvailable || typeof fetch !== 'function') return;
        state.urlMlLoading = true;
        render();
        Promise.all([
          fetch('/api/security/url-predict', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: targetUrl })
          }).then(function (r) { return r.json().then(function (b) { if (!r.ok) throw new Error(b.detail || ('HTTP ' + r.status)); return b; }); }),
          fetch('/api/security/risk-fuse', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: targetUrl })
          }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
        ]).then(function (pair) {
          state.urlMlLoading = false;
          state.urlMlResult = pair[0];
          state.urlFusionResult = pair[1];
          render();
        }).catch(function (err) {
          state.urlMlLoading = false;
          state.urlMlError = err.message;
          render();
        });
      }
      function done() {
        var res = ENGINE.inspectUrl(state.urlInput);
        state.urlLoading = false;
        if (!res.ok) { state.urlError = res.error; state.urlResult = null; }
        else {
          state.urlResult = res;
          state.urlIsSampleInput = !!isSample;
          if (!isSample) {
            recordActualCheck('url', res.tone, res.verdict, res.parsed.host !== '(not applicable)' ? res.parsed.host : state.urlInput, res.summary, 'url.local_rule');
            toast('URL check saved to Activity monitor.', 'success');
          }
          if (res.parsed.scheme === 'http:' || res.parsed.scheme === 'https:') {
            queryMlModel(state.urlInput);
          }
        }
        render();
      }
      if (delay > 0) { state.urlLoading = true; render(); window.setTimeout(done, delay); } else done();
    }

    var inputEl = el('input', {
      id: 'url-input', class: 'input input-mono', type: 'text', value: state.urlInput,
      placeholder: 'Paste website URL',
      autocomplete: 'off', spellcheck: 'false', 'aria-invalid': state.urlError ? 'true' : null,
      onInput: function (e) { state.urlInput = e.target.value; }
    });

    var left = el('div', { class: 'card stack' }, [
      el('form', { class: 'stack-sm', noValidate: true, onSubmit: function (e) { e.preventDefault(); runCheck(inputEl.value, false); } }, [
        el('div', { class: 'field' }, [
          el('label', { class: 'field-label', for: 'url-input', text: 'Web address' }),
          el('div', { class: 'input-group' }, [
            el('div', { class: 'input-wrap' }, [inputEl]),
            el('button', { type: 'submit', class: 'btn btn-primary btn-input-match', disabled: state.urlLoading }, [state.urlLoading ? el('span', { class: 'spinner' }) : null, state.urlLoading ? 'Checking…' : 'Analyze'])
          ]),
          state.urlError ? el('div', { class: 'callout callout-danger', role: 'alert' }, [icon('xcircle', 18), el('span', { text: state.urlError })]) : null
        ]),
        el('div', { class: 'row' }, [
          el('button', { type: 'button', class: 'btn btn-quiet', text: 'Clear', onClick: function () { state.urlInput = ''; state.urlError = null; state.urlResult = null; state.urlMlResult = null; state.urlMlError = null; render(); } })
        ])
      ]),
      el('hr', { class: 'divider' }),
      el('div', { class: 'stack-sm' }, [
        el('span', { class: 'field-hint', text: 'Test with sample input (not saved to actual history):' }),
        el('div', { class: 'chip-list' }, DATA.urlScenarios.map(function (s) {
          return el('button', { type: 'button', class: 'chip', text: s.label, onClick: function () { runCheck(s.value, true); } });
        }))
      ])
    ]);

    var right;
    if (state.urlLoading) right = skeletonCard(4);
    else if (state.previewState === 'empty' || !state.urlResult) {
      right = stateBlock('empty', 'No URL analyzed yet', 'Paste a website URL or choose a sample input to inspect it with local syntax rules.', []);
    } else {
      var res = state.urlResult;
      var mlBlock = null;
      if (state.urlMlLoading) {
        mlBlock = el('div', { class: 'kv-item', style: 'display:flex;align-items:center;gap:8px;' }, [el('span', { class: 'spinner' }), el('span', { style: 'font-size:var(--text-xs);', text: 'Scoring hostname with Lexical URL Risk Classifier…' })]);
      } else if (state.urlMlResult) {
        var mp = state.urlMlResult;
        var pct = (mp.phishing_probability * 100).toFixed(1) + '%';
        var isPhish = mp.predicted_label === 'phishing';
        var fu = state.urlFusionResult;
        var expItems = (fu && Array.isArray(fu.explanations))
          ? fu.explanations.map(function (ex) {
              return {
                tone: ex.direction === 'increases_risk' ? 'warn' : 'pass',
                title: ex.label,
                desc: 'Log-odds contribution: ' + (ex.log_odds_contribution >= 0 ? '+' : '') + ex.log_odds_contribution.toFixed(3)
              };
            })
          : [];
        mlBlock = el('div', { class: 'stack-sm' }, [
          el('div', { class: 'result-summary', 'data-tone': isPhish ? 'danger' : 'pass' }, [
            icon(isPhish ? 'alert' : 'check', 18),
            el('div', null, [
              el('h3', { class: 'result-summary-title', style: 'font-size:var(--text-sm);', text: 'ML Classifier: ' + (isPhish ? 'Likely phishing' : 'Likely legitimate') + ' (' + pct + ')' }),
              el('p', { class: 'result-summary-copy', style: 'font-size:var(--text-xs);', text: 'Hostname: ' + mp.normalized_hostname + ' · v' + mp.model_version + ' (' + mp.run_id + ').' })
            ])
          ]),
          fu ? el('div', { class: 'result-summary', 'data-tone': fu.predicted_label === 'phishing' ? 'danger' : 'pass' }, [
            icon('info', 18),
            el('div', null, [
              el('h3', { class: 'result-summary-title', style: 'font-size:var(--text-sm);', text: 'Risk Fusion Score: ' + (fu.fused_phishing_probability * 100).toFixed(1) + '% phishing (' + fu.predicted_label + ')' }),
              el('p', { class: 'result-summary-copy', style: 'font-size:var(--text-xs);', text: 'Calibrated URL ML + structural rules · ' + fu.run_id })
            ])
          ]) : null,
          expItems.length ? techDetails('Fusion log-odds explanation (' + expItems.length + ')', [findingsList(expItems)]) : null
        ]);
      } else if (state.urlMlError) {
        mlBlock = el('div', { class: 'callout callout-warn', style: 'font-size:var(--text-xs);' }, [icon('alert', 14), el('span', { text: 'ML prediction unavailable: ' + state.urlMlError })]);
      } else if (!state.apiAvailable) {
        mlBlock = el('p', { class: 'field-hint', style: 'margin:0;', text: 'Live ML scoring requires the local FastAPI backend (py -m uvicorn ml_lab.server:app).' });
      }
      right = el('div', { class: 'card stack-sm' }, [
        el('div', { class: 'card-header' }, [
          el('h2', { class: 'card-title', text: 'Rule Check Result' }),
          sourceBadge(state.urlIsSampleInput ? 'sample' : 'actual')
        ]),
        el('div', { class: 'result-summary', 'data-tone': res.tone, role: 'status' }, [
          icon(res.tone === 'danger' ? 'xcircle' : res.tone === 'warn' ? 'alert' : res.tone === 'pass' ? 'check' : 'info', 17),
          el('div', null, [el('h3', { class: 'result-summary-title', text: res.verdict }), el('p', { class: 'result-summary-copy', text: res.summary })])
        ]),
        mlBlock,
        findingsList(res.findings),
        techDetails('Technical details & limits', [
          el('div', { class: 'kv-grid' }, [
            el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Scheme' }), el('span', { class: 'kv-val', text: orNoData(res.parsed.scheme) })]),
            el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Host' }), el('span', { class: 'kv-val', text: orNoData(res.parsed.host) })]),
            el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Port' }), el('span', { class: 'kv-val', text: orNoData(res.parsed.port) })]),
            el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Path' }), el('span', { class: 'kv-val', text: orNoData(res.parsed.path) })]),
            el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Query' }), el('span', { class: 'kv-val', text: orNoData(res.parsed.query) })]),
            el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Fragment' }), el('span', { class: 'kv-val', text: orNoData(res.parsed.fragment) })])
          ]),
          el('p', { style: 'margin:0;', text: 'Live threat-feed reputation and WHOIS lookups are disconnected. Results reflect deterministic syntax checks only.' })
        ])
      ]);
    }

    frag.appendChild(el('div', { class: 'grid-tool' }, [left, right]));
    return frag;
  }

  // ===================== 3. PASSWORD ASSESSMENT =====================
  function renderPasswordAssessment() {
    var col = el('div', { class: 'pwd-column' });
    col.appendChild(el('p', { class: 'pwd-intro', text: 'In-memory heuristic check. Entered passwords are cleared on submit and never saved or transmitted.' }));

    if (state.previewState === 'loading') { col.appendChild(skeletonCard(3)); col.appendChild(skeletonCard(2)); return col; }
    if (state.previewState === 'error') {
      col.appendChild(stateBlock('error', 'Password check error', 'Preview error state. No password data retained.', [el('button', { type: 'button', class: 'btn btn-primary', text: 'Retry', onClick: function () { state.previewState = 'normal'; render(); } })]));
      return col;
    }

    var inputEl = el('input', {
      id: 'pwd-input', class: 'input input-has-btn pwd-input', type: state.pwdVisible ? 'text' : 'password',
      placeholder: 'Enter test passphrase', autocomplete: 'new-password', spellcheck: 'false',
      'aria-invalid': state.pwdError ? 'true' : null
    });

    function runPwd(raw, isExample) {
      state.pwdError = null;
      inputEl.value = '';
      var captured = raw;
      var delay = isExample ? 0 : getDelay();
      function done() {
        var res = ENGINE.assessPassword(captured);
        var mlPred = state.pwdBrowserWeights ? predictPwdLocal(captured, state.pwdBrowserWeights) : null;
        captured = '';
        state.pwdLoading = false;
        if (!res.ok) { state.pwdError = res.error; state.pwdResult = null; state.pwdMlResult = null; }
        else { state.pwdResult = res; state.pwdMlResult = mlPred; state.pwdIsExample = !!isExample; state.pwdVisible = false; }
        render();
      }
      if (delay > 0) { state.pwdLoading = true; render(); window.setTimeout(done, delay); } else done();
    }

    var card = el('div', { class: 'card pwd-card' }, [
      el('form', { class: 'pwd-form', noValidate: true, onSubmit: function (e) { e.preventDefault(); runPwd(inputEl.value, false); } }, [
        el('div', { class: 'field' }, [
          el('div', { class: 'pwd-label-row' }, [
            el('label', { class: 'pwd-label', for: 'pwd-input', text: 'Password or passphrase' }),
            el('button', {
              type: 'button', class: 'pwd-reset-btn', text: 'Reset',
              onClick: function () { inputEl.value = ''; state.pwdError = null; state.pwdResult = null; state.pwdMlResult = null; render(); }
            })
          ]),
          el('div', { class: 'input-group pwd-input-group' }, [
            el('div', { class: 'input-wrap' }, [
              inputEl,
              el('button', {
                type: 'button', class: 'input-inline-btn',
                'aria-label': state.pwdVisible ? 'Hide password' : 'Show password',
                'aria-pressed': String(state.pwdVisible),
                onClick: function () {
                  state.pwdVisible = !state.pwdVisible;
                  inputEl.type = state.pwdVisible ? 'text' : 'password';
                  this.setAttribute('aria-label', state.pwdVisible ? 'Hide password' : 'Show password');
                  this.setAttribute('aria-pressed', String(state.pwdVisible));
                  this.replaceChildren(icon(state.pwdVisible ? 'eyeOff' : 'eye', 19));
                }
              }, [icon(state.pwdVisible ? 'eyeOff' : 'eye', 19)])
            ]),
            el('button', { type: 'submit', class: 'btn btn-primary pwd-assess-btn', disabled: state.pwdLoading }, [state.pwdLoading ? el('span', { class: 'spinner' }) : null, state.pwdLoading ? 'Checking…' : 'Assess'])
          ]),
          state.pwdError ? el('div', { class: 'callout callout-danger', role: 'alert' }, [icon('xcircle', 18), el('span', { text: state.pwdError })]) : null
        ])
      ]),
      el('hr', { class: 'divider' }),
      el('div', { class: 'pwd-samples' }, [
        el('span', { class: 'field-hint', text: 'Try a textbook sample (never stored):' }),
        el('div', { class: 'pwd-chip-row' }, DATA.passwordExamples.map(function (ex) {
          return el('button', { type: 'button', class: 'chip pwd-chip', text: ex.label, onClick: function () { runPwd(ex.sample, true); } });
        }))
      ])
    ]);

    var result;
    if (state.pwdLoading) result = skeletonCard(3);
    else if (state.previewState === 'empty' || !state.pwdResult) {
      result = el('div', { class: 'pwd-empty', role: 'status' }, [
        el('h2', { class: 'pwd-empty-title', text: 'No password assessed' }),
        el('p', { class: 'pwd-empty-copy', text: 'Enter a test passphrase or choose a textbook sample to run the local heuristic check.' })
      ]);
    } else {
      var pr = state.pwdResult;
      result = el('div', { class: 'card pwd-result-card stack-sm' }, [
        el('div', { class: 'card-header' }, [
          el('h2', { class: 'card-title', text: 'Heuristic Result' }),
          sourceBadge(state.pwdIsExample ? 'sample' : 'actual')
        ]),
        el('div', null, [
          el('div', { class: 'meter-head' }, [
            el('span', { class: 'meter-label', text: pr.verdict }),
            el('span', { class: 'meter-score', text: 'Local heuristic: ' + pr.score + '/100' })
          ]),
          el('div', { class: 'meter-segments', 'data-level': String(pr.level), role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pr.score) }, [
            el('div', { class: 'meter-seg' }), el('div', { class: 'meter-seg' }), el('div', { class: 'meter-seg' }), el('div', { class: 'meter-seg' })
          ])
        ]),
        el('div', { class: 'check-grid' }, pr.checks.map(function (c) {
          return el('div', { class: 'check-item', 'data-met': String(c.met) }, [icon(c.met ? 'check' : 'xcircle', 13), el('span', { text: c.label })]);
        })),
        state.pwdMlResult
          ? el('div', { class: 'result-summary', 'data-tone': state.pwdMlResult.classIndex >= 3 ? 'pass' : state.pwdMlResult.classIndex === 2 ? 'info' : 'warn' }, [
              icon('info', 18),
              el('div', null, [
                el('h3', { class: 'result-summary-title', style: 'font-size:var(--text-sm);', text: 'ML Pattern Estimator (local): ' + state.pwdMlResult.label + ' (' + state.pwdMlResult.score100 + '/100)' }),
                el('p', { class: 'result-summary-copy', style: 'font-size:var(--text-xs);', text: 'Confidence: ' + state.pwdMlResult.confidence + '% · v' + state.pwdMlResult.version + ' (' + state.pwdMlResult.runId + '). Computed locally in browser memory — password never transmitted.' })
              ])
            ])
          : null,
        findingsList(pr.findings),
        techDetails('Technical details & limits', [
          el('div', { class: 'kv-grid' }, [
            el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Visible characters' }), el('span', { class: 'kv-val kv-val-plain', text: String(pr.length) })]),
            el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Unique code points' }), el('span', { class: 'kv-val kv-val-plain', text: String(pr.uniqueCount) })]),
            el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Character classes' }), el('span', { class: 'kv-val kv-val-plain', text: pr.classCount + ' / 4' })]),
            el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Breach database' }), el('span', { class: 'kv-val kv-val-plain', text: NO_DATA })])
          ]),
          el('p', { style: 'margin:0;', text: 'Scores are deterministic pattern heuristics, not a crack-time guarantee, ML model prediction, or breach check. Input text is immediately discarded.' })
        ])
      ]);
    }

    col.appendChild(card);
    col.appendChild(result);
    return col;
  }

  // ===================== 4. QR SCANNER =====================
  function renderQrScanner() {
    var frag = el('div', { class: 'stack' });
    frag.appendChild(el('div', { class: 'page-lead' }, [
      el('p', { text: 'Upload a PNG or JPEG QR code to decode locally with jsQR.js without navigating to links.' })
    ]));

    if (state.previewState === 'loading') { frag.appendChild(el('div', { class: 'grid-tool' }, [skeletonCard(3), skeletonCard(4)])); return frag; }
    if (state.previewState === 'error') {
      frag.appendChild(stateBlock('error', 'QR decoder error', 'Preview error state.', [el('button', { type: 'button', class: 'btn btn-primary', text: 'Retry', onClick: function () { state.previewState = 'normal'; render(); } })]));
      return frag;
    }

    function handleFile(file) {
      if (!file) return;
      var id = ++state.qrRev;
      state.qrError = null; state.qrLoading = true; state.qrIsSampleInput = false;
      revokeQrPreview();
      if (file.type === 'image/png' || file.type === 'image/jpeg') {
        state.qrPreviewUrl = URL.createObjectURL(file);
        state.qrFileMeta = { name: file.name, sizeBytes: file.size, width: null, height: null };
      }
      render();
      ENGINE.decodeQrFile(file).then(function (res) {
        if (id !== state.qrRev) return;
        state.qrLoading = false;
        state.qrMlResult = null; state.qrMlError = null;
        if (!res.ok) { state.qrError = res.error; state.qrResult = null; revokeQrPreview(); }
        else {
          state.qrFileMeta = res.meta; state.qrResult = res.result;
          recordActualCheck('qr', res.result.tone, res.result.verdict, res.result.urlResult ? res.result.urlResult.parsed.host : res.result.kind, res.result.summary, 'qr.jsqr_decode');
          toast('QR code decoded and saved to Activity monitor.', 'success');
          if (state.apiAvailable && res.result.payload && typeof fetch === 'function') {
            state.qrMlLoading = true;
            fetch('/api/security/qr-predict', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ payload: res.result.payload })
            }).then(function (r) { return r.json().then(function (b) { if (!r.ok) throw new Error(b.detail || ('HTTP ' + r.status)); return b; }); })
              .then(function (pred) { if (id === state.qrRev) { state.qrMlLoading = false; state.qrMlResult = pred; render(); } })
              .catch(function (err) { if (id === state.qrRev) { state.qrMlLoading = false; state.qrMlError = err.message; render(); } });
          }
        }
        render();
      });
    }

    var fileInput = el('input', {
      id: 'qr-input', type: 'file', accept: 'image/png,image/jpeg', 'aria-label': 'Upload PNG or JPEG QR code image',
      onChange: function (e) { if (e.target.files && e.target.files[0]) handleFile(e.target.files[0]); }
    });
    var dz = el('div', {
      class: 'dropzone',
      onDragover: function (e) { e.preventDefault(); dz.classList.add('is-dragover'); },
      onDragleave: function () { dz.classList.remove('is-dragover'); },
      onDrop: function (e) { e.preventDefault(); dz.classList.remove('is-dragover'); if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]); }
    }, [fileInput, el('div', { class: 'dropzone-icon' }, [icon('upload', 18)]), el('p', { class: 'dropzone-title', text: 'Upload or drop PNG / JPEG' }), el('p', { class: 'dropzone-sub', text: 'Max 12 MB · Decoded locally' })]);

    var left = el('div', { class: 'card stack' }, [
      el('div', { class: 'card-header' }, [
        el('h2', { class: 'card-title', text: 'Image Input' }),
        (state.qrPreviewUrl || state.qrResult || state.qrError)
          ? el('button', { type: 'button', class: 'btn btn-sm', text: 'Clear', onClick: function () { state.qrRev++; revokeQrPreview(); state.qrFileMeta = null; state.qrResult = null; state.qrError = null; state.qrLoading = false; render(); } })
          : null
      ]),
      dz,
      state.qrError ? el('div', { class: 'callout callout-danger', role: 'alert' }, [icon('xcircle', 15), el('span', { text: state.qrError })]) : null,
      state.qrPreviewUrl
        ? el('div', { class: 'qr-preview-box' }, [
            el('div', { class: 'qr-preview-frame' }, [el('img', { src: state.qrPreviewUrl, alt: 'Uploaded QR image preview' })]),
            el('div', { class: 'row-between', style: 'width:100%;font-size:var(--text-xs);color:var(--ink-secondary);' }, [
              el('span', { text: orNoData(state.qrFileMeta && state.qrFileMeta.name) + (state.qrFileMeta && state.qrFileMeta.width ? ' · ' + state.qrFileMeta.width + '×' + state.qrFileMeta.height + 'px' : '') }),
              el('span', { text: formatBytes(state.qrFileMeta && state.qrFileMeta.sizeBytes) })
            ])
          ])
        : null,
      el('hr', { class: 'divider' }),
      el('div', { class: 'stack-sm' }, [
        el('span', { class: 'field-hint', text: 'Test payload classifier with sample text (no image file):' }),
        el('div', { class: 'chip-list' }, DATA.qrPresets.map(function (p) {
          return el('button', {
            type: 'button', class: 'chip', text: p.label,
            onClick: function () {
              state.qrRev++; revokeQrPreview(); state.qrFileMeta = null; state.qrError = null; state.qrLoading = false;
              state.qrMlResult = null; state.qrMlError = null; state.qrMlLoading = false;
              state.qrIsSampleInput = true; state.qrResult = ENGINE.classifyQrPayload(p.payload);
              var curId = state.qrRev;
              if (state.apiAvailable && typeof fetch === 'function') {
                state.qrMlLoading = true;
                fetch('/api/security/qr-predict', {
                  method: 'POST', headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ payload: p.payload })
                }).then(function (r) { return r.json().then(function (b) { if (!r.ok) throw new Error(b.detail || ('HTTP ' + r.status)); return b; }); })
                  .then(function (pred) { if (curId === state.qrRev) { state.qrMlLoading = false; state.qrMlResult = pred; render(); } })
                  .catch(function (err) { if (curId === state.qrRev) { state.qrMlLoading = false; state.qrMlError = err.message; render(); } });
              }
              render();
            }
          });
        }))
      ])
    ]);

    var right;
    if (state.qrLoading) right = el('div', { class: 'card stack-sm' }, [el('div', { class: 'row' }, [el('span', { class: 'spinner' }), el('strong', { text: 'Decoding locally…' })]), skeletonCard(3)]);
    else if (state.previewState === 'empty' || !state.qrResult) {
      right = stateBlock('empty', 'No QR image decoded', 'Upload a PNG or JPEG image containing a QR code to inspect its payload.', []);
    } else {
      var res = state.qrResult;
      right = el('div', { class: 'card stack-sm' }, [
        el('div', { class: 'card-header' }, [
          el('h2', { class: 'card-title', text: 'Decoded Content' }),
          sourceBadge(state.qrIsSampleInput ? 'sample' : 'actual')
        ]),
        el('div', { class: 'result-summary', 'data-tone': res.tone, role: 'status' }, [
          icon(res.tone === 'danger' ? 'xcircle' : res.tone === 'warn' ? 'alert' : res.tone === 'pass' ? 'check' : 'info', 17),
          el('div', null, [el('h3', { class: 'result-summary-title', text: res.verdict }), el('p', { class: 'result-summary-copy', text: res.summary })])
        ]),
        el('div', { class: 'row-between' }, [
          el('span', { class: 'field-hint', text: 'Type: ' + orNoData(res.kind) }),
          el('button', { type: 'button', class: 'btn btn-sm', onClick: function () { copyText(res.payload, 'Payload'); } }, [icon('copy', 12), 'Copy'])
        ]),
        el('div', { class: 'payload-box', text: orNoData(res.payload) }),
        state.qrMlLoading
          ? el('div', { class: 'kv-item', style: 'display:flex;align-items:center;gap:8px;' }, [el('span', { class: 'spinner' }), el('span', { style: 'font-size:var(--text-xs);', text: 'Scoring decoded payload with QR Quishing Detector…' })])
          : state.qrMlResult
            ? el('div', { class: 'result-summary', 'data-tone': state.qrMlResult.predicted_label === 'quishing' ? 'danger' : 'pass' }, [
                icon(state.qrMlResult.predicted_label === 'quishing' ? 'alert' : 'check', 18),
                el('div', null, [
                  el('h3', { class: 'result-summary-title', style: 'font-size:var(--text-sm);', text: 'QR Quishing Detector: ' + (state.qrMlResult.predicted_label === 'quishing' ? 'Likely quishing' : 'Likely benign') + ' (' + (state.qrMlResult.quishing_probability * 100).toFixed(1) + '%)' }),
                  el('p', { class: 'result-summary-copy', style: 'font-size:var(--text-xs);', text: 'v' + state.qrMlResult.model_version + ' (' + state.qrMlResult.run_id + '). ' + state.qrMlResult.scope_note })
                ])
              ])
            : state.qrMlError
              ? el('div', { class: 'callout callout-warn', style: 'font-size:var(--text-xs);' }, [icon('alert', 14), el('span', { text: 'QR ML unavailable: ' + state.qrMlError })])
              : null,
        res.urlResult ? techDetails('URL rule findings (' + res.urlResult.findings.length + ')', [findingsList(res.urlResult.findings)]) : null
      ]);
    }

    frag.appendChild(el('div', { class: 'grid-tool' }, [left, right]));
    return frag;
  }

  // ===================== 5. ACTIVITY MONITOR =====================
  function renderActivityMonitor() {
    var frag = el('div', { class: 'stack' });
    var ds = state.previewState === 'empty' ? { records: [], duplicatesRemoved: 0, actualCount: 0, sampleCount: 0 } : getUnifiedDataset();
    var counts = computeCounts(ds.records);

    frag.appendChild(el('div', { class: 'page-lead' }, [
      el('p', { text: ds.records.length + ' deduplicated records (' + ds.actualCount + ' actual, ' + ds.sampleCount + ' sample).' }),
      el('div', { class: 'page-actions' }, [
        el('button', {
          type: 'button', class: 'btn btn-sm',
          onClick: function () {
            var d = getDelay();
            if (!d) { render(); toast('Records refreshed.', 'success'); return; }
            state.actLoading = true; render();
            window.setTimeout(function () { state.actLoading = false; render(); toast('Records refreshed.', 'success'); }, d);
          }
        }, [icon('refresh', 13), 'Refresh'])
      ])
    ]));

    if (state.previewState === 'loading' || state.actLoading) { frag.appendChild(skeletonCard(5)); return frag; }
    if (state.previewState === 'error') {
      frag.appendChild(stateBlock('error', 'Activity log error', 'Preview error state.', [el('button', { type: 'button', class: 'btn btn-primary', text: 'Retry', onClick: function () { state.previewState = 'normal'; render(); } })]));
      return frag;
    }

    frag.appendChild(el('div', { class: 'card card-tight row-between' }, [
      makeTablist([
        { id: 'all', label: 'All (' + ds.records.length + ')' },
        { id: 'actual', label: 'Actual (' + ds.actualCount + ')' },
        { id: 'sample', label: 'Sample (' + ds.sampleCount + ')' }
      ], state.actSource, 'Filter by record source', function (id) { state.actSource = id; render(); }),
      el('div', { class: 'row' }, [
        el('select', { class: 'select select-compact', 'aria-label': 'Filter by category', onChange: function (e) { state.actCategory = e.target.value; render(); } }, [
          el('option', { value: 'all', selected: state.actCategory === 'all', text: 'All types' }),
          el('option', { value: 'url', selected: state.actCategory === 'url', text: 'URL Analysis' }),
          el('option', { value: 'password', selected: state.actCategory === 'password', text: 'Password Check' }),
          el('option', { value: 'qr', selected: state.actCategory === 'qr', text: 'QR Scan' }),
          el('option', { value: 'activity', selected: state.actCategory === 'activity', text: 'Activity Monitor' })
        ]),
        el('select', { class: 'select select-compact', 'aria-label': 'Filter by risk', onChange: function (e) { state.actRisk = e.target.value; render(); } }, [
          el('option', { value: 'all', selected: state.actRisk === 'all', text: 'All risks' }),
          el('option', { value: 'critical', selected: state.actRisk === 'critical', text: 'Critical (' + counts.critical + ')' }),
          el('option', { value: 'warning', selected: state.actRisk === 'warning', text: 'Warning (' + counts.warning + ')' }),
          el('option', { value: 'low', selected: state.actRisk === 'low', text: 'Low / Normal (' + counts.low + ')' })
        ]),
        el('input', {
          type: 'search', class: 'input input-filter',
          placeholder: 'Search…', 'aria-label': 'Search records', value: state.actQuery,
          onInput: function (e) { state.actQuery = e.target.value; updateActivityMount(); }
        })
      ])
    ]));

    var mount = el('div', { id: 'activity-mount' });
    frag.appendChild(mount);
    fillActivityMount(mount, ds.records);
    return frag;
  }

  function updateActivityMount() {
    var m = document.getElementById('activity-mount');
    if (!m) return;
    var ds = state.previewState === 'empty' ? { records: [] } : getUnifiedDataset();
    m.replaceChildren();
    fillActivityMount(m, ds.records);
  }

  function fillActivityMount(mount, all) {
    var filtered = filterRecords(all, state.actSource, state.actCategory, state.actRisk, state.actQuery);
    if (!filtered.length) {
      mount.appendChild(stateBlock(
        'empty',
        all.length ? 'No matching records' : 'No data available',
        all.length ? 'Adjust filters or clear the search query.' : 'No actual or sample records are loaded.',
        all.length ? [el('button', { type: 'button', class: 'btn btn-sm', text: 'Clear filters', onClick: function () { state.actSource = 'all'; state.actCategory = 'all'; state.actRisk = 'all'; state.actQuery = ''; render(); } })] : []
      ));
      return;
    }
    var selected = filtered.filter(function (r) { return r.id === state.actSelectedId; })[0] || filtered[0];

    var list = el('div', { class: 'card' }, [
      el('div', { class: 'card-header' }, [el('h2', { class: 'card-title', text: 'Timeline (' + filtered.length + ')' })]),
      el('ul', { class: 'timeline' }, filtered.map(function (r) {
        var sel = selected && r.id === selected.id;
        return el('li', {
          class: 'timeline-item' + (sel ? ' is-selected' : ''), tabindex: '0', role: 'button', 'aria-pressed': String(sel),
          onClick: function () { state.actSelectedId = r.id; updateActivityMount(); },
          onKeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); state.actSelectedId = r.id; updateActivityMount(); } }
        }, [
          el('span', { class: 'timeline-dot', 'data-level': bucketRisk(r) === 'unknown' ? 'unknown' : r.risk, 'aria-hidden': 'true' }),
          el('div', null, [
            el('p', { class: 'timeline-title', text: orNoData(r.checkType) + ' · ' + orNoData(r.result) }),
            el('p', { class: 'timeline-desc', text: orNoData(r.target) })
          ]),
          el('div', { class: 'timeline-meta' }, [
            riskPill(r.risk),
            el('span', { class: 'timeline-time', text: shortTimeLabel(r) })
          ])
        ]);
      }))
    ]);

    var detail = el('div', { class: 'card stack-sm' }, [
      el('div', { class: 'card-header' }, [
        el('h2', { class: 'card-title', text: selected.id }),
        sourceBadge(selected.source)
      ]),
      el('div', { class: 'row' }, [riskPill(selected.risk), el('span', { class: 'badge badge-muted', text: orNoData(selected.checkType) })]),
      el('p', { style: 'margin:0;font-weight:700;', text: orNoData(selected.result) }),
      el('p', { style: 'margin:0;font-size:var(--text-sm);color:var(--ink-secondary);', text: orNoData(selected.summary) }),
      techDetails('Technical metadata', [
        el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Target' }), el('span', { class: 'kv-val', text: orNoData(selected.target) })]),
        el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Rule ID' }), el('span', { class: 'kv-val', text: orNoData(selected.rule) })]),
        el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Recommendation' }), el('span', { class: 'kv-val kv-val-plain', text: orNoData(selected.recommendation) })])
      ])
    ]);

    mount.appendChild(el('div', { class: 'grid-main-side' }, [list, detail]));
  }

  // ===================== 6. REPORTS =====================
  function renderReports() {
    var frag = el('div', { class: 'stack' });
    var ds = state.previewState === 'empty' ? { records: [], duplicatesRemoved: 0, actualCount: 0, sampleCount: 0 } : getUnifiedDataset();
    var filtered = filterRecords(ds.records, state.repSource, 'all', state.repRisk, '');
    var counts = computeCounts(ds.records);

    frag.appendChild(el('div', { class: 'page-lead' }, [
      el('p', { text: 'Generated from the shared deduplicated record set. Missing fields appear as "' + NO_DATA + '".' }),
      el('div', { class: 'page-actions' }, [
        el('button', {
          type: 'button', class: 'btn btn-sm', disabled: !filtered.length,
          onClick: function () {
            var header = ['ID', 'Source', 'Type', 'Risk', 'Result', 'Target', 'Recommendation'];
            var rows = filtered.map(function (r) { return [r.id, r.source, r.checkType, r.risk, r.result, r.target, r.recommendation].map(csvCell).join(','); });
            downloadFile('identity-desk-report.csv', 'text/csv;charset=utf-8', header.join(',') + '\n' + rows.join('\n'));
          }
        }, [icon('download', 13), 'CSV']),
        el('button', {
          type: 'button', class: 'btn btn-sm', disabled: !filtered.length,
          onClick: function () {
            downloadFile('identity-desk-report.json', 'application/json;charset=utf-8', JSON.stringify({
              generatedAt: new Date().toISOString(),
              securityScore: getVerifiedScore(),
              duplicatesRemoved: ds.duplicatesRemoved,
              counts: computeCounts(filtered),
              records: filtered
            }, null, 2));
          }
        }, [icon('download', 13), 'JSON']),
        el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: function () { window.print(); } }, [icon('printer', 13), 'Print / PDF'])
      ])
    ]));

    if (state.previewState === 'loading') { frag.appendChild(skeletonCard(6)); return frag; }
    if (state.previewState === 'error') {
      frag.appendChild(stateBlock('error', 'Report unavailable', 'Preview error state.', [el('button', { type: 'button', class: 'btn btn-primary', text: 'Retry', onClick: function () { state.previewState = 'normal'; render(); } })]));
      return frag;
    }
    if (!ds.records.length) {
      frag.appendChild(stateBlock('empty', NO_DATA, 'No records exist to populate a report.', [
        el('button', { type: 'button', class: 'btn btn-sm', text: 'Include sample records', onClick: function () { state.previewState = 'normal'; state.settings.includeSampleRecords = true; saveSettings(); applySettingsToDom(); render(); } })
      ]));
      return frag;
    }

    frag.appendChild(el('div', { class: 'grid-4' }, [
      el('div', { class: 'kpi' }, [el('span', { class: 'kpi-label', text: 'Total (unique IDs)' }), el('span', { class: 'kpi-value', text: String(counts.total) })]),
      el('div', { class: 'kpi' }, [el('span', { class: 'kpi-label', text: 'Critical' }), el('span', { class: 'kpi-value', style: 'color:var(--red-text);', text: String(counts.critical) })]),
      el('div', { class: 'kpi' }, [el('span', { class: 'kpi-label', text: 'Warning' }), el('span', { class: 'kpi-value', style: 'color:var(--amber-text);', text: String(counts.warning) })]),
      el('div', { class: 'kpi' }, [el('span', { class: 'kpi-label', text: 'Security Score' }), el('span', { class: 'kpi-value', style: 'font-size:1.15rem;color:var(--ink-muted);padding-top:8px;', text: getVerifiedScore() === null ? NO_DATA : getVerifiedScore() + '/100' })])
    ]));

    frag.appendChild(el('article', { class: 'report-doc' }, [
      el('div', { class: 'report-header' }, [
        el('h3', { text: 'Identity Desk Findings Register' }),
        el('div', { class: 'report-meta' }, [
          el('span', { text: 'Actual: ' + ds.actualCount + ' · Sample: ' + ds.sampleCount }),
          el('span', { text: 'Duplicates removed: ' + ds.duplicatesRemoved })
        ])
      ]),
      el('div', { class: 'report-section stack-sm' }, [
        el('div', { class: 'row-between no-print' }, [
          makeTablist([
            { id: 'all', label: 'All sources' },
            { id: 'actual', label: 'Actual (' + ds.actualCount + ')' },
            { id: 'sample', label: 'Sample (' + ds.sampleCount + ')' }
          ], state.repSource, 'Report source filter', function (id) { state.repSource = id; render(); }),
          makeTablist([
            { id: 'all', label: 'All risks' },
            { id: 'critical', label: 'Critical' },
            { id: 'warning', label: 'Warning' },
            { id: 'low', label: 'Low / Normal' }
          ], state.repRisk, 'Report risk filter', function (id) { state.repRisk = id; render(); })
        ]),
        filtered.length
          ? el('div', { class: 'table-wrap table-wrap-bordered' }, [
              el('table', null, [
                el('thead', null, [el('tr', null, [el('th', { text: 'ID' }), el('th', { text: 'Type' }), el('th', { text: 'Result' }), el('th', { text: 'Risk' }), el('th', { text: 'Source' }), el('th', { text: 'Time' }), el('th', { text: 'Details', class: 'no-print' })])]),
                el('tbody', null, filtered.reduce(function (acc, r) {
                  var open = state.repExpandedId === r.id;
                  acc.push(el('tr', null, [
                    el('td', { class: 'cell-id', text: r.id }),
                    el('td', { text: orNoData(r.checkType) }),
                    el('td', { style: 'font-weight:600;', text: orNoData(r.result) }),
                    el('td', null, [riskPill(r.risk)]),
                    el('td', null, [sourceBadge(r.source)]),
                    el('td', { style: 'font-size:var(--text-xs);color:var(--ink-muted);white-space:nowrap;', text: shortTimeLabel(r) }),
                    el('td', { class: 'no-print' }, [el('button', { type: 'button', class: 'btn btn-sm', 'aria-expanded': String(open), text: open ? 'Hide' : 'View', onClick: function () { state.repExpandedId = open ? null : r.id; render(); } })])
                  ]));
                  if (open) {
                    acc.push(el('tr', null, [
                      el('td', { colspan: '7', style: 'background:var(--surface-hover);font-size:var(--text-xs);' }, [
                        el('div', { class: 'stack-sm' }, [
                          el('div', null, [el('strong', { text: 'Target: ' }), orNoData(r.target)]),
                          el('div', null, [el('strong', { text: 'Summary: ' }), orNoData(r.summary)]),
                          el('div', null, [el('strong', { text: 'Recommendation: ' }), orNoData(r.recommendation)])
                        ])
                      ])
                    ]));
                  }
                  return acc;
                }, []))
              ])
            ])
          : stateBlock('empty', 'No findings match filters', 'Choose another source or risk filter.', [])
      ]),
      el('div', { class: 'report-section' }, [
        techDetails('Data integrity & limitations', [
          el('p', { style: 'margin:0;', text: 'Counts are derived strictly from deduplicated records returned by the unified selector (localStorage actual entries + static sample dataset when enabled). Security score, live threat feed, and breach lookup are disconnected; only the Lexical URL Risk Classifier runs live when served via FastAPI.' })
        ])
      ])
    ]));

    return frag;
  }

  // ===================== 7. MODEL INFORMATION =====================
  function buildModelMetricTiles(mId, mf) {
    var t = mf.metrics_test || {};
    if (mId === 'mdl-qr-tamper') {
      var imgBase = mf.baseline && mf.baseline.image_only_structural_test ? mf.baseline.image_only_structural_test : null;
      return [
        ['Accuracy (decode-first)', typeof t.accuracy === 'number' ? (t.accuracy * 100).toFixed(1) + '%' : NO_DATA],
        ['Precision (quishing)', typeof t.precision === 'number' ? (t.precision * 100).toFixed(1) + '%' : NO_DATA],
        ['Recall (quishing)', typeof t.recall === 'number' ? (t.recall * 100).toFixed(1) + '%' : NO_DATA],
        ['F1 score', typeof t.f1 === 'number' ? t.f1.toFixed(3) : NO_DATA],
        ['ROC AUC (decode-first)', typeof t.roc_auc === 'number' ? t.roc_auc.toFixed(3) : NO_DATA],
        ['Image-only baseline AUC', imgBase && typeof imgBase.roc_auc === 'number' ? imgBase.roc_auc.toFixed(3) + ' (near chance)' : NO_DATA]
      ];
    }
    if (mId === 'mdl-pwd-pattern') {
      return [
        ['Accuracy (5 classes)', typeof t.accuracy === 'number' ? (t.accuracy * 100).toFixed(1) + '%' : NO_DATA],
        ['Macro F1 score', typeof t.macro_f1 === 'number' ? t.macro_f1.toFixed(3) : NO_DATA],
        ['Within-1-class accuracy', typeof t.within_one_class_acc === 'number' ? (t.within_one_class_acc * 100).toFixed(1) + '%' : NO_DATA],
        ['Majority baseline', typeof mf.baseline_test_accuracy === 'number' ? (mf.baseline_test_accuracy * 100).toFixed(1) + '%' : NO_DATA],
        ['Inference mode', 'In-browser (0 bytes sent)'],
        ['Test samples', mf.splits && mf.splits.test ? mf.splits.test.toLocaleString() : NO_DATA]
      ];
    }
    if (mId === 'mdl-risk-fusion') {
      var rb = mf.baselines && mf.baselines.rules_only_test ? mf.baselines.rules_only_test : null;
      var ub = mf.baselines && mf.baselines.url_ml_only_test ? mf.baselines.url_ml_only_test : null;
      return [
        ['Accuracy (fused)', typeof t.accuracy === 'number' ? (t.accuracy * 100).toFixed(1) + '%' : NO_DATA],
        ['F1 score (fused)', typeof t.f1 === 'number' ? t.f1.toFixed(3) : NO_DATA],
        ['ROC AUC (fused)', typeof t.roc_auc === 'number' ? t.roc_auc.toFixed(3) : NO_DATA],
        ['Brier score (↓ better)', typeof t.brier_score === 'number' ? t.brier_score.toFixed(4) : NO_DATA],
        ['Rules-only AUC', rb && typeof rb.roc_auc === 'number' ? rb.roc_auc.toFixed(3) : NO_DATA],
        ['URL-ML-only Brier', ub && typeof ub.brier_score === 'number' ? ub.brier_score.toFixed(4) : NO_DATA]
      ];
    }
    return [
      ['Accuracy', typeof t.accuracy === 'number' ? (t.accuracy * 100).toFixed(1) + '%' : NO_DATA],
      ['Precision (phishing)', typeof t.precision === 'number' ? (t.precision * 100).toFixed(1) + '%' : NO_DATA],
      ['Recall (phishing)', typeof t.recall === 'number' ? (t.recall * 100).toFixed(1) + '%' : NO_DATA],
      ['F1 score', typeof t.f1 === 'number' ? t.f1.toFixed(3) : NO_DATA],
      ['ROC AUC', typeof t.roc_auc === 'number' ? t.roc_auc.toFixed(3) : NO_DATA],
      ['Majority baseline', typeof mf.baseline_test_accuracy === 'number' ? (mf.baseline_test_accuracy * 100).toFixed(1) + '%' : NO_DATA]
    ];
  }

  function renderModelInfo() {
    var frag = el('div', { class: 'stack' });
    if (state.previewState === 'loading') { frag.appendChild(skeletonCard(5)); return frag; }
    if (state.previewState === 'error') {
      frag.appendChild(stateBlock('error', 'Model data unavailable', 'Preview error state.', [el('button', { type: 'button', class: 'btn btn-primary', text: 'Retry', onClick: function () { state.previewState = 'normal'; render(); } })]));
      return frag;
    }

    var models = state.previewState === 'empty' ? [] : getUniqueModels();
    if (!models.length) {
      frag.appendChild(stateBlock('empty', NO_DATA, 'No model metadata records returned by the data source.', []));
      return frag;
    }

    var trainedModels = models.filter(function (m) { return m.connected === true || hasValue(m.runId); });
    var untrainedModels = models.filter(function (m) { return !(m.connected === true || hasValue(m.runId)); });
    var vCount = trainedModels.filter(function (m) { var e = state.secModels[m.id]; return e && e.verified && e.manifest; }).length;

    if (vCount === trainedModels.length && trainedModels.length > 0) {
      frag.appendChild(el('div', { class: 'callout callout-pass', role: 'status' }, [
        icon('check', 18),
        el('div', null, [
          el('strong', { text: vCount + ' of ' + models.length + ' models verified against saved artifacts and evaluation reports.' }),
          ' Metrics below are read directly from each loaded report file.'
        ])
      ]));
    } else if (vCount > 0) {
      frag.appendChild(el('div', { class: 'callout callout-warn', role: 'status' }, [
        icon('alert', 18),
        el('div', null, [
          el('strong', { text: vCount + ' of ' + trainedModels.length + ' trained models verified.' }),
          ' Unverified models display "Verification unavailable".'
        ])
      ]));
    } else if (trainedModels.length > 0) {
      var reason = state.apiAvailable
        ? (state.secModelError || 'Saved model artifacts or evaluation reports could not be verified.')
        : 'Local FastAPI backend is not connected, so saved artifacts and evaluation reports cannot be verified from this browser view.';
      frag.appendChild(el('div', { class: 'callout callout-warn', role: 'status' }, [
        icon('alert', 18),
        el('div', null, [
          el('strong', { text: 'Verification unavailable.' }),
          ' ' + reason
        ])
      ]));
    } else {
      frag.appendChild(el('div', { class: 'callout callout-warn', role: 'status' }, [
        icon('alert', 18),
        el('div', null, [
          el('strong', { text: 'No trained model connected.' }),
          ' Only deterministic local rules are active.'
        ])
      ]));
    }

    trainedModels.forEach(function (m) {
      var entry = state.secModels[m.id];
      var isVerified = !!(entry && entry.verified && entry.manifest);
      if (isVerified) {
        var mf = entry.manifest;
        var splits = mf.splits || {};
        var dsInfo = mf.dataset || {};
        var tiles = buildModelMetricTiles(m.id, mf);
        var provItems = [
          el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Evaluation report' }), el('span', { class: 'kv-val', text: orNoData(mf.report_file) })]),
          el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Model artifact' }), el('span', { class: 'kv-val', text: orNoData(mf.artifact_file) + ' (' + formatBytes(mf.artifact_bytes) + ')' })]),
          el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Dataset & license' }), el('span', { class: 'kv-val kv-val-plain', text: orNoData(dsInfo.name) + ' · ' + orNoData(dsInfo.license) })]),
          el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Split counts' }), el('span', { class: 'kv-val', text: splits.train ? (splits.train.toLocaleString() + ' train / ' + splits.validation.toLocaleString() + ' val / ' + splits.test.toLocaleString() + ' test') : splits.meta_train ? (splits.meta_train.toLocaleString() + ' meta-fit / ' + splits.test.toLocaleString() + ' test') : NO_DATA })])
        ];
        if (mf.per_corpus_test_auc) {
          provItems.push(el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Per-corpus test AUC' }), el('span', { class: 'kv-val', text: Object.keys(mf.per_corpus_test_auc).map(function (k) { return k + ': ' + mf.per_corpus_test_auc[k]; }).join(' · ') })]));
        }
        if (mf.metrics_test && mf.metrics_test.confusion_matrix && !Array.isArray(mf.metrics_test.confusion_matrix)) {
          var cm = mf.metrics_test.confusion_matrix;
          provItems.push(el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Test confusion matrix' }), el('span', { class: 'kv-val', text: 'TN ' + cm.tn.toLocaleString() + ' · FP ' + cm.fp.toLocaleString() + ' · FN ' + cm.fn.toLocaleString() + ' · TP ' + cm.tp.toLocaleString() })]));
        }
        frag.appendChild(el('section', { class: 'card stack' }, [
          el('div', { class: 'model-detail-head' }, [
            el('div', null, [
              el('h2', { class: 'model-detail-name', text: orNoData(mf.model_name || m.name) }),
              el('p', { class: 'model-detail-sub', text: orNoData(mf.algorithm || m.purpose) })
            ]),
            el('span', { class: 'badge badge-actual badge-wrap', text: 'Trained (verified)' })
          ]),
          el('div', { class: 'model-meta-grid' }, [
            el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Version' }), el('span', { class: 'kv-val', text: orNoData(mf.version) })]),
            el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Evaluation date' }), el('span', { class: 'kv-val', text: orNoData(mf.evaluation_date) })]),
            el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Loaded run ID' }), el('span', { class: 'kv-val', text: orNoData(mf.run_id) })])
          ]),
          el('div', null, [
            el('h3', { class: 'field-label', style: 'margin:0 0 12px;', text: 'Measured test results (n = ' + (splits.test ? splits.test.toLocaleString() : NO_DATA) + ')' }),
            el('div', { class: 'model-metric-grid' }, tiles.map(function (pair) {
              return el('div', { class: 'metric-box' }, [el('span', { class: 'metric-box-label', text: pair[0] }), el('span', { class: 'metric-box-val', text: pair[1] })]);
            }))
          ]),
          techDetails('Evaluation report & artifact provenance', [
            el('div', { class: 'kv-grid' }, provItems),
            mf.bias_mitigation ? el('p', { style: 'margin:0;', text: mf.bias_mitigation }) : null
          ])
        ]));
      } else {
        frag.appendChild(el('section', { class: 'card stack-sm' }, [
          el('div', { class: 'model-detail-head' }, [
            el('div', null, [
              el('h2', { class: 'model-detail-name', text: orNoData(m.name) }),
              el('p', { class: 'model-detail-sub', text: 'Saved artifact and evaluation report could not be verified in this session.' })
            ]),
            el('span', { class: 'badge badge-unverified badge-wrap', text: 'Verification unavailable' })
          ]),
          el('p', { style: 'margin:0;color:var(--ink-secondary);', text: (entry && entry.error)
            ? entry.error
            : 'Start the local FastAPI backend (py -m uvicorn ml_lab.server:app --host 127.0.0.1 --port 8000) to load the saved model artifact and confirm its evaluation report.'
          })
        ]));
      }
    });

    if (untrainedModels.length) {
      frag.appendChild(el('section', { class: 'card stack-sm' }, [
        el('h2', { class: 'card-title', text: 'Planned models (' + untrainedModels.length + ')' }),
        el('ul', { class: 'untrained-list' }, untrainedModels.map(function (m) {
          return el('li', { class: 'untrained-row' }, [
            el('div', { style: 'min-width:0;flex:1;' }, [
              el('div', { class: 'untrained-name', text: orNoData(m.name) }),
              el('p', { class: 'untrained-purpose', text: orNoData(m.purpose) })
            ]),
            el('span', { class: 'badge badge-muted', text: 'Not trained' })
          ]);
        }))
      ]));
    }

    frag.appendChild(techDetails('Implemented deterministic tools (non-ML)', [
      el('ul', { class: 'findings-list' }, DATA.implementedTools.map(function (t) {
        return el('li', { class: 'finding-item' }, [
          el('span', { class: 'finding-dot', 'data-tone': 'pass' }),
          el('div', null, [el('p', { class: 'finding-title', text: t.name }), el('p', { class: 'finding-desc', text: t.detail })])
        ]);
      }))
    ]));

    return frag;
  }

  // ===================== 8. SETTINGS =====================
  function resetSampleView() {
    state.settings.includeSampleRecords = true;
    state.previewState = 'normal';
    state.ovQuery = ''; state.ovRisk = 'all'; state.ovSortKey = 'id'; state.ovSortDir = 'asc'; state.ovPage = 1;
    state.actSource = 'all'; state.actCategory = 'all'; state.actRisk = 'all'; state.actQuery = '';
    state.repSource = 'all'; state.repRisk = 'all';
    state.urlResult = null; state.urlMlResult = null; state.urlMlError = null;
    state.pwdResult = null; state.qrResult = null;
    state.confirmAction = null;
    revokeQrPreview();
    saveSettings(); applySettingsToDom(); render();
    toast('Sample view reset.', 'success');
  }

  function switchControl(id, checked, onChange) {
    return el('label', { class: 'switch', for: id }, [
      el('input', { id: id, type: 'checkbox', checked: checked, onChange: function (e) { onChange(!!e.target.checked); } }),
      el('span', { class: 'switch-track' })
    ]);
  }

  function renderSettings() {
    var frag = el('div', { class: 'stack' });
    if (state.storageError) frag.appendChild(el('div', { class: 'callout callout-danger', role: 'alert' }, [icon('xcircle', 15), el('span', { text: state.storageError })]));

    var ds = getUnifiedDataset();

    var appearance = el('div', { class: 'card' }, [
      el('h2', { class: 'card-title', style: 'margin-bottom:10px;', text: 'Display' }),
      el('div', { class: 'setting-row' }, [
        el('div', { class: 'setting-info' }, [el('span', { class: 'setting-title', text: 'Theme' })]),
        el('div', { class: 'segmented', role: 'group', 'aria-label': 'Theme' }, ['light', 'dark', 'system'].map(function (t) {
          return el('button', { type: 'button', 'aria-pressed': String(state.settings.theme === t), text: t.charAt(0).toUpperCase() + t.slice(1), onClick: function () { state.settings.theme = t; saveSettings(); applySettingsToDom(); render(); } });
        }))
      ]),
      el('div', { class: 'setting-row' }, [
        el('div', { class: 'setting-info' }, [el('span', { class: 'setting-title', text: 'Density' })]),
        el('div', { class: 'segmented', role: 'group', 'aria-label': 'Density' }, ['comfortable', 'compact'].map(function (d) {
          return el('button', { type: 'button', 'aria-pressed': String(state.settings.density === d), text: d.charAt(0).toUpperCase() + d.slice(1), onClick: function () { state.settings.density = d; saveSettings(); applySettingsToDom(); render(); } });
        }))
      ]),
      el('div', { class: 'setting-row' }, [
        el('div', { class: 'setting-info' }, [el('span', { class: 'setting-title', text: 'Compact sidebar rail' })]),
        switchControl('set-col', state.settings.sidebarCollapsed, function (v) { state.settings.sidebarCollapsed = v; saveSettings(); applySettingsToDom(); })
      ]),
      el('div', { class: 'setting-row' }, [
        el('div', { class: 'setting-info' }, [el('span', { class: 'setting-title', text: 'Reduce motion' })]),
        switchControl('set-mot', state.settings.reduceMotion, function (v) { state.settings.reduceMotion = v; saveSettings(); applySettingsToDom(); })
      ])
    ]);

    var dataCard = el('div', { class: 'card' }, [
      el('h2', { class: 'card-title', style: 'margin-bottom:10px;', text: 'Records & Privacy' }),
      el('div', { class: 'setting-row' }, [
        el('div', { class: 'setting-info' }, [el('span', { class: 'setting-title', text: 'Include sample records' }), el('span', { class: 'setting-desc', text: 'Kept separate and labelled "Sample".' })]),
        switchControl('set-sample', state.settings.includeSampleRecords, function (v) { state.settings.includeSampleRecords = v; saveSettings(); applySettingsToDom(); render(); })
      ]),
      el('div', { class: 'setting-row' }, [
        el('div', { class: 'setting-info' }, [el('span', { class: 'setting-title', text: 'Save actual URL/QR checks' }), el('span', { class: 'setting-desc', text: 'Passwords are never saved.' })]),
        switchControl('set-actual', state.settings.saveActualHistory, function (v) { state.settings.saveActualHistory = v; saveSettings(); })
      ]),
      el('div', { class: 'setting-row setting-row-wrap' }, [
        el('div', { class: 'setting-info' }, [el('span', { class: 'setting-title', text: 'Preview UI state' })]),
        el('div', { class: 'segmented', role: 'group', 'aria-label': 'Preview UI state' }, ['normal', 'loading', 'empty', 'error'].map(function (st) {
          return el('button', { type: 'button', 'aria-pressed': String(state.previewState === st), text: st.charAt(0).toUpperCase() + st.slice(1), onClick: function () { state.previewState = st; render(); } });
        }))
      ])
    ]);

    var actions = el('div', { class: 'card stack-sm' }, [
      el('div', { class: 'kv-grid' }, [
        el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Actual records saved' }), el('span', { class: 'kv-val kv-val-plain tabular', text: String(ds.actualCount) })]),
        el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Sample records active' }), el('span', { class: 'kv-val kv-val-plain tabular', text: String(ds.sampleCount) })]),
        el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Passwords stored' }), el('span', { class: 'kv-val kv-val-plain', text: '0' })]),
        el('div', { class: 'kv-item' }, [el('span', { class: 'kv-key', text: 'Duplicates removed' }), el('span', { class: 'kv-val kv-val-plain tabular', text: String(ds.duplicatesRemoved) })])
      ]),
      state.confirmAction === 'clearActual'
        ? el('div', { class: 'confirm-bar', role: 'alertdialog', 'aria-label': 'Confirm clear actual records' }, [
            el('span', { text: 'Remove all ' + state.actualRecords.length + ' actual local URL/QR records?' }),
            el('div', { class: 'row' }, [
              el('button', { type: 'button', class: 'btn btn-sm', text: 'Cancel', onClick: function () { state.confirmAction = null; render(); } }),
              el('button', { type: 'button', class: 'btn btn-sm btn-danger', text: 'Confirm', onClick: function () {
                state.actualRecords = [];
                try { localStorage.removeItem(HISTORY_KEY); } catch (e) { /* ignore */ }
                state.confirmAction = null; applySettingsToDom(); render(); toast('Actual local records cleared.', 'success');
              } })
            ])
          ])
        : null,
      el('div', { class: 'row' }, [
        el('button', { type: 'button', class: 'btn btn-primary', onClick: resetSampleView }, [icon('refresh', 13), 'Reset sample view']),
        el('button', { type: 'button', class: 'btn btn-danger', disabled: state.actualRecords.length === 0, onClick: function () { state.confirmAction = 'clearActual'; render(); } }, [icon('trash', 13), 'Clear actual records']),
        el('button', { type: 'button', class: 'btn', onClick: function () { downloadFile('identity-desk-settings.json', 'application/json;charset=utf-8', JSON.stringify(state.settings, null, 2)); } }, [icon('download', 13), 'Export settings'])
      ]),
      techDetails('Disconnected sources & unimplemented features', [
        el('ul', { class: 'sources-list' }, Object.keys(DATA.sourceStatus).map(function (k) {
          var v = DATA.sourceStatus[k];
          return el('li', null, [k, el('span', { class: 'source-pill', 'data-ok': v === 'active' ? 'true' : null, text: v })]);
        }))
      ])
    ]);

    frag.appendChild(el('div', { class: 'grid-2' }, [appearance, dataCard]));
    frag.appendChild(actions);
    return frag;
  }

  // Router
  function parseHash() {
    var raw = (window.location.hash || '').replace(/^#\/?/, '').split('?')[0].trim().toLowerCase();
    return ROUTE_MAP[raw] ? raw : 'overview';
  }

  function render() {
    var route = ROUTE_MAP[state.route] || ROUTE_MAP.overview;
    document.getElementById('page-title').textContent = route.title;
    document.title = 'Identity Desk — ' + route.title;
    renderSidebar();
    applySettingsToDom();

    var mount = document.getElementById('view');
    mount.replaceChildren();
    var banner = previewBanner();
    if (banner) mount.appendChild(banner);

    var view;
    switch (state.route) {
      case 'url': view = renderUrlAnalysis(); break;
      case 'password': view = renderPasswordAssessment(); break;
      case 'qr': view = renderQrScanner(); break;
      case 'activity': view = renderActivityMonitor(); break;
      case 'reports': view = renderReports(); break;
      case 'model': view = renderModelInfo(); break;
      case 'settings': view = renderSettings(); break;
      default: view = renderOverview(); break;
    }
    mount.appendChild(view);
  }

  function onHash() {
    var next = parseHash();
    if (next !== state.route) {
      if (state.route === 'password') { state.pwdVisible = false; state.pwdError = null; }
      state.route = next; state.confirmAction = null;
      render(); window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }

  function init() {
    state.route = parseHash();
    var mlLink = document.getElementById('ml-lab-link');
    if ((window.location.protocol === 'http:' || window.location.protocol === 'https:') && typeof fetch === 'function') {
      fetch('/api/health').then(function (r) {
        if (r.ok) {
          state.apiAvailable = true;
          if (mlLink) mlLink.hidden = false;
          applySettingsToDom();
          if (state.route === 'overview' || state.route === 'model' || (state.route === 'url' && state.urlResult && !state.urlMlResult)) render();
          return fetch('/api/security/models').then(function (mr) {
            return mr.json().then(function (body) {
              state.secModelChecked = true;
              var map = {};
              if (mr.ok && body && typeof body === 'object') {
                ['url_lexical', 'qr_tamper', 'pwd_pattern', 'risk_fusion'].forEach(function (key) {
                  var entry = body[key];
                  if (entry && entry.model_id) map[entry.model_id] = entry;
                });
                if (body.pwd_pattern && body.pwd_pattern.browser_weights) {
                  state.pwdBrowserWeights = body.pwd_pattern.browser_weights;
                }
              }
              state.secModels = map;
              var u = map['mdl-url-lexical'];
              state.secModelVerified = !!(u && u.verified === true && u.manifest);
              state.secModelManifest = state.secModelVerified ? u.manifest : null;
              state.secModelError = (u && u.error) || (state.secModelVerified ? null : 'Evaluation report or model artifact could not be verified.');
              applySettingsToDom();
              if (state.route === 'overview' || state.route === 'model' || state.route === 'password') render();
            });
          });
        }
      }).catch(function () {
        state.secModelChecked = true;
        state.secModelVerified = false;
        state.secModelManifest = null;
        if (state.route === 'model' || state.route === 'overview') render();
      });
    }
    applySettingsToDom();
    render();
    document.getElementById('sidebar-collapse').addEventListener('click', function () {
      state.settings.sidebarCollapsed = !state.settings.sidebarCollapsed;
      saveSettings(); applySettingsToDom();
    });
    document.getElementById('mobile-menu').addEventListener('click', openMobileNav);
    document.getElementById('sidebar-close-mobile').addEventListener('click', function () { closeMobileNav(true); });
    document.getElementById('sidebar-backdrop').addEventListener('click', function () { closeMobileNav(true); });
    document.getElementById('theme-toggle').addEventListener('click', function () {
      state.settings.theme = resolvedTheme() === 'light' ? 'dark' : 'light';
      saveSettings(); applySettingsToDom();
      if (state.route === 'settings') render();
    });
    var searchForm = document.getElementById('global-search-form');
    var searchInput = document.getElementById('global-search-input');
    if (searchForm && searchInput) {
      searchForm.addEventListener('submit', function (e) {
        e.preventDefault();
        state.actQuery = searchInput.value.trim();
        state.actSource = 'all'; state.actCategory = 'all'; state.actRisk = 'all'; state.actSelectedId = null;
        if (state.route === 'activity') render();
        else window.location.hash = '#/activity';
      });
    }
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMobileNav(true); });
    window.addEventListener('hashchange', onHash);
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      var fn = function () { if (state.settings.theme === 'system') applySettingsToDom(); };
      if (mq.addEventListener) mq.addEventListener('change', fn);
      else if (mq.addListener) mq.addListener(fn);
    }
    window.addEventListener('beforeunload', revokeQrPreview);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
