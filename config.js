/**
 * LPA Global Configuration
 * Update values here once — they apply across the entire site.
 * Do not hardcode phone, email, or webhook anywhere else.
 */
const LPA = {

  // ── Contact ──────────────────────────────────────────────
  phone:       '+44 (0) 1582 516247',
  phone_href:  'tel:+441582516247',
  email:       'info@londonpetroacademy.co.uk',
  email_ih:    'j.rogus@londonpetroacademy.co.uk',  // in-house enquiries
  address:     '207 Regent Street, London, W1B 3HH',
  calendly:    'https://calendly.com/london_petro_academy/ms-teams-session-with-london-petro-academy',

  // ── Analytics ────────────────────────────────────────────
  ga4_id:      'G-M8D1B87952',

  // ── n8n Lead Capture Webhook ─────────────────────────────
  // Switch between test and production URLs here only
  webhook_test: 'https://n8n.srv765009.hstgr.cloud/webhook-test/lpa-leads',
  webhook_prod: 'https://n8n.srv765009.hstgr.cloud/webhook/lpa-leads',
  get webhook() { return this.webhook_prod; }, // now live on production

  // ── Step 11-D enquiry endpoint (POST + JSON + Turnstile) ─────────────
  // The homepage and contact enquiry forms use THIS. Booking forms are
  // unaffected and continue to use `webhook` above.
  enquiry_webhook_test: 'https://n8n.srv765009.hstgr.cloud/webhook-test/lpa-enquiry-v2',
  enquiry_webhook_prod: 'https://n8n.srv765009.hstgr.cloud/webhook/lpa-enquiry-v2',
  get enquiry_webhook() { return this.enquiry_webhook_prod; },

  // ── Step 13-C booking endpoint (POST + JSON + Turnstile) ────────────
  // All 37 course-page booking forms use THIS. The legacy GET /webhook/lpa-leads
  // endpoint below remains active as the rollback fallback and is unchanged.
  booking_webhook_test: 'https://n8n.srv765009.hstgr.cloud/webhook-test/lpa-booking-v2',
  booking_webhook_prod: 'https://n8n.srv765009.hstgr.cloud/webhook/lpa-booking-v2',
  get booking_webhook() { return this.booking_webhook_prod; },
  // Version of /booking-terms-conditions/ that booking forms ask visitors to
  // accept. Sent with each booking as terms_version. When the terms change,
  // archive the old page under /booking-terms-conditions/versions/<version>/
  // and raise this number in the same commit.
  terms_version: '1.1',

  // ── Step 12-C brochure endpoint (POST + JSON + Turnstile) ────────────
  // Course-page brochure requests use THIS once migrated. The n8n workflow
  // (LPA CRM — Brochure Download POST v2) is currently an unpublished draft,
  // so this URL is not yet reachable in production. Course pages still call
  // the old GET /webhook/lpa-brochure endpoint until explicitly migrated.
  brochure_webhook_test: 'https://n8n.srv765009.hstgr.cloud/webhook-test/lpa-brochure-v2',
  brochure_webhook_prod: 'https://n8n.srv765009.hstgr.cloud/webhook/lpa-brochure-v2',
  get brochure_webhook() { return this.brochure_webhook_prod; },

  // ── Cloudflare Turnstile ─────────────────────────────────────────────
  // The SITE key is public by design. The SECRET key never appears in any
  // website file; it lives only in the n8n credential.
  turnstile_site_key: '0x4AAAAAAEsAvcbgyopndx7W',

  // ── Social ────────────────────────────────────────────────
  linkedin:    'https://www.linkedin.com/company/london-petro-academy-limited/',
  twitter:     'https://twitter.com/London_Petro_Ac',

  // ── Site ──────────────────────────────────────────────────
  site_url:    'https://www.londonpetroacademy.co.uk',
  github_url:  'https://cafedelmar74.github.io',

};

// Freeze so nothing overwrites it accidentally
Object.freeze(LPA);

// ── Marketing source memory ──────────────────────────────────────────
// Remembers how a visitor arrived, so a form sent from a later page is still
// credited to the right source. Two records are kept: the FIRST source and the
// LATEST one. No name, email or other personal detail is stored.
// LPA_SOURCE_DAYS: how long to remember. 0 = only until the tab is closed.
var LPA_SOURCE_DAYS = 0;
var LPA_SOURCE_KEY = 'lpa_source_v1';

function LPA_sourceStore() {
  try { return LPA_SOURCE_DAYS > 0 ? window.localStorage : window.sessionStorage; } catch (e) { return null; }
}
function LPA_sourceClean(v) {
  return String(v || '').toLowerCase().replace(/[^a-z0-9._-]+/g, '-').slice(0, 80);
}
// How this page view arrived, or null for a direct visit or an internal click.
function LPA_sourceArrival() {
  var q = new URLSearchParams(window.location.search);
  if (q.get('utm_source')) {
    return { s: LPA_sourceClean(q.get('utm_source')), m: LPA_sourceClean(q.get('utm_medium')),
      c: LPA_sourceClean(q.get('utm_campaign')), n: LPA_sourceClean(q.get('utm_content')), t: LPA_sourceClean(q.get('utm_term')) };
  }
  if (q.get('gclid')) return { s: 'google', m: 'cpc', c: '', n: '', t: '' };
  var host = '';
  try { host = new URL(document.referrer).hostname.toLowerCase().replace(/^www\./, ''); } catch (e) { return null; }
  if (!host || host === window.location.hostname.toLowerCase().replace(/^www\./, '') || /(^|\.)londonpetroacademy\.co\.uk$/.test(host)) return null;
  if (/(^|\.)linkedin\.(com|android)$|^lnkd\.in$/.test(host)) return { s: 'linkedin', m: 'referral', c: '', n: '', t: '' };
  var se = host.match(/(?:^|\.)(google|bing|duckduckgo|yahoo|ecosia)\./);
  return se ? { s: se[1], m: 'organic', c: '', n: '', t: '' } : { s: LPA_sourceClean(host), m: 'referral', c: '', n: '', t: '' };
}
function LPA_sourceRead() {
  try {
    var r = JSON.parse(LPA_sourceStore().getItem(LPA_SOURCE_KEY)) || {};
    var limit = Date.now() - Math.max(LPA_SOURCE_DAYS, 1) * 86400000;
    ['first', 'latest'].forEach(function (k) { if (r[k] && !(r[k].d > limit)) delete r[k]; });
    return r;
  } catch (e) { return {}; }
}
function LPA_sourceRemember() {
  try {
    var a = LPA_sourceArrival();
    if (!a) return;
    a.d = Date.now();
    var r = LPA_sourceRead();
    if (!r.first) r.first = a;
    r.latest = a;
    LPA_sourceStore().setItem(LPA_SOURCE_KEY, JSON.stringify(r));
  } catch (e) { /* storage blocked: forms still work, using this page's own address */ }
}
// The page address sent with every form: this page, plus the latest and first source.
// Always under the 500 characters the form endpoints accept.
function LPA_sourcePageUrl() {
  var base = window.location.origin + window.location.pathname;
  try {
    var r = LPA_sourceRead();
    var l = r.latest || LPA_sourceArrival();
    if (!l) return base;
    var u = base + '?utm_source=' + l.s + (l.m ? '&utm_medium=' + l.m : '') + (l.c ? '&utm_campaign=' + l.c : '') +
      (l.n ? '&utm_content=' + l.n : '') + (l.t ? '&utm_term=' + l.t : '');
    if (u.length > 480) u = base + '?utm_source=' + l.s;
    var f = r.first;
    if (f) {
      var x = '&lpa_first=' + [f.s, f.m, f.c, f.n, new Date(f.d).toISOString().slice(0, 10)].join('~');
      if ((u + x).length <= 480) u += x;
    }
    return u.length <= 480 ? u : base;
  } catch (e) { return base; }
}
LPA_sourceRemember();

// ── Global form submission helper (no-cors GET to avoid CORS preflight) ──
async function lpaSubmit(payload) {
  var base = 'https://n8n.srv765009.hstgr.cloud/webhook/lpa-leads';
  var qs = Object.keys(payload).map(function(k){
    return encodeURIComponent(k) + '=' + encodeURIComponent(payload[k] || '');
  }).join('&');
  await fetch(base + '?' + qs, { method: 'GET', mode: 'no-cors' });
}

// ── GA4 event tracking helpers ────────────────────────────────
// Centralised so every page fires events with the same name/param shape.
// No PII (name/email/phone/company/job title/free text) should ever be
// passed in the params object — bounded values only.

// GA4-only course_category taxonomy — independent of the course_category
// value in each course page's booking/brochure payload (which feeds n8n/CRM
// and is never read or altered by this lookup). Keyed by pathname so no
// course HTML file needs to change. Phase 2A canonical values.
var LPA_COURSE_CATEGORY = {
  '/course-accounting-for-oil-gas.html': 'accounting_finance',
  '/course-accounting-jvs-pscs-upstream-oil-gas.html': 'accounting_finance',
  '/course-advanced-petroleum-economics-decision-analysis.html': 'petroleum_economics_fundamentals',
  '/course-brazil-jv.html': 'legal_fiscal_contracts',
  '/course-commercial-aspects-oil-refining.html': 'refining_downstream',
  '/course-commercial-economic-jv-oil-gas.html': 'legal_fiscal_contracts',
  '/course-corporate-power-purchase-agreements.html': 'renewable_energy_power',
  '/course-crude-oil-evaluation-economics-pricing.html': 'trading_markets',
  '/course-drilling-for-non-drilling-personnel.html': 'drilling_well_ops',
  '/course-drilling-hydraulics-design.html': 'drilling_well_ops',
  '/course-energy-transition-fiscal-systems.html': 'energy_transition',
  '/course-financial-fiscal-aspects-oil-gas-projects-brazil.html': 'legal_fiscal_contracts',
  '/course-gas-lng-contracts-negotiations.html': 'gas_lng',
  '/bess-training-course.html': 'renewable_energy_power',
  '/course-hydrogen-economics-business-models.html': 'renewable_energy_power',
  '/course-ifrs-accounting-jvs-upstream-oil-gas.html': 'accounting_finance',
  '/course-ifrs-fundamentals-upstream-oil-gas.html': 'accounting_finance',
  '/course-international-crude-oil-markets.html': 'trading_markets',
  '/course-international-gas-markets.html': 'gas_lng',
  '/course-international-oil-supply-trading.html': 'trading_markets',
  '/course-ipps-power-project-contracts.html': 'renewable_energy_power',
  '/course-ipps-power-project-finance.html': 'renewable_energy_power',
  '/course-ipps-power-purchase-agreements.html': 'renewable_energy_power',
  '/course-legal-aspects-production-sharing-contracts.html': 'legal_fiscal_contracts',
  '/course-lng-value-chain.html': 'gas_lng',
  '/course-mini-mba-oil-gas-energy-business.html': 'petroleum_economics_fundamentals',
  '/course-mini-mba-renewable-energy-auctions.html': 'renewable_energy_power',
  '/course-offshore-deepwater-drilling.html': 'drilling_well_ops',
  '/course-oil-gas-fundamentals.html': 'petroleum_economics_fundamentals',
  '/course-petroleum-exploration-economics-decision.html': 'petroleum_economics_fundamentals',
  '/course-petroleum-project-economics-risk.html': 'petroleum_economics_fundamentals',
  '/course-petroleum-refining-non-technical.html': 'refining_downstream',
  '/course-production-sharing-contracts-brazil.html': 'legal_fiscal_contracts',
  '/course-renewable-energy-economics-finance.html': 'renewable_energy_power',
  '/course-solar-power-finance.html': 'renewable_energy_power',
  '/course-stuck-pipe-prevention.html': 'drilling_well_ops',
  '/course-world-fiscal-systems-unconventional.html': 'legal_fiscal_contracts'
};

// GA4-only canonical course_name — always overrides whichever literal a given
// call site happens to carry, so every course-level event reports one stable
// name regardless of which CTA/conversion fired it. Independent of the
// course_name/course values in each page's n8n-facing payload, which are
// never read or altered by this lookup. Keyed by pathname; no course HTML
// file needs to change. Phase 2B canonical values (booking-flow name used
// as canonical for the 4 courses where booking/brochure/calendar disagreed).
var LPA_COURSE_NAME = {
  '/course-accounting-for-oil-gas.html': 'Accounting for Oil & Gas',
  '/course-accounting-jvs-pscs-upstream-oil-gas.html': 'Accounting for JVs & PSCs in Upstream Oil & Gas',
  '/course-advanced-petroleum-economics-decision-analysis.html': 'Advanced Petroleum Economics & Decision Analysis',
  '/course-brazil-jv.html': 'Petroleum Agreements & Joint Ventures in Brazil',
  '/course-commercial-aspects-oil-refining.html': 'Commercial Aspects of Oil Refining',
  '/course-commercial-economic-jv-oil-gas.html': 'Indonesia Oil & Gas Fiscal and Joint Venture Training',
  '/course-corporate-power-purchase-agreements.html': 'Corporate Power Purchase Agreements',
  '/course-crude-oil-evaluation-economics-pricing.html': 'Crude Oil Evaluation, Economics & Pricing',
  '/course-drilling-for-non-drilling-personnel.html': 'Drilling for Non-Drilling Personnel',
  '/course-drilling-hydraulics-design.html': 'Drilling Hydraulics Design',
  '/course-energy-transition-fiscal-systems.html': 'Energy Transition & Petroleum Fiscal Systems',
  '/course-financial-fiscal-aspects-oil-gas-projects-brazil.html': 'Financial & Fiscal Aspects of Oil & Gas Projects in Brazil',
  '/course-gas-lng-contracts-negotiations.html': 'Gas & LNG Contracts Negotiations Masterclass',
  '/bess-training-course.html': 'Grid-Scale BESS: Technology, Markets, and Project Finance',
  '/course-hydrogen-economics-business-models.html': 'Hydrogen Technology, Economics & Business Models',
  '/course-ifrs-accounting-jvs-upstream-oil-gas.html': 'IFRS Accounting for JVs in Upstream Oil & Gas',
  '/course-ifrs-fundamentals-upstream-oil-gas.html': 'IFRS Fundamentals for Upstream Oil & Gas',
  '/course-international-crude-oil-markets.html': 'International Crude Oil Markets: Benchmarks, Logistics, Refining Margins & Hedging',
  '/course-international-gas-markets.html': 'International Gas Markets & Economic Evaluation of Gas Projects',
  '/course-international-oil-supply-trading.html': 'International Oil Supply, Trading & Market Dynamics',
  '/course-ipps-power-project-contracts.html': 'Power Project Contracts, Finance, Risk & Negotiation',
  '/course-ipps-power-project-finance.html': 'Independent Power Producers (IPPs): Project Finance & Bankability in Emerging Markets',
  '/course-ipps-power-purchase-agreements.html': 'Independent Power Producers (IPPs): Bankable Power Purchase Agreements',
  '/course-legal-aspects-production-sharing-contracts.html': 'Legal Aspects of Production Sharing Contracts',
  '/course-lng-value-chain.html': 'LNG Value Chain: Markets, Trading, Operations & Energy Transition',
  '/course-mini-mba-oil-gas-energy-business.html': 'Mini MBA: Oil & Gas and Energy Business',
  '/course-mini-mba-renewable-energy-auctions.html': 'Mini MBA: Renewable Energy Markets, Auctions & Project Finance',
  '/course-offshore-deepwater-drilling.html': 'Offshore & Deepwater Drilling',
  '/course-oil-gas-fundamentals.html': 'Oil & Gas Fundamentals',
  '/course-petroleum-exploration-economics-decision.html': 'Petroleum Exploration Economics & Decision Strategies',
  '/course-petroleum-project-economics-risk.html': 'Petroleum Project Economics & Risk Decision Analysis',
  '/course-petroleum-refining-non-technical.html': 'Petroleum Refining for Non-Technical Persons',
  '/course-production-sharing-contracts-brazil.html': 'Legal, Financial and Fiscal Aspects of Brazilian Production-Sharing Contracts',
  '/course-renewable-energy-economics-finance.html': 'Renewable Energy Economics, Finance & Investment Strategy',
  '/course-solar-power-finance.html': 'Solar Power Finance',
  '/course-stuck-pipe-prevention.html': 'Stuck Pipe Prevention',
  '/course-world-fiscal-systems-unconventional.html': 'World Fiscal Systems for Unconventional Oil & Gas'
};

// Only these events/cta_types are eligible for automatic course_category
// (and course_name) enrichment. Deliberately excludes form_error and
// enquiry_submitted.
var LPA_CATEGORY_EVENTS = ['booking_submitted', 'brochure_download', 'calendar_download'];
var LPA_CATEGORY_CTA_TYPES = ['booking_open', 'brochure_open', 'calendar_open'];

function LPA_isCourseEvent(eventName, params) {
  return LPA_CATEGORY_EVENTS.indexOf(eventName) !== -1 ||
    (eventName === 'cta_click' && params && LPA_CATEGORY_CTA_TYPES.indexOf(params.cta_type) !== -1);
}

function LPA_categoryFor(eventName, params) {
  if (!LPA_isCourseEvent(eventName, params)) { return null; }
  return LPA_COURSE_CATEGORY[LPA_pagePath(window.location.pathname)] || null;
}

function LPA_nameFor(eventName, params) {
  if (!LPA_isCourseEvent(eventName, params)) { return null; }
  return LPA_COURSE_NAME[LPA_pagePath(window.location.pathname)] || null;
}

function LPA_track(eventName, params) {
  params = params || {};
  var category = LPA_categoryFor(eventName, params);
  if (category && !params.course_category) {
    params = Object.assign({}, params, { course_category: category });
  }
  var canonicalName = LPA_nameFor(eventName, params);
  if (canonicalName) {
    params = Object.assign({}, params, { course_name: canonicalName });
  }
  if (typeof gtag === 'function') { gtag('event', eventName, params); }
}
function LPA_trackCTA(ctaType, extra) {
  LPA_track('cta_click', Object.assign({ cta_type: ctaType }, extra || {}));
}

// ── Phase 3D-3D: central course/session data lookup (PILOT) ──────────────
// Additive only — nothing above this point is modified or removed, and the
// other 36 course pages (which do not load course-data.js) never call any
// of the functions below, so this block changes no existing behaviour.

// GitHub Pages serves /name.html at /name as well. page_path and the taxonomy
// maps are keyed on the .html form, so add it back before any lookup.
function LPA_pagePath(pathname) {
  return /\/[^\/.]+$/.test(pathname) ? pathname + '.html' : pathname;
}

// Looks up the course record whose page_path matches the given pathname.
// This is a LOOKUP, not a derivation: course_id is never generated from
// pathname, it is only retrieved from the matching, pre-authored record in
// LPA_COURSES (course-data.js). Returns null if course-data.js hasn't
// loaded or no record matches.
function LPA_courseForPath(pathname) {
  if (typeof LPA_COURSES === 'undefined') { return null; }
  pathname = LPA_pagePath(pathname);
  for (var i = 0; i < LPA_COURSES.length; i++) {
    if (LPA_COURSES[i].page_path === pathname) { return LPA_COURSES[i]; }
  }
  return null;
}

// Looks up a session by its immutable course_session_id. Pure lookup, no
// derivation. Does not validate that the session belongs to any particular
// course or is currently scheduled — callers check that themselves so they
// can report the correct error_type.
function LPA_sessionById(sessionId) {
  if (!sessionId || typeof LPA_SESSIONS === 'undefined') { return null; }
  for (var i = 0; i < LPA_SESSIONS.length; i++) {
    if (LPA_SESSIONS[i].course_session_id === sessionId) { return LPA_SESSIONS[i]; }
  }
  return null;
}

// Builds the booking_submitted session snapshot from a resolved session
// record at the moment of submission. Copies the record's current values —
// if the session is later rescheduled or relocated, this snapshot is
// unaffected, since it was taken at submit time, not re-derived afterward.
function LPA_sessionSnapshot(session) {
  return {
    course_session_id: session.course_session_id,
    course_start_date: session.course_start_date,
    course_end_date: session.course_end_date,
    course_location: session.course_location,
    course_country: session.course_country,
    delivery_format: session.delivery_format,
    virtual_timezone: session.virtual_timezone
  };
}

// Fires the dedicated course_page_view event at most once per page load.
// Deliberately carries no session/date/location — viewing the page doesn't
// imply interest in any one scheduled occurrence.
//
// LPA_coursePageViewFired is a plain in-memory flag, not persisted storage
// — it resets naturally on every real page load/navigation, since config.js
// itself is re-evaluated from scratch each time. A call with course == null
// (lookup not yet resolved, or failed) returns before the flag is checked
// or set, so it never consumes the guard — a later legitimate call in the
// same page load still fires normally.
var LPA_coursePageViewFired = false;
function LPA_fireCoursePageView(course) {
  if (!course) { return; }
  if (LPA_coursePageViewFired) { return; }
  LPA_coursePageViewFired = true;
  LPA_track('course_page_view', {
    course_id: course.course_id,
    course_name: course.course_name,
    course_category: course.course_category
  });
}

// ── Phase 3D-3D correction: render #bkSes from LPA_SESSIONS ──────────────
// The booking dropdown is generated from the central registry at load time
// — nothing about a course's sessions is ever hand-authored in a course
// page's HTML. course_session_id (not display text) is the option's
// authoritative identifier; visitor-facing text/value are formatted from
// the record's canonical fields, never the reverse.

// Display-only abbreviation for the visitor-facing dropdown text and the
// n8n-facing option value. Does NOT change what's stored in LPA_SESSIONS
// or sent to GA4 — course_country stays canonical ("United Kingdom")
// everywhere except this one rendering step.
var LPA_COUNTRY_DISPLAY_ABBR = { 'United Kingdom': 'UK', 'United Arab Emirates': 'UAE', 'United States': 'USA' };
function LPA_displayCountry(country) {
  return LPA_COUNTRY_DISPLAY_ABBR[country] || country;
}

// Presentation-only location label for a session: "City, Country", or
// just the city when course_location and course_country are identical
// (e.g. a city-state like Singapore), so the label doesn't repeat itself
// as "Singapore, Singapore". Same rule for every course — no per-course
// exceptions. Canonical course_location/course_country stay untouched.
function LPA_sessionLocationLabel(session) {
  if (session.delivery_format === 'virtual' && session.virtual_timezone) {
    return 'Virtual (' + (session.course_location ? session.course_location + ' ' : '') + session.virtual_timezone + ')';
  }
  if (session.course_location === session.course_country) { return session.course_location; }
  return session.course_location + ', ' + LPA_displayCountry(session.course_country);
}

// Optional session-level commercial variant (e.g. the 2027 Scotland classroom
// sessions): session_fee_gbp (ex VAT) and session_duration_days override the
// page's one authored fee / duration for that session only. Sessions without
// them keep the page defaults. UK VAT at 20% is shown alongside the fee.
function LPA_sessionFeeLabel(session) {
  if (!session || !session.session_fee_gbp) { return ''; }
  var gbp = function(n) { return '£' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
  return gbp(session.session_fee_gbp) + ' + VAT (' + gbp(session.session_fee_gbp * 1.2) + ' incl. VAT)';
}
function LPA_sessionDurationLabel(session) {
  if (!session || !session.session_duration_days) { return ''; }
  return session.session_duration_days + (session.session_duration_days === 1 ? ' day' : ' days');
}

var LPA_MONTH_ABBR = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function LPA_formatSessionDateRange(startISO, endISO) {
  var s = startISO.split('-').map(Number), e = endISO.split('-').map(Number);
  var sY=s[0], sM=s[1], sD=s[2], eY=e[0], eM=e[1], eD=e[2];
  if (sY === eY && sM === eM) {
    return sD + '–' + eD + ' ' + LPA_MONTH_ABBR[sM-1] + ' ' + sY;
  }
  if (sY === eY) {
    return sD + ' ' + LPA_MONTH_ABBR[sM-1] + '–' + eD + ' ' + LPA_MONTH_ABBR[eM-1] + ' ' + eY;
  }
  return sD + ' ' + LPA_MONTH_ABBR[sM-1] + ' ' + sY + '–' + eD + ' ' + LPA_MONTH_ABBR[eM-1] + ' ' + eY;
}

// ── Past-session DISPLAY filter ───────────────────────────────────────────
// One shared rule for every visitor-facing booking surface (#bkSes dropdown,
// the booking-card session blocks, the "Sessions & Fees" table):
//
//     session.course_start_date >= today        (ISO YYYY-MM-DD, string compare)
//
// A session starting today is still current/upcoming. This is display and
// booking filtering ONLY — LPA_SESSIONS / course-data.js are never mutated,
// session records are never deleted, and the archived calendar builder
// (LPA_legacyCalendarRowsForCourse) deliberately does NOT use this filter so
// calendar-2027 keeps the full historical schedule.
//
// "Today" is never hard-coded: it is read from the clock at call time, as a
// calendar date in Europe/London (the business's timezone) so every visitor
// sees the same cut-off regardless of where they browse from. Falls back to
// the browser's local date if Intl time zones are unavailable.
function LPA_todayISO() {
  var now = new Date();
  try {
    var iso = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(now);
    if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) { return iso; }
  } catch (e) { /* fall through to local date */ }
  function p(n) { return (n < 10 ? '0' : '') + n; }
  return now.getFullYear() + '-' + p(now.getMonth() + 1) + '-' + p(now.getDate());
}

// The single rule. todayISO is optional (defaults to LPA_todayISO()); it
// exists so the rule can be exercised against any date in tests.
function LPA_isUpcomingSession(session, todayISO) {
  return !!session && session.course_start_date >= (todayISO || LPA_todayISO());
}

// Scheduled, not-yet-started sessions for one course, chronological.
function LPA_upcomingSessionsForCourse(courseId, todayISO) {
  if (typeof LPA_SESSIONS === 'undefined') { return []; }
  var today = todayISO || LPA_todayISO();
  return LPA_SESSIONS.filter(function(s) {
    return s.course_id === courseId && s.session_status === 'scheduled' && LPA_isUpcomingSession(s, today);
  }).sort(function(a, b) {
    return a.course_start_date < b.course_start_date ? -1 : (a.course_start_date > b.course_start_date ? 1 : 0);
  });
}

// Reads the START date out of a hand-authored card/table date label such as
// "24-26 Aug 2026", "9–11 Sep 2026", "28 Sep – 2 Oct 2026" or
// "28 Dec 2026 – 1 Jan 2027" and returns ISO YYYY-MM-DD, or null when the
// text is not a date (e.g. "In-House", "Available Upon Request"). Callers
// must treat null as "leave visible" so nothing unparseable is ever hidden.
function LPA_parseDisplayedStartISO(text) {
  var t = String(text || '').replace(/\s+/g, ' ').trim();
  var months = { jan:1, feb:2, mar:3, apr:4, may:5, jun:6, jul:7, aug:8, sep:9, oct:10, nov:11, dec:12 };
  var m, d, mo, y;
  function mon(s) { return months[s.slice(0, 3).toLowerCase()] || 0; }
  function iso(yy, mm, dd) {
    if (!mm || !dd) { return null; }
    return yy + '-' + (mm < 10 ? '0' : '') + mm + '-' + (dd < 10 ? '0' : '') + dd;
  }
  // "28 Dec 2026 – 1 Jan 2027" (or a single "5 Oct 2026"): full start date
  m = /^(\d{1,2}) ([A-Za-z]{3,9}) (\d{4})(?: ?[-–—]|$)/.exec(t);
  if (m) { return iso(+m[3], mon(m[2]), +m[1]); }
  // "28 Sep – 2 Oct 2026": start month differs from end month, year is the end year
  m = /^(\d{1,2}) ([A-Za-z]{3,9}) ?[-–—] ?\d{1,2} ([A-Za-z]{3,9}) (\d{4})/.exec(t);
  if (m) {
    mo = mon(m[2]); y = +m[4];
    if (mo > mon(m[3])) { y -= 1; }            // e.g. 28 Dec – 2 Jan 2027 starts in 2026
    return iso(y, mo, +m[1]);
  }
  // "24-26 Aug 2026": same month
  m = /^(\d{1,2}) ?[-–—] ?\d{1,2} ([A-Za-z]{3,9}) (\d{4})/.exec(t);
  if (m) { return iso(+m[3], mon(m[2]), +m[1]); }
  return null;
}

// One booking-card block (same markup the authored cards used) for a session.
function LPA_buildSessionCard(s, labelText) {
  var nb = document.createElement('div');
  nb.className = 'bc-session-block';
  nb.setAttribute('data-lpa-generated', '1');
  var lab = document.createElement('div');
  lab.className = 'bc-session-label';
  lab.textContent = labelText;
  var dt = document.createElement('div');
  dt.className = 'bc-session-date-lg';
  dt.textContent = LPA_formatSessionDateRange(s.course_start_date, s.course_end_date);
  var lc = document.createElement('div');
  lc.className = 'bc-session-loc-row';
  lc.innerHTML = '<svg viewBox="0 0 16 16"><use href="#ico-pin"/></svg> ';
  lc.appendChild(document.createTextNode(LPA_sessionLocationLabel(s)));
  nb.appendChild(lab); nb.appendChild(dt); nb.appendChild(lc);
  return nb;
}

// Hides past sessions in the hand-authored booking-card blocks and the
// "Sessions & Fees" table, in place. Nothing is removed from the DOM — hidden
// elements are marked data-lpa-past="1" — and nothing unparseable is hidden.
// Relabels the first remaining dated block as the "NEXT ... SESSION" card.
//
// The hand-authored cards are a point-in-time snapshot and can lag behind
// LPA_SESSIONS. So when EVERY authored dated block has passed:
//   - if the registry still has upcoming sessions for this course, the card is
//     rebuilt from them (same markup, same number of slots), so it never
//     contradicts the #bkSes dropdown;
//   - only if the registry has none either is the contact-us fallback shown.
// Safe to call repeatedly (generated elements are replaced, not stacked).
// course/todayISO are optional; they default to the current page / clock.
function LPA_applyUpcomingSessionFilter(todayISO, course) {
  var today = todayISO || LPA_todayISO();
  if (course === undefined) { course = LPA_courseForPath(window.location.pathname); }
  var upcoming = course ? LPA_upcomingSessionsForCourse(course.course_id, today) : [];
  var result = { today: today, cards_hidden: 0, cards_kept: 0, cards_generated: 0, rows_hidden: 0, rows_kept: 0, fallback_shown: false, pills_hidden: 0, pills_generated: 0 };

  Array.prototype.forEach.call(document.querySelectorAll('[data-lpa-generated]'), function(el) {
    el.parentNode.removeChild(el);
  });

  // --- booking card blocks ---
  var blocks = Array.prototype.slice.call(document.querySelectorAll('.bc-sessions-wrap .bc-session-block'));
  if (blocks.length) {
    var firstLabel = '';
    var visibleDated = [];
    blocks.forEach(function(b, i) {
      var labelEl = b.querySelector('.bc-session-label');
      var dateEl = b.querySelector('.bc-session-date-lg');
      if (i === 0 && labelEl && /^NEXT /i.test(labelEl.getAttribute('data-lpa-orig-label') || labelEl.textContent.trim())) {
        firstLabel = labelEl.getAttribute('data-lpa-orig-label') || labelEl.textContent.trim();
      }
      var startISO = dateEl ? LPA_parseDisplayedStartISO(dateEl.textContent) : null;
      if (startISO === null) { return; }                       // not a dated block: leave alone
      if (labelEl) {                                           // remember / restore authored label so re-runs are idempotent
        if (!labelEl.hasAttribute('data-lpa-orig-label')) { labelEl.setAttribute('data-lpa-orig-label', labelEl.textContent.trim()); }
        labelEl.textContent = labelEl.getAttribute('data-lpa-orig-label');
      }
      if (startISO < today) {
        b.style.display = 'none';
        b.setAttribute('data-lpa-past', '1');
        result.cards_hidden++;
      } else {
        b.style.display = '';
        b.removeAttribute('data-lpa-past');
        visibleDated.push(b);
        result.cards_kept++;
      }
    });
    if (result.cards_hidden > 0) {
      if (visibleDated.length && firstLabel) {
        var firstLbl = visibleDated[0].querySelector('.bc-session-label');
        if (firstLbl) { firstLbl.textContent = firstLabel; }
      }
      if (!visibleDated.length) {
        var wrap = blocks[0].parentNode;
        if (upcoming.length) {
          upcoming.slice(0, Math.max(1, result.cards_hidden)).forEach(function(s, idx) {
            var nb = document.createElement('div');
            nb.className = 'bc-session-block';
            nb.setAttribute('data-lpa-generated', '1');
            var lab = document.createElement('div');
            lab.className = 'bc-session-label';
            lab.textContent = idx === 0 ? (firstLabel || 'NEXT CLASSROOM SESSION') : 'ALSO AVAILABLE';
            var dt = document.createElement('div');
            dt.className = 'bc-session-date-lg';
            dt.textContent = LPA_formatSessionDateRange(s.course_start_date, s.course_end_date);
            var lc = document.createElement('div');
            lc.className = 'bc-session-loc-row';
            lc.innerHTML = '<svg viewBox="0 0 16 16"><use href="#ico-pin"/></svg> ';
            lc.appendChild(document.createTextNode(LPA_sessionLocationLabel(s)));
            nb.appendChild(lab); nb.appendChild(dt); nb.appendChild(lc);
            wrap.insertBefore(nb, blocks[0]);
            result.cards_generated++;
          });
        } else {
          var fb = document.createElement('div');
          fb.className = 'bc-session-block';
          fb.setAttribute('data-lpa-generated', '1');
          fb.setAttribute('data-lpa-fallback', '1');
          fb.innerHTML = '<div class="bc-session-label">CLASSROOM SESSION</div>' +
            '<div class="bc-session-date-lg" style="font-size:22px;">Contact us for upcoming dates</div>';
          wrap.insertBefore(fb, blocks[0]);
          result.fallback_shown = true;
        }
      }
    }
    // dividers: no rule under the last visible block (CSS :last-of-type can't see display:none)
    var shown = Array.prototype.slice.call(document.querySelectorAll('.bc-sessions-wrap .bc-session-block')).filter(function(b) { return b.style.display !== 'none'; });
    shown.forEach(function(b, i) {
      var last = i === shown.length - 1 && result.cards_hidden > 0;
      b.style.borderBottom = last ? 'none' : '';
      b.style.paddingBottom = last ? '0' : '';
      b.style.marginBottom = last ? '0' : '';
    });
  }

  // --- Sessions & Fees table ---
  // Rows carry per-session fee/VAT wording that the registry doesn't hold, so
  // they are only ever hidden, never regenerated.
  Array.prototype.forEach.call(document.querySelectorAll('table.sessions-table'), function(table) {
    var keptDated = 0, hidden = 0;
    Array.prototype.forEach.call(table.querySelectorAll('tbody tr:not([data-lpa-generated])'), function(tr) {
      var dEl = tr.querySelector('.session-date');
      var startISO = dEl ? LPA_parseDisplayedStartISO(dEl.textContent) : null;
      if (!dEl) {
        // One page keeps the date inside the location cell: "London, UK · 14–18 Sep 2026".
        var lEl = tr.querySelector('.session-loc');
        var lText = lEl ? lEl.textContent : '';
        startISO = lText.indexOf('·') >= 0 ? LPA_parseDisplayedStartISO(lText.split('·').pop()) : null;
      }
      if (startISO === null) { return; }
      if (startISO < today) {
        tr.style.display = 'none';
        tr.setAttribute('data-lpa-past', '1');
        hidden++; result.rows_hidden++;
      } else {
        tr.style.display = '';
        tr.removeAttribute('data-lpa-past');
        keptDated++; result.rows_kept++;
      }
    });
    if (hidden > 0 && keptDated === 0) {
      var tb = table.tBodies[0] || table;
      var cols = table.querySelectorAll('thead th').length || 4;
      var fr = document.createElement('tr');
      fr.setAttribute('data-lpa-generated', '1');
      fr.setAttribute('data-lpa-fallback', '1');
      var td = document.createElement('td');
      td.setAttribute('colspan', String(cols));
      td.textContent = upcoming.length
        ? 'Further sessions are scheduled — please choose a date in the booking form, or contact us.'
        : 'Classroom Session — Contact us for upcoming dates';
      fr.appendChild(td);
      tb.insertBefore(fr, tb.firstChild);
    }
  });

  // --- sessions rendered straight from the registry ---
  // Course pages no longer carry authored dated cards / table rows / pills. They
  // keep a neutral placeholder (data-lpa-sessions-placeholder, or a
  // data-lpa-session-pills container) and these three blocks fill it with the
  // current/future sessions of THIS course. Re-runnable: generated nodes are
  // data-lpa-generated and were removed at the top of this function.
  var phCard = document.querySelector('.bc-sessions-wrap [data-lpa-sessions-placeholder]');
  if (phCard) {
    if (upcoming.length) {
      phCard.style.display = 'none';
      var cardAnchor = phCard;
      upcoming.slice(0, 3).forEach(function(s, idx) {
        var lab = idx === 0 ? (s.delivery_format === 'virtual' ? 'NEXT VIRTUAL SESSION' : 'NEXT CLASSROOM SESSION') : 'ALSO AVAILABLE';
        var nb = LPA_buildSessionCard(s, lab);
        cardAnchor.parentNode.insertBefore(nb, cardAnchor.nextSibling);
        cardAnchor = nb; result.cards_generated++;
      });
    } else {
      phCard.style.display = ''; result.fallback_shown = true;
    }
  }

  var phRow = document.querySelector('table.sessions-table tr[data-lpa-sessions-placeholder]');
  if (phRow) {
    var heads = Array.prototype.map.call(phRow.closest('table').querySelectorAll('thead th'), function(th) { return th.textContent.trim(); });
    var rowFmt = phRow.getAttribute('data-lpa-format') || 'Classroom';
    var rowFee = phRow.getAttribute('data-lpa-fee') || '';
    var rowDur = phRow.getAttribute('data-lpa-duration') || '';
    var msgCell = phRow.querySelector('td');
    // Only sessions of the SAME format as the authored fee are tabulated: the page
    // carries one fee per format and central data holds none, so a session of
    // another format is left to the booking section (or the page's own generic
    // "contact us" row) instead of being shown with a fee that may not apply.
    var rowVirtual = rowFmt.toLowerCase() === 'virtual';
    var tableSessions = upcoming.filter(function(s) { return (s.delivery_format === 'virtual') === rowVirtual; });
    if (tableSessions.length) {
      phRow.style.display = 'none';
      var rowAnchor = phRow;
      tableSessions.slice(0, 4).forEach(function(s) {
        var tr = document.createElement('tr');
        tr.setAttribute('data-lpa-generated', '1');
        var range = LPA_formatSessionDateRange(s.course_start_date, s.course_end_date);
        heads.forEach(function(h) {
          var td = document.createElement('td');
          if (h === 'Dates') {
            td.innerHTML = '<span class="session-date"></span>'; td.firstChild.textContent = range;
          } else if (h === 'Time Zone') {
            td.innerHTML = '<span class="session-loc"></span>';
            td.firstChild.textContent = rowVirtual && s.virtual_timezone ? (s.course_location ? s.course_location + ' (' + s.virtual_timezone + ')' : s.virtual_timezone) : LPA_sessionLocationLabel(s);
          } else if (h === 'Location') {
            td.innerHTML = '<span class="session-loc"></span>';
            td.firstChild.textContent = LPA_sessionLocationLabel(s) + (heads.indexOf('Dates') < 0 ? ' · ' + range : '');
          } else if (h === 'Format') {
            td.innerHTML = '<span class="session-tag" style="color:var(--amber);background:var(--amber-dim);border-color:rgba(200,135,58,.3);"></span>';
            td.firstChild.textContent = rowFmt;
          } else if (h === 'Duration') {
            td.textContent = LPA_sessionDurationLabel(s) || rowDur;
          } else if (/^Fee/.test(h)) {
            td.textContent = LPA_sessionFeeLabel(s) || rowFee;
          }
          tr.appendChild(td);
        });
        rowAnchor.parentNode.insertBefore(tr, rowAnchor.nextSibling);
        rowAnchor = tr;
      });
    } else if (msgCell) {
      phRow.style.display = '';
      if (!upcoming.length) { msgCell.textContent = 'Classroom Session — Contact us for upcoming dates'; }
    }
  }

  var pillBox = document.querySelector('.course-pills[data-lpa-session-pills]');
  if (pillBox && upcoming.length) {
    var pillTag = pillBox.tagName === 'UL' ? 'li' : 'span';
    upcoming.slice(0, 3).reverse().forEach(function(s) {
      var np = document.createElement(pillTag);
      np.className = 'pill pill-highlight';
      np.setAttribute('role', 'listitem');
      np.setAttribute('data-lpa-generated', '1');
      np.innerHTML = '<svg aria-hidden="true"><use href="#ico-cal"/></svg> ';
      np.appendChild(document.createTextNode(LPA_formatSessionDateRange(s.course_start_date, s.course_end_date) +
        ' · ' + (s.delivery_format === 'virtual' ? 'Virtual' : s.course_location)));
      pillBox.insertBefore(np, pillBox.firstChild);
      result.pills_generated++;
    });
  }

  // --- hero "at a glance" date pills (any authored dated pill that remains) ---
  // Same rule as the cards: past dated pills are hidden (never deleted); if every
  // authored dated pill has passed but the registry still has upcoming sessions,
  // pills are rebuilt from it. Non-date pills ("3 Days", "5-Star Hotel") are untouched.
  // Pills usually omit the year ("10–12 Aug · Aberdeen"), so the start date is
  // recovered by matching the label against THIS course's registry sessions.
  // A label that matches nothing is left visible, never hidden on a guess.
  function pillStartISO(p) {
    var iso = LPA_parseDisplayedStartISO(p.textContent);
    if (iso !== null) { return iso; }
    if (!course || typeof LPA_SESSIONS === 'undefined') { return null; }
    var label = p.textContent.split('·')[0].replace(/\s+/g, ' ').trim().replace(/ ?[-–—] ?/g, '–').toLowerCase();
    if (!/^\d{1,2}/.test(label)) { return null; }
    for (var i = 0; i < LPA_SESSIONS.length; i++) {
      var s = LPA_SESSIONS[i];
      if (s.course_id !== course.course_id || s.session_status !== 'scheduled') { continue; }
      var short = LPA_formatSessionDateRange(s.course_start_date, s.course_end_date).replace(/ \d{4}/g, '').toLowerCase();
      if (short === label) { return s.course_start_date; }
    }
    return null;
  }
  var datedPills = Array.prototype.slice.call(document.querySelectorAll('.course-pills .pill-highlight')).filter(function(p) {
    return pillStartISO(p) !== null;
  });
  datedPills.forEach(function(p) {
    if (pillStartISO(p) < today) {
      p.style.display = 'none'; p.setAttribute('data-lpa-past', '1'); result.pills_hidden++;
    } else {
      p.style.display = ''; p.removeAttribute('data-lpa-past');
    }
  });
  if (datedPills.length && result.pills_hidden === datedPills.length && upcoming.length) {
    upcoming.slice(0, 3).forEach(function(s) {
      var np = datedPills[0].cloneNode(true);
      np.removeAttribute('data-lpa-past'); np.style.display = ''; np.setAttribute('data-lpa-generated', '1');
      Array.prototype.slice.call(np.childNodes).forEach(function(n) { if (n.nodeType === 3) { np.removeChild(n); } });
      np.appendChild(document.createTextNode(' ' + LPA_formatSessionDateRange(s.course_start_date, s.course_end_date) +
        ' · ' + (s.delivery_format === 'virtual' ? 'Virtual' : s.course_location)));
      datedPills[0].parentNode.insertBefore(np, datedPills[0]);
      result.pills_generated++;
    });
  }
  return result;
}


// ── Upcoming-only dates for SEO text and outgoing payloads ────────────────
// Same single rule (LPA_isUpcomingSession: course_start_date >= today) applied
// to the non-booking-UI places that still carried hand-authored, point-in-time
// dates: the Course JSON-LD instances, the "when/where are the sessions" FAQ
// (visible + FAQPage JSON-LD), and the sessions_html blob sent with booking and
// brochure submissions. All of it is regenerated from LPA_SESSIONS at call time,
// so a calendar change never needs per-page metadata edits. LPA_SESSIONS itself
// and the archived calendars are never touched.
var LPA_MONTH_LONG = ['January','February','March','April','May','June','July','August','September','October','November','December'];
var LPA_COUNTRY_ISO = {
  'Argentina':'AR','Brazil':'BR','Canada':'CA','Chile':'CL','Egypt':'EG','India':'IN','Indonesia':'ID','Japan':'JP',
  'Kenya':'KE','Malaysia':'MY','Namibia':'NA','Netherlands':'NL','Nigeria':'NG','Norway':'NO','Philippines':'PH',
  'Qatar':'QA','Saudi Arabia':'SA','Singapore':'SG','South Africa':'ZA','South Korea':'KR','Spain':'ES','Thailand':'TH',
  'Turkey':'TR','United Arab Emirates':'AE','United Kingdom':'GB','United States':'US'
};

// "15–17 March 2027", "30 November–4 December 2026", "28 December 2026–1 January 2027".
function LPA_formatSessionDateRangeLong(startISO, endISO) {
  var s = startISO.split('-').map(Number), e = endISO.split('-').map(Number);
  if (s[0] === e[0] && s[1] === e[1]) { return s[2] + '–' + e[2] + ' ' + LPA_MONTH_LONG[s[1]-1] + ' ' + s[0]; }
  if (s[0] === e[0]) { return s[2] + ' ' + LPA_MONTH_LONG[s[1]-1] + '–' + e[2] + ' ' + LPA_MONTH_LONG[e[1]-1] + ' ' + s[0]; }
  return s[2] + ' ' + LPA_MONTH_LONG[s[1]-1] + ' ' + s[0] + '–' + e[2] + ' ' + LPA_MONTH_LONG[e[1]-1] + ' ' + e[0];
}

// Any hand-written date: "3–7 August", "Aug 2026", "2026".
var LPA_DATE_TOKEN_RE = /\b\d{1,2}(?:\s?[–-]\s?\d{1,2})?\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+20\d\d\b|\b20\d\d\b/;
var LPA_HOURS_RE = /\d{1,2}(?::\d{2})?\s?[AP]M\s?[–-]\s?\d{1,2}(?::\d{2})?\s?[AP]M/;

// Durable wording used in the STATIC HTML for the "when/where" FAQ, so the raw
// page never carries a date that can expire. The runtime then fills in the real
// upcoming sessions (see LPA_rewriteDatesFaq).
var LPA_DATES_FAQ_Q = 'When and where is the course delivered?';
var LPA_DATES_FAQ_STATIC_LEAD = 'Upcoming dates and locations are shown in the booking section of this page, or contact us for upcoming dates.';
var LPA_DATES_FAQ_NONE_LEAD = 'Please contact us for upcoming dates.';

// Splits on sentence-ending punctuation followed by whitespace, so an address like
// "info@londonpetroacademy.co.uk" is never cut in the middle.
function LPA_splitSentences(text) {
  var out = [], last = 0, re = /[.!?]+(?=\s|$)/g, m;
  while ((m = re.exec(text))) { out.push(text.slice(last, m.index + m[0].length).trim()); last = m.index + m[0].length; }
  if (text.slice(last).trim()) { out.push(text.slice(last).trim()); }
  return out.filter(Boolean);
}

// Is this FAQ the "when / where are the sessions" entry? Either it already uses
// the durable question, or (legacy authored wording) it asks when/where and its
// answer lists dates.
function LPA_isDatesFaq(q, a) {
  if (q === LPA_DATES_FAQ_Q) { return true; }
  return /\b(when|where|dates?|scheduled)\b/i.test(q) && /\b(sessions?|dates?)\b/i.test(q) &&
    !/\b(fee|price|cost|vat|discount|trainer|delivers?)\b/i.test(q) && LPA_DATE_TOKEN_RE.test(a);
}

// Rewrites one dates-FAQ pair. Returns {q, a} or null if the pair is not a dates
// FAQ. Sentences of the authored answer that carry NO date (e.g. "All sessions are
// held at five-star hotel venues.", "Virtual sessions run 9 AM–1 PM.") are kept;
// dated sentences and the previous generated lead are replaced by ONE lead:
//   upcoming.length > 0   -> "Upcoming sessions: <current/future sessions>."
//   upcoming empty        -> "Please contact us for upcoming dates."
//   upcoming === null     -> the durable static lead (used when writing HTML)
// The question is always the durable LPA_DATES_FAQ_Q.
function LPA_rewriteDatesFaq(q, a, upcoming) {
  if (!LPA_isDatesFaq(q, a)) { return null; }
  var kept = LPA_splitSentences(a).filter(function(x) {
    return x && !LPA_DATE_TOKEN_RE.test(x) && !/^\d+\s+(?:sessions?|locations?)\b/i.test(x) &&
      x !== LPA_DATES_FAQ_STATIC_LEAD && x !== LPA_DATES_FAQ_NONE_LEAD;
  });
  var lead;
  if (upcoming === null) {
    lead = LPA_DATES_FAQ_STATIC_LEAD;
  } else if (upcoming.length) {
    lead = 'Upcoming sessions: ' + upcoming.map(function(s) {
      var range = LPA_formatSessionDateRangeLong(s.course_start_date, s.course_end_date);
      return (s.delivery_format === 'virtual' && s.virtual_timezone)
        ? range + ', ' + LPA_sessionLocationLabel(s)
        : range + ' in ' + LPA_sessionLocationLabel(s);
    }).join('; ') + '.';
  } else {
    lead = LPA_DATES_FAQ_NONE_LEAD;
  }
  return { q: LPA_DATES_FAQ_Q, a: [lead].concat(kept).join(' ') };
}

// A parenthetical that is only a date, e.g. "The London session (26–28 October) is …"
// in a fee answer, is dropped: it would otherwise outlive the session.
function LPA_stripParenDates(a) {
  return a.replace(/\s*\(\s*\d{1,2}(?:\s?[–-]\s?\d{1,2})?\s+[A-Z][a-z]+(?:\s+20\d\d)?\s*\)/g, '');
}

// Restrained Course.hasCourseInstance rule (never enumerates the whole schedule):
//   - authored undated instances: kept as written;
//   - authored dated instances: dropped when past, or when central data no longer
//     has an upcoming session starting that day; otherwise kept as written;
//   - if the page HAD dated instances and none survive (all stale), regenerate
//     only the next LPA_LD_MAX_REGENERATED upcoming session(s) from the registry.
// Empty result => hasCourseInstance removed (it is optional in schema.org).
var LPA_LD_MAX_REGENERATED = 2;
function LPA_rebuildCourseInstances(existing, upcoming, today) {
  var upcomingStarts = {};
  upcoming.forEach(function(s) { upcomingStarts[s.course_start_date] = true; });
  var kept = [], dropped = 0, hadDated = false, keptDated = 0;
  (existing || []).forEach(function(inst) {
    if (inst && inst.startDate) {
      hadDated = true;
      if (inst.startDate < today || !upcomingStarts[inst.startDate]) { dropped++; return; }
      keptDated++;
    }
    kept.push(inst);
  });
  var added = 0;
  if (hadDated && keptDated === 0) {
    upcoming.slice(0, LPA_LD_MAX_REGENERATED).forEach(function(s) {
      var inst = { '@type': 'CourseInstance', 'courseMode': s.delivery_format === 'virtual' ? 'online' : 'onsite',
        'startDate': s.course_start_date, 'endDate': s.course_end_date };
      if (s.delivery_format !== 'virtual') {
        var addr = { '@type': 'PostalAddress', 'addressLocality': s.course_location };
        if (LPA_COUNTRY_ISO[s.course_country]) { addr.addressCountry = LPA_COUNTRY_ISO[s.course_country]; }
        inst.location = { '@type': 'Place', 'name': 'Five-Star Hotel Venue', 'address': addr };
      }
      kept.push(inst); added++;
    });
  }
  return { instances: kept, dropped: dropped, added: added };
}

// Applies the above to the live page. Idempotent; display/SEO text only.
function LPA_applyUpcomingMetadata(todayISO, course) {
  var today = todayISO || LPA_todayISO();
  if (course === undefined) { course = LPA_courseForPath(window.location.pathname); }
  var result = { today: today, faq_rewritten: 0, faq_paren_stripped: 0, ld_faq_rewritten: 0, ld_instances_dropped: 0, ld_instances_added: 0 };
  if (!course) { return result; }                      // unknown page: leave authored text alone
  var upcoming = LPA_upcomingSessionsForCourse(course.course_id, today);

  // Visible FAQ
  Array.prototype.forEach.call(document.querySelectorAll('details.faq-item'), function(item) {
    var qEl = item.querySelector('.faq-q'), aEl = item.querySelector('.faq-a');
    if (!qEl || !aEl) { return; }
    var qNode = null;
    Array.prototype.forEach.call(qEl.childNodes, function(n) { if (!qNode && n.nodeType === 3 && n.data.trim()) { qNode = n; } });
    if (!qNode) { return; }
    var r = LPA_rewriteDatesFaq(qNode.data.trim(), aEl.textContent.trim(), upcoming);
    if (r) {
      qNode.data = r.q + ' '; aEl.textContent = r.a; result.faq_rewritten++;
    } else {
      var stripped = LPA_stripParenDates(aEl.textContent);
      if (stripped !== aEl.textContent) { aEl.textContent = stripped; result.faq_paren_stripped++; }
    }
  });

  // Structured data
  Array.prototype.forEach.call(document.querySelectorAll('script[type="application/ld+json"]'), function(el) {
    var data;
    try { data = JSON.parse(el.textContent); } catch (e) { return; }   // never touch what we cannot parse
    var changed = false;
    if (data && data['@type'] === 'Course') {
      var rb = LPA_rebuildCourseInstances(data.hasCourseInstance, upcoming, today);
      if (rb.dropped || rb.added) {
        if (rb.instances.length) { data.hasCourseInstance = rb.instances; } else { delete data.hasCourseInstance; }
        result.ld_instances_dropped += rb.dropped; result.ld_instances_added += rb.added; changed = true;
      }
    } else if (data && data['@type'] === 'FAQPage' && Array.isArray(data.mainEntity)) {
      data.mainEntity.forEach(function(qa) {
        if (!qa || !qa.acceptedAnswer || typeof qa.acceptedAnswer.text !== 'string') { return; }
        var r = LPA_rewriteDatesFaq(String(qa.name || ''), qa.acceptedAnswer.text, upcoming);
        if (r) {
          if (qa.name !== r.q || qa.acceptedAnswer.text !== r.a) { qa.name = r.q; qa.acceptedAnswer.text = r.a; changed = true; }
          result.ld_faq_rewritten++;
        }
        else {
          var s2 = LPA_stripParenDates(qa.acceptedAnswer.text);
          if (s2 !== qa.acceptedAnswer.text) { qa.acceptedAnswer.text = s2; changed = true; }
        }
      });
    }
    if (changed) { el.textContent = JSON.stringify(data); }
  });
  return result;
}

// sessions_html for booking and brochure submissions: upcoming sessions only,
// built from the registry (never from page-authored text), in the markup the
// team/customer emails already use. Falls back to a clean contact line when the
// course has nothing upcoming. todayISO is optional (tests).
function LPA_buildSessionsHtml(course, todayISO) {
  var tdL = 'padding:10px 0;color:#888;font-size:13px;width:180px;', tdR = 'padding:10px 0;color:#111;font-weight:600;';
  var rows = '';
  var upcoming = course ? LPA_upcomingSessionsForCourse(course.course_id, todayISO) : [];
  upcoming.forEach(function(s) {
    rows += '<tr style="border-bottom:1px solid #f0ede8;"><td style="' + tdL + '">' +
      LPA_escapeHtml(LPA_formatSessionDateRange(s.course_start_date, s.course_end_date)) + '</td><td style="' + tdR + '">' +
      LPA_escapeHtml(LPA_sessionLocationLabel(s)) + '</td></tr>';
  });
  if (course && course.offers_on_request) {
    rows += '<tr style="border-bottom:1px solid #f0ede8;"><td style="' + tdL + '">Classroom</td><td style="' + tdR + '">Contact us for dates</td></tr>';
  }
  if (!rows) {
    rows = '<tr><td colspan="2" style="padding:10px 0;color:#111;font-weight:600;">Contact us for upcoming dates.</td></tr>';
  }
  var noteEl = (typeof document !== 'undefined') ? document.querySelector('.bc-price-note') : null;
  var note = noteEl ? noteEl.textContent.trim() : '';
  if (note) { rows += '<tr><td colspan="2" style="padding:14px 0 0;font-size:13px;color:#666;">' + LPA_escapeHtml(note) + '</td></tr>'; }
  return rows;
}

// Renders #bkSes entirely from LPA_SESSIONS, filtered to this course, to
// session_status === 'scheduled' and to sessions that have not yet started
// (course_start_date >= today — see LPA_isUpcomingSession; past sessions stay
// in LPA_SESSIONS but are never offered for booking), sorted chronologically
// by course_start_date. course_session_id is the option's authoritative
// identifier (data-session-id) — nothing is recovered by parsing the
// generated text. Leaves only the placeholder option and disables the
// select — with a distinct message — for both failure states (central data
// unavailable) and the legitimate zero-sessions state, so the existing
// required-field validation in submitBk() blocks submission naturally,
// without needing to fire form_error for a normal business state.
function LPA_renderSessionOptions(course, todayISO) {
  var sel = document.getElementById('bkSes');
  if (!sel) { return; }
  while (sel.options.length > 1) { sel.remove(1); }
  var placeholder = sel.options[0];
  if (!course || typeof LPA_SESSIONS === 'undefined') {
    if (placeholder) { placeholder.textContent = 'Session data unavailable — please contact us to book'; }
    sel.disabled = true;
    return;
  }
  var sessions = LPA_upcomingSessionsForCourse(course.course_id, todayISO);
  if (!sessions.length && !course.offers_on_request && !course.offers_in_house) {
    var hadAnyScheduled = LPA_SESSIONS.some(function(s) {
      return s.course_id === course.course_id && s.session_status === 'scheduled';
    });
    if (placeholder) {
      placeholder.textContent = hadAnyScheduled
        ? 'Classroom Session — Contact us for upcoming dates'
        : 'No sessions currently scheduled — please contact us';
    }
    sel.disabled = true;
    return;
  }
  if (placeholder) { placeholder.textContent = '— Choose a date and location —'; }
  sel.disabled = false;
  sessions.forEach(function(s) {
    var dateLabel = LPA_formatSessionDateRange(s.course_start_date, s.course_end_date);
    var locLabel = LPA_sessionLocationLabel(s);
    var opt = document.createElement('option');
    opt.value = dateLabel + ' | ' + locLabel;
    opt.setAttribute('data-session-id', s.course_session_id);
    opt.textContent = dateLabel + ' — ' + locLabel;
    sel.appendChild(opt);
  });
  if (course.offers_on_request) {
    var onReqOpt = document.createElement('option');
    onReqOpt.value = 'Classroom | Contact us for dates';
    onReqOpt.textContent = course.on_request_label || 'Classroom Session — Contact us for dates';
    sel.appendChild(onReqOpt);
  }
  if (course.offers_in_house) {
    var inHouseOpt = document.createElement('option');
    inHouseOpt.value = 'In-House | My location';
    inHouseOpt.textContent = course.in_house_label || 'In-House — My location';
    sel.appendChild(inHouseOpt);
  }
}

// ── Course enquiry modal (shared component) ──────────────────────────────
// Injected once per page load via LPA_renderEnquiryModal(course), called
// from the same DOMContentLoaded block that resolves LPA_CURRENT_COURSE.
// Markup, styling, and submit logic all live here so no course page
// duplicates modal HTML — mirrors how LPA_renderSessionOptions centralizes
// the booking dropdown while pages carry only a thin stub. Entirely
// separate from booking/brochure/contact-page flows: reuses the existing
// lpa-enquiry webhook (same one contact.html's general enquiry form uses)
// but tags itself enquiry_type:'course' so the two never conflate.
var LPA_ENQUIRY_MODAL_INJECTED = false;
var LPA_ENQ_TURNSTILE_ID = null;
var LPA_ENQ_RENDERED_AT = null;

// Explicit render ONLY. The slot div below deliberately does NOT carry the
// `cf-turnstile` class: api.js implicitly renders every `.cf-turnstile`
// element it finds (including ones injected before it finishes loading),
// reads `data-sitekey` from it, and — with no attribute — throws
// 'Invalid or missing type for parameter "sitekey", expected "string",
// got "object"' (null). Without the class the only render is the explicit
// one below, which passes a real string sitekey. Retries until
// window.turnstile is available.
function LPA_renderEnquiryTurnstile() {
  var el = document.getElementById('enqTurnstile');
  if (!el || el.getAttribute('data-rendered') === '1') { return; }
  if (window.turnstile && window.turnstile.render) {
    LPA_ENQ_TURNSTILE_ID = window.turnstile.render(el, {
      sitekey: LPA.turnstile_site_key,
      theme: 'light',
      action: 'enquiry'
    });
    el.setAttribute('data-rendered', '1');
  } else {
    setTimeout(LPA_renderEnquiryTurnstile, 150);
  }
}

// Same DOM-based escaping technique already used by esc() in
// dashboard.html/downloads-dashboard.html — setting textContent then
// reading innerHTML lets the browser's own serializer handle escaping,
// rather than a hand-rolled regex replace. Local to this block since
// those dashboard files aren't loaded by course pages.
function LPA_escapeHtml(s) {
  var d = document.createElement('div');
  d.textContent = String(s == null ? '' : s);
  return d.innerHTML;
}

function LPA_renderEnquiryModal(course) {
  if (LPA_ENQUIRY_MODAL_INJECTED) { return; }
  LPA_ENQUIRY_MODAL_INJECTED = true;

  var style = document.createElement('style');
  style.textContent =
    '#enqOverlay{position:fixed;top:0;left:0;right:0;bottom:0;z-index:99999;background:rgba(10,11,13,0.92);backdrop-filter:blur(6px);display:none;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;}' +
    '#enqOverlay.open{display:flex;}' +
    '#enqModal{background:#fff;width:100%;max-width:480px;border-top:4px solid #c8873a;box-shadow:0 40px 100px rgba(0,0,0,.6);animation:enqIn .3s cubic-bezier(.34,1.4,.64,1) forwards;max-height:94vh;overflow-y:auto;}' +
    '@keyframes enqIn{from{transform:scale(.94) translateY(12px);opacity:0;}to{transform:scale(1) translateY(0);opacity:1;}}' +
    '.btn-enquiry-glow{position:relative;border:1.5px solid transparent;background:linear-gradient(#0c0d0f,#0c0d0f) padding-box,conic-gradient(from var(--enq-border-angle,0deg),transparent,#c8873a,#e09a4a,#c8873a,transparent) border-box;color:#fff;animation:enqBorderSpin 3s linear infinite;}' +
    '.btn-enquiry-glow:hover{border-color:transparent;color:#e09a4a;}' +
    '@property --enq-border-angle{syntax:"<angle>";inherits:false;initial-value:0deg;}' +
    '@keyframes enqBorderSpin{to{--enq-border-angle:360deg;}}' +
    '@media (prefers-reduced-motion: reduce){.btn-enquiry-glow{animation:none;}}';
  document.head.appendChild(style);

  var courseName = LPA_escapeHtml(course ? course.course_name : document.title);

  var htmlParts = [];
  htmlParts.push('<div id="enqOverlay" onclick="if(event.target===this)closeEnqModal()">');
  htmlParts.push('<div id="enqModal">');
  htmlParts.push('<div class="brh"><div class="brh-left">');
  htmlParts.push('<img src="logo-dark.png" alt="London Petro Academy" width="1202" height="316">');
  htmlParts.push('<div class="brh-t">Send an <em>Enquiry</em></div>');
  htmlParts.push('<div class="brh-s">' + courseName + '</div>');
  htmlParts.push('</div><button class="br-x" onclick="closeEnqModal()">&#x2715;</button></div>');
  htmlParts.push('<div class="brb"><div id="enqFormArea">');
  htmlParts.push('<div class="br-field"><label class="brfl">Full Name <span class="r">*</span></label><input class="brfi" id="enqName" type="text" placeholder="Jane Smith" autocomplete="name"></div>');
  htmlParts.push('<div class="br-field"><label class="brfl">Work Email <span class="r">*</span></label><input class="brfi" id="enqEmail" type="email" placeholder="jane@company.com" autocomplete="email"></div>');
  htmlParts.push('<div class="br-field"><label class="brfl">Phone Number</label><input class="brfi" id="enqPhone" type="tel" placeholder="+44 7700 000000" autocomplete="tel"></div>');
  htmlParts.push('<div class="br-field"><label class="brfl">Company</label><input class="brfi" id="enqCompany" type="text" placeholder="Company name" autocomplete="organization"></div>');
  htmlParts.push('<div class="br-field"><label class="brfl">Job Title</label><input class="brfi" id="enqJobTitle" type="text" placeholder="Job title" autocomplete="organization-title"></div>');
  htmlParts.push('<div class="br-field"><label class="brfl">Enquiry Type</label><select class="brfi" id="enqLeadIntent">');
  htmlParts.push('<option value="individual_training">Individual Training</option>');
  htmlParts.push('<option value="team_training">Team Training</option>');
  htmlParts.push('<option value="corporate_training">Corporate Training</option>');
  htmlParts.push('</select></div>');
  htmlParts.push('<div class="br-field"><label class="brfl">Preferred Delivery Option</label><select class="brfi" id="enqDelivery">');
  htmlParts.push('<option value="">No preference</option>');
  htmlParts.push('<option value="Classroom">Classroom</option>');
  htmlParts.push('<option value="Virtual">Virtual</option>');
  htmlParts.push('<option value="In-house">In-house</option>');
  htmlParts.push('</select></div>');
  htmlParts.push('<div class="br-field"><label class="brfl">Message</label><textarea class="brfi" id="enqMessage" rows="3" placeholder="Tell us what you need..."></textarea></div>');
  htmlParts.push('<div aria-hidden="true" style="position:absolute;left:-9999px;top:auto;width:1px;height:1px;overflow:hidden;"><label for="enqFax">Fax</label><input type="text" id="enqFax" name="fax" tabindex="-1" autocomplete="off"></div>');
  htmlParts.push('<div id="enqTurnstile" style="margin:12px 0;"></div>');
  htmlParts.push('<button class="btn-book" id="enqSB" onclick="submitEnquiry()" type="button">Send Enquiry &rarr;</button>');
  htmlParts.push('</div><div id="enqOK" style="display:none;text-align:center;padding:20px 0;"><p>Thank you &mdash; your enquiry has been received. Our team will contact you shortly.</p></div></div>');
  htmlParts.push('</div>');
  htmlParts.push('</div>');

  document.body.insertAdjacentHTML('beforeend', htmlParts.join(''));
  LPA_ENQ_RENDERED_AT = new Date().toISOString();
  LPA_renderEnquiryTurnstile();
}

function openEnqModal(){
  document.getElementById('enqOverlay').classList.add('open');
  document.body.style.overflow = 'hidden';
  LPA_trackCTA('enquiry', LPA_CURRENT_COURSE ? {course_id: LPA_CURRENT_COURSE.course_id, course_name: LPA_CURRENT_COURSE.course_name, course_category: LPA_CURRENT_COURSE.course_category} : {});
}

function closeEnqModal(){
  document.getElementById('enqOverlay').classList.remove('open');
  document.body.style.overflow = '';
}

async function submitEnquiry(){
  var name = document.getElementById('enqName');
  var email = document.getElementById('enqEmail');
  var ok = true;
  [name, email].forEach(function(el){
    el.classList.remove('er');
    if (!el.value.trim()) { el.classList.add('er'); ok = false; }
  });
  if (!ok) { return; }

  var token = (window.turnstile && LPA_ENQ_TURNSTILE_ID != null)
    ? window.turnstile.getResponse(LPA_ENQ_TURNSTILE_ID) : '';
  if (!token) {
    alert('Please complete the verification check and try again.');
    return;
  }

  var btn = document.getElementById('enqSB');
  btn.textContent = 'Sending...';
  btn.disabled = true;

  var course = LPA_CURRENT_COURSE;
  var deliveryOption = document.getElementById('enqDelivery').value;
  var leadIntent = document.getElementById('enqLeadIntent').value;
  var fax = document.getElementById('enqFax');

  var payload = {
    source: 'course_page_enquiry',
    full_name: name.value.trim(),
    email: email.value.trim(),
    phone: document.getElementById('enqPhone').value.trim(),
    company: document.getElementById('enqCompany').value.trim(),
    job_title: document.getElementById('enqJobTitle').value.trim(),
    message: document.getElementById('enqMessage').value.trim(),
    course_id: course ? course.course_id : '',
    course_name: course ? course.course_name : document.title,
    course_category: course ? course.course_category : '',
    preferred_delivery_option: deliveryOption,
    lead_intent: leadIntent,
    page_url: LPA_sourcePageUrl(),
    submitted_at: new Date().toISOString(),
    turnstile_token: token,
    fax: fax ? fax.value : '',
    form_rendered_at: LPA_ENQ_RENDERED_AT
  };

  try {
    var res = await fetch(LPA.enquiry_webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    var data = {};
    try { data = await res.json(); } catch (e2) { /* non-JSON error body */ }
    if (!res.ok || !data || data.ok !== true) { throw new Error('rejected'); }

    document.getElementById('enqFormArea').style.display = 'none';
    document.getElementById('enqOK').style.display = 'block';
    var gaParams = {
      enquiry_type: 'course',
      form_location: 'course_page',
      lead_type: 'public',
      preferred_delivery_option: deliveryOption,
      lead_intent: leadIntent
    };
    if (course) {
      gaParams.course_id = course.course_id;
      gaParams.course_name = course.course_name;
      gaParams.course_category = course.course_category;
    }
    LPA_track('enquiry_submitted', gaParams);
  } catch (e) {
    btn.textContent = 'Send Enquiry →';
    btn.disabled = false;
    if (window.turnstile && LPA_ENQ_TURNSTILE_ID != null) { window.turnstile.reset(LPA_ENQ_TURNSTILE_ID); }
    alert('Something went wrong. Please email info@londonpetroacademy.co.uk');
    LPA_track('form_error', {form_location: 'course_page'});
  }
}

// ── Phase 3D-3E: one-calendar pilot — legacy row generation ──────────────
// Additive only. Existing shared functions above (LPA_courseForPath,
// LPA_sessionById, LPA_sessionSnapshot, LPA_fireCoursePageView,
// LPA_renderSessionOptions, and the display/formatting helpers) are
// unmodified. Nothing here is called by any course page.

// Looks up a course record by its immutable course_id — used where the
// current page isn't the course's own page (e.g. a portfolio calendar), so
// page_path can't be used as the lookup key. Pure lookup, no derivation.
function LPA_courseById(courseId) {
  if (typeof LPA_COURSES === 'undefined') { return null; }
  for (var i = 0; i < LPA_COURSES.length; i++) {
    if (LPA_COURSES[i].course_id === courseId) { return LPA_COURSES[i]; }
  }
  return null;
}

// Presentation-only short label for a course_category, used solely to
// reproduce the legacy calendar card's "Upstream · X" tag text. This is
// NOT a taxonomy and is never sent to GA4 or used as an identifier —
// course_category itself stays exactly as authored in LPA_COURSES.
// Deliberately partial: only covers categories exercised by courses
// migrated so far; extend as further courses join the calendar pilot.
var LPA_CALENDAR_CATEGORY_LABELS = {
  'legal_fiscal_contracts': 'Legal & Fiscal',
  'accounting_finance': 'Finance',
  'drilling_well_ops': 'Drilling',
  'refining_downstream': 'Refining'
};
function LPA_calendarCategoryLabel(courseCategory) {
  return LPA_CALENDAR_CATEGORY_LABELS[courseCategory] || courseCategory;
}

// Maps a session's canonical delivery_format to the legacy calendar's two
// display formats. Returns null for anything else — callers must exclude
// the session rather than guess, so an unrecognised format (e.g. in_house,
// tbc_on_request) never gets silently mislabelled as classroom.
function LPA_legacyCalendarFmt(deliveryFormat) {
  if (deliveryFormat === 'in_person') { return 'classroom'; }
  if (deliveryFormat === 'virtual') { return 'virtual'; }
  return null;
}

// Builds legacy-shaped calendar row objects ({month,cat,fmt,title,dates,
// loc,url,tag}) for one course's scheduled sessions falling in the given
// calendar year, sourced entirely from LPA_COURSES/LPA_SESSIONS. year is
// required — each portfolio calendar page covers exactly one year, and
// LPA_SESSIONS is not itself year-partitioned, so the caller must say
// which year it's rendering.
function LPA_legacyCalendarRowsForCourse(courseId, year) {
  var course = LPA_courseById(courseId);
  if (!course || typeof LPA_SESSIONS === 'undefined') { return []; }
  var monthAbbr = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
  var rows = [];
  LPA_SESSIONS.filter(function(s) {
    return s.course_id === courseId &&
           s.session_status === 'scheduled' &&
           s.course_start_date.slice(0, 4) === String(year);
  }).forEach(function(s) {
    var fmt = LPA_legacyCalendarFmt(s.delivery_format);
    if (!fmt) { return; }
    var monthIndex = parseInt(s.course_start_date.split('-')[1], 10) - 1;
    rows.push({
      start: s.course_start_date, // ISO, used only to sort cards; never displayed
      month: monthAbbr[monthIndex],
      cat: course.calendar_category,
      fmt: fmt,
      title: course.course_name,
      dates: LPA_formatSessionDateRange(s.course_start_date, s.course_end_date),
      loc: LPA_sessionLocationLabel(s),
      url: course.page_path.replace(/^\//, ''),
      tag: course.calendar_tag_override || (course.calendar_category.charAt(0).toUpperCase() + course.calendar_category.slice(1) + ' · ' + (course.calendar_label || LPA_calendarCategoryLabel(course.course_category)))
    });
  });
  return rows;
}

// ── Run the display / SEO-text passes ─────────────────────────────────────
// Deliberately the LAST statement in this file: a deferred script runs while
// document.readyState is already 'interactive', so run() fires immediately and
// every var-assigned constant above (LPA_DATES_FAQ_Q, LPA_DATE_TOKEN_RE, …) must
// already be initialised by then.
(function() {
  function run() {
    try { LPA_applyUpcomingSessionFilter(); } catch (e) { /* display-only; never break the page */ }
    try { LPA_applyUpcomingMetadata(); } catch (e) { /* SEO text only; never break the page */ }
  }
  if (typeof document === 'undefined') { return; }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', run); } else { run(); }
})();
