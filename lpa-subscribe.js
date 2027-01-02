/* London Petro Academy: signup box above the footer.
 * Double opt-in: this only asks n8n to send a confirmation email. */
(function () {
  var ENDPOINT = 'https://n8n.srv765009.hstgr.cloud/webhook/lpa-subscribe';
  var SITEKEY = '0x4AAAAAAEsAvcbgyopndx7W';
  var API = 'https://challenges.cloudflare.com/turnstile/v0/api.js';

  var CSS = [
    '.lpa-sub{padding:56px 20px;background:#0a0b0d;font-family:Barlow,Arial,sans-serif;}',
    '.lpa-sub *{box-sizing:border-box;}',
    '.lpa-sub-card{max-width:760px;margin:0 auto;padding:38px 36px;text-align:center;border:2px solid #e09a4a;border-radius:10px;',
    'background:radial-gradient(ellipse at top,rgba(200,135,58,.28),#15120e 70%);animation:lpaGlow 2.8s ease-in-out infinite;}',
    '@keyframes lpaGlow{0%,100%{box-shadow:0 0 14px rgba(224,154,74,.40),0 0 34px rgba(200,135,58,.22);}',
    '50%{box-shadow:0 0 24px rgba(240,174,94,.85),0 0 70px rgba(200,135,58,.55);}}',
    '@media (prefers-reduced-motion:reduce){.lpa-sub-card{animation:none;box-shadow:0 0 22px rgba(224,154,74,.6),0 0 55px rgba(200,135,58,.35);}}',
    '.lpa-sub h2{margin:0 0 8px;font-family:Fraunces,Georgia,serif;font-weight:400;font-size:clamp(26px,3.4vw,38px);line-height:1.15;color:#fff;}',
    '.lpa-sub p{margin:0 0 22px;font-size:16px;line-height:1.6;color:#e8e6e0;}',
    '.lpa-sub-row{display:flex;gap:10px;flex-wrap:wrap;}',
    '.lpa-sub-row input{flex:1 1 180px;min-width:0;padding:14px;font:inherit;font-size:16px;color:#111;background:#fff;border:2px solid transparent;border-radius:4px;}',
    '.lpa-sub-row input:focus{outline:none;border-color:#e09a4a;}',
    '.lpa-sub-row input.er{border-color:#e5484d;}',
    '.lpa-sub button{flex:0 0 auto;padding:14px 28px;font:inherit;font-size:16px;font-weight:700;color:#14100a;background:#f0ae5e;border:0;border-radius:4px;cursor:pointer;}',
    '.lpa-sub button:hover,.lpa-sub button:focus-visible{background:#ffc47a;}',
    '.lpa-sub button[disabled]{opacity:.6;cursor:default;}',
    '.lpa-sub-consent{display:flex;gap:10px;align-items:flex-start;margin-top:16px;text-align:left;font-size:13px;line-height:1.5;color:#c9c6bf;cursor:pointer;}',
    '.lpa-sub-consent input{flex:0 0 18px;width:18px;height:18px;margin:1px 0 0;accent-color:#c8873a;}',
    '.lpa-sub-consent a{color:#f0ae5e;}',
    '.lpa-sub-msg{min-height:1.4em;margin-top:12px;font-size:14px;color:#ffd7a3;}',
    '.lpa-sub-msg:empty{min-height:0;margin:0;}',
    '.lpa-sub-cap{display:flex;justify-content:center;margin-top:10px;}',
    '.lpa-sub-trap{position:absolute!important;left:-9999px!important;width:1px;height:1px;opacity:0;}',
    '@media (max-width:600px){.lpa-sub{padding:36px 14px;}.lpa-sub-card{padding:28px 18px;}.lpa-sub-row input,.lpa-sub button{flex:1 1 100%;}}'
  ].join('');

  var HTML =
    '<div class="lpa-sub-card">' +
    '<h2>Get new course dates first</h2>' +
    '<p>Course dates, new programmes and industry updates, sent to your inbox.</p>' +
    '<form novalidate>' +
    '<div class="lpa-sub-row">' +
    '<input type="text" name="first_name" placeholder="First name (optional)" aria-label="First name (optional)" autocomplete="given-name" maxlength="80">' +
    '<input type="email" name="email" placeholder="Work email" aria-label="Work email" autocomplete="email" maxlength="254" required>' +
    '<button type="submit">Subscribe</button>' +
    '</div>' +
    '<input type="text" name="fax" class="lpa-sub-trap" tabindex="-1" autocomplete="off" aria-hidden="true">' +
    '<label class="lpa-sub-consent"><input type="checkbox" name="consent">' +
    '<span>Email me London Petro Academy course dates, new programmes and industry updates. I can unsubscribe at any time. ' +
    '<a href="/privacy-policy.html" target="_blank">Privacy Policy</a></span></label>' +
    '<div class="lpa-sub-cap"></div>' +
    '<div class="lpa-sub-msg" role="status" aria-live="polite"></div>' +
    '</form></div>';

  function init() {
    var footer = document.querySelector('footer');
    if (!footer || document.querySelector('.lpa-sub')) return;

    var style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    var box = document.createElement('section');
    box.className = 'lpa-sub';
    box.setAttribute('aria-label', 'Subscribe to course updates');
    box.innerHTML = HTML;
    footer.parentNode.insertBefore(box, footer);

    var form = box.querySelector('form');
    var f = form.elements;
    var btn = form.querySelector('button');
    var msg = box.querySelector('.lpa-sub-msg');
    var cap = box.querySelector('.lpa-sub-cap');
    var renderedAt = new Date().toISOString();
    var token = '', widget = null, loading = false, waiting = false;

    function say(text) { msg.textContent = text; }

    function render() {
      if (widget !== null || !window.turnstile) return;
      widget = window.turnstile.render(cap, {
        sitekey: SITEKEY, action: 'subscribe', theme: 'dark',
        callback: function (t) { token = t; if (waiting) { waiting = false; send(); } },
        'expired-callback': function () { token = ''; }
      });
    }

    /* The security check loads only once someone starts using the form. */
    function prepare() {
      if (window.turnstile) return render();
      if (loading) return;
      loading = true;
      if (!document.querySelector('script[src^="' + API + '"]')) {
        var s = document.createElement('script');
        s.src = API + '?render=explicit';
        s.async = true;
        document.head.appendChild(s);
      }
      var tries = 0;
      var timer = setInterval(function () {
        if (window.turnstile) { clearInterval(timer); render(); }
        else if (++tries > 100) {
          clearInterval(timer);
          loading = false; waiting = false; btn.disabled = false;
          say('The security check did not load. Please reload the page and try again.');
        }
      }, 100);
    }
    form.addEventListener('focusin', prepare);

    function send() {
      say('Sending…');
      btn.disabled = true;
      fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: f.email.value.trim(),
          first_name: f.first_name.value.trim(),
          consent: f.consent.checked,
          fax: f.fax.value,
          form_rendered_at: renderedAt,
          page_url: location.origin + location.pathname,
          turnstile_token: token
        })
      }).then(function (r) { return r.json(); }).then(function (res) {
        if (res && res.ok) {
          form.innerHTML = '<div class="lpa-sub-msg" role="status" style="font-size:18px">Nearly done. Please check your email and press the confirm button.</div>';
          return;
        }
        throw new Error((res && res.message) || '');
      }).catch(function (e) {
        say((e && e.message && e.name === 'Error' && e.message) || 'Sorry, that did not work. Please try again.');
        btn.disabled = false;
        token = '';
        if (window.turnstile && widget !== null) window.turnstile.reset(widget);
      });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var okEmail = /^[^@\s]+@[^@\s.]+(\.[^@\s.]+)+$/.test(f.email.value.trim());
      f.email.classList.toggle('er', !okEmail);
      if (!okEmail) { say('Please enter a valid email address.'); f.email.focus(); return; }
      if (!f.consent.checked) { say('Please tick the box so we can email you.'); f.consent.focus(); return; }
      if (token) return send();
      waiting = true;
      btn.disabled = true;
      say('Checking…');
      prepare();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
