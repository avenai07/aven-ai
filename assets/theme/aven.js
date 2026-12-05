/*! Aven Theme — optional behaviours. Vanilla JS, no dependencies, ~4 KB minified.
 *  Everything degrades gracefully: without this file the design still works,
 *  you just lose the scroll reveals, glass switching, menu and counters.
 *
 *  For zero flash-of-content, also paste this in <head>:
 *    <script>document.documentElement.classList.add('aven-js')</script>
 */
(() => {
  'use strict';
  const d = document, root = d.documentElement;
  root.classList.add('aven-js');
  const $$ = (s, c = d) => Array.from(c.querySelectorAll(s));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasIO = 'IntersectionObserver' in window;
  const ready = (fn) => (d.readyState === 'loading' ? d.addEventListener('DOMContentLoaded', fn) : fn());

  /* 1 ─ Scroll reveal: <div data-reveal="up|left|right|scale|blur|clip|fade|line"> ─────────── */
  function reveal() {
    if (d.body.hasAttribute('data-aven-auto-reveal')) {
      $$('main > section:not(.home-hero):not(.hero):not(.not-found) .container > *')
        .forEach((el) => el.hasAttribute('data-reveal') || el.setAttribute('data-reveal', ''));
    }
    $$('[data-stagger]').forEach((p) =>
      Array.from(p.children).forEach((c, i) => {
        c.style.setProperty('--i', i);
        if (!c.hasAttribute('data-reveal')) c.setAttribute('data-reveal', '');
      }));
    const els = $$('[data-reveal]:not(.is-in)');
    if (!els.length) return;
    if (reduce || !hasIO) return els.forEach((el) => el.classList.add('is-in'));

    const revealInView = () => {
      const vh = window.innerHeight || root.clientHeight || 800;
      $$('[data-reveal]:not(.is-in)').forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top <= vh + 90 && rect.bottom >= -120) {
          el.classList.add('is-in');
        }
      });
    };

    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { rootMargin: '80px 0px 100px 0px', threshold: 0 });
    els.forEach((el) => io.observe(el));

    revealInView();
    if (!root.dataset.avenRevealScroll) {
      root.dataset.avenRevealScroll = '1';
      addEventListener('scroll', revealInView, { passive: true });
      addEventListener('resize', revealInView, { passive: true });
    }
    setTimeout(revealInView, 350);
  }

  /* 2 ─ Header: compact on scroll, optional hide-on-scroll-down, glass flips light/dark ───────── */
  function header() {
    const h = d.querySelector('.site-header');
    const bar = h && h.querySelector('.header-bar');
    if (!h || !bar) return;
    let last = scrollY, queued = false;
    const update = () => {
      queued = false;
      const y = scrollY;
      h.classList.toggle('is-scrolled', y > 8);
      if (h.hasAttribute('data-autohide') && !d.body.classList.contains('menu-open')) {
        h.classList.toggle('is-hidden', y > last && y > 240);
      }
      last = y;
      const r = bar.getBoundingClientRect();
      const under = d.elementsFromPoint(innerWidth / 2, r.top + r.height / 2)
        .find((el) => !el.closest('.site-header') && el.closest('.paper, .sand, .dark, .ember'));
      const section = under && under.closest('.paper, .sand, .dark, .ember');
      if (section) {
        const light = !section.matches('.dark, .ember');
        bar.classList.toggle('glass--light', light);
        bar.classList.toggle('glass--dark', !light);
      }
    };
    if (!bar.dataset.avenHeaderBound) {
      bar.dataset.avenHeaderBound = '1';
      const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
      addEventListener('scroll', onScroll, { passive: true });
      addEventListener('resize', onScroll);
    }
    update();
  }

  /* 3 ─ Full-screen mobile menu: [data-menu-toggle] opens #mobile-menu, Esc closes, Tab is trapped */
  function menu() {
    const btn = d.querySelector('[data-menu-toggle]');
    const panel = btn && d.getElementById(btn.getAttribute('aria-controls') || 'mobile-menu');
    if (!btn || !panel || btn.dataset.avenMenuBound) return;
    btn.dataset.avenMenuBound = '1';
    const items = () => $$('a[href], button:not([disabled])', panel);
    const set = (open) => {
      btn.setAttribute('aria-expanded', String(open));
      panel.classList.toggle('is-open', open);
      panel.inert = !open;
      d.body.classList.toggle('menu-open', open);
      d.body.style.overflow = open ? 'hidden' : '';
      (open ? items()[0] : btn)?.focus({ preventScroll: true });
    };
    panel.inert = true;
    btn.addEventListener('click', () => set(btn.getAttribute('aria-expanded') !== 'true'));
    $$('[data-menu-close], a[href]', panel).forEach((el) => el.addEventListener('click', () => set(false)));
    if (!root.dataset.avenMenuKeyBound) {
      root.dataset.avenMenuKeyBound = '1';
      d.addEventListener('keydown', (e) => {
        const activePanel = d.getElementById('mobile-menu');
        const activeBtn = d.querySelector('[data-menu-toggle]');
        if (!activePanel || !activePanel.classList.contains('is-open')) return;
        const closeNow = () => {
          activeBtn?.setAttribute('aria-expanded', 'false');
          activePanel.classList.remove('is-open');
          activePanel.inert = true;
          d.body.classList.remove('menu-open');
          d.body.style.overflow = '';
          activeBtn?.focus({ preventScroll: true });
        };
        if (e.key === 'Escape') return closeNow();
        if (e.key !== 'Tab') return;
        const list = $$('a[href], button:not([disabled])', activePanel);
        if (!list.length) return;
        const first = list[0], lastEl = list[list.length - 1];
        if (e.shiftKey && d.activeElement === first) { e.preventDefault(); lastEl.focus(); }
        else if (!e.shiftKey && d.activeElement === lastEl) { e.preventDefault(); first.focus(); }
      });
      matchMedia('(min-width: 861px)').addEventListener('change', (m) => {
        if (!m.matches) return;
        const activePanel = d.getElementById('mobile-menu');
        const activeBtn = d.querySelector('[data-menu-toggle]');
        if (activePanel && activePanel.classList.contains('is-open')) {
          activeBtn?.setAttribute('aria-expanded', 'false');
          activePanel.classList.remove('is-open');
          activePanel.inert = true;
          d.body.classList.remove('menu-open');
          d.body.style.overflow = '';
        }
      });
    }
  }

  /* 4 ─ Count-up numbers: <span data-count="1200" data-prefix="$" data-suffix="+">1,200+</span> ─ */
  function counters() {
    const els = $$('[data-count]');
    if (!els.length) return;
    const fmt = (el, v, dec) => (el.dataset.prefix || '') +
      v.toLocaleString(undefined, { minimumFractionDigits: dec, maximumFractionDigits: dec }) + (el.dataset.suffix || '');
    const decimals = (el) => (el.dataset.count.split('.')[1] || '').length;
    if (reduce || !hasIO) return els.forEach((el) => (el.textContent = fmt(el, parseFloat(el.dataset.count), decimals(el))));
    els.forEach((el) => (el.textContent = fmt(el, 0, decimals(el))));
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      const el = e.target, end = parseFloat(el.dataset.count), dec = decimals(el), t0 = performance.now(), dur = +el.dataset.duration || 1800;
      const tick = (t) => {
        const p = Math.min((t - t0) / dur, 1);
        el.textContent = fmt(el, end * (1 - Math.pow(1 - p, 4)), dec);
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }), { threshold: 0.4 });
    els.forEach((el) => io.observe(el));
  }

  /* 5 ─ Marquee: duplicates the .marquee__group once so the loop is seamless ─────────────────── */
  function marquee() {
    $$('.marquee').forEach((m) => {
      const g = m.querySelector('.marquee__group');
      if (!g || m.dataset.ready) return;
      const clone = g.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      m.appendChild(clone);
      m.dataset.ready = '1';
    });
  }

  /* 6 ─ Cursor spotlight: <div data-spotlight> ─────────────────────────────────────────────── */
  function spotlight() {
    $$('[data-spotlight]').forEach((el) => el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', e.clientX - r.left + 'px');
      el.style.setProperty('--my', e.clientY - r.top + 'px');
    }, { passive: true }));
  }

  /* 7 ─ Form validation: <form data-validate novalidate>. Uses native constraints
         (required, type="email", minlength) and the theme's error styling.
         Listen for the result:  form.addEventListener('aven:submit', e => { …send(e.detail.data)…;
         form.dataset.state = 'success' | 'failure' })                                          */
  function forms() {
    const ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5m0 3.500v.01"/></svg>';
    const message = (el) => {
      const v = el.validity;
      if (v.valid) return '';
      if (el.dataset.error) return el.dataset.error;
      if (v.valueMissing) return 'This field is required.';
      if (v.typeMismatch) return el.type === 'email' ? 'Enter a valid email address.' : 'Enter a valid value.';
      if (v.tooShort) return `Write at least ${el.minLength} characters.`;
      return el.validationMessage;
    };
    const show = (el) => {
      const field = el.closest('.form-field') || el.parentElement;
      field.querySelector('.field-error')?.remove();
      const text = message(el);
      el.toggleAttribute('aria-invalid', !!text);
      if (text) el.setAttribute('aria-invalid', 'true');
      else el.removeAttribute('aria-invalid');
      if (!text) return el.removeAttribute('aria-describedby');
      const p = d.createElement('p');
      p.className = 'field-error';
      p.id = (el.id || el.name) + '-error';
      p.innerHTML = ICON + ' ';
      p.append(text);
      field.appendChild(p);
      el.setAttribute('aria-describedby', p.id);
    };
    $$('form[data-validate]').forEach((form) => {
      if (form.dataset.avenFormBound) return;
      form.dataset.avenFormBound = '1';
      form.noValidate = true;
      const fields = () => $$('input, textarea, select', form).filter((el) => el.willValidate);
      form.addEventListener('input', (e) => { if (form.dataset.state === 'error' && e.target.willValidate) show(e.target); });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        fields().forEach(show);
        const bad = fields().find((el) => !el.validity.valid);
        if (bad) { form.dataset.state = 'error'; return bad.focus(); }
        form.dataset.state = 'sending';
        form.dispatchEvent(new CustomEvent('aven:submit', { bubbles: true, detail: { form, data: Object.fromEntries(new FormData(form)) } }));
      });
    });
  }

  /* Public helpers: Aven.toast('Saved!', 'success') ─────────────────────────────────────────── */
  window.Aven = {
    toast(text, kind = 'info', ms = 4200) {
      const t = d.createElement('div');
      t.className = `toast alert alert--${kind} glass glass--light`;
      t.setAttribute('role', 'status');
      t.textContent = text;
      d.body.appendChild(t);
      setTimeout(() => { t.classList.add('is-leaving'); setTimeout(() => t.remove(), 450); }, ms);
    },
    refresh() { reveal(); header(); menu(); marquee(); spotlight(); counters(); forms(); },   // call after injecting new DOM
  };

  ready(() => { reveal(); header(); menu(); counters(); marquee(); spotlight(); forms(); });
})();
