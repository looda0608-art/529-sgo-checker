/* 529 K-12 $20,000 + §25F Federal Scholarship Tax Credit (FSTC) state checker engine
 * Pure calculation, no DOM. Runs in browser (window.SGOEngine) and Node (module.exports).
 *
 * Facts verified 2026-12-16:
 *  - IRC §25F added by OBBBA §70411(a) (Pub. L. 119-21, 7/4/2025): nonrefundable credit up to $1,700 per individual
 *    ($3,400 joint if each spouse contributes up to $1,700) for qualified cash contributions to SGOs in a "covered State",
 *    effective for taxable years ending after Dec 31, 2026 (first: tax year 2027). Credit is reduced by any state credit
 *    claimed for the same contributions (§25F(b)(2)); no §170 deduction for credited amounts (§25F(e)); unused credit
 *    carries forward up to 5 years (§25F(f)). Donor's state of residence does not matter — the SGO must be on a
 *    participating state's list (IRS FSTC page; Federal Register 2026-20277).
 *  - IRS participating states for 2027, as of Dec 8, 2026 (32 states: includes Virginia, disputed).
 *  - Ballotpedia state participation tracker as of Dec 15, 2026: 33 states + DC indicated participation (adds PA Dec 15,
 *    DC Dec 3; Virginia disputed); 5 states will not participate (AZ, IL, MN, OR, WI); 12 states no election on record.
 *  - Deadline: state advance election Form 15714 due Jan 1, 2027; state SGO list due Feb 15, 2027 (temp. regs).
 *  - 529 K-12: $20,000 per beneficiary per year for taxable years beginning after Dec 31, 2025 (OBBBA §70413);
 *    expanded K-12 expenses (curriculum, books, online materials, qualified tutoring, testing fees, dual enrollment,
 *    educational therapies) apply to distributions after July 5, 2025 (IRC §529(c)(7); IRS Topic 313).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SGOEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var AS_OF_IRS = 'Dec 8, 2026';
  var AS_OF_TRACKER = 'Dec 15, 2026';

  // IRS participating-state list for 2027 (as of Dec 8, 2026), excluding Virginia (disputed)
  var IRS_LIST = ['AL', 'AK', 'AR', 'CO', 'FL', 'GA', 'ID', 'IN', 'IA', 'KS', 'KY', 'LA', 'MS', 'MO', 'MT', 'NE', 'NV',
    'NH', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'SC', 'SD', 'TN', 'TX', 'UT', 'WV', 'WY'];

  var NAMES = {
    AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut',
    DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois',
    IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
    MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana',
    NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York',
    NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania',
    RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah',
    VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming'
  };

  var ALL_CODES = Object.keys(NAMES).sort(function (a, b) { return NAMES[a].localeCompare(NAMES[b]); });

  // status: 'green' = on IRS 2027 participating list; 'yellow' = caution (announced not listed / disputed / undecided);
  //         'red' = not participating in 2027
  var OVERRIDES = {
    PA: { status: 'yellow', kind: 'announced', note: 'Governor Shapiro said on Dec 15, 2026 that Pennsylvania will participate in 2027, but the state is not yet on the IRS participating-state list (Dec 8, 2026). Confirm the state election and its approved SGO list before giving.' },
    DC: { status: 'yellow', kind: 'announced', note: 'Mayor Bowser said on Dec 3, 2026 that D.C. will opt in for 2027, but D.C. is not yet on the IRS participating-state list (Dec 8, 2026). Confirm the state election and its approved SGO list before giving.' },
    VA: { status: 'yellow', kind: 'disputed', note: 'On the IRS list (Dec 8, 2026), but Virginia\'s participation is disputed: the Governor\'s office said on Nov 13, 2026 the state will not complete its 2027 election or submit its SGO list, while Treasury says Virginia is legally required to submit it. Verify before relying on a Virginia SGO.' },
    AZ: { status: 'red', kind: 'declined', note: 'Not participating in 2027 — the Governor\'s office said on Nov 29, 2026 that Arizona will not take part (three participation bills were vetoed in 2026).' },
    IL: { status: 'red', kind: 'declined', note: 'Not participating in 2027 — the Governor announced on Nov 24, 2026 that Illinois will not take part.' },
    MN: { status: 'red', kind: 'declined', note: 'Not participating in 2027 — the Governor said in March 2026 that Minnesota will not take part.' },
    OR: { status: 'red', kind: 'declined', note: 'Not participating in 2027 — the Governor said on June 12, 2026 that Oregon will not take part.' },
    WI: { status: 'red', kind: 'declined', note: 'Not participating in 2027 — the participation bill was vetoed on March 30, 2026.' }
  };

  var GUIDANCE_ASKED = ['CA', 'CT', 'MA', 'MI', 'NJ']; // governors wrote Treasury Oct 22, 2026

  var STATES = {};
  ALL_CODES.forEach(function (code) {
    if (IRS_LIST.indexOf(code) >= 0) {
      STATES[code] = {
        code: code, name: NAMES[code], status: 'green', kind: 'listed',
        note: 'On the IRS list of states participating for 2027 (as of ' + AS_OF_IRS + '). For a 2027 credit, the SGO must appear on ' + NAMES[code] + '\'s approved SGO list, which the state submits to the IRS by Feb 15, 2027.'
      };
    } else if (OVERRIDES[code]) {
      STATES[code] = Object.assign({ code: code, name: NAMES[code] }, OVERRIDES[code]);
    } else {
      STATES[code] = {
        code: code, name: NAMES[code], status: 'yellow', kind: 'undecided',
        note: 'No 2027 participation election on record as of ' + AS_OF_TRACKER + '.' +
          (GUIDANCE_ASKED.indexOf(code) >= 0 ? ' The Governor joined a letter to Treasury on Oct 22, 2026 asking for guidance and said the state was considering participating.' : '')
      };
    }
  });

  var STDT = { 2027: { Single: 16600, HoH: 16600, MFJ: 33200, MFS: 16600 } };
  var BRACKETS_2027 = {
    Single: [[12800, 0.10], [52025, 0.12], [109125, 0.22], [208325, 0.24], [264550, 0.32], [661375, 0.35], [Infinity, 0.37]],
    HoH: [[18250, 0.10], [69650, 0.12], [109100, 0.22], [208300, 0.24], [264550, 0.32], [661350, 0.35], [Infinity, 0.37]],
    MFJ: [[25600, 0.10], [104050, 0.12], [218250, 0.22], [416650, 0.24], [529100, 0.32], [793650, 0.35], [Infinity, 0.37]],
    MFS: [[12800, 0.10], [52025, 0.12], [109125, 0.22], [208325, 0.24], [264550, 0.32], [396825, 0.35], [Infinity, 0.37]]
  };

  var CAP = 1700;
  var K12_CAP_PER_CHILD = 20000;

  function tax2027(status, income) {
    var taxable = Math.max(0, income - STDT[2027][status]);
    var t = BRACKETS_2027[status], tax = 0, prev = 0, rate = 0;
    for (var i = 0; i < t.length; i++) {
      var up = t[i][0], r = t[i][1];
      if (taxable > prev) tax += (Math.min(taxable, up) - prev) * r;
      if (taxable <= up) { rate = r; break; }
      prev = up;
    }
    return { taxable: taxable, tax: tax, marginal: rate };
  }

  function defaults() {
    return { state: 'TX', filing: 'MFJ', income: 150000, children: 2, donation: 3400, stateCredit: 0, k12PerChild: 12000 };
  }

  function finalize(o) {
    var r = {
      state: STATES[o.state] ? o.state : 'TX',
      filing: BRACKETS_2027[o.filing] ? o.filing : 'MFJ',
      income: Math.max(0, Number(o.income) || 0),
      children: Math.max(0, Math.min(15, Math.round(Number(o.children) || 0))),
      donation: Math.max(0, Number(o.donation) || 0),
      stateCredit: Math.max(0, Number(o.stateCredit) || 0),
      k12PerChild: Math.max(0, Number(o.k12PerChild) || 0)
    };
    return r;
  }

  function assess(o) {
    var i = finalize(o);
    var st = STATES[i.state];
    var cap = i.filing === 'MFJ' ? CAP * 2 : CAP;

    var afterState = Math.max(0, i.donation - i.stateCredit);
    var creditBeforeCap = afterState;
    var creditAllowed = Math.min(creditBeforeCap, cap);

    var t = tax2027(i.filing, i.income);
    var usableThisYear = Math.min(creditAllowed, t.tax);
    var carryForward = creditAllowed - usableThisYear;
    var netCost = i.donation - usableThisYear;
    var effectivePercent = i.donation > 0 ? usableThisYear / i.donation : 0;

    var k12Room = i.children * K12_CAP_PER_CHILD;
    var k12Planned = i.children * i.k12PerChild;
    var k12Qualified = Math.min(k12Planned, k12Room);
    var k12Excess = Math.max(0, k12Planned - k12Room);

    var mfjNote = i.filing === 'MFJ' && i.donation > CAP;
    var canUseFederalAnywhere = true; // donor residence does not matter; must give to an SGO on a participating state's list

    var signals = [];
    if (st.status === 'green') {
      signals.push({ ok: true, text: 'Your state is on the IRS 2027 participating-state list — donations to its approved SGOs can earn the federal credit.' });
    } else if (st.status === 'yellow' && st.kind === 'disputed') {
      signals.push({ ok: false, text: 'Listed by the IRS but disputed — do not rely on a Virginia SGO without checking the IRS SGO list.' });
    } else if (st.status === 'yellow' && st.kind === 'announced') {
      signals.push({ ok: false, text: 'Announced, not yet on the IRS list — confirm the state has submitted its election and SGO list.' });
    } else if (st.status === 'yellow') {
      signals.push({ ok: false, text: 'No 2027 election on record — a state-level SGO may not exist for 2027.' });
    } else {
      signals.push({ ok: false, text: 'Not participating in 2027 — no state SGO list is expected for 2027.' });
    }
    if (st.status !== 'green') {
      signals.push({ ok: true, text: 'You can still claim the federal credit by giving to an approved SGO in one of the states on the IRS list — the donor\'s state of residence does not matter.' });
    }
    if (i.donation > cap) {
      signals.push({ ok: false, text: 'Your gift of $' + i.donation.toLocaleString('en-US') + ' exceeds the ' + (i.filing === 'MFJ' ? '$3,400 joint' : '$1,700') + ' credit cap — the excess earns no credit and no charitable deduction for the credited part.' });
    }
    if (i.filing === 'MFJ' && i.donation > CAP) {
      signals.push({ ok: true, text: 'Joint filers: the $3,400 total requires each spouse to make his or her own qualified contribution of up to $1,700.' });
    }
    if (i.stateCredit > 0) {
      signals.push({ ok: false, text: 'Your state credit reduces the federal credit dollar-for-dollar — the federal credit is computed on $' + afterState.toLocaleString('en-US') + ' after the $' + i.stateCredit.toLocaleString('en-US') + ' state credit.' });
    }
    if (carryForward > 0.5) {
      signals.push({ ok: false, text: 'Your estimated 2027 tax of $' + Math.round(t.tax).toLocaleString('en-US') + ' is less than the credit — $' + Math.round(carryForward).toLocaleString('en-US') + ' carries forward up to 5 years (FIFO).' });
    }
    if (i.children > 0 && k12Excess > 0) {
      signals.push({ ok: false, text: 'K–12 529 withdrawals above $20,000 per child per year are non-qualified — $' + Math.round(k12Excess).toLocaleString('en-US') + ' of your planned K–12 spending exceeds the cap.' });
    }
    if (i.children > 0) {
      signals.push({ ok: true, text: 'K–12 529 room for 2027: $' + k12Room.toLocaleString('en-US') + ' total (' + i.children + ' × $20,000). The $20,000 cap is per beneficiary across all 529 accounts.' });
    }

    return {
      input: i, state: st, cap: cap,
      creditAllowed: creditAllowed, creditCap: cap, afterState: afterState,
      tax2027: t, usableThisYear: usableThisYear, carryForward: carryForward,
      netCost: netCost, effectivePercent: effectivePercent,
      k12Room: k12Room, k12Planned: k12Planned, k12Qualified: k12Qualified, k12Excess: k12Excess,
      canUseFederalAnywhere: canUseFederalAnywhere, signals: signals
    };
  }

  function listStates() {
    return ALL_CODES.map(function (c) { return STATES[c]; });
  }

  function counts() {
    var g = 0, y = 0, r = 0;
    ALL_CODES.forEach(function (c) { if (STATES[c].status === 'green') g++; else if (STATES[c].status === 'yellow') y++; else r++; });
    return { green: g, yellow: y, red: r, total: ALL_CODES.length };
  }

  return {
    AS_OF_IRS: AS_OF_IRS, AS_OF_TRACKER: AS_OF_TRACKER, IRS_LIST: IRS_LIST,
    CAP: CAP, K12_CAP_PER_CHILD: K12_CAP_PER_CHILD, STATES: STATES, NAMES: NAMES, ALL_CODES: ALL_CODES,
    tax2027: tax2027, defaults: defaults, finalize: finalize, assess: assess, listStates: listStates, counts: counts
  };
});
