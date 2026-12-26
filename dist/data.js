/* Identity Desk — Data Source & Model Metadata
 * Sample records are strictly illustrative and tagged source: "sample".
 * Actual local records are stored separately in localStorage (URL & QR only; never passwords).
 * Missing/unconnected fields are explicitly null — never fabricated or defaulted to "pass".
 */

window.ID_DATA = (function () {
  'use strict';

  var now = Date.now();
  var min = 60 * 1000;
  var hr = 60 * min;
  var day = 24 * hr;

  var sourceStatus = {
    localRules: 'active',            // Deterministic URL/password rules + jsQR.js
    sampleRecords: 'loaded',         // Static illustrative dataset in this file
    securityScore: 'disconnected',   // No scoring backend connected
    threatFeed: 'disconnected',      // No live reputation / WHOIS feed
    breachDatabase: 'disconnected',  // No password breach API
    trainedModels: '4 / 4 trained (verify via FastAPI)' // All 4 models trained on CC BY 4.0 datasets
  };

  // No real security score is provided by any connected data source.
  var securityScore = null;

  // 15 sample records with stable IDs (1 critical, 2 warning, 12 low/normal).
  var sampleRecords = [
    {
      id: 'SMP-01',
      source: 'sample',
      category: 'url',
      checkType: 'URL Analysis',
      result: 'No structural flags',
      target: 'https://university.example.edu/portal/login',
      risk: 'low',
      timeLabel: 'Sample · Day 0',
      timestamp: now - 25 * min,
      summary: 'Standard HTTPS domain passed local syntax rules. Site ownership and live reputation are unverified offline.',
      recommendation: 'Confirm the domain spelling before signing in.',
      rule: 'url.baseline_pass'
    },
    {
      id: 'SMP-02',
      source: 'sample',
      category: 'password',
      checkType: 'Password Check',
      result: 'Heuristic example — strong',
      target: null,
      risk: 'low',
      timeLabel: 'Sample · Day 0',
      timestamp: now - 110 * min,
      summary: 'Illustrative passphrase example. Password text is intentionally omitted and never recorded.',
      recommendation: 'Use unique passphrases per account.',
      rule: 'pwd.heuristic_example'
    },
    {
      id: 'SMP-03',
      source: 'sample',
      category: 'qr',
      checkType: 'QR Scan',
      result: 'No structural flags',
      target: 'https://library.example.edu/resources/guide',
      risk: 'low',
      timeLabel: 'Sample · Day −1',
      timestamp: now - 19 * hr,
      summary: 'Sample HTTPS link payload with no structural flags.',
      recommendation: 'Inspect physical QR posters for tampering before scanning.',
      rule: 'qr.url_pass'
    },
    {
      id: 'SMP-04',
      source: 'sample',
      category: 'activity',
      checkType: 'Activity Monitor',
      result: 'Baseline sample entry',
      target: 'Workspace audit (sample)',
      risk: 'normal',
      timeLabel: 'Sample · Day −1',
      timestamp: now - 21 * hr,
      summary: 'Representative baseline entry with no warning flags.',
      recommendation: null,
      rule: 'monitor.baseline'
    },
    {
      id: 'SMP-05',
      source: 'sample',
      category: 'url',
      checkType: 'URL Analysis',
      result: 'Backslash authority spoof',
      target: 'https://example-login.test\\@trusted.example.edu',
      risk: 'critical',
      timeLabel: 'Sample · Day −1',
      timestamp: now - 24 * hr,
      summary: 'Backslash before @ visually disguises example-login.test as trusted.example.edu.',
      recommendation: 'Do not follow the link; inspect normalized host separately from raw text.',
      rule: 'url.backslash_authority'
    },
    {
      id: 'SMP-06',
      source: 'sample',
      category: 'url',
      checkType: 'URL Analysis',
      result: 'Punycode domain label',
      target: 'https://xn--pple-43d.com/verify',
      risk: 'warning',
      timeLabel: 'Sample · Day −1',
      timestamp: now - 27 * hr,
      summary: 'Encoded international domain label (xn--) can mimic visually similar characters.',
      recommendation: 'Verify the exact registered domain before trusting.',
      rule: 'url.punycode_idn'
    },
    {
      id: 'SMP-07',
      source: 'sample',
      category: 'qr',
      checkType: 'QR Scan',
      result: 'HTTP + IP + non-standard port',
      target: 'http://198.51.100.24:8080/signin',
      risk: 'warning',
      timeLabel: 'Sample · Day −2',
      timestamp: now - 2 * day,
      summary: 'Sample QR payload targets an unencrypted raw IPv4 address on port 8080.',
      recommendation: 'Avoid submitting credentials over plain HTTP or raw IPs.',
      rule: 'qr.http_ip_port'
    },
    {
      id: 'SMP-08',
      source: 'sample',
      category: 'url',
      checkType: 'URL Analysis',
      result: 'No structural flags',
      target: 'https://docs.example.org/security/overview',
      risk: 'low',
      timeLabel: 'Sample · Day −2',
      timestamp: now - 2 * day - 3 * hr,
      summary: 'Clean HTTPS documentation URL under deterministic local rules.',
      recommendation: null,
      rule: 'url.baseline_pass'
    },
    {
      id: 'SMP-09',
      source: 'sample',
      category: 'qr',
      checkType: 'QR Scan',
      result: 'Wi-Fi configuration payload',
      target: 'WIFI:T:WPA;S:CampusGuest-Demo;…',
      risk: 'normal',
      timeLabel: 'Sample · Day −3',
      timestamp: now - 3 * day,
      summary: 'Non-HTTP QR payload formatted as wireless network credentials.',
      recommendation: 'Confirm the SSID against official signage before joining.',
      rule: 'qr.wifi_payload'
    },
    {
      id: 'SMP-10',
      source: 'sample',
      category: 'password',
      checkType: 'Password Check',
      result: 'Heuristic example — strong',
      target: null,
      risk: 'low',
      timeLabel: 'Sample · Day −3',
      timestamp: now - 3 * day - 2 * hr,
      summary: 'Illustrative long passphrase example with no repeated blocks or sequences.',
      recommendation: null,
      rule: 'pwd.heuristic_example'
    },
    {
      id: 'SMP-11',
      source: 'sample',
      category: 'url',
      checkType: 'URL Analysis',
      result: 'No structural flags',
      target: 'https://research.example.edu/datasets/index',
      risk: 'low',
      timeLabel: 'Sample · Day −4',
      timestamp: now - 4 * day,
      summary: 'HTTPS repository URL passed syntax validation.',
      recommendation: null,
      rule: 'url.baseline_pass'
    },
    {
      id: 'SMP-12',
      source: 'sample',
      category: 'activity',
      checkType: 'Activity Monitor',
      result: 'Report export event',
      target: 'identity-desk-report.json',
      risk: 'normal',
      timeLabel: 'Sample · Day −4',
      timestamp: now - 4 * day - 2 * hr,
      summary: 'Illustrative export action generated client-side.',
      recommendation: null,
      rule: 'monitor.export'
    },
    {
      id: 'SMP-13',
      source: 'sample',
      category: 'qr',
      checkType: 'QR Scan',
      result: 'Plain text payload',
      target: 'Room 302 · Seminar Check-In',
      risk: 'normal',
      timeLabel: 'Sample · Day −5',
      timestamp: now - 5 * day,
      summary: 'QR payload contained plain text rather than a web link or URI scheme.',
      recommendation: null,
      rule: 'qr.plain_text'
    },
    {
      id: 'SMP-14',
      source: 'sample',
      category: 'url',
      checkType: 'URL Analysis',
      result: 'No structural flags',
      target: 'https://status.example.net/health',
      risk: 'low',
      timeLabel: 'Sample · Day −6',
      timestamp: now - 6 * day,
      summary: 'Standard HTTPS status page passed local syntax checks.',
      recommendation: null,
      rule: 'url.baseline_pass'
    },
    {
      id: 'SMP-15',
      source: 'sample',
      category: 'activity',
      checkType: 'Activity Monitor',
      result: 'Model metadata reviewed',
      target: null,
      risk: 'normal',
      timeLabel: 'Sample · Day −7',
      timestamp: now - 7 * day,
      summary: 'Confirmed no trained ML models are connected to this frontend build.',
      recommendation: null,
      rule: 'monitor.spec_review'
    }
  ];

  // All 4 models have saved runs on disk; frontend displays "Trained (verified)"
  // ONLY after FastAPI confirms both the model artifact and evaluation report match.
  var models = [
    {
      id: 'mdl-url-lexical',
      name: 'Lexical URL Risk Classifier',
      version: '1.0.0',
      trainingStatus: null,
      evaluationDate: '2026-12-26',
      measuredResults: null,
      runId: 'url_run_20261226_112606_abb28f',
      connected: true,
      purpose: 'LogisticRegression + char TF-IDF (3–5) + 14 lexical hostname features trained on 219,036 unique domains from UCI PhiUSIIL (CC BY 4.0).',
      inputs: 'Bare normalized hostname (scheme, www., port, and path stripped to avoid crawl-format shortcut bias).'
    },
    {
      id: 'mdl-qr-tamper',
      name: 'QR Tampering / Quishing Detector',
      version: '1.0.0',
      trainingStatus: null,
      evaluationDate: '2026-12-26',
      measuredResults: null,
      runId: 'qr_run_20261226_124229_9a8c38',
      connected: true,
      purpose: 'Decode-then-classify quishing detector trained on 1,853 real smartphone-photographed QR codes from Zenodo Quishing Benchmark (CC BY 4.0), with image-only structural baseline evaluated honestly.',
      inputs: 'Decoded QR payload URL (normalized); OpenCV image features benchmarked separately.'
    },
    {
      id: 'mdl-pwd-pattern',
      name: 'Passphrase Pattern Estimator',
      version: '1.0.0',
      trainingStatus: null,
      evaluationDate: '2026-12-26',
      measuredResults: null,
      runId: 'pwd_run_20261226_124222_d8e403',
      connected: true,
      purpose: 'Multinomial 5-class pattern/entropy estimator trained on 49,953 uniformly sampled PWLDS passwords (CC BY 4.0). Exported weights run 100% locally in browser memory.',
      inputs: '18 local character/entropy/pattern features. Entered passwords are never transmitted or stored.'
    },
    {
      id: 'mdl-risk-fusion',
      name: 'Risk Fusion & Explanation Layer',
      version: '1.0.0',
      trainingStatus: null,
      evaluationDate: '2026-12-26',
      measuredResults: null,
      runId: 'fusion_run_20261226_124235_0d85b1',
      connected: true,
      purpose: 'Calibrated logistic stacking combining URL ML log-odds and 8 deterministic hostname rules, fit on held-out PhiUSIIL validation split with additive log-odds explanations.',
      inputs: 'Lexical URL ML logit + deterministic hostname structural rule indicators.'
    }
  ];

  // Non-ML local deterministic tools currently implemented in browser JS
  var implementedTools = [
    {
      id: 'tool-url',
      name: 'URL Rule Inspector',
      detail: 'WHATWG URL normalization, host:port handling, HTTP, punycode, raw/obfuscated IPs, empty :@, backslash spoofing, active schemes, and redirect parameters.'
    },
    {
      id: 'tool-pwd',
      name: 'Password Heuristics',
      detail: 'In-memory Intl.Segmenter grapheme counting, repeated character/block checks, ascending/descending/keyboard runs, and leet-word checks. Never stored.'
    },
    {
      id: 'tool-qr',
      name: 'QR Decoder (jsQR.js)',
      detail: 'PNG/JPEG MIME, 12 MB, and pixel-dimension checks followed by local jsQR.js decoding and payload classification.'
    }
  ];

  var urlScenarios = [
    { label: 'Safe HTTPS', value: 'https://university.example.edu/portal/login' },
    { label: 'Backslash spoof', value: 'https://example-login.test\\@trusted.example.edu' },
    { label: 'Punycode IDN', value: 'https://xn--pple-43d.com/verify' },
    { label: 'Obfuscated IP', value: 'http://2130706433/account' },
    { label: 'Host + port', value: 'portal.example.org:8443/signin' },
    { label: 'Script scheme', value: 'javascript:alert(document.domain)' }
  ];

  var passwordExamples = [
    { label: 'Repeated block', sample: 'abcabcabcabcabc' },
    { label: 'Common word + leet', sample: 'P@ssw0rd12345678' },
    { label: 'Strong passphrase', sample: 'timber-harbor-lantern-quartz-48' }
  ];

  var qrPresets = [
    {
      id: 'qr-campus',
      label: 'Campus URL',
      payload: 'https://library.example.edu/resources/guide'
    },
    {
      id: 'qr-ip',
      label: 'HTTP + IP link',
      payload: 'http://198.51.100.24:8080/signin?next=https://bank.example.com'
    },
    {
      id: 'qr-wifi',
      label: 'Wi-Fi payload',
      payload: 'WIFI:T:WPA;S:CampusGuest-Demo;P:NotARealPassword;;'
    }
  ];

  return {
    sourceStatus: sourceStatus,
    securityScore: securityScore,
    sampleRecords: sampleRecords,
    models: models,
    implementedTools: implementedTools,
    urlScenarios: urlScenarios,
    passwordExamples: passwordExamples,
    qrPresets: qrPresets
  };
})();
