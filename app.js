/* §25F SGO + 529 K–12 checker — UI layer */
(function () {
  'use strict';
  var E = window.SGOEngine;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function fmt(n) {
    var neg = n < 0;
    return (neg ? '−$' : '$') + Math.round(Math.abs(n)).toLocaleString('en-US');
  }
  function pct(r) { return (Math.round(r * 1000) / 10) + '%'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function num(id) { var v = Number($(id).value); return isFinite(v) ? v : 0; }
  var FILING = { MFJ: 'Married filing jointly', Single: 'Single', HoH: 'Head of household', MFS: 'Married filing separately' };

  function readInput() {
    return {
      state: $('#state').value, filing: $('#filing').value, income: num('#income'),
      children: num('#children'), donation: num('#donation'), stateCredit: num('#stateCredit'), k12PerChild: num('#k12PerChild')
    };
  }
  function applyInput(o) {
    $('#state').value = o.state; $('#filing').value = o.filing; $('#income').value = o.income;
    $('#children').value = o.children; $('#donation').value = o.donation;
    $('#stateCredit').value = o.stateCredit; $('#k12PerChild').value = o.k12PerChild;
  }
  function toQuery(o) {
    var p = new URLSearchParams();
    p.set('st', o.state); p.set('f', o.filing); p.set('i', o.income); p.set('c', o.children);
    p.set('d', o.donation); p.set('sc', o.stateCredit); p.set('k', o.k12PerChild);
    return p.toString();
  }
  function fromQuery() {
    var q = new URLSearchParams(location.search);
    var o = E.defaults();
    if (!q.get('st')) return o;
    o.state = q.get('st'); o.filing = q.get('f') || 'MFJ'; o.income = Number(q.get('i'));
    o.children = Number(q.get('c')); o.donation = Number(q.get('d'));
    o.stateCredit = Number(q.get('sc')) || 0; o.k12PerChild = Number(q.get('k'));
    return o;
  }
  function syncUrl(o) {
    try { history.replaceState(null, '', location.pathname + '?' + toQuery(o)); } catch (e) { /* ignore */ }
  }

  /* ----------------------------------------------------------- state table */
  function buildStateOptions() {
    var sel = $('#state');
    sel.innerHTML = E.ALL_CODES.map(function (c) {
      var s = E.STATES[c];
      var icon = s.status === 'green' ? '🟢' : (s.status === 'red' ? '🔴' : '🟡');
      return '<option value="' + c + '">' + icon + ' ' + esc(s.name) + '</option>';
    }).join('');
  }

  function buildStateTable() {
    var rows = E.listStates().map(function (s) {
      var label = s.status === 'green' ? '🟢 Participating' : (s.status === 'red' ? '🔴 Not participating' : (s.kind === 'announced' ? '🟡 Announced' : (s.kind === 'disputed' ? '🟡 Disputed' : '🟡 Undecided')));
      return '<tr data-name="' + esc((s.name + ' ' + s.code + ' ' + label).toLowerCase()) + '"><td><strong>' + esc(s.name) + '</strong> <span class="dim">' + s.code + '</span></td><td><span class="pill ' + s.status + '">' + label + '</span></td><td>' + esc(s.note) + '</td></tr>';
    }).join('');
    $('#stateBody').innerHTML = rows;
    var c = E.counts();
    $('#stateLegend').innerHTML = '<span>🟢 Participating: ' + c.green + '</span><span>🟡 Caution (announced / disputed / undecided): ' + c.yellow + '</span><span>🔴 Not participating: ' + c.red + '</span><span>Total: ' + c.total + ' (50 states + DC)</span>';
    $('#stateFilter').addEventListener('input', function () {
      var q = this.value.trim().toLowerCase();
      $$('#stateBody tr').forEach(function (tr) {
        tr.style.display = (!q || tr.getAttribute('data-name').indexOf(q) >= 0) ? '' : 'none';
      });
    });
  }

  /* ----------------------------------------------------------- render */
  function statusHead(s) {
    if (s.status === 'green') return { cls: 'green', bulb: '🟢', status: 'Available in ' + s.name + ' for 2027', short: 'FSTC available' };
    if (s.status === 'red') return { cls: 'red', bulb: '🔴', status: s.name + ' is not participating in 2027', short: 'Not participating' };
    if (s.kind === 'disputed') return { cls: 'yellow', bulb: '🟡', status: 'Caution — ' + s.name + '\u2019s participation is disputed', short: 'Caution' };
    if (s.kind === 'announced') return { cls: 'yellow', bulb: '🟡', status: 'Announced, not yet confirmed — ' + s.name, short: 'Caution' };
    return { cls: 'yellow', bulb: '🟡', status: 'Not confirmed — no 2027 election on record in ' + s.name, short: 'Caution' };
  }

  function render(res) {
    var s = res.state, i = res.input, h = statusHead(s);
    var lc = $('#lightCard');
    lc.className = 'lightcard ' + h.cls;
    $('#lightBulb').textContent = h.bulb;
    $('#lightStatus').textContent = h.status;
    $('#lightState').textContent = s.name + (s.status === 'green' ? ' · on the IRS 2027 participating-state list (Dec 8, 2026)' : (s.status === 'red' ? ' · declined for 2027' : ' · not confirmed for 2027'));
    $('#lightNote').textContent = s.note;

    var viaNote = s.status === 'green' ? 'Donating to an approved ' + s.code + ' SGO' : 'Via an approved SGO in a participating state';
    var tiles = [
      { k: '§25F credit from your gift', v: fmt(res.creditAllowed), s: viaNote + (res.creditAllowed < res.creditCap ? ' · cap ' + fmt(res.creditCap) : ' · cap ' + fmt(res.creditCap)), c: res.creditAllowed > 0 ? 'pos' : '' },
      { k: 'Usable on 2027 federal tax', v: fmt(res.usableThisYear), s: 'Est. 2027 federal tax ' + fmt(res.tax2027.tax) + ' (' + pct(res.tax2027.marginal) + ' bracket)', c: '' },
      { k: 'Carryforward (5 years max)', v: fmt(res.carryForward), s: res.carryForward > 0.5 ? 'Excess credit carried to later years' : 'None — credit fits this year', c: res.carryForward > 0.5 ? 'neg' : '' },
      { k: 'Net cost after credit', v: fmt(res.netCost), s: 'You give ' + fmt(i.donation) + ' · ' + pct(res.effectivePercent) + ' covered', c: res.netCost === 0 && i.donation > 0 ? 'pos' : '' }
    ];
    $('#statGrid').innerHTML = tiles.map(function (t) {
      return '<div class="stat ' + t.c + '"><div class="k">' + t.k + '</div><div class="v">' + t.v + '</div><div class="s">' + t.s + '</div></div>';
    }).join('');

    $('#signals').innerHTML = res.signals.map(function (x) {
      return '<li class="' + (x.ok ? 'yes' : 'no') + '"><span class="ic">' + (x.ok ? '✅' : '⚠️') + '</span><span>' + esc(x.text) + '</span></li>';
    }).join('');

    var cb = '';
    function row(l, v, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + l + '</td><td>' + v + '</td></tr>'; }
    cb += row('Filing status', esc(FILING[i.filing]));
    cb += row('§25F credit cap for you', fmt(res.creditCap) + (i.filing === 'MFJ' ? ' <span class="dim">(2 × $1,700, each spouse gives up to $1,700)</span>' : ' <span class="dim">(per individual)</span>'));
    cb += row('Gift in 2027 to an SGO', fmt(i.donation));
    cb += row('Less: state credit for the same gift', '−' + fmt(i.stateCredit));
    cb += row('Qualifying contribution', fmt(res.afterState));
    cb += row('§25F credit (after cap)', fmt(res.creditAllowed), 'hl');
    cb += row('Est. 2027 taxable income (after standard deduction)', fmt(res.tax2027.taxable));
    cb += row('Est. 2027 federal income tax before credit', fmt(res.tax2027.tax) + ' <span class="dim">(' + pct(res.tax2027.marginal) + ')</span>');
    cb += row('Credit usable on the 2027 return', fmt(res.usableThisYear), 'hl');
    cb += row('Credit carried forward (up to 5 years, FIFO)', fmt(res.carryForward));
    cb += row('Net out-of-pocket cost of the gift', fmt(res.netCost));
    cb += row('Federal credit available if your state doesn\u2019t participate?', 'Yes — give to an approved SGO in a participating state');
    $('#creditBody').innerHTML = cb;

    var kb = '';
    kb += row('Children in K–12', String(i.children));
    kb += row('529 K–12 cap per child (2027)', fmt(E.K12_CAP_PER_CHILD) + ' <span class="dim">(per beneficiary, all accounts)</span>');
    kb += row('Total 529 K–12 room for you', fmt(res.k12Room), 'hl');
    kb += row('Planned K–12 spending from a 529', fmt(res.k12Planned));
    kb += row('Qualified (federally tax-free) portion', fmt(res.k12Qualified));
    kb += row('Above the $20,000 cap — non-qualified', fmt(res.k12Excess), res.k12Excess > 0 ? 'hl' : '');
    kb += row('Expanded K–12 expenses since July 5, 2025', 'Curriculum · books · online materials · qualified tutoring · test/AP fees · dual enrollment · educational therapies');
    $('#k12Body').innerHTML = kb;
  }

  /* ----------------------------------------------------------- outputs */
  function summaryText(res) {
    var s = res.state, i = res.input;
    var L = [];
    L.push('§25F Federal Scholarship Tax Credit + 529 K–12 Checker (2027)');
    L.push('State: ' + s.name + ' — ' + statusHead(s).short);
    L.push('Filing: ' + FILING[i.filing] + ' · Household income ' + fmt(i.income) + ' · K–12 children ' + i.children);
    L.push('Gift to an SGO: ' + fmt(i.donation) + (i.stateCredit > 0 ? ' · state credit ' + fmt(i.stateCredit) : ''));
    L.push('§25F credit: ' + fmt(res.creditAllowed) + ' (cap ' + fmt(res.creditCap) + ')');
    L.push('Usable on 2027 federal tax: ' + fmt(res.usableThisYear) + ' · carryforward ' + fmt(res.carryForward) + ' · net cost ' + fmt(res.netCost));
    L.push('529 K–12 room: ' + fmt(res.k12Room) + ' (' + i.children + ' × $20,000)' + (res.k12Excess > 0 ? ' · over cap by ' + fmt(res.k12Excess) : ''));
    L.push('Note: ' + s.note);
    L.push('Estimate only, not tax advice · ' + location.origin + '/529-sgo-checker/');
    return L.join('\n');
  }

  function copyText(text, msgEl, label) {
    function done() { if (msgEl) { msgEl.textContent = label || 'Copied!'; setTimeout(function () { msgEl.textContent = ''; }, 2200); } }
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { /* ignore */ }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done).catch(fallback);
    else fallback();
  }

  /* ----------------------------------------------------------- canvas card */
  function fitText(ctx, text, maxWidth, size, weight) {
    var s = size;
    while (s > 12 && ctx.measureText(text).width > maxWidth) { s -= 1; ctx.font = (weight || 700) + ' ' + s + 'px Arial, sans-serif'; }
    return s;
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function drawCard(res) {
    var s = res.state, i = res.input, h = statusHead(s);
    var cv = document.createElement('canvas'); cv.width = 1200; cv.height = 675;
    var ctx = cv.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, 1200, 675); g.addColorStop(0, '#071322'); g.addColorStop(1, '#0c2233');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1200, 675);
    ctx.fillStyle = '#4fd1c5'; ctx.font = '700 22px Arial, sans-serif';
    ctx.fillText('§25F SCHOLARSHIP TAX CREDIT + 529 K–12 · 2027', 56, 66);
    var col = h.cls === 'green' ? '#34d399' : (h.cls === 'red' ? '#f87171' : '#fbbf24');
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(82, 124, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e7eef8'; ctx.font = '800 44px Arial, sans-serif';
    var title = h.status;
    fitText(ctx, title, 1040, 44, 800); ctx.fillText(title, 118, 140);
    ctx.fillStyle = '#93a4bd'; ctx.font = '400 20px Arial, sans-serif';
    var sub = FILING[i.filing] + ' · Household income ' + fmt(i.income) + ' · ' + i.children + ' K–12 child' + (i.children === 1 ? '' : 'ren') + ' · gift ' + fmt(i.donation);
    fitText(ctx, sub, 1088, 20, 400); ctx.fillText(sub, 56, 184);

    function panel(x, titleTxt, big, lines, accent) {
      roundRect(ctx, x, 220, 524, 296, 22); ctx.fillStyle = '#0f1c2f'; ctx.fill();
      ctx.strokeStyle = '#22344f'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = accent; ctx.font = '700 20px Arial, sans-serif'; ctx.fillText(titleTxt, x + 30, 262);
      ctx.fillStyle = '#e7eef8'; ctx.font = '800 44px Arial, sans-serif'; ctx.fillText(big, x + 30, 320);
      ctx.font = '400 18px Arial, sans-serif'; ctx.fillStyle = '#93a4bd';
      lines.forEach(function (ln, k) { ctx.fillText(ln, x + 30, 362 + k * 30); });
    }
    panel(56, '§25F federal credit', fmt(res.creditAllowed),
      ['Cap for you: ' + fmt(res.creditCap), 'Usable on 2027 tax: ' + fmt(res.usableThisYear), 'Carryforward: ' + fmt(res.carryForward), 'Net cost after credit: ' + fmt(res.netCost)], '#4fd1c5');
    panel(620, '529 K–12 room (2027)', fmt(res.k12Room),
      [i.children + ' × $20,000 per child', 'Planned K–12 spending: ' + fmt(res.k12Planned), 'Qualified (tax-free): ' + fmt(res.k12Qualified), 'Over the cap: ' + fmt(res.k12Excess)], '#60a5fa');

    ctx.fillStyle = '#93a4bd'; ctx.font = '400 17px Arial, sans-serif';
    var note = s.note.length > 150 ? s.note.slice(0, 147) + '…' : s.note;
    fitText(ctx, note, 1088, 17, 400); ctx.fillText(note, 56, 556);
    ctx.fillStyle = '#6b7c96'; ctx.font = '400 16px Arial, sans-serif';
    ctx.fillText('Estimate only — not tax advice. IRS participating-state list Dec 8, 2026; tracker Dec 15, 2026. Confirm with the IRS before donating.', 56, 590);
    ctx.fillStyle = '#4fd1c5'; ctx.font = '700 19px Arial, sans-serif';
    ctx.fillText('loodatools.com/529-sgo-checker/', 56, 640);
    return cv;
  }

  function downloadUrl(url, revoke, name) {
    var a = document.createElement('a'); a.href = url; a.download = name || '529-sgo-checker-result.png';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    if (revoke) setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
    if (window.gtag) { try { window.gtag('event', 'card_download', { source: '529_sgo_checker' }); } catch (e) { /* ignore */ } }
  }

  /* ----------------------------------------------------------- main */
  var current = null;
  function recalc(sync) {
    var raw = readInput();
    var res = E.assess(raw);
    current = { res: res, raw: raw };
    render(res);
    if (sync !== false) syncUrl(raw);
  }

  function init() {
    buildStateOptions();
    buildStateTable();
    applyInput(fromQuery());
    recalc(false);

    $$('#calculator input, #calculator select').forEach(function (el) {
      el.addEventListener('input', function () { recalc(); });
      el.addEventListener('change', function () { recalc(); });
    });
    $('#resetBtn').addEventListener('click', function () { applyInput(E.defaults()); recalc(); });
    var tryBtn = $('#trySampleBtn');
    if (tryBtn) tryBtn.addEventListener('click', function () {
      applyInput({ state: 'FL', filing: 'MFJ', income: 180000, children: 2, donation: 3400, stateCredit: 0, k12PerChild: 15000 });
      recalc();
      var m = $('#copyMsg');
      if (m) {
        m.textContent = 'Sample loaded — FL · MFJ · $180K · 2 kids · $3,400 gift';
        setTimeout(function () { if (m.textContent.indexOf('Sample loaded') === 0) m.textContent = ''; }, 2800);
      }
    });
    $('#copyBtn').addEventListener('click', function () { if (current) copyText(summaryText(current.res), $('#copyMsg'), 'Summary copied!'); });
    $('#linkBtn').addEventListener('click', function () {
      var url = location.origin + location.pathname + '?' + toQuery(current.raw);
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { $('#copyMsg').textContent = 'Link copied!'; setTimeout(function () { $('#copyMsg').textContent = ''; }, 2200); }).catch(function () { prompt('Copy this link', url); });
      else prompt('Copy this link', url);
    });
    $('#pngBtn').addEventListener('click', function () {
      if (!current) return;
      var cv = drawCard(current.res);
      if (cv.toBlob) cv.toBlob(function (blob) { if (blob) downloadUrl(URL.createObjectURL(blob), true); else downloadUrl(cv.toDataURL('image/png'), false); }, 'image/png');
      else downloadUrl(cv.toDataURL('image/png'), false);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
