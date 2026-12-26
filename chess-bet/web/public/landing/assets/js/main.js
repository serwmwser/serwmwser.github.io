(function () {
  'use strict';

  // Without main.js the page must stay fully visible: hide .reveal only after this line runs.
  document.documentElement.classList.add('js');

  var cfg = window.HIMEET_CONFIG || {};
  var site = cfg.site || {};
  var marketing = cfg.marketing || {};
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var numberFmt = new Intl.NumberFormat('ru-RU');

  function $(selector, root) { return (root || document).querySelector(selector); }
  function $$(selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); }
  function safe(fn) {
    try { fn(); } catch (err) { if (window.console && console.warn) console.warn('[HiMeet]', err); }
  }
  function formatNumber(value) {
    var n = parseInt(value, 10);
    return isFinite(n) ? numberFmt.format(n) : String(value);
  }
  function storageGet(area, key) { try { return window[area].getItem(key) || ''; } catch (e) { return ''; } }
  function storageSet(area, key, value) { try { window[area].setItem(key, value); return true; } catch (e) { return false; /* private mode */ } }

  // --- Referral forwarding -------------------------------------------------
  // The live product stores a first inviter from ?ref=<wallet 0x…> in localStorage.cb_ref.
  // A visitor's own ?ref= stays first (partner attribution); otherwise the owner's wallet wins,
  // and signup buttons go to site.signupUrl, which already carries the owner's referral code.
  var params = new URLSearchParams(window.location.search);
  var visitorRef = (params.get('ref') || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 128);
  if (!visitorRef) visitorRef = storageGet('localStorage', 'himeet_ref') || storageGet('sessionStorage', 'himeet_ref');
  if (visitorRef) {
    if (!storageGet('localStorage', 'himeet_ref')) storageSet('localStorage', 'himeet_ref', visitorRef);
    storageSet('sessionStorage', 'himeet_ref', visitorRef);
  }
  var defaultRef = String(site.refCode || '').trim();
  var ref = visitorRef || defaultRef;
  function withRef(href) {
    if (!ref) return href;
    try {
      var url = new URL(href, window.location.href);
      if (!url.searchParams.has('ref')) url.searchParams.set('ref', ref);
      return url.toString();
    } catch (e) { return href; }
  }
  // Same target page as href, but with the visiting partner's code instead of the one already in the link.
  function replaceRef(href, code) {
    if (!code) return href;
    try {
      var url = new URL(href, window.location.href);
      url.searchParams.set('ref', code);
      return url.toString();
    } catch (e) { return href; }
  }

  function applyLinks() {
    $$('[data-link]').forEach(function (el) {
      var value = el.getAttribute('data-link').split('.').reduce(function (obj, key) { return obj && obj[key]; }, cfg);
      if (!value) return;
      var href = value;
      if (el.hasAttribute('data-ref')) {
        // Signup buttons keep their configured target (site.signupUrl); only a visiting partner's ?ref=
        // swaps the code inside it, so that partner still gets the credit.
        href = el.hasAttribute('data-signup') ? (visitorRef ? replaceRef(value, visitorRef) : value) : withRef(value);
      }
      el.setAttribute('href', href);
    });
    $$('[data-social]').forEach(function (el) {
      var key = el.getAttribute('data-social');
      var url = (cfg.social || {})[key];
      var soon = $('[data-social-soon="' + key + '"]');
      if (url) {
        el.setAttribute('href', url);
        el.hidden = false;
        if (soon) soon.hidden = true;
      }
    });
  }

  function bindText() {
    var price = parseFloat(String(marketing.proPriceFrom || '').replace(',', '.'));
    var percent = parseFloat(marketing.referralPercent);
    var values = {
      proPrice: marketing.proPriceFrom,
      bookPrice: marketing.bookPrice,
      proCurrency: marketing.proPriceCurrency,
      referralPercent: marketing.referralPercent,
      creatorsCount: formatNumber(marketing.creatorsCount),
      communitySeatsLeft: marketing.communitySeatsLeft,
      communitySeatsTotal: marketing.communitySeatsTotal,
      promoCode: marketing.promoCode,
      exitDiscount: marketing.exitDiscountPercent,
      payoutExample: isFinite(price) && isFinite(percent)
        ? formatNumber(Math.round(10 * price * percent / 100)) + ' ' + (marketing.proPriceCurrency || '') + '/мес'
        : ''
    };
    if (isFinite(percent)) {
      $$('.payout-bar span').forEach(function (el) { el.style.width = percent + '%'; });
    }
    $$('[data-bind]').forEach(function (el) {
      var value = values[el.getAttribute('data-bind')];
      if (value !== undefined && value !== null && value !== '') el.textContent = String(value);
    });
  }

  // --- Header and mobile navigation ---------------------------------------
  function initHeader() {
    var header = $('.site-header');
    var toggle = $('.nav-toggle');
    var nav = $('#primaryNav');
    if (header) {
      var onScroll = function () { header.classList.toggle('is-scrolled', window.scrollY > 8); };
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    }
    if (!toggle || !nav) return;
    var setOpen = function (open) {
      toggle.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('is-open', open);
    };
    toggle.addEventListener('click', function () { setOpen(toggle.getAttribute('aria-expanded') !== 'true'); });
    nav.addEventListener('click', function (event) { if (event.target.closest('a')) setOpen(false); });
    document.addEventListener('click', function (event) {
      if (nav.classList.contains('is-open') && !nav.contains(event.target) && !toggle.contains(event.target)) setOpen(false);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && nav.classList.contains('is-open')) { setOpen(false); toggle.focus(); }
    });
    var desktop = window.matchMedia('(min-width: 961px)');
    if (desktop.addEventListener) desktop.addEventListener('change', function (e) { if (e.matches) setOpen(false); });
  }

  // --- Scroll reveal -------------------------------------------------------
  function initReveal() {
    var items = $$('.reveal');
    if (!items.length) return;
    if (reduceMotion || !('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }
    var observer = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { entry.target.classList.add('is-visible'); obs.unobserve(entry.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach(function (el) { observer.observe(el); });
  }

  function initCounter() {
    var el = $('[data-counter]');
    var target = parseInt(marketing.creatorsCount, 10);
    if (!el || !isFinite(target) || target <= 0) return;
    el.textContent = formatNumber(target);
    if (reduceMotion) return;
    var run = function () {
      el.textContent = formatNumber(0);
      var start = null;
      var tick = function (ts) {
        if (start === null) start = ts;
        var progress = Math.min((ts - start) / 1400, 1);
        var eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = formatNumber(Math.round(target * eased));
        if (progress < 1) window.requestAnimationFrame(tick);
      };
      window.requestAnimationFrame(tick);
    };
    if ('IntersectionObserver' in window) {
      var observer = new IntersectionObserver(function (entries, obs) {
        if (entries[0].isIntersecting) { obs.disconnect(); run(); }
      }, { threshold: 0.4 });
      observer.observe(el);
    } else {
      run();
    }
  }

  // --- Promo countdown (bar hidden until promoEndsAt is a future ISO date) --
  function initPromo() {
    var bar = $('#promoBar');
    var timer = $('[data-promo-timer]');
    if (!bar || !timer) return;
    var endsAt = Date.parse(marketing.promoEndsAt || '');
    if (!isFinite(endsAt) || endsAt <= Date.now()) return;
    var intervalId = null;
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var tick = function () {
      var left = endsAt - Date.now();
      if (left <= 0) { bar.hidden = true; if (intervalId) window.clearInterval(intervalId); return; }
      var total = Math.floor(left / 1000);
      var days = Math.floor(total / 86400);
      total %= 86400;
      var hours = Math.floor(total / 3600);
      total %= 3600;
      var minutes = Math.floor(total / 60);
      timer.textContent = (days > 0 ? days + ' д ' : '') + pad(hours) + ':' + pad(minutes) + ':' + pad(total % 60);
    };
    tick();
    bar.hidden = false;
    intervalId = window.setInterval(tick, 1000);
  }

  // --- Conversion tracking helpers ----------------------------------------
  function trackLead() {
    if (typeof window.fbq === 'function') window.fbq('track', 'Lead');
    if (window.VK && window.VK.Retargeting && window.VK.Retargeting.Event) {
      try { window.VK.Retargeting.Event('lead'); } catch (e) { /* pixel not ready */ }
    }
  }
  function initSignupTracking() {
    document.addEventListener('click', function (event) {
      var link = event.target.closest && event.target.closest('a[data-signup]');
      if (link && typeof window.fbq === 'function') window.fbq('track', 'InitiateCheckout');
    });
  }

  // --- Email capture -------------------------------------------------------
  function initLeadForm() {
    var form = $('#leadForm');
    var input = $('#leadEmail');
    var status = $('#leadStatus');
    var submit = form && form.querySelector('button[type="submit"]');
    if (!form || !input || !status || !submit) return;
    var endpoint = (cfg.leadForm && cfg.leadForm.endpoint) || '';
    var emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    var setStatus = function (message, type) {
      status.textContent = message;
      status.classList.remove('is-error', 'is-success');
      if (type) status.classList.add('is-' + type);
    };
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (form.elements.website && form.elements.website.value) return; // honeypot: silently drop bots
      var email = input.value.trim();
      input.value = email;
      if (email.length > 254 || !emailRe.test(email)) {
        input.setAttribute('aria-invalid', 'true');
        setStatus('Введите корректный email, например name@example.com', 'error');
        input.focus();
        return;
      }
      input.removeAttribute('aria-invalid');
      if (endpoint) {
        submit.disabled = true;
        setStatus('Отправляем…', '');
        fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email, source: form.getAttribute('data-source') || 'landing-page', ref: ref || null, page: window.location.href })
        }).then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          setStatus('Готово! Проверьте почту — мы прислали чек-лист и идеи для контента.', 'success');
          form.reset();
          trackLead();
        }).catch(function () {
          setStatus('Не получилось отправить. Попробуйте ещё раз или напишите в поддержку.', 'error');
        }).then(function () { submit.disabled = false; });
        return;
      }
      // No CRM endpoint configured yet: hand the lead to the official support inbox.
      var body = 'Привет, HiMeet!\n\nМой email: ' + email +
        '\nХочу получить бесплатный контент-план и узнать подробнее о тарифе Pro.\n' +
        (ref ? 'Реферальный код: ' + ref + '\n' : '');
      var mailto = 'mailto:' + (site.supportEmail || '') + '?subject=' +
        encodeURIComponent('Хочу контент-план для блогера') + '&body=' + encodeURIComponent(body);
      setStatus('Открываем почтовый клиент — осталось нажать «Отправить» в письме.', 'success');
      var link = document.createElement('a');
      link.href = mailto;
      link.hidden = true;
      form.appendChild(link);
      link.click();
      form.removeChild(link);
      trackLead();
    });
    input.addEventListener('input', function () {
      if (input.getAttribute('aria-invalid') === 'true') input.removeAttribute('aria-invalid');
    });
  }

  // --- Toast + clipboard ---------------------------------------------------
  var toastTimer = null;
  function showToast(message) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { el.classList.remove('is-visible'); }, 2600);
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      try {
        var area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.top = '-1000px';
        document.body.appendChild(area);
        area.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(area);
        if (ok) resolve(); else reject(new Error('copy failed'));
      } catch (err) { reject(err); }
    });
  }

  // --- Exit-intent offer ---------------------------------------------------
  function initExitPopup() {
    var dialog = $('#exitDialog');
    var code = marketing.promoCode || '';
    if (!dialog || !code || typeof dialog.showModal !== 'function') return;
    if (storageGet('sessionStorage', 'himeet_exit_shown')) return;
    var shown = false;
    var armed = false;
    var arm = function () { armed = true; };
    window.setTimeout(arm, 15000);
    window.addEventListener('scroll', function () {
      if (window.scrollY > document.documentElement.scrollHeight * 0.3) arm();
    }, { passive: true });

    var show = function () {
      if (shown || !armed || dialog.open || $('dialog[open]')) return;
      shown = true;
      try { dialog.showModal(); } catch (e) { return; }
      storageSet('sessionStorage', 'himeet_exit_shown', '1');
      document.body.classList.add('modal-open');
      if (typeof window.fbq === 'function') window.fbq('trackCustom', 'ExitOfferShown');
    };
    var hide = function () { if (dialog.open) dialog.close(); };

    dialog.addEventListener('close', function () { document.body.classList.remove('modal-open'); });
    dialog.addEventListener('click', function (event) { if (event.target === dialog) hide(); });
    $$('[data-exit-close]', dialog).forEach(function (el) { el.addEventListener('click', hide); });
    $$('a', dialog).forEach(function (link) { link.addEventListener('click', hide); });

    var copyBtn = $('[data-copy-promo]', dialog);
    if (copyBtn) {
      var copyLabel = $('[data-copy-label]', copyBtn);
      copyBtn.addEventListener('click', function () {
        copyText(code).then(function () {
          showToast('Промокод ' + code + ' скопирован');
          if (copyLabel) copyLabel.textContent = 'Скопировано';
          window.setTimeout(function () { if (copyLabel) copyLabel.textContent = 'Копировать'; }, 2400);
        }).catch(function () { showToast('Скопируйте код вручную: ' + code); });
      });
    }

    // Desktop: pointer leaves through the top of the viewport.
    document.addEventListener('mouseout', function (event) {
      if (event.relatedTarget === null && event.clientY <= 0) show();
    });
    // Touch devices have no mouseout: offer the discount after a dwell + scroll.
    var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (coarse) {
      window.setTimeout(function () { if (window.scrollY > 300) show(); }, 45000);
    }
  }

  // --- Retargeting pixels (loaded only when real IDs are configured) -------
  function initPixels() {
    var tracking = cfg.tracking || {};
    var metaId = String(tracking.metaPixelId || '').trim();
    var vkId = String(tracking.vkPixelId || '').trim();

    if (/^\d{5,20}$/.test(metaId)) {
      /* eslint-disable */
      !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
      n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
      n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
      t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
      /* eslint-enable */
      window.fbq('init', metaId);
      window.fbq('track', 'PageView');
    }

    if (/^\d{4,20}$/.test(vkId)) {
      window.vkAsyncInit = function () {
        try { window.VK.Retargeting.Init(vkId); window.VK.Retargeting.Hit(); } catch (e) { /* blocked */ }
      };
      var script = document.createElement('script');
      script.async = true;
      script.src = 'https://vk.com/js/api/openapi.js?169';
      document.head.appendChild(script);
    }
  }

  // --- Visit counter -------------------------------------------------------
  // One anonymous "open" event to the HiMeet funnel API per page view. No cookies or personal data:
  // the random browser id hm_fid is the same one the app's funnel uses. Admin → Funnel → "By source"
  // shows landing, landing_chess and landing_diary. Offline or blocked requests are ignored.
  function landingSource(pathname) {
    if (/\/variant-chess\.html$/.test(pathname)) return 'landing_chess';
    if (/\/variant-diary\.html$/.test(pathname)) return 'landing_diary';
    if (/\/landing\/?$/.test(pathname)) return 'landing';
    return '';
  }
  function initVisitCounter() {
    var api = String(site.apiUrl || '').replace(/\/+$/, '');
    if (!api || typeof fetch !== 'function' || !/(^|\.)himeet\.online$/.test(window.location.hostname)) return;
    var src = landingSource(window.location.pathname);
    if (!src) return;
    var g = storageGet('localStorage', 'hm_fid');
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(g)) {
      if (!(window.crypto && window.crypto.getRandomValues)) return;
      var bytes = new Uint8Array(12);
      window.crypto.getRandomValues(bytes);
      g = Array.prototype.map.call(bytes, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      if (!storageSet('localStorage', 'hm_fid', g)) return;
    }
    fetch(api + '/api/funnel', {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ g: g, ev: 'open', detail: '', src: src, lang: String(navigator.language || '').toLowerCase().slice(0, 12) })
    }).catch(function () { /* no network — the page keeps working */ });
  }

  safe(applyLinks);
  safe(initVisitCounter);
  safe(bindText);
  safe(initHeader);
  safe(initReveal);
  safe(initCounter);
  safe(initPromo);
  safe(initLeadForm);
  safe(initExitPopup);
  safe(initSignupTracking);
  safe(initPixels);
})();
