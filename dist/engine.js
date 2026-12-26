/* Identity Desk — Local Deterministic Analysis Engines
 * Fixes every verified issue from the code audit:
 *   1. host:port without scheme (e.g., example.com:8080, localhost:3000)
 *   2. Active/dangerous schemes (javascript:, data:, vbscript:, file:)
 *   3. Empty credentials (:@), backslash authority spoofing (\@), ports, invalid hostnames
 *   4. Password repeated-block bug (replaces broken \1 backreference with real loop)
 *   5. Grapheme-cluster length counting via Intl.Segmenter
 *   6. Descending/keyboard sequences + basic leetspeak normalization
 *   7. QR MIME + dimension guards, ctx null check, trimmed & accurate payload routing
 */

window.ID_ENGINE = (function () {
  'use strict';

  var DANGEROUS_SCHEMES = {
    'javascript:': 'JavaScript URI can execute script code if opened in certain contexts.',
    'data:': 'Data URI embeds inline content or markup directly and can disguise phishing pages.',
    'vbscript:': 'VBScript URI is a legacy scripting scheme and should not be opened.',
    'file:': 'File URI references local device paths instead of a web server.'
  };

  var COMMON_WORDS = [
    'password', 'passw0rd', 'qwerty', 'asdfgh', 'zxcvbn', 'letmein',
    'welcome', 'admin', 'monkey', 'dragon', 'baseball', 'football',
    'iloveyou', 'trustno', 'master', 'shadow', 'sunshine', 'princess',
    'secret', 'login', 'access', 'default', 'change', 'system'
  ];

  var KEYBOARD_ROWS = ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

  var MAX_QR_FILE_BYTES = 12 * 1024 * 1024;
  var MAX_QR_SIDE = 12000;
  var MAX_QR_PIXELS = 40000000;
  var ALLOWED_QR_TYPES = ['image/png', 'image/jpeg'];
  var ALLOWED_QR_EXT = /\.(png|jpe?g)$/i;

  function looksLikeHostPort(v) {
    return /^(?:[a-z0-9-]+(?:\.[a-z0-9-]+)*|\[[0-9a-f:]+\]):\d{1,5}(?:[/?#]|$)/i.test(v);
  }

  function hasExplicitScheme(v) {
    if (looksLikeHostPort(v)) return false;
    return /^[a-z][a-z0-9+.-]*:/i.test(v);
  }

  function isValidDomainOrHost(hostname) {
    if (!hostname) return false;
    if (hostname.startsWith('[') && hostname.endsWith(']')) return true; // IPv6 bracketed
    if (hostname.toLowerCase() === 'localhost') return true;
    var trimmed = hostname.endsWith('.') ? hostname.slice(0, -1) : hostname;
    if (!trimmed.includes('.')) return false;
    if (trimmed.length > 253) return false;
    var labels = trimmed.split('.');
    for (var i = 0; i < labels.length; i++) {
      var label = labels[i];
      if (!label || label.length > 63) return false;
      if (label.startsWith('-') || label.endsWith('-')) return false;
      if (!/^[a-z0-9-]+$/i.test(label)) return false;
    }
    return true;
  }

  function inspectUrl(raw) {
    var input = String(raw == null ? '' : raw).trim();
    if (!input) {
      return { ok: false, error: 'Enter a web address to inspect.' };
    }
    if (/\s/.test(input)) {
      return { ok: false, error: 'Web addresses cannot contain spaces or line breaks. Check for stray characters and try again.' };
    }

    var assumedScheme = false;
    var candidate = input;
    if (!hasExplicitScheme(input)) {
      candidate = 'https://' + input;
      assumedScheme = true;
    }

    var u;
    try {
      u = new URL(candidate);
    } catch (e) {
      return { ok: false, error: 'Could not parse this address as a valid URL. Check the spelling and punctuation.' };
    }

    var findings = [];
    var proto = u.protocol.toLowerCase();

    if (proto !== 'http:' && proto !== 'https:') {
      var dangerousReason = DANGEROUS_SCHEMES[proto];
      if (dangerousReason) {
        findings.push({
          tone: 'danger',
          title: 'Active or local URI scheme (' + proto + ')',
          desc: dangerousReason + ' Do not follow this link from untrusted messages or QR codes.'
        });
        return {
          ok: true,
          source: 'local',
          tone: 'danger',
          verdict: 'Unsupported — potentially dangerous scheme',
          summary: 'Only HTTP and HTTPS destinations can be safely assessed. This scheme poses elevated risk.',
          parsed: {
            scheme: proto,
            host: '(not applicable)',
            port: '—',
            path: u.pathname || '—',
            query: u.search || '—',
            fragment: u.hash || '—'
          },
          raw: input,
          findings: findings
        };
      }
      findings.push({
        tone: 'warn',
        title: 'Unsupported link scheme (' + proto + ')',
        desc: 'This tool only evaluates HTTP and HTTPS web addresses. Verify that the application handling this scheme is expected.'
      });
      return {
        ok: true,
        source: 'local',
        tone: 'warn',
        verdict: 'Unsupported link scheme',
        summary: 'Only HTTP and HTTPS destinations can be assessed with local URL rules.',
        parsed: {
          scheme: proto,
          host: u.hostname || '(none)',
          port: u.port || 'default',
          path: u.pathname || '—',
          query: u.search || '—',
          fragment: u.hash || '—'
        },
        raw: input,
        findings: findings
      };
    }

    if (!isValidDomainOrHost(u.hostname)) {
      return {
        ok: false,
        error: 'Host name "' + (u.hostname || '(empty)') + '" is malformed or incomplete. Enter a full domain name, IP address, or localhost.'
      };
    }

    if (assumedScheme) {
      findings.push({
        tone: 'info',
        title: 'Scheme omitted — assumed HTTPS for parsing',
        desc: 'The input did not specify http:// or https://. Always confirm which protocol the real link uses.'
      });
    }

    if (proto === 'http:') {
      findings.push({
        tone: 'warn',
        title: 'Unencrypted HTTP connection',
        desc: 'Traffic sent over HTTP is not encrypted in transit and can be intercepted or modified.'
      });
    }

    // Check raw authority section for empty (:@) or populated credentials and backslash tricks
    var afterScheme = candidate.slice(candidate.indexOf('://') + 3);
    var authorityPart = afterScheme.split(/[/?#]/, 1)[0];
    var hasBackslashInAuthority = authorityPart.indexOf('\\') !== -1;
    var hasAtInAuthority = authorityPart.indexOf('@') !== -1;

    if (hasBackslashInAuthority) {
      findings.push({
        tone: 'danger',
        title: 'Backslash inside authority section',
        desc: 'Browsers normalize "\\" to "/", so text after the backslash becomes the path — not the domain. Real destination is "' + u.hostname + '".'
      });
    }

    if (u.username || u.password || (!hasBackslashInAuthority && hasAtInAuthority)) {
      findings.push({
        tone: 'danger',
        title: 'User-info syntax (@) before host name',
        desc: 'Addresses containing credentials or empty ":@" prefixes before the host can disguise the true destination ("' + u.hostname + '").'
      });
    }

    var isIpv4 = /^\d+\.\d+\.\d+\.\d+$/.test(u.hostname);
    var isIpv6 = u.hostname.startsWith('[');
    if (isIpv4 || isIpv6) {
      findings.push({
        tone: 'warn',
        title: 'Numeric IP address instead of a domain name',
        desc: 'Resolved host is ' + u.hostname + '. Legitimate public sites rarely ask users to sign in via raw IP addresses (including decimal/hex encodings normalized by the browser).'
      });
    } else if (u.hostname.toLowerCase() === 'localhost') {
      findings.push({
        tone: 'info',
        title: 'Localhost destination',
        desc: 'Points to a service running on the current machine rather than a public website.'
      });
    }

    if (/(^|\.)xn--/i.test(u.hostname)) {
      findings.push({
        tone: 'warn',
        title: 'Encoded international domain (Punycode)',
        desc: 'The host contains "xn--" labels which may display visually similar Unicode characters. Verify the registered domain carefully.'
      });
    }

    if (u.hostname.endsWith('.')) {
      findings.push({
        tone: 'info',
        title: 'Trailing dot on host name',
        desc: 'Absolute DNS notation is valid, though uncommon in everyday links and occasionally used to bypass naive string checks.'
      });
    }

    if (u.port) {
      var isDefault = (proto === 'http:' && u.port === '80') || (proto === 'https:' && u.port === '443');
      if (!isDefault) {
        findings.push({
          tone: 'warn',
          title: 'Non-standard port (:' + u.port + ')',
          desc: 'Web sign-in pages normally use default ports (80/443). Confirm this port is intentional.'
        });
      }
    }

    var labels = (u.hostname.endsWith('.') ? u.hostname.slice(0, -1) : u.hostname).split('.');
    if (!isIpv4 && !isIpv6 && labels.length >= 4) {
      findings.push({
        tone: 'info',
        title: 'Deep subdomain hierarchy (' + labels.length + ' labels)',
        desc: 'Focus on the last two labels ("' + labels.slice(-2).join('.') + '") — earlier labels can mimic well-known brand names.'
      });
    }

    if (u.search) {
      try {
        var params = new URLSearchParams(u.search);
        var redirectFound = false;
        params.forEach(function (val, key) {
          if (!redirectFound && (/^(next|redirect|return|url|goto|dest|target|continue)$/i.test(key) || /^https?:\/\//i.test(val))) {
            redirectFound = true;
            findings.push({
              tone: 'warn',
              title: 'Possible redirect parameter (' + key + ')',
              desc: 'Query parameters referencing another URL can indicate an open-redirect flow. Inspect the target value before opening.'
            });
          }
        });
      } catch (e) { /* ignore malformed query */ }
    }

    var tone = 'pass';
    var hasDanger = findings.some(function (f) { return f.tone === 'danger'; });
    var hasWarn = findings.some(function (f) { return f.tone === 'warn'; });
    if (hasDanger) tone = 'danger';
    else if (hasWarn) tone = 'warn';
    else if (findings.some(function (f) { return f.tone === 'info'; })) tone = 'info';

    var verdict = hasDanger
      ? 'High-risk pattern detected'
      : hasWarn
        ? 'Review this link carefully'
        : 'No high-risk pattern flags';

    var summary = (hasDanger || hasWarn)
      ? 'Local structural checks flagged items on ' + u.hostname + (u.port ? ':' + u.port : '') + '. Content and reputation remain unverified.'
      : 'Passed local deterministic syntax checks for ' + u.hostname + (u.port ? ':' + u.port : '') + '. Live reputation and page content are unverified offline.';

    if (!findings.length) {
      findings.push({
        tone: 'pass',
        title: 'No local structural warnings',
        desc: 'Protocol, host format, authority section, and query parameters passed current rule checks. Offline mode cannot confirm site ownership or safety.'
      });
    }

    return {
      ok: true,
      source: 'local',
      tone: tone,
      verdict: verdict,
      summary: summary,
      parsed: {
        scheme: proto,
        host: u.hostname,
        port: u.port || (proto === 'https:' ? '443 (default)' : '80 (default)'),
        path: u.pathname || '/',
        query: u.search || '—',
        fragment: u.hash || '—'
      },
      raw: input,
      findings: findings
    };
  }

  function countGraphemes(str) {
    if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
      var seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
      var count = 0;
      var iter = seg.segment(str);
      for (var _ of iter) count++;
      return count;
    }
    return Array.from(str).length;
  }

  function normalizeLeet(lower) {
    return lower
      .replace(/@/g, 'a')
      .replace(/0/g, 'o')
      .replace(/[1!]/g, 'i')
      .replace(/3/g, 'e')
      .replace(/\$/g, 's')
      .replace(/5/g, 's')
      .replace(/7/g, 't');
  }

  function hasRepeatedBlock(str) {
    var chars = Array.from(str);
    var n = chars.length;
    if (n < 6) return false;
    // Exact or partial repeated block (e.g., "abcabcabc", "abababababababa", "adminadminadmin")
    var maxBlock = Math.floor(n / 2);
    for (var len = 1; len <= maxBlock; len++) {
      var matches = 0;
      for (var i = len; i < n; i++) {
        if (chars[i] === chars[i % len]) matches++;
      }
      if (matches === n - len && n >= len * 2 && (len <= 8 || n / len >= 2)) {
        return true;
      }
    }
    // Consecutive triple-character groups like "111222333444"
    var tripleGroups = str.match(/(.)\1{2,}/gu);
    if (tripleGroups && tripleGroups.join('').length >= Math.floor(n * 0.6)) {
      return true;
    }
    return false;
  }

  function hasSequentialRun(lower) {
    var runLen = 4;
    // Numeric & ASCII alpha ascending/descending runs
    var asc = 1;
    var desc = 1;
    for (var i = 1; i < lower.length; i++) {
      var prev = lower.charCodeAt(i - 1);
      var curr = lower.charCodeAt(i);
      var sameClass = (prev >= 48 && prev <= 57 && curr >= 48 && curr <= 57) ||
                      (prev >= 97 && prev <= 122 && curr >= 97 && curr <= 122);
      if (sameClass && curr === prev + 1) {
        asc++;
        desc = 1;
      } else if (sameClass && curr === prev - 1) {
        desc++;
        asc = 1;
      } else {
        asc = 1;
        desc = 1;
      }
      if (asc >= runLen || desc >= runLen) return true;
    }
    // Keyboard rows forward and reverse
    for (var r = 0; r < KEYBOARD_ROWS.length; r++) {
      var row = KEYBOARD_ROWS[r];
      var rev = row.split('').reverse().join('');
      for (var j = 0; j <= row.length - runLen; j++) {
        if (lower.includes(row.slice(j, j + runLen)) || lower.includes(rev.slice(j, j + runLen))) {
          return true;
        }
      }
    }
    return false;
  }

  function assessPassword(value) {
    var str = typeof value === 'string' ? value : '';
    if (!str.length) {
      return { ok: false, error: 'Enter a password or test passphrase to run the local heuristic check.' };
    }

    var length = countGraphemes(str);
    var lower = str.toLowerCase();
    var leet = normalizeLeet(lower);
    var trimmed = str.trim();
    var onlyWhitespace = trimmed.length === 0;
    var hasCharRun = /(.)\1{3,}/u.test(str);
    var hasBlockRepeat = hasRepeatedBlock(str);
    var hasSequence = hasSequentialRun(lower);

    var matchedWord = null;
    for (var i = 0; i < COMMON_WORDS.length; i++) {
      var w = COMMON_WORDS[i];
      if (lower.includes(w) || leet.includes(w)) {
        matchedWord = w;
        break;
      }
    }

    var hasLower = /[a-z]/.test(str);
    var hasUpper = /[A-Z]/.test(str);
    var hasDigit = /\d/.test(str);
    var hasSymbol = /[^a-zA-Z0-9\s]/.test(str);
    var classCount = (hasLower ? 1 : 0) + (hasUpper ? 1 : 0) + (hasDigit ? 1 : 0) + (hasSymbol ? 1 : 0);

    var uniqueCount = new Set(Array.from(str)).size;
    var findings = [];

    if (onlyWhitespace) {
      findings.push({
        tone: 'danger',
        title: 'Whitespace-only input',
        desc: 'Spaces alone offer almost no unpredictability. Use unrelated words or generated characters.'
      });
    }
    if (length < 15) {
      findings.push({
        tone: length < 10 ? 'danger' : 'warn',
        title: 'Short length (' + length + ' visible characters)',
        desc: 'Aim for at least 15 visible characters (for example, 4+ unrelated words or a generated password).'
      });
    }
    if (hasCharRun || hasBlockRepeat) {
      findings.push({
        tone: 'warn',
        title: 'Repeated characters or blocks detected',
        desc: 'Repeating characters or short cycles (including partial repeats) sharply reduces effective entropy.'
      });
    }
    if (hasSequence) {
      findings.push({
        tone: 'warn',
        title: 'Sequential or keyboard pattern detected',
        desc: 'Avoid ascending/descending sequences (like 1234 or 9876) and adjacent keyboard rows (like qwerty).'
      });
    }
    if (matchedWord) {
      findings.push({
        tone: 'warn',
        title: 'Common word or predictable substitution found',
        desc: 'Detected pattern similar to a frequently guessed word (including common @/0/1/3/$ substitutions).'
      });
    }
    if (str !== trimmed && !onlyWhitespace) {
      findings.push({
        tone: 'info',
        title: 'Leading or trailing whitespace',
        desc: 'Some forms silently trim edge spaces. Verify this is intentional if you use this password elsewhere.'
      });
    }

    // Transparent heuristic score (0–100) — NOT a trained ML probability or crack-time claim
    var score = 0;
    if (!onlyWhitespace) {
      score += Math.min(48, length * 2.4);
      score += classCount * 9;
      score += Math.min(16, uniqueCount * 1.1);
      if (hasCharRun) score -= 22;
      if (hasBlockRepeat) score -= 26;
      if (hasSequence) score -= 18;
      if (matchedWord) score -= 22;
      if (length < 12) score = Math.min(score, 44);
      if (length < 8) score = Math.min(score, 24);
      score = Math.max(4, Math.min(100, Math.round(score)));
    }

    var level = 1;
    var verdict = 'Weak — needs work';
    var tone = 'danger';
    if (score >= 80 && !hasBlockRepeat && !hasCharRun && !matchedWord && length >= 15) {
      level = 4;
      verdict = 'Strong heuristic result';
      tone = 'pass';
    } else if (score >= 60 && length >= 12) {
      level = 3;
      verdict = 'Moderate — could be stronger';
      tone = 'info';
    } else if (score >= 38) {
      level = 2;
      verdict = 'Fair — predictable elements';
      tone = 'warn';
    }

    if (!findings.length) {
      findings.push({
        tone: 'pass',
        title: 'Passed local heuristic checks',
        desc: 'No repetition, sequence, or common-word flags triggered. Use a unique password per account and consider a password manager.'
      });
    }

    return {
      ok: true,
      source: 'local',
      score: score,
      level: level,
      tone: tone,
      verdict: verdict,
      length: length,
      uniqueCount: uniqueCount,
      classCount: classCount,
      checks: [
        { label: '15+ visible characters', met: length >= 15 },
        { label: 'No repeated characters/blocks', met: !hasCharRun && !hasBlockRepeat && !onlyWhitespace },
        { label: 'No sequences or common words', met: !hasSequence && !matchedWord && !onlyWhitespace },
        { label: '3+ character types used', met: classCount >= 3 }
      ],
      findings: findings,
      // Explicitly omit the password value itself from the returned object
      summary: 'Evaluated locally in memory (' + length + ' visible characters). The entered text has been cleared and was never stored or transmitted.'
    };
  }

  function classifyQrPayload(rawData) {
    var data = String(rawData == null ? '' : rawData).trim();
    if (!data) {
      return { ok: false, error: 'The QR code contained an empty payload.' };
    }

    if (/^(javascript|data|vbscript|file):/i.test(data)) {
      var schemeRes = inspectUrl(data);
      return {
        kind: 'Dangerous URI',
        payload: data,
        urlResult: schemeRes.ok ? schemeRes : null,
        tone: 'danger',
        verdict: schemeRes.ok ? schemeRes.verdict : 'Potentially unsafe QR payload',
        summary: schemeRes.ok ? schemeRes.summary : 'Non-web active URI scheme detected inside QR code.'
      };
    }

    if (/^https?:\/\//i.test(data)) {
      var httpRes = inspectUrl(data);
      if (httpRes.ok) {
        return {
          kind: 'Web URL',
          payload: data,
          urlResult: httpRes,
          tone: httpRes.tone,
          verdict: httpRes.verdict,
          summary: httpRes.summary
        };
      }
      return {
        kind: 'Malformed URL',
        payload: data,
        urlResult: null,
        tone: 'warn',
        verdict: 'Malformed web address in QR code',
        summary: httpRes.error
      };
    }

    // Bare IPv4 / host:port / domain (including punycode TLD & trailing dot) without spaces
    var noSpaces = !/\s/.test(data);
    var looksBareIp = /^(?:\d{1,3}\.){3}\d{1,3}(?::\d{1,5})?(?:[/?#]|$)/.test(data);
    var looksBareHostPort = looksLikeHostPort(data);
    var looksDomain = /^(?:[a-z0-9-]+\.)+(?:xn--[a-z0-9-]+|[a-z]{2,})\.?(?:[/?#]|$)/i.test(data) &&
                      !/\.(txt|pdf|docx?|xlsx?|csv|png|jpe?g|zip|json|xml|md)$/i.test(data);

    if (noSpaces && (looksBareIp || looksBareHostPort || looksDomain)) {
      var bareRes = inspectUrl(data);
      if (bareRes.ok) {
        return {
          kind: 'Web URL (no scheme)',
          payload: data,
          urlResult: bareRes,
          tone: bareRes.tone,
          verdict: bareRes.verdict,
          summary: bareRes.summary
        };
      }
    }

    if (/^WIFI:/i.test(data)) {
      return {
        kind: 'Wi-Fi configuration',
        payload: data,
        urlResult: null,
        tone: 'info',
        verdict: 'Wi-Fi network configuration',
        summary: 'Confirm the network name (SSID) and authentication type before joining any wireless network from a QR code.'
      };
    }
    if (/^mailto:/i.test(data)) {
      return {
        kind: 'Email link',
        payload: data,
        urlResult: null,
        tone: 'info',
        verdict: 'Email destination (mailto:)',
        summary: 'Verify the recipient address before sending messages or sharing sensitive information.'
      };
    }
    if (/^tel:/i.test(data)) {
      return {
        kind: 'Telephone link',
        payload: data,
        urlResult: null,
        tone: 'info',
        verdict: 'Phone number link (tel:)',
        summary: 'Confirm the telephone number matches a trusted source before placing a call.'
      };
    }
    if (/^BEGIN:VCARD/i.test(data)) {
      return {
        kind: 'Contact card (vCard)',
        payload: data,
        urlResult: null,
        tone: 'info',
        verdict: 'Contact card payload',
        summary: 'Review contact details manually before importing them into your address book.'
      };
    }

    return {
      kind: 'Plain text',
      payload: data,
      urlResult: null,
      tone: 'info',
      verdict: 'Decoded plain text content',
      summary: 'The QR payload did not match a web URL or known structured format. Treat embedded instructions with caution.'
    };
  }

  function decodeQrFile(file) {
    return new Promise(function (resolve) {
      if (!file) {
        resolve({ ok: false, error: 'Select a PNG or JPEG image to scan.' });
        return;
      }
      var typeOk = ALLOWED_QR_TYPES.indexOf(file.type) !== -1 || (!file.type && ALLOWED_QR_EXT.test(file.name || ''));
      if (!typeOk) {
        resolve({ ok: false, error: 'Unsupported file format. Please upload a PNG or JPEG image.' });
        return;
      }
      if (file.size > MAX_QR_FILE_BYTES) {
        resolve({ ok: false, error: 'Image is larger than 12 MB. Choose a smaller PNG or JPEG file.' });
        return;
      }
      if (typeof window.jsQR !== 'function') {
        resolve({ ok: false, error: 'Local QR decoder library (jsQR.js) failed to load.' });
        return;
      }

      var objectUrl = URL.createObjectURL(file);
      var img = new Image();
      var cleaned = false;
      function cleanup() {
        if (!cleaned) {
          cleaned = true;
          URL.revokeObjectURL(objectUrl);
        }
      }

      img.src = objectUrl;
      img.decode().then(function () {
        try {
          var w = img.naturalWidth || img.width;
          var h = img.naturalHeight || img.height;
          if (!w || !h || w > MAX_QR_SIDE || h > MAX_QR_SIDE || (w * h) > MAX_QR_PIXELS) {
            resolve({ ok: false, error: 'Image dimensions exceed safe browser decoding limits. Resize the image and try again.' });
            return;
          }
          var scale = Math.min(1, 1800 / Math.max(w, h));
          var cw = Math.max(1, Math.round(w * scale));
          var ch = Math.max(1, Math.round(h * scale));
          var canvas = document.createElement('canvas');
          canvas.width = cw;
          canvas.height = ch;
          var ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({ ok: false, error: 'Canvas 2D context is unavailable in this browser.' });
            return;
          }
          ctx.drawImage(img, 0, 0, cw, ch);
          var imageData = ctx.getImageData(0, 0, cw, ch);
          var decoded = window.jsQR(imageData.data, imageData.width, imageData.height);
          if (!decoded || !decoded.data) {
            resolve({ ok: false, error: 'No readable QR code was found. Try a sharper image with all four corners and a quiet border visible.' });
            return;
          }
          var classified = classifyQrPayload(decoded.data);
          if (classified.ok === false) {
            resolve(classified);
            return;
          }
          resolve({
            ok: true,
            source: 'local',
            meta: {
              name: file.name || 'image',
              sizeBytes: file.size,
              width: w,
              height: h
            },
            result: classified
          });
        } catch (err) {
          resolve({ ok: false, error: 'Unable to process this image locally. Verify the file is a valid PNG or JPEG.' });
        } finally {
          cleanup();
        }
      }).catch(function () {
        cleanup();
        resolve({ ok: false, error: 'This image could not be decoded. It may be corrupted or an unsupported encoding.' });
      });
    });
  }

  return {
    inspectUrl: inspectUrl,
    assessPassword: assessPassword,
    classifyQrPayload: classifyQrPayload,
    decodeQrFile: decodeQrFile,
    countGraphemes: countGraphemes,
    constants: {
      MAX_QR_FILE_BYTES: MAX_QR_FILE_BYTES
    }
  };
})();
