/* Identity Desk ML Lab — 4-Page Real Backend Frontend
 * Pages: Overview · Dataset · Training · Forecast
 * Every metric comes strictly from saved training run artifacts via FastAPI.
 * Missing or failed states display real error messages — zero fabricated numbers.
 */

(function () {
  'use strict';

  var ICONS = {
    overview: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    dataset: '<ellipse cx="12" cy="5.5" rx="8" ry="2.8"/><path d="M4 5.5v13c0 1.5 3.6 2.8 8 2.8s8-1.3 8-2.8v-13M4 12c0 1.5 3.6 2.8 8 2.8s8-1.3 8-2.8"/>',
    training: '<path d="M4 18l5-5 4 4 7-9"/><path d="M16 8h4v4"/>',
    forecast: '<path d="M3 16h4l3-8 4 12 3-6h4"/>'
  };

  var ROUTES = [
    { id: 'overview', label: 'Overview' },
    { id: 'dataset', label: 'Dataset' },
    { id: 'training', label: 'Training' },
    { id: 'forecast', label: 'Forecast' }
  ];

  var state = {
    route: 'overview',
    overview: null,
    overviewError: null,
    overviewLoading: false,

    dsSummary: null,
    dsRows: null,
    dsError: null,
    dsPage: 1,
    dsPageSize: 15,
    dsSearch: '',
    dsSort: 'desc',

    runs: [],
    runsError: null,
    selectedRunId: null,
    trainStatus: null,
    trainPollTimer: null,
    trainForm: { n_estimators: '80', max_depth: '16', min_samples_leaf: '2', random_state: '42' },
    trainFormError: null,

    fcRunId: '',
    fcStart: '',
    fcEnd: '',
    fcLoading: false,
    fcError: null,
    fcData: null,
    fcPage: 1
  };

  function icon(name) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '22');
    svg.setAttribute('height', '22');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.9');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = ICONS[name] || ICONS.overview;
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

  function svgEl(tag, attrs, children) {
    var n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { if (attrs[k] !== null && attrs[k] !== undefined) n.setAttribute(k, String(attrs[k])); });
    if (children) children.forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }

  function fmt(val, suffix) {
    if (val === null || val === undefined || val === '' || (typeof val === 'number' && !Number.isFinite(val))) {
      return 'No data available';
    }
    return String(val) + (suffix ? ' ' + suffix : '');
  }

  function fmtBytes(b) {
    if (!Number.isFinite(b) || b <= 0) return '—';
    if (b < 1024) return b + ' B';
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
    return (b / (1024 * 1024)).toFixed(2) + ' MB';
  }

  function pageHeader(kicker, title, sub, actions) {
    return el('section', { class: 'page-header' }, [
      el('div', null, [
        kicker ? el('span', { class: 'banner-kicker', text: kicker }) : null,
        el('h2', { text: title }),
        el('p', { text: sub })
      ]),
      actions && actions.length ? el('div', { class: 'row' }, actions) : null
    ]);
  }

  function downloadRunReport(runId) {
    if (!runId) return;
    apiFetch('/api/runs/' + encodeURIComponent(runId) + '/report').then(function (rep) {
      var blob = new Blob([JSON.stringify(rep, null, 2)], { type: 'application/json;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = 'ml-lab-report-' + runId + '.json';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      toast('Exported report for ' + runId, 'ok');
    }).catch(function (err) { toast('Report export failed: ' + err.message, 'error'); });
  }

  function statusBadge(run) {
    if (!run) return el('span', { class: 'badge badge-warn', text: 'No trained model available.' });
    if (run.status === 'trained' && run.artifact_loadable) {
      return el('span', { class: 'badge badge-trained', text: 'Trained · Verified' });
    }
    if (run.status === 'artifact_error') {
      return el('span', { class: 'badge badge-err', text: 'Artifact Error' });
    }
    return el('span', { class: 'badge badge-err', text: 'Failed' });
  }

  function toast(msg, tone) {
    var box = document.getElementById('toasts');
    var t = el('div', { class: 'toast', 'data-tone': tone || 'info', text: msg });
    box.appendChild(t);
    document.getElementById('sr-status').textContent = msg;
    window.setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 3400);
  }

  function apiFetch(url, opts) {
    return fetch(url, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (body) {
        if (!r.ok) {
          var msg = (body && (body.detail || body.error)) || ('HTTP ' + r.status + ' error');
          throw new Error(msg);
        }
        return body;
      });
    });
  }

  function csvCell(v) {
    var s = v === null || v === undefined ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function downloadCsv(name, content) {
    var blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  // Navigation
  function renderNav() {
    var nav = document.getElementById('nav');
    nav.replaceChildren();
    ROUTES.forEach(function (r) {
      nav.appendChild(el('a', {
        class: 'nav-item', href: '#/' + r.id,
        'aria-current': state.route === r.id ? 'page' : null,
        onClick: function () { closeMenu(); }
      }, [icon(r.id), r.label]));
    });
  }

  function openMenu() {
    document.getElementById('shell').classList.add('nav-open');
    document.getElementById('backdrop').hidden = false;
    document.getElementById('mobile-open').setAttribute('aria-expanded', 'true');
  }
  function closeMenu() {
    document.getElementById('shell').classList.remove('nav-open');
    document.getElementById('backdrop').hidden = true;
    document.getElementById('mobile-open').setAttribute('aria-expanded', 'false');
  }

  // Data loaders
  function loadOverview() {
    state.overviewLoading = true;
    state.overviewError = null;
    render();
    return apiFetch('/api/overview').then(function (data) {
      state.overview = data;
      state.overviewLoading = false;
      if (data.latest_trained_run && !state.fcRunId) {
        state.fcRunId = data.latest_trained_run.run_id;
      }
      if (data.supported_range && !state.fcStart) {
        var end = data.supported_range.feature_end;
        var dt = new Date(end.replace(' ', 'T'));
        var startDt = new Date(dt.getTime() - 24 * 60 * 60 * 1000);
        state.fcStart = toInputLocal(startDt);
        state.fcEnd = toInputLocal(dt);
      }
      render();
    }).catch(function (err) {
      state.overviewLoading = false;
      state.overviewError = err.message;
      render();
    });
  }

  function toInputLocal(d) {
    var pad = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function loadDataset() {
    state.dsError = null;
    Promise.all([
      state.dsSummary ? Promise.resolve(state.dsSummary) : apiFetch('/api/dataset/summary'),
      apiFetch('/api/dataset/rows?page=' + state.dsPage + '&page_size=' + state.dsPageSize + '&sort=' + state.dsSort + (state.dsSearch ? '&date_prefix=' + encodeURIComponent(state.dsSearch) : ''))
    ]).then(function (res) {
      state.dsSummary = res[0];
      state.dsRows = res[1];
      render();
    }).catch(function (err) {
      state.dsError = err.message;
      render();
    });
  }

  function loadRuns() {
    state.runsError = null;
    Promise.all([
      apiFetch('/api/runs'),
      apiFetch('/api/train/status')
    ]).then(function (res) {
      state.runs = res[0].runs || [];
      state.trainStatus = res[1];
      if (!state.selectedRunId && state.runs.length) state.selectedRunId = state.runs[0].run_id;
      var firstTrained = state.runs.filter(function (r) { return r.status === 'trained' && r.artifact_loadable; })[0];
      if (firstTrained && !state.fcRunId) state.fcRunId = firstTrained.run_id;
      if (state.trainStatus && state.trainStatus.running) startPolling();
      render();
    }).catch(function (err) {
      state.runsError = err.message;
      render();
    });
  }

  function startPolling() {
    if (state.trainPollTimer) return;
    state.trainPollTimer = window.setInterval(function () {
      apiFetch('/api/train/status').then(function (st) {
        state.trainStatus = st;
        if (!st.running) {
          window.clearInterval(state.trainPollTimer);
          state.trainPollTimer = null;
          if (st.last_error) toast('Training failed: ' + st.last_error, 'error');
          else if (st.last_run_id) toast('Run ' + st.last_run_id + ' trained and verified.', 'ok');
          loadRuns();
          apiFetch('/api/overview').then(function (d) { state.overview = d; if (state.route === 'overview') render(); }).catch(function () {});
        } else if (state.route === 'training') {
          render();
        }
      }).catch(function () {
        window.clearInterval(state.trainPollTimer);
        state.trainPollTimer = null;
      });
    }, 650);
  }

  // ==================== 1. OVERVIEW ====================
  function renderOverview() {
    var wrap = el('div', { class: 'stack' });
    if (state.overviewLoading && !state.overview) {
      wrap.appendChild(el('div', { class: 'card' }, [el('span', { class: 'spinner' }), ' Loading dataset and model status…']));
      return wrap;
    }
    if (state.overviewError) {
      wrap.appendChild(el('div', { class: 'notice notice-err', role: 'alert' }, [el('strong', { text: 'Error: ' }), state.overviewError]));
      wrap.appendChild(el('div', null, [el('button', { type: 'button', class: 'btn btn-primary', text: 'Retry', onClick: loadOverview })]));
      return wrap;
    }

    var ov = state.overview || {};
    var meta = ov.metadata;
    var q = ov.quality;
    var trained = ov.latest_trained_run;
    var latest = ov.latest_run;
    var tm = trained && trained.metrics ? trained.metrics.test : null;

    // Fine-grain page header (unique layout for Overview, explicit electricity-demo disclaimer)
    wrap.appendChild(pageHeader(
      'Electricity Forecasting Demo',
      'Appliances Energy Consumption (Wh)',
      'Demonstration forecasting module only — not a cyber-threat detection model. Metrics reflect real saved runs evaluated chronologically.',
      [
        trained ? el('button', { type: 'button', class: 'btn', text: 'Export report', onClick: function () { downloadRunReport(trained.run_id); } }) : null,
        el('a', { class: 'btn', href: '#/training', text: 'Training' }),
        el('a', { class: 'btn btn-primary', href: '#/forecast', text: 'Forecast' })
      ]
    ));

    if (ov.dataset_error) {
      wrap.appendChild(el('div', { class: 'notice notice-err', role: 'alert' }, [el('strong', { text: 'Dataset unavailable: ' }), ov.dataset_error]));
    }

    // Asymmetric 2-column executive layout — NO duplicated MAE/RMSE stat strip!
    var resultCard;
    if (trained && tm) {
      var beatsMae = tm.rf_beats_baseline_mae;
      var beatsRmse = tm.rf_beats_baseline_rmse;
      resultCard = el('div', { class: 'card stack' }, [
        el('div', { class: 'card-head', style: 'margin-bottom:0;' }, [
          el('div', null, [
            el('h3', { class: 'card-title', text: 'Held-Out Test Results' }),
            el('p', { class: 'card-desc', text: 'Active saved run: ' + trained.run_id + ' · Verified loadable (' + fmtBytes(trained.artifact_bytes) + ')' })
          ]),
          el('span', { class: 'badge ' + (beatsMae && beatsRmse ? 'badge-trained' : 'badge-warn'), text: beatsMae && beatsRmse ? 'Outperforms baseline' : (!beatsMae && !beatsRmse ? 'Baseline stronger' : 'Mixed vs baseline') })
        ]),
        el('div', { class: 'table-wrap' }, [
          el('table', { style: 'min-width:420px;' }, [
            el('thead', null, [el('tr', null, [el('th', { text: 'Model' }), el('th', { class: 'num', text: 'Test MAE (Wh)' }), el('th', { class: 'num', text: 'Test RMSE (Wh)' }), el('th', { class: 'num', text: 'Δ vs Baseline' })])]),
            el('tbody', null, [
              el('tr', null, [
                el('td', { style: 'font-weight:600;', text: trained.baseline_name }),
                el('td', { class: 'num', text: tm.baseline_mae.toFixed(3) }),
                el('td', { class: 'num', text: tm.baseline_rmse.toFixed(3) }),
                el('td', { class: 'num', style: 'color:var(--ink-muted);', text: '—' })
              ]),
              el('tr', { class: 'is-selected' }, [
                el('td', { style: 'font-weight:700;', text: 'Random Forest Regressor' }),
                el('td', { class: 'num', style: 'font-weight:700;', text: tm.rf_mae.toFixed(3) }),
                el('td', { class: 'num', style: 'font-weight:700;', text: tm.rf_rmse.toFixed(3) }),
                el('td', { class: 'num', style: 'color:var(--attention);font-weight:600;', text: (tm.mae_delta_vs_baseline > 0 ? '+' : '') + tm.mae_delta_vs_baseline.toFixed(3) + ' MAE / ' + (tm.rmse_delta_vs_baseline > 0 ? '+' : '') + tm.rmse_delta_vs_baseline.toFixed(3) + ' RMSE' })
              ])
            ])
          ])
        ]),
        el('div', { class: 'row' }, [
          el('button', { type: 'button', class: 'btn btn-sm btn-primary', text: 'Forecast with ' + trained.run_id, onClick: function () { state.fcRunId = trained.run_id; state.fcData = null; window.location.hash = '#/forecast'; } }),
          el('button', { type: 'button', class: 'btn btn-sm', text: 'Download run report (JSON)', onClick: function () { downloadRunReport(trained.run_id); } })
        ])
      ]);
    } else {
      resultCard = el('div', { class: 'empty-box stack-sm' }, [
        el('h3', { text: 'No trained model available.' }),
        el('p', { text: latest ? ('Latest run ' + latest.run_id + ' did not pass verification: ' + (latest.error || 'failed')) : 'Train a Random Forest model on the Training page to generate held-out test metrics.' }),
        el('div', null, [el('a', { class: 'btn btn-primary btn-sm', href: '#/training', text: 'Go to Training' })])
      ]);
    }

    var splits = ov.splits || {};
    var sideLedger = el('div', { class: 'card stack-sm' }, [
      el('div', { class: 'card-head', style: 'margin-bottom:0;' }, [
        el('h3', { class: 'card-title', text: 'Dataset & Split Coverage' }),
        el('a', { href: '#/dataset', style: 'font-size:12px;font-weight:600;', text: 'Dataset →' })
      ]),
      meta
        ? el('ul', { class: 'kv-list' }, [
            el('li', null, [el('span', { class: 'kv-key', text: 'Source' }), el('span', { class: 'kv-val', text: meta.source_name })]),
            el('li', null, [el('span', { class: 'kv-key', text: 'License' }), el('span', { class: 'kv-val', text: 'CC BY 4.0' })]),
            el('li', null, [el('span', { class: 'kv-key', text: 'Valid / Modeling rows' }), el('span', { class: 'kv-val mono', text: q ? q.clean_rows.toLocaleString() + ' / ' + q.modeling_rows.toLocaleString() : '—' })]),
            el('li', null, [el('span', { class: 'kv-key', text: 'Date range' }), el('span', { class: 'kv-val mono', text: q ? q.date_start.slice(0, 10) + ' → ' + q.date_end.slice(0, 10) : '—' })]),
            el('li', null, [el('span', { class: 'kv-key', text: 'Train / Val / Test' }), el('span', { class: 'kv-val mono', text: splits.train ? splits.train.rows + ' / ' + splits.validation.rows + ' / ' + splits.test.rows : '—' })])
          ])
        : el('p', { style: 'margin:0;color:var(--ink-muted);', text: 'No dataset metadata available.' })
    ]);

    wrap.appendChild(el('div', { class: 'grid-asym' }, [resultCard, sideLedger]));
    return wrap;
  }

  // ==================== 2. DATASET ====================
  function renderDataset() {
    var wrap = el('div', { class: 'stack' });
    if (state.dsError) {
      wrap.appendChild(el('div', { class: 'notice notice-err', role: 'alert' }, [el('strong', { text: 'Dataset error: ' }), state.dsError]));
      wrap.appendChild(el('div', null, [el('button', { type: 'button', class: 'btn btn-primary', text: 'Retry', onClick: loadDataset })]));
      return wrap;
    }
    if (!state.dsSummary || !state.dsRows) {
      wrap.appendChild(el('div', { class: 'card' }, [el('span', { class: 'spinner' }), ' Loading dataset summary and preview…']));
      return wrap;
    }

    var meta = state.dsSummary.metadata;
    var q = state.dsSummary.quality;

    wrap.appendChild(pageHeader(
      'Source & Quality',
      'UCI Appliances Energy Prediction',
      'Original 10-minute electricity readings (Wh) validated for missing values, duplicate timestamps, and out-of-range measurements.'
    ));

    wrap.appendChild(el('div', { class: 'grid-2' }, [
      el('div', { class: 'card' }, [
        el('div', { class: 'card-head' }, [
          el('h2', { class: 'card-title', text: 'Source & Provenance' }),
          el('span', { class: 'badge badge-ok', text: 'Real dataset' })
        ]),
        el('ul', { class: 'kv-list' }, [
          el('li', null, [el('span', { class: 'kv-key', text: 'Dataset' }), el('span', { class: 'kv-val', text: meta.name })]),
          el('li', null, [el('span', { class: 'kv-key', text: 'Repository' }), el('a', { href: meta.source_url, target: '_blank', rel: 'noopener noreferrer', class: 'kv-val', text: 'UCI Dataset 374 ↗' })]),
          el('li', null, [el('span', { class: 'kv-key', text: 'License' }), el('span', { class: 'kv-val', text: meta.license })]),
          el('li', null, [el('span', { class: 'kv-key', text: 'Download date' }), el('span', { class: 'kv-val mono', text: meta.download_date })]),
          el('li', null, [el('span', { class: 'kv-key', text: 'Target / Unit' }), el('span', { class: 'kv-val mono', text: meta.target_column + ' (' + meta.target_unit + ')' })]),
          el('li', null, [el('span', { class: 'kv-key', text: 'SHA-256' }), el('span', { class: 'kv-val mono', style: 'font-size:10.5px;', text: meta.sha256.slice(0, 24) + '…' })])
        ])
      ]),
      el('div', { class: 'card' }, [
        el('div', { class: 'card-head' }, [
          el('h2', { class: 'card-title', text: 'Quality Validation Checks' }),
          el('span', { class: 'badge ' + (q.excluded_before_lag > 0 ? 'badge-warn' : 'badge-ok'), text: q.excluded_before_lag + ' invalid excluded' })
        ]),
        el('ul', { class: 'kv-list' }, q.excluded_reasons.map(function (er) {
          return el('li', null, [el('span', { class: 'kv-key', text: er.reason }), el('span', { class: 'kv-val mono', style: er.count > 0 ? 'color:var(--attention);' : '', text: String(er.count) })]);
        }).concat([
          el('li', null, [el('span', { class: 'kv-key', text: 'Missing cells across raw CSV' }), el('span', { class: 'kv-val mono', text: String(q.missing_cells_raw) })]),
          el('li', null, [el('span', { class: 'kv-key', text: 'Lag warmup rows excluded (24h history)' }), el('span', { class: 'kv-val mono', text: String(q.lag_warmup_excluded) })]),
          el('li', null, [el('span', { class: 'kv-key', text: 'Timestamp gaps > 10 min' }), el('span', { class: 'kv-val mono', text: String(q.timestamp_gaps_over_10min) })])
        ]))
      ])
    ]));

    // Column definitions
    wrap.appendChild(el('div', { class: 'card' }, [
      el('div', { class: 'card-head' }, [el('h2', { class: 'card-title', text: 'Column Definitions' }), el('span', { class: 'badge', text: q.columns_total + ' raw columns · rv1/rv2 excluded' })]),
      el('div', { class: 'table-wrap' }, [
        el('table', null, [
          el('thead', null, [el('tr', null, [el('th', { text: 'Column' }), el('th', { text: 'Unit' }), el('th', { text: 'Role' }), el('th', { text: 'Description' })])]),
          el('tbody', null, state.dsSummary.columns.map(function (c) {
            return el('tr', null, [
              el('td', { class: 'mono', style: 'font-weight:600;', text: c.name }),
              el('td', { class: 'mono', text: c.unit }),
              el('td', null, [el('span', { class: 'badge' + (c.role === 'Target' ? ' badge-trained' : c.role.indexOf('Excluded') === 0 ? ' badge-warn' : ''), text: c.role })]),
              el('td', { text: c.description })
            ]);
          }))
        ])
      ])
    ]));

    // Paginated Data Preview
    var dr = state.dsRows;
    var searchInput = el('input', {
      type: 'text', class: 'input input-mono input-filter-ds',
      placeholder: 'Filter date (e.g. 2016-05)', value: state.dsSearch, 'aria-label': 'Filter preview by date prefix'
    });
    wrap.appendChild(el('div', { class: 'card' }, [
      el('div', { class: 'card-head' }, [
        el('div', null, [
          el('h2', { class: 'card-title', text: 'Data Preview (Real Observations)' }),
          el('p', { class: 'card-desc', text: dr.total_rows.toLocaleString() + ' rows matched · Page ' + dr.page + ' of ' + dr.total_pages })
        ]),
        el('form', { class: 'row', onSubmit: function (e) { e.preventDefault(); state.dsSearch = searchInput.value.trim(); state.dsPage = 1; loadDataset(); } }, [
          searchInput,
          el('select', { class: 'select select-inline', 'aria-label': 'Sort order', onChange: function (e) { state.dsSort = e.target.value; state.dsPage = 1; loadDataset(); } }, [
            el('option', { value: 'desc', selected: state.dsSort === 'desc', text: 'Newest first' }),
            el('option', { value: 'asc', selected: state.dsSort === 'asc', text: 'Oldest first' })
          ]),
          el('button', { type: 'submit', class: 'btn btn-primary', text: 'Apply' }),
          state.dsSearch ? el('button', { type: 'button', class: 'btn', text: 'Reset', onClick: function () { state.dsSearch = ''; state.dsPage = 1; loadDataset(); } }) : null
        ])
      ]),
      dr.rows.length
        ? el('div', { class: 'table-wrap' }, [
            el('table', null, [
              el('thead', null, [el('tr', null, dr.columns.map(function (c) { return el('th', { class: c === 'date' ? '' : 'num', text: c }); }))]),
              el('tbody', null, dr.rows.map(function (r) {
                return el('tr', null, dr.columns.map(function (c) {
                  return el('td', { class: c === 'date' ? 'mono' : 'num', text: r[c] === null ? '—' : String(r[c]) });
                }));
              }))
            ])
          ])
        : el('div', { class: 'empty-box' }, [el('h3', { text: 'No rows match this date filter' }), el('p', { text: 'Clear the filter to view all observations.' })]),
      el('div', { class: 'pager' }, [
        el('span', { text: 'Showing ' + dr.rows.length + ' of ' + dr.total_rows.toLocaleString() + ' real observations' }),
        el('div', { class: 'row' }, [
          el('button', { type: 'button', class: 'btn btn-sm', disabled: dr.page <= 1, text: 'Previous', onClick: function () { state.dsPage = Math.max(1, dr.page - 1); loadDataset(); } }),
          el('button', { type: 'button', class: 'btn btn-sm', disabled: dr.page >= dr.total_pages, text: 'Next', onClick: function () { state.dsPage = Math.min(dr.total_pages, dr.page + 1); loadDataset(); } })
        ])
      ])
    ]));

    return wrap;
  }

  // ==================== 3. TRAINING ====================
  function renderTraining() {
    var wrap = el('div', { class: 'stack' });
    wrap.appendChild(pageHeader(
      'Chronological Pipeline',
      'Model Training & Runs',
      'Fits a median-imputer + RandomForestRegressor strictly on the 70% training split and compares against last-observation persistence on the untouched test split.'
    ));
    if (state.runsError) {
      wrap.appendChild(el('div', { class: 'notice notice-err', role: 'alert' }, [el('strong', { text: 'Error loading runs: ' }), state.runsError]));
    }

    var ts = state.trainStatus || { running: false, progress: 0, stage: 'Idle' };

    // Left: Training form
    var formCard = el('div', { class: 'card stack' }, [
      el('div', null, [
        el('h2', { class: 'card-title', text: 'Train Random Forest' }),
        el('p', { class: 'card-desc', text: 'Compared against Last-Observation Baseline (y[t−1]) on chronological held-out test set.' })
      ]),
      el('form', {
        class: 'stack-sm',
        onSubmit: function (e) {
          e.preventDefault();
          state.trainFormError = null;
          var depthRaw = state.trainForm.max_depth.trim();
          var payload = {
            n_estimators: Number(state.trainForm.n_estimators),
            max_depth: depthRaw === '' ? null : Number(depthRaw),
            min_samples_leaf: Number(state.trainForm.min_samples_leaf),
            random_state: Number(state.trainForm.random_state)
          };
          apiFetch('/api/train', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          }).then(function () {
            state.trainStatus = { running: true, progress: 5, stage: 'Starting training job…' };
            startPolling();
            render();
          }).catch(function (err) {
            state.trainFormError = err.message;
            render();
          });
        }
      }, [
        el('div', { class: 'field' }, [
          el('label', { class: 'field-label', for: 'p-nest', text: 'n_estimators (20–300)' }),
          el('input', { id: 'p-nest', class: 'input input-mono', type: 'number', min: '20', max: '300', value: state.trainForm.n_estimators, onInput: function (e) { state.trainForm.n_estimators = e.target.value; } })
        ]),
        el('div', { class: 'field' }, [
          el('label', { class: 'field-label', for: 'p-depth', text: 'max_depth (3–40, blank = unlimited)' }),
          el('input', { id: 'p-depth', class: 'input input-mono', type: 'text', value: state.trainForm.max_depth, placeholder: '16', onInput: function (e) { state.trainForm.max_depth = e.target.value; } })
        ]),
        el('div', { class: 'field' }, [
          el('label', { class: 'field-label', for: 'p-leaf', text: 'min_samples_leaf (1–20)' }),
          el('input', { id: 'p-leaf', class: 'input input-mono', type: 'number', min: '1', max: '20', value: state.trainForm.min_samples_leaf, onInput: function (e) { state.trainForm.min_samples_leaf = e.target.value; } })
        ]),
        el('div', { class: 'field' }, [
          el('label', { class: 'field-label', for: 'p-seed', text: 'random_state (reproducibility seed)' }),
          el('input', { id: 'p-seed', class: 'input input-mono', type: 'number', min: '0', max: '999999', value: state.trainForm.random_state, onInput: function (e) { state.trainForm.random_state = e.target.value; } })
        ]),
        state.trainFormError ? el('div', { class: 'notice notice-err', role: 'alert', text: state.trainFormError }) : null,
        el('button', { type: 'submit', class: 'btn btn-primary', disabled: ts.running, style: 'margin-top:6px;' }, [
          ts.running ? el('span', { class: 'spinner' }) : null,
          ts.running ? 'Training in progress…' : 'Start training'
        ])
      ]),
      (ts.running || ts.stage !== 'Idle')
        ? el('div', { class: 'stack-sm', style: 'border-top:1px solid var(--border);padding-top:12px;' }, [
            el('div', { class: 'row-between', style: 'font-size:12px;' }, [
              el('span', { style: 'font-weight:600;', text: ts.stage }),
              el('span', { class: 'mono', text: (ts.progress || 0) + '%' })
            ]),
            el('div', { class: 'progress-track' }, [el('div', { class: 'progress-fill', style: 'width:' + (ts.progress || 0) + '%;' })]),
            ts.events && ts.events.length
              ? el('ul', { class: 'event-log' }, ts.events.map(function (ev) {
                  return el('li', { class: ev.stage.indexOf('Error:') === 0 ? 'ev-err' : '' }, [
                    el('span', { class: 'ev-time', text: ev.time.slice(11, 19) }),
                    ev.stage
                  ]);
                }))
              : null,
            ts.last_error ? el('div', { class: 'notice notice-err', text: ts.last_error }) : null
          ])
        : null
    ]);

    // Right: Run History + Selected comparison
    var selectedRun = state.runs.filter(function (r) { return r.run_id === state.selectedRunId; })[0] || state.runs[0];
    var rightCol = el('div', { class: 'stack' });

    var historyCard = el('div', { class: 'card' }, [
      el('div', { class: 'card-head' }, [
        el('h2', { class: 'card-title', text: 'Run History (' + state.runs.length + ')' }),
        el('button', { type: 'button', class: 'btn btn-sm', text: 'Refresh', onClick: loadRuns })
      ]),
      state.runs.length
        ? el('div', { class: 'table-wrap' }, [
            el('table', null, [
              el('thead', null, [el('tr', null, [el('th', { text: 'Run ID' }), el('th', { text: 'Status' }), el('th', { class: 'num', text: 'Test MAE' }), el('th', { class: 'num', text: 'Test RMSE' }), el('th', { text: 'Verify' })])]),
              el('tbody', null, state.runs.map(function (r) {
                var tm = r.metrics ? r.metrics.test : null;
                var isSel = selectedRun && r.run_id === selectedRun.run_id;
                return el('tr', { class: isSel ? 'is-selected' : '', style: 'cursor:pointer;', onClick: function () { state.selectedRunId = r.run_id; render(); } }, [
                  el('td', { class: 'mono', style: 'font-weight:600;', text: r.run_id }),
                  el('td', null, [statusBadge(r)]),
                  el('td', { class: 'num', text: tm ? tm.rf_mae.toFixed(2) + ' Wh' : '—' }),
                  el('td', { class: 'num', text: tm ? tm.rf_rmse.toFixed(2) + ' Wh' : '—' }),
                  el('td', null, [
                    el('button', {
                      type: 'button', class: 'btn btn-sm', text: 'Check load',
                      onClick: function (e) {
                        e.stopPropagation();
                        apiFetch('/api/runs/' + encodeURIComponent(r.run_id) + '/verify', { method: 'POST' })
                          .then(function (v) { toast('Artifact loaded OK (smoke pred: ' + v.smoke_prediction_wh + ' Wh).', 'ok'); loadRuns(); })
                          .catch(function (err) { toast('Artifact check failed: ' + err.message, 'error'); loadRuns(); });
                      }
                    })
                  ])
                ]);
              }))
            ])
          ])
        : el('div', { class: 'empty-box' }, [el('h3', { text: 'No training runs yet' }), el('p', { text: 'Click "Start training" to fit the Random Forest model and compare it against the baseline.' })])
    ]);
    rightCol.appendChild(historyCard);

    if (selectedRun) {
      if (selectedRun.status === 'trained' && selectedRun.metrics) {
        var val = selectedRun.metrics.validation;
        var tst = selectedRun.metrics.test;
        rightCol.appendChild(el('div', { class: 'card stack' }, [
          el('div', { class: 'card-head' }, [
            el('div', null, [
              el('h3', { class: 'card-title', text: 'Comparison vs. Baseline — ' + selectedRun.run_id }),
              el('p', { class: 'card-desc', text: 'Completed ' + selectedRun.completed_at + ' · Artifact size: ' + fmtBytes(selectedRun.artifact_bytes) })
            ]),
            statusBadge(selectedRun)
          ]),
          el('div', { class: 'table-wrap' }, [
            el('table', null, [
              el('thead', null, [el('tr', null, [el('th', { text: 'Split / Model' }), el('th', { class: 'num', text: 'MAE (Wh)' }), el('th', { class: 'num', text: 'RMSE (Wh)' }), el('th', { class: 'num', text: 'Δ MAE vs Base' })])]),
              el('tbody', null, [
                el('tr', null, [el('td', { text: 'Validation · Baseline (y[t−1])' }), el('td', { class: 'num', text: val.baseline_mae.toFixed(3) }), el('td', { class: 'num', text: val.baseline_rmse.toFixed(3) }), el('td', { class: 'num', text: '0.000' })]),
                el('tr', null, [el('td', { style: 'font-weight:600;', text: 'Validation · Random Forest' }), el('td', { class: 'num', text: val.rf_mae.toFixed(3) }), el('td', { class: 'num', text: val.rf_rmse.toFixed(3) }), el('td', { class: 'num', text: (val.mae_delta_vs_baseline > 0 ? '+' : '') + val.mae_delta_vs_baseline.toFixed(3) })]),
                el('tr', null, [el('td', { text: 'Test (untouched) · Baseline (y[t−1])' }), el('td', { class: 'num', text: tst.baseline_mae.toFixed(3) }), el('td', { class: 'num', text: tst.baseline_rmse.toFixed(3) }), el('td', { class: 'num', text: '0.000' })]),
                el('tr', { class: 'is-selected' }, [el('td', { style: 'font-weight:700;', text: 'Test (untouched) · Random Forest' }), el('td', { class: 'num', style: 'font-weight:700;', text: tst.rf_mae.toFixed(3) }), el('td', { class: 'num', style: 'font-weight:700;', text: tst.rf_rmse.toFixed(3) }), el('td', { class: 'num', style: 'font-weight:700;', text: (tst.mae_delta_vs_baseline > 0 ? '+' : '') + tst.mae_delta_vs_baseline.toFixed(3) })])
              ])
            ])
          ]),
          el('div', { class: 'row' }, [
            el('button', { type: 'button', class: 'btn btn-sm', text: 'Report JSON', onClick: function () { downloadRunReport(selectedRun.run_id); } }),
            el('button', { type: 'button', class: 'btn btn-sm btn-primary', text: 'Use in Forecast', onClick: function () { state.fcRunId = selectedRun.run_id; state.fcData = null; window.location.hash = '#/forecast'; } })
          ]),
          selectedRun.feature_importances && selectedRun.feature_importances.length
            ? el('div', { class: 'stack-sm' }, [
                el('span', { class: 'field-label', text: 'Top feature importances (from saved model)' }),
                el('div', { class: 'imp-list' }, selectedRun.feature_importances.map(function (fi) {
                  var maxImp = selectedRun.feature_importances[0].importance || 1;
                  return el('div', { class: 'imp-row' }, [
                    el('span', { class: 'imp-name', text: fi.feature }),
                    el('div', { class: 'imp-track' }, [el('div', { class: 'imp-fill', style: 'width:' + Math.round(fi.importance / maxImp * 100) + '%;' })]),
                    el('span', { class: 'imp-val', text: (fi.importance * 100).toFixed(1) + '%' })
                  ]);
                }))
              ])
            : null
        ]));
      } else {
        rightCol.appendChild(el('div', { class: 'notice notice-err', role: 'alert' }, [
          el('strong', { text: selectedRun.run_id + ' failed: ' }),
          selectedRun.error || 'Unknown error'
        ]));
      }
    }

    wrap.appendChild(el('div', { class: 'grid-train' }, [formCard, rightCol]));
    return wrap;
  }

  // ==================== 4. FORECAST (REAL SVG CHART) ====================
  function buildForecastChart(points) {
    var W = 820, H = 290, padL = 56, padR = 36, padT = 16, padB = 34;
    var plotW = W - padL - padR, plotH = H - padT - padB;
    var vals = [];
    points.forEach(function (p) {
      if (p.actual_wh !== null) vals.push(p.actual_wh);
      if (p.predicted_wh !== null) vals.push(p.predicted_wh);
      if (p.baseline_wh !== null) vals.push(p.baseline_wh);
    });
    var minY = 0;
    var maxY = Math.max(100, Math.ceil((Math.max.apply(null, vals) * 1.1) / 50) * 50);
    var n = points.length;
    function xPos(i) { return padL + (n === 1 ? plotW / 2 : (i / (n - 1)) * plotW); }
    function yPos(v) { return padT + plotH - ((v - minY) / (maxY - minY)) * plotH; }

    var kids = [];
    // Horizontal gridlines
    for (var g = 0; g <= 4; g++) {
      var gv = minY + (g / 4) * (maxY - minY);
      var gy = yPos(gv);
      kids.push(svgEl('line', { x1: padL, y1: gy, x2: W - padR, y2: gy, stroke: '#E0E6DF', 'stroke-width': 1 }));
      kids.push(svgEl('text', { x: padL - 8, y: gy + 4, 'text-anchor': 'end', fill: '#56665C', 'font-size': '11', 'font-family': 'Cascadia Mono, Consolas, monospace' }, [document.createTextNode(Math.round(gv) + '')]));
    }
    // X ticks (5 ticks)
    var stepTick = Math.max(1, Math.floor((n - 1) / 4));
    for (var ti = 0; ti < n; ti += stepTick) {
      var lbl = points[ti].timestamp.slice(5);
      kids.push(svgEl('text', { x: xPos(ti), y: H - 10, 'text-anchor': 'middle', fill: '#56665C', 'font-size': '10.5', 'font-family': 'Cascadia Mono, Consolas, monospace' }, [document.createTextNode(lbl)]));
    }

    function linePath(key) {
      var d = '';
      var started = false;
      points.forEach(function (p, i) {
        if (p[key] === null || p[key] === undefined) { started = false; return; }
        d += (started ? ' L' : 'M') + xPos(i).toFixed(1) + ' ' + yPos(p[key]).toFixed(1);
        started = true;
      });
      return d;
    }

    var dBase = linePath('baseline_wh');
    var dActual = linePath('actual_wh');
    var dPred = linePath('predicted_wh');
    if (dBase) kids.push(svgEl('path', { d: dBase, fill: 'none', stroke: '#A86600', 'stroke-width': 1.4, 'stroke-dasharray': '4 3', opacity: 0.78 }));
    if (dActual) kids.push(svgEl('path', { d: dActual, fill: 'none', stroke: '#17251D', 'stroke-width': 1.8 }));
    if (dPred) kids.push(svgEl('path', { d: dPred, fill: 'none', stroke: '#176B42', 'stroke-width': 2.1 }));

    var hoverLine = svgEl('line', { x1: 0, y1: padT, x2: 0, y2: padT + plotH, stroke: '#176B42', 'stroke-width': 1, opacity: 0 });
    var hoverDot = svgEl('circle', { cx: 0, cy: 0, r: 4, fill: '#D9F36A', stroke: '#17251D', 'stroke-width': 1.5, opacity: 0 });
    kids.push(hoverLine, hoverDot);

    var svg = svgEl('svg', { class: 'chart-svg', viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Actual vs predicted energy consumption in Wh' }, kids);
    var tip = el('div', { class: 'chart-tooltip', hidden: true });
    var wrap = el('div', { class: 'chart-wrap' }, [
      el('div', { class: 'chart-legend' }, [
        el('span', { class: 'legend-item' }, [el('span', { class: 'legend-swatch', style: 'background:#17251D;' }), 'Actual (Wh)']),
        el('span', { class: 'legend-item' }, [el('span', { class: 'legend-swatch', style: 'background:#176B42;' }), 'Random Forest Predicted (Wh)']),
        el('span', { class: 'legend-item' }, [el('span', { class: 'legend-swatch', style: 'border-top:2px dashed #A86600;height:0;' }), 'Baseline (y[t−1])'])
      ]),
      svg,
      tip
    ]);

    svg.addEventListener('mousemove', function (e) {
      var rect = svg.getBoundingClientRect();
      var relX = ((e.clientX - rect.left) / rect.width) * W;
      var frac = Math.max(0, Math.min(1, (relX - padL) / plotW));
      var idx = Math.round(frac * (n - 1));
      var pt = points[idx];
      if (!pt) return;
      var cx = xPos(idx), cy = yPos(pt.predicted_wh);
      hoverLine.setAttribute('x1', cx); hoverLine.setAttribute('x2', cx); hoverLine.setAttribute('opacity', '0.7');
      hoverDot.setAttribute('cx', cx); hoverDot.setAttribute('cy', cy); hoverDot.setAttribute('opacity', '1');
      tip.hidden = false;
      tip.textContent = pt.timestamp + ' [' + pt.split + ']\nActual: ' + (pt.actual_wh === null ? '— (future)' : pt.actual_wh + ' Wh') + '\nPredicted: ' + pt.predicted_wh + ' Wh\nBaseline: ' + pt.baseline_wh + ' Wh';
      var leftPct = (cx / W) * 100;
      tip.style.top = '40px';
      if (leftPct > 65) { tip.style.left = 'auto'; tip.style.right = '20px'; }
      else { tip.style.right = 'auto'; tip.style.left = Math.max(12, (cx / W) * rect.width + 12) + 'px'; }
    });
    svg.addEventListener('mouseleave', function () {
      hoverLine.setAttribute('opacity', '0'); hoverDot.setAttribute('opacity', '0'); tip.hidden = true;
    });
    return wrap;
  }

  function applyForecastPreset(kind) {
    var sr = state.overview && state.overview.supported_range;
    if (!sr) return;
    var endObs = new Date(sr.feature_end.replace(' ', 'T'));
    if (kind === 'test24') {
      state.fcStart = toInputLocal(new Date(endObs.getTime() - 24 * 3600 * 1000));
      state.fcEnd = toInputLocal(endObs);
    } else if (kind === 'test72') {
      state.fcStart = toInputLocal(new Date(endObs.getTime() - 72 * 3600 * 1000));
      state.fcEnd = toInputLocal(endObs);
    } else if (kind === 'val24') {
      var valEnd = state.overview.splits && state.overview.splits.validation ? new Date(state.overview.splits.validation.end.replace(' ', 'T')) : endObs;
      state.fcStart = toInputLocal(new Date(valEnd.getTime() - 24 * 3600 * 1000));
      state.fcEnd = toInputLocal(valEnd);
    } else if (kind === 'future6') {
      state.fcStart = toInputLocal(new Date(endObs.getTime() - 6 * 3600 * 1000));
      state.fcEnd = toInputLocal(new Date(endObs.getTime() + 6 * 3600 * 1000));
    }
    render();
  }

  function renderForecast() {
    var wrap = el('div', { class: 'stack' });
    var trainedRuns = state.runs.filter(function (r) { return r.status === 'trained' && r.artifact_loadable; });
    var sr = state.overview && state.overview.supported_range;

    wrap.appendChild(pageHeader(
      'Saved-Model Inference',
      'Electricity Consumption Forecast',
      'Loads a verified saved artifact to predict Appliances energy use (Wh) and plot actual readings alongside predictions when available.',
      state.fcRunId ? [el('button', { type: 'button', class: 'btn btn-sm', text: 'Export run report', onClick: function () { downloadRunReport(state.fcRunId); } })] : []
    ));

    var controls = el('div', { class: 'card stack' }, [
      el('div', { class: 'card-head' }, [
        el('div', null, [
          el('h2', { class: 'card-title', text: 'Forecast Configuration' }),
          el('p', { class: 'card-desc', text: sr ? 'Observed range: ' + sr.feature_start + ' → ' + sr.feature_end + ' · Recursive future up to ' + sr.recursive_end : 'Dataset range loading…' })
        ])
      ]),
      el('form', {
        class: 'grid-forecast',
        onSubmit: function (e) {
          e.preventDefault();
          triggerForecast();
        }
      }, [
        el('div', { class: 'field' }, [
          el('label', { class: 'field-label', for: 'fc-run', text: 'Saved model run' }),
          el('select', { id: 'fc-run', class: 'select input-mono', onChange: function (e) { state.fcRunId = e.target.value; } },
            trainedRuns.length
              ? trainedRuns.map(function (r) { return el('option', { value: r.run_id, selected: state.fcRunId === r.run_id, text: r.run_id }); })
              : [el('option', { value: '', text: 'No trained model available.' })]
          )
        ]),
        el('div', { class: 'field' }, [
          el('label', { class: 'field-label', for: 'fc-start', text: 'Start timestamp' }),
          el('input', { id: 'fc-start', class: 'input input-mono', type: 'datetime-local', value: state.fcStart, onInput: function (e) { state.fcStart = e.target.value; } })
        ]),
        el('div', { class: 'field' }, [
          el('label', { class: 'field-label', for: 'fc-end', text: 'End timestamp' }),
          el('input', { id: 'fc-end', class: 'input input-mono', type: 'datetime-local', value: state.fcEnd, onInput: function (e) { state.fcEnd = e.target.value; } })
        ]),
        el('button', { type: 'submit', class: 'btn btn-primary btn-input-match', disabled: state.fcLoading || !trainedRuns.length }, [
          state.fcLoading ? el('span', { class: 'spinner' }) : null,
          state.fcLoading ? 'Forecasting…' : 'Generate forecast'
        ])
      ]),
      el('div', { class: 'row' }, [
        el('span', { class: 'field-hint', text: 'Presets:' }),
        el('button', { type: 'button', class: 'btn btn-sm', text: 'Last 24h (test)', onClick: function () { applyForecastPreset('test24'); } }),
        el('button', { type: 'button', class: 'btn btn-sm', text: 'Last 3 days (test)', onClick: function () { applyForecastPreset('test72'); } }),
        el('button', { type: 'button', class: 'btn btn-sm', text: '24h (validation)', onClick: function () { applyForecastPreset('val24'); } }),
        el('button', { type: 'button', class: 'btn btn-sm', text: '+6h recursive ahead', onClick: function () { applyForecastPreset('future6'); } })
      ]),
      !trainedRuns.length ? el('div', { class: 'notice notice-warn', text: 'No trained model available. Train a model on the Training page first.' }) : null,
      state.fcError ? el('div', { class: 'notice notice-err', role: 'alert' }, [el('strong', { text: 'Forecast error: ' }), state.fcError]) : null
    ]);
    wrap.appendChild(controls);

    if (state.fcData) {
      var d = state.fcData;
      var wm = d.window_metrics;
      var pageSize = 20;
      var totalPages = Math.max(1, Math.ceil(d.points.length / pageSize));
      var slice = d.points.slice((state.fcPage - 1) * pageSize, state.fcPage * pageSize);

      if (d.contains_in_sample_train) {
        wrap.appendChild(el('div', { class: 'notice notice-warn', text: 'Note: This window includes training-split timestamps (in-sample). Use test-split presets for unbiased error assessment.' }));
      }
      if (d.contains_recursive_future) {
        wrap.appendChild(el('div', { class: 'notice notice-warn', text: 'Recursive future horizon included: actual readings do not exist beyond the dataset end, and predictions feed back as lag_1 while weather stays fixed at the last observation.' }));
      }

      if (wm) {
        wrap.appendChild(el('div', { class: 'metric-strip' }, [
          el('div', { class: 'metric-item' }, [el('span', { class: 'metric-k', text: 'Evaluated points' }), el('span', { class: 'metric-v', text: String(wm.evaluated_points) })]),
          el('div', { class: 'metric-item' }, [el('span', { class: 'metric-k', text: 'Window RF MAE' }), el('span', { class: 'metric-v', text: wm.rf_mae_wh.toFixed(2) + ' Wh' })]),
          el('div', { class: 'metric-item' }, [el('span', { class: 'metric-k', text: 'Window RF RMSE' }), el('span', { class: 'metric-v', text: wm.rf_rmse_wh.toFixed(2) + ' Wh' })]),
          el('div', { class: 'metric-item' }, [el('span', { class: 'metric-k', text: 'Baseline MAE' }), el('span', { class: 'metric-v', text: wm.baseline_mae_wh.toFixed(2) + ' Wh' })]),
          el('div', { class: 'metric-item' }, [el('span', { class: 'metric-k', text: 'Saved run ID' }), el('span', { class: 'metric-v', text: d.run_id })])
        ]));
      }

      wrap.appendChild(el('div', { class: 'card stack-sm' }, [
        el('div', { class: 'card-head' }, [
          el('h3', { class: 'card-title', text: 'Actual vs. Predicted Energy Consumption (' + d.unit + ')' }),
          el('button', {
            type: 'button', class: 'btn btn-sm', text: 'Export CSV',
            onClick: function () {
              var h = ['timestamp', 'split', 'actual_wh', 'predicted_wh', 'baseline_wh', 'residual_wh'];
              var rows = d.points.map(function (p) { return [p.timestamp, p.split, p.actual_wh, p.predicted_wh, p.baseline_wh, p.residual_wh].map(csvCell).join(','); });
              downloadCsv('ml-lab-forecast-' + d.run_id + '.csv', h.join(',') + '\n' + rows.join('\n'));
            }
          })
        ]),
        buildForecastChart(d.points)
      ]));

      wrap.appendChild(el('div', { class: 'card' }, [
        el('div', { class: 'card-head' }, [el('h3', { class: 'card-title', text: 'Forecast Series (' + d.point_count + ' points)' })]),
        el('div', { class: 'table-wrap' }, [
          el('table', null, [
            el('thead', null, [el('tr', null, [el('th', { text: 'Timestamp' }), el('th', { text: 'Split' }), el('th', { class: 'num', text: 'Actual (Wh)' }), el('th', { class: 'num', text: 'Predicted (Wh)' }), el('th', { class: 'num', text: 'Baseline (Wh)' }), el('th', { class: 'num', text: 'Residual (Wh)' })])]),
            el('tbody', null, slice.map(function (p) {
              return el('tr', null, [
                el('td', { class: 'mono', text: p.timestamp }),
                el('td', null, [el('span', { class: 'badge' + (p.split === 'test' ? ' badge-trained' : p.is_recursive ? ' badge-warn' : ''), text: p.split })]),
                el('td', { class: 'num', text: p.actual_wh === null ? '—' : p.actual_wh.toFixed(2) }),
                el('td', { class: 'num', style: 'font-weight:700;', text: p.predicted_wh.toFixed(2) }),
                el('td', { class: 'num', text: p.baseline_wh.toFixed(2) }),
                el('td', { class: 'num', text: p.residual_wh === null ? '—' : p.residual_wh.toFixed(2) })
              ]);
            }))
          ])
        ]),
        el('div', { class: 'pager' }, [
          el('span', { text: 'Page ' + state.fcPage + ' of ' + totalPages }),
          el('div', { class: 'row' }, [
            el('button', { type: 'button', class: 'btn btn-sm', disabled: state.fcPage <= 1, text: 'Previous', onClick: function () { state.fcPage = Math.max(1, state.fcPage - 1); render(); } }),
            el('button', { type: 'button', class: 'btn btn-sm', disabled: state.fcPage >= totalPages, text: 'Next', onClick: function () { state.fcPage = Math.min(totalPages, state.fcPage + 1); render(); } })
          ])
        ])
      ]));
    } else if (!state.fcLoading && !state.fcError) {
      wrap.appendChild(el('div', { class: 'empty-box' }, [
        el('h3', { text: 'No forecast generated yet' }),
        el('p', { text: 'Pick a saved run and supported time range, then select "Generate forecast".' })
      ]));
    }

    return wrap;
  }

  // Router & Init
  function parseHash() {
    var h = (window.location.hash || '').replace(/^#\/?/, '').split('?')[0].toLowerCase();
    return ROUTES.some(function (r) { return r.id === h; }) ? h : 'overview';
  }

  function render() {
    var route = ROUTES.filter(function (r) { return r.id === state.route; })[0] || ROUTES[0];
    document.getElementById('page-title').textContent = route.label;
    document.title = route.label + ' — Identity Desk ML Lab';
    renderNav();
    var mount = document.getElementById('view');
    mount.replaceChildren();
    var content = state.route === 'dataset' ? renderDataset()
      : state.route === 'training' ? renderTraining()
      : state.route === 'forecast' ? renderForecast()
      : renderOverview();
    mount.appendChild(content);
  }

  function triggerForecast() {
    if (!state.fcRunId || !state.fcStart || !state.fcEnd) return;
    state.fcError = null;
    state.fcLoading = true;
    state.fcData = null;
    render();
    apiFetch('/api/forecast', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        run_id: state.fcRunId,
        start: state.fcStart.replace('T', ' '),
        end: state.fcEnd.replace('T', ' ')
      })
    }).then(function (res) {
      state.fcLoading = false;
      state.fcData = res;
      state.fcPage = 1;
      render();
    }).catch(function (err) {
      state.fcLoading = false;
      state.fcError = err.message;
      render();
    });
  }

  function enterRoute() {
    state.route = parseHash();
    render();
    if (state.route === 'overview') loadOverview();
    else if (state.route === 'dataset') loadDataset();
    else if (state.route === 'training') loadRuns();
    else if (state.route === 'forecast') {
      var p1 = state.overview ? Promise.resolve() : loadOverview();
      var p2 = state.runs.length ? Promise.resolve() : apiFetch('/api/runs').then(function (res) {
        state.runs = res.runs || [];
        var ft = state.runs.filter(function (r) { return r.status === 'trained' && r.artifact_loadable; })[0];
        if (ft && !state.fcRunId) state.fcRunId = ft.run_id;
      }).catch(function () {});
      Promise.all([p1, p2]).then(function () {
        if (state.route === 'forecast' && !state.fcData && !state.fcLoading && state.fcRunId && state.fcStart && state.fcEnd) {
          triggerForecast();
        } else if (state.route === 'forecast') {
          render();
        }
      });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.getElementById('mobile-open').addEventListener('click', openMenu);
    document.getElementById('mobile-close').addEventListener('click', closeMenu);
    document.getElementById('backdrop').addEventListener('click', closeMenu);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });
    window.addEventListener('hashchange', enterRoute);
    enterRoute();
  });
})();
