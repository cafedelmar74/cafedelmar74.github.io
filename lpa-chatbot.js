/*
 * LPA course assistant — floating chat widget.
 *
 * Self-contained (injects its own CSS and markup). Talks to the n8n workflow
 * "LPA Chatbot — Chat and Callback v1" over POST JSON:
 *   action:'start'    -> Cloudflare Turnstile token in, session id out
 *   action:'chat'     -> conversation in, reply + course cards out
 *   action:'callback' -> callback request (name, phone, consent) -> Telegram alert
 *
 * The widget never sees fees (the knowledge file contains none) and never asks the
 * AI for a phone number: the number is collected by the form below.
 */
(function () {
  'use strict';
  if (window.__lpaChatLoaded) return;
  window.__lpaChatLoaded = true;

  var ENDPOINT = 'https://n8n.srv765009.hstgr.cloud/webhook/lpa-chat-v1';
  var SITE_KEY = '0x4AAAAAAEsAvcbgyopndx7W';
  var STORE = 'lpa_chat_v1';
  var DEV = (/[#&]lpadev=([a-f0-9]{16,})/.exec(location.hash) || [])[1] || '';
  var TZ = '';
  try { TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* ignore */ }

  var CATEGORIES = ['Upstream oil & gas', 'Downstream & trading', 'LNG & gas', 'Renewables & energy transition', 'Finance, legal & contracts', 'Not sure yet'];
  var GREETING = 'Hello, I\u2019m the London Petro Academy course assistant (an AI). I can help you find the right course, and answer questions about content, dates and locations. Which type of course are you interested in?';

  var COURSE_CHIPS = ['What will I learn?', 'Who is it for?', 'Dates & locations', 'Is it right for my role?', 'Request a callback'];
  // The course page sets LPA_CURRENT_COURSE after load, so read it when needed, not at start-up.
  function courseCtx() {
    var c = window.LPA_CURRENT_COURSE;
    if (!c || !c.course_id) return null;
    var name = String(c.course_name || (document.title || '').split(' | ')[0] || '').replace(/\s+/g, ' ').trim();
    return name ? { id: c.course_id, name: name } : null;
  }
  function courseGreeting(cc) { return 'Hello, I\u2019m the London Petro Academy course assistant (an AI). I can see you\u2019re looking at **' + cc.name + '**. Do you have any questions about this course?'; }

  var st = { sid: '', msgs: [], profile: {}, shown: [], open: false, hours: null, cbDone: false, course: '' };
  try { var saved = JSON.parse(sessionStorage.getItem(STORE) || 'null'); if (saved && saved.msgs) { st = Object.assign(st, saved); } } catch (e) { /* ignore */ }
  function save() { try { sessionStorage.setItem(STORE, JSON.stringify(st)); } catch (e) { /* ignore */ } }
  function track(n, p) { try { if (window.LPA_track) window.LPA_track(n, p || {}); } catch (e) { /* analytics must never block */ } }

  var css = [
    '#lpa-chat-btn{position:fixed;right:20px;bottom:20px;z-index:9990;display:flex;align-items:center;gap:10px;background:#c96a1e;color:#fff;border:0;border-radius:32px;padding:14px 20px 14px 16px;font:600 15px/1 Barlow,Arial,sans-serif;cursor:pointer;box-shadow:0 6px 24px rgba(0,0,0,.25);transition:transform .15s}',
    '#lpa-chat-btn:hover{transform:translateY(-2px)}#lpa-chat-btn svg{width:22px;height:22px}',
    // Gentle pulsing glow until the visitor has opened the chat once. Off for people who prefer reduced motion.
    '#lpa-chat-btn.glow{animation:lpag 2s ease-in-out infinite}',
    '@keyframes lpag{0%,100%{box-shadow:0 6px 24px rgba(0,0,0,.25),0 0 0 0 rgba(201,106,30,.65)}50%{box-shadow:0 6px 24px rgba(0,0,0,.25),0 0 22px 8px rgba(232,140,60,.75)}}',
    '@media(prefers-reduced-motion:reduce){#lpa-chat-btn.glow{animation:none;box-shadow:0 0 14px 4px rgba(232,140,60,.6)}}',
    '#lpa-chat{position:fixed;right:20px;bottom:20px;z-index:9991;width:390px;max-width:calc(100vw - 24px);height:600px;max-height:calc(100vh - 40px);background:#fff;border-radius:14px;box-shadow:0 12px 48px rgba(0,0,0,.28);display:none;flex-direction:column;overflow:hidden;font-family:Barlow,Arial,sans-serif;color:#1a1814}',
    '#lpa-chat.open{display:flex}',
    '#lpa-chat header{background:#1a1814;color:#fff;padding:14px 16px;display:flex;align-items:center;gap:12px}',
    '#lpa-chat header .t{flex:1;min-width:0}#lpa-chat header b{display:block;font:600 17px/1.2 Fraunces,Georgia,serif}',
    '#lpa-chat header span{display:block;font-size:12px;color:#d8d2c8;margin-top:3px}',
    '#lpa-chat header button{background:none;border:0;color:#fff;font-size:22px;line-height:1;cursor:pointer;padding:4px 8px}',
    '#lpa-msgs{flex:1;overflow-y:auto;padding:16px;background:#f5f3ef;display:flex;flex-direction:column;gap:10px;scroll-behavior:smooth}',
    '.lpa-m{max-width:88%;padding:10px 13px;border-radius:12px;font-size:14.5px;line-height:1.5;word-wrap:break-word;white-space:pre-wrap}',
    '.lpa-m.bot{background:#fff;border:1px solid rgba(0,0,0,.09);align-self:flex-start;border-bottom-left-radius:3px}',
    '.lpa-m.me{background:#c96a1e;color:#fff;align-self:flex-end;border-bottom-right-radius:3px}',
    '.lpa-m a{color:#c96a1e;text-decoration:underline}.lpa-m.me a{color:#fff}',
    '.lpa-typing{align-self:flex-start;background:#fff;border:1px solid rgba(0,0,0,.09);border-radius:12px;padding:12px 14px;display:flex;gap:4px}',
    '.lpa-typing i{width:7px;height:7px;border-radius:50%;background:#9a9590;animation:lpab 1.2s infinite}.lpa-typing i:nth-child(2){animation-delay:.2s}.lpa-typing i:nth-child(3){animation-delay:.4s}',
    '@keyframes lpab{0%,60%,100%{opacity:.3}30%{opacity:1}}',
    '.lpa-chips{display:flex;flex-wrap:wrap;gap:7px;align-self:flex-start;max-width:96%}',
    '.lpa-chips button{background:#fff;border:1px solid #c96a1e;color:#c96a1e;border-radius:18px;padding:7px 13px;font:500 13.5px Barlow,Arial,sans-serif;cursor:pointer}',
    '.lpa-chips button:hover{background:#c96a1e;color:#fff}',
    '.lpa-card{background:#fff;border:1px solid rgba(0,0,0,.12);border-left:4px solid #c96a1e;border-radius:8px;padding:12px 14px;align-self:stretch;font-size:13.5px}',
    '.lpa-card h4{margin:0 0 4px;font:600 15px/1.3 Fraunces,Georgia,serif}.lpa-card .d{color:#6b6560;font-size:12.5px;margin-bottom:6px}',
    '.lpa-card ul{margin:0 0 8px;padding-left:18px}.lpa-card li{margin:2px 0}',
    '.lpa-card a.go{display:inline-block;background:#1a1814;color:#fff;text-decoration:none;border-radius:6px;padding:7px 12px;font-weight:600;font-size:13px}',
    '#lpa-chat form.in{display:flex;gap:8px;padding:10px 12px;border-top:1px solid rgba(0,0,0,.09);background:#fff}',
    '#lpa-chat form.in input{flex:1;border:1px solid rgba(0,0,0,.18);border-radius:20px;padding:10px 14px;font:14.5px Barlow,Arial,sans-serif;outline:none}',
    '#lpa-chat form.in input:focus{border-color:#c96a1e}',
    '#lpa-chat form.in button{background:#c96a1e;color:#fff;border:0;border-radius:20px;padding:0 18px;font:600 14px Barlow,Arial,sans-serif;cursor:pointer}',
    '#lpa-chat form.in button:disabled{opacity:.5;cursor:default}',
    '#lpa-note{font-size:11px;color:#6b6560;text-align:center;padding:0 12px 8px;background:#fff}#lpa-note a{color:#6b6560}',
    '.lpa-cb{background:#fff;border:1px solid #c96a1e;border-radius:10px;padding:14px;align-self:stretch}',
    '.lpa-cb h4{margin:0 0 4px;font:600 15px Fraunces,Georgia,serif}.lpa-cb p{margin:0 0 10px;font-size:13px;color:#6b6560}',
    '.lpa-cb label{display:block;font-size:12px;font-weight:600;margin:8px 0 3px}',
    '.lpa-cb input[type=text],.lpa-cb input[type=tel],.lpa-cb input[type=email],.lpa-cb select{width:100%;box-sizing:border-box;border:1px solid rgba(0,0,0,.2);border-radius:6px;padding:9px 10px;font:14px Barlow,Arial,sans-serif;background:#fff}',
    '.lpa-cb .ck{display:flex;gap:8px;align-items:flex-start;font-size:12px;color:#444;margin:10px 0;line-height:1.4}.lpa-cb .ck input{margin-top:2px}',
    '.lpa-cb button.go{width:100%;background:#c96a1e;color:#fff;border:0;border-radius:6px;padding:11px;font:600 14.5px Barlow,Arial,sans-serif;cursor:pointer}.lpa-cb button.go:disabled{opacity:.5}',
    '.lpa-err{color:#b3261e;font-size:12.5px;margin-top:8px}',
    '#lpa-ts{display:flex;justify-content:center;padding:4px 0}',
    '#lpa-nudge{position:fixed;right:20px;bottom:80px;z-index:9989;max-width:250px;background:#fff;color:#1a1814;border-radius:12px;box-shadow:0 6px 24px rgba(0,0,0,.25);padding:12px 32px 12px 14px;font:500 14px/1.35 Barlow,Arial,sans-serif;cursor:pointer;animation:lpan .35s ease}',
    '#lpa-nudge button{position:absolute;top:2px;right:4px;background:none;border:0;font-size:20px;line-height:1;color:#6b6560;cursor:pointer;padding:4px 6px}',
    '@keyframes lpan{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}@media(prefers-reduced-motion:reduce){#lpa-nudge{animation:none}}',
    '@media(max-width:520px){#lpa-nudge{right:14px;bottom:74px}#lpa-chat{right:0;bottom:0;width:100vw;max-width:100vw;height:100%;max-height:100%;border-radius:0}#lpa-chat-btn{right:14px;bottom:14px}}'
  ].join('');
  var style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);

  var root = document.createElement('div');
  root.innerHTML =
    '<button id="lpa-chat-btn" type="button" aria-label="Open course assistant chat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>Course assistant</button>' +
    '<section id="lpa-chat" role="dialog" aria-label="London Petro Academy course assistant" aria-modal="false">' +
    '<header><div class="t"><b>Course assistant</b><span>AI assistant &middot; London Petro Academy</span></div><button type="button" id="lpa-close" aria-label="Close chat">&times;</button></header>' +
    '<div id="lpa-msgs" role="log" aria-live="polite"></div><div id="lpa-ts"></div>' +
    '<form class="in" id="lpa-form" autocomplete="off"><input id="lpa-input" type="text" maxlength="600" placeholder="Type your question\u2026" aria-label="Your message"><button type="submit" id="lpa-send">Send</button></form>' +
    '<div id="lpa-note">AI assistant &mdash; please don\u2019t share sensitive information. <a href="privacy-policy.html" target="_blank" rel="noopener">Privacy policy</a></div>' +
    '</section>';
  document.body.appendChild(root);
  var $ = function (id) { return document.getElementById(id); };
  var box = $('lpa-chat'), msgsEl = $('lpa-msgs'), input = $('lpa-input'), sendBtn = $('lpa-send');

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  // Safe renderer: escape everything first, then allow **bold** and links to LPA pages only.
  function render(text) {
    var h = esc(text);
    h = h.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    h = h.replace(/(https:\/\/www\.londonpetroacademy\.co\.uk[^\s<)]*[^\s<).,;:!?])/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
    return h;
  }
  function scroll() { msgsEl.scrollTop = msgsEl.scrollHeight; }
  function add(role, text) {
    var d = document.createElement('div'); d.className = 'lpa-m ' + (role === 'user' ? 'me' : 'bot'); d.innerHTML = render(text);
    msgsEl.appendChild(d); scroll(); return d;
  }
  function clearChips() { var c = msgsEl.querySelectorAll('.lpa-chips'); for (var i = 0; i < c.length; i++) c[i].remove(); }
  function chips(list) {
    clearChips(); if (!list || !list.length) return;
    var w = document.createElement('div'); w.className = 'lpa-chips';
    list.forEach(function (t) { var b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = function () { if (/^other\b/i.test(t)) askOther(); else send(t); }; w.appendChild(b); });
    msgsEl.appendChild(w); scroll();
  }
  // "Other" does not send anything: it points the visitor at the typing box so they can answer in their own words.
  function askOther() {
    clearChips();
    var last = ''; for (var i = st.msgs.length - 1; i >= 0; i--) { if (st.msgs[i].role === 'assistant') { last = st.msgs[i].content; break; } }
    input.placeholder = /job title|your role|department/i.test(last) ? 'Type your job title and department\u2026' : 'Type your answer\u2026';
    input.focus();
  }
  function cards(list) {
    (list || []).forEach(function (c) {
      var d = document.createElement('div'); d.className = 'lpa-card';
      var li = (c.sessions || []).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
      d.innerHTML = '<h4>' + esc(c.name) + '</h4><div class="d">' + (c.days ? esc(c.days) + ' days' : '') + '</div>' +
        (li ? '<ul>' + li + '</ul>' + (c.more ? '<div class="d">+ ' + c.more + ' more dates on the course page</div>' : '') : '<div class="d">New dates are being scheduled &mdash; ask us about in-house delivery.</div>') +
        '<a class="go" href="' + esc(c.url) + '" target="_blank" rel="noopener">View course &amp; book</a>';
      msgsEl.appendChild(d);
      if (st.shown.indexOf(c.id) === -1) st.shown.push(c.id);
    });
    if (list && list.length) scroll();
  }
  function typing(on) {
    var t = $('lpa-typing');
    if (on && !t) { t = document.createElement('div'); t.id = 'lpa-typing'; t.className = 'lpa-typing'; t.innerHTML = '<i></i><i></i><i></i>'; msgsEl.appendChild(t); scroll(); }
    if (!on && t) t.remove();
  }
  function busy(on) { sendBtn.disabled = on; input.disabled = on; if (!on) input.focus(); }

  function post(body) {
    var ctl = new AbortController(); var tm = setTimeout(function () { ctl.abort(); }, 70000);
    return fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ tz: TZ }, body)), signal: ctl.signal })
      .then(function (r) { clearTimeout(tm); return r.json().catch(function () { return { ok: false }; }).then(function (j) { j.httpStatus = r.status; return j; }); })
      .catch(function () { clearTimeout(tm); return { ok: false, code: 'network', message: 'Connection problem. Please check your internet and try again.' }; });
  }

  // ---- human check + session -------------------------------------------------
  var tsWidget = null, tsWaiters = [];
  function loadTurnstile(cb) {
    if (window.turnstile && window.turnstile.render) return cb();
    if (!document.querySelector('script[src*="challenges.cloudflare.com/turnstile"]')) {
      var s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.async = true; s.defer = true; document.head.appendChild(s);
    }
    var n = 0; (function poll() { if (window.turnstile && window.turnstile.render) return cb(); if (++n < 150) setTimeout(poll, 100); else cb(); })();
  }
  function getToken() {
    if (DEV) return Promise.resolve(DEV);
    return new Promise(function (resolve, reject) {
      loadTurnstile(function () {
        if (!window.turnstile) return reject(new Error('ts'));
        var holder = $('lpa-ts'); holder.innerHTML = '';
        try {
          tsWidget = window.turnstile.render(holder, {
            sitekey: SITE_KEY, action: 'chatbot', appearance: 'interaction-only',
            callback: function (t) { holder.innerHTML = ''; resolve(t); },
            'error-callback': function () { reject(new Error('ts')); }
          });
        } catch (e) { reject(e); }
      });
    });
  }
  var starting = null;
  function ensureSession() {
    if (st.sid) return Promise.resolve();
    if (starting) return starting;
    starting = getToken().then(function (token) { return post({ action: 'start', turnstile_token: token }); }).then(function (r) {
      starting = null;
      if (!r.ok) { var er = new Error(r.message || 'start'); er.fromServer = true; throw er; }
      st.sid = r.session_id; st.hours = r.hours; save();
    }).catch(function (e) { starting = null; throw e; });
    return starting;
  }

  // ---- conversation --------------------------------------------------------
  var working = false;
  function send(text, retried) {
    text = String(text || '').trim(); if (!text || working) return;
    working = true; clearChips(); input.placeholder = 'Type your question\u2026';
    if (!retried) { st.msgs.push({ role: 'user', content: text }); add('user', text); save(); track('chatbot_message', { message_count: st.msgs.length }); }
    busy(true); typing(true);
    ensureSession().then(function () {
      return post({ action: 'chat', session_id: st.sid, messages: st.msgs.slice(-14), profile: st.profile, shown_ids: st.shown,
        page_course_id: (window.LPA_CURRENT_COURSE && window.LPA_CURRENT_COURSE.course_id) || '' });
    }).then(function (r) {
      typing(false);
      if (r.code === 'session' && !retried) { st.sid = ''; save(); working = false; return send(text, true); }
      if (!r.ok) { add('bot', r.message || 'Sorry, something went wrong. Please try again.'); if (r.code === 'limit' || r.code === 'busy') showCallback(); working = false; busy(false); return; }
      st.msgs.push({ role: 'assistant', content: r.message });
      Object.keys(r.profile_update || {}).forEach(function (k) { st.profile[k] = r.profile_update[k]; });
      add('bot', r.message); cards(r.courses); save();
      if (r.show_callback_form && !st.cbDone) showCallback(); else chips(r.quick_replies);
      working = false; busy(false);
    }).catch(function (e) {
      typing(false); working = false; busy(false);
      add('bot', e && e.fromServer && e.message ? e.message + ' You can also contact us at info@londonpetroacademy.co.uk.' : 'I couldn\u2019t verify the connection. Please reload the page and try again, or contact us at info@londonpetroacademy.co.uk.');
    });
  }

  // ---- callback form --------------------------------------------------------
  function showCallback() {
    if (msgsEl.querySelector('.lpa-cb')) return; clearChips();
    var avail = st.hours && st.hours.open;
    var d = document.createElement('div'); d.className = 'lpa-cb';
    d.innerHTML = '<h4>Request a callback</h4><p>' + (avail ? 'Our team is available now and will contact you within 5 minutes.' : 'Our team is currently closed' + (st.hours && st.hours.next_label ? ' and will contact you from ' + esc(st.hours.next_label) : '') + '.') + '</p>' +
      '<label for="lpa-cb-name">Your name *</label><input id="lpa-cb-name" type="text" autocomplete="name" maxlength="100">' +
      '<label for="lpa-cb-phone">Phone number with country code *</label><input id="lpa-cb-phone" type="tel" autocomplete="tel" placeholder="+44 7700 900000" maxlength="30">' +
      '<label for="lpa-cb-ch">How should we contact you?</label><select id="lpa-cb-ch"><option value="whatsapp_call">WhatsApp call</option><option value="phone_call">Normal phone call</option><option value="whatsapp_message">WhatsApp message first</option></select>' +
      '<label for="lpa-cb-email">Email (optional)</label><input id="lpa-cb-email" type="email" autocomplete="email" maxlength="200">' +
      '<label class="ck"><input id="lpa-cb-ok" type="checkbox"><span>I agree that London Petro Academy may contact me about my enquiry. See our <a href="privacy-policy.html" target="_blank" rel="noopener">privacy policy</a>.</span></label>' +
      '<button type="button" class="go" id="lpa-cb-go">Call me back</button><div class="lpa-err" id="lpa-cb-err" role="alert"></div>';
    msgsEl.appendChild(d); scroll();
    $('lpa-cb-go').onclick = function () {
      var err = $('lpa-cb-err'); err.textContent = '';
      var name = $('lpa-cb-name').value.trim(), phone = $('lpa-cb-phone').value.trim();
      if (name.length < 2) { err.textContent = 'Please enter your name.'; return; }
      if (!/^\+?[0-9 ()\-.]{8,25}$/.test(phone)) { err.textContent = 'Please enter a valid phone number including the country code, e.g. +44 7700 900000.'; return; }
      if (!$('lpa-cb-ok').checked) { err.textContent = 'Please tick the box so we can contact you.'; return; }
      var btn = $('lpa-cb-go'); btn.disabled = true; btn.textContent = 'Sending\u2026';
      ensureSession().then(function () {
        return post({ action: 'callback', session_id: st.sid, name: name, phone: phone, channel: $('lpa-cb-ch').value, email: $('lpa-cb-email').value.trim(), consent: true,
          profile: st.profile, shown_ids: st.shown, messages: st.msgs.slice(-6), page_url: location.href.split('#')[0],
          page_course_name: (courseCtx() || {}).name || '' });
      }).then(function (r) {
        if (!r.ok) { btn.disabled = false; btn.textContent = 'Call me back'; err.textContent = r.message || 'Something went wrong. Please try again.'; return; }
        st.cbDone = true; d.remove(); add('bot', r.message); st.msgs.push({ role: 'assistant', content: r.message }); save();
        track('chatbot_callback_request', { in_hours: r.in_hours ? 'yes' : 'no' });
      }).catch(function (e) { btn.disabled = false; btn.textContent = 'Call me back'; err.textContent = e && e.fromServer && e.message ? e.message : 'We could not verify the connection. Please reload the page and try again.'; });
    };
  }

  // ---- open / close ---------------------------------------------------------
  function open() {
    st.open = true; box.classList.add('open'); $('lpa-chat-btn').style.display = 'none'; $('lpa-chat-btn').classList.remove('glow');
    try { sessionStorage.setItem('lpa_seen', '1'); } catch (e) { /* ignore */ } save();
    var cc = courseCtx(); hideNudge();
    if (!msgsEl.children.length) {
      if (st.msgs.length) {
        st.msgs.forEach(function (m) { add(m.role, m.content); });
        if (cc && st.course !== cc.id) { add('bot', 'I can see you\u2019re now viewing **' + cc.name + '**. Do you have any questions about this course?'); chips(COURSE_CHIPS); st.course = cc.id; }
      } else if (cc) { add('bot', courseGreeting(cc)); chips(COURSE_CHIPS); st.course = cc.id; }
      else { add('bot', GREETING); chips(CATEGORIES); }
      save();
    }
    track('chatbot_open', cc ? { course_id: cc.id } : {}); setTimeout(function () { input.focus(); scroll(); }, 50);
  }

  // One small prompt on course pages, 20 seconds after load, once per visit. It never opens the chat by itself.
  var nudgeEl = null;
  function hideNudge() { if (nudgeEl) { nudgeEl.remove(); nudgeEl = null; } }
  function startNudge() {
    try { if (sessionStorage.getItem('lpa_nudge')) return; } catch (e) { /* ignore */ }
    setTimeout(function () {
      var cc = courseCtx(); if (!cc || st.open || nudgeEl) return;
      try { sessionStorage.setItem('lpa_nudge', '1'); } catch (e) { /* ignore */ }
      nudgeEl = document.createElement('div'); nudgeEl.id = 'lpa-nudge';
      nudgeEl.innerHTML = '<span>Questions about this course? Ask our assistant.</span><button type="button" aria-label="Dismiss">&times;</button>';
      nudgeEl.onclick = function () { open(); };
      nudgeEl.querySelector('button').onclick = function (e) { e.stopPropagation(); hideNudge(); };
      document.body.appendChild(nudgeEl);
      track('chatbot_nudge_shown', { course_id: cc.id });
    }, 5000);
  }
  function close() { st.open = false; box.classList.remove('open'); $('lpa-chat-btn').style.display = ''; save(); }
  $('lpa-chat-btn').onclick = open; $('lpa-close').onclick = close;
  $('lpa-form').onsubmit = function (e) { e.preventDefault(); var v = input.value; input.value = ''; send(v); };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && st.open) close(); });
  window.LPA_openChat = open;
  try { if (!sessionStorage.getItem('lpa_seen')) $('lpa-chat-btn').classList.add('glow'); } catch (e) { $('lpa-chat-btn').classList.add('glow'); }
  // A chat left open on the previous page re-opens here. Wait until the page has set LPA_CURRENT_COURSE.
  if (st.open) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(open, 0); });
    else setTimeout(open, 0);
  } else startNudge();
})();
