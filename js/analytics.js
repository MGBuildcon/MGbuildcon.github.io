/**
 * MG Buildcon Pvt Ltd — Google Analytics 4 (gtag.js) & GTM KPI Tracking Module
 *
 * SETUP INSTRUCTIONS:
 * 1. Log in to Google Analytics (analytics.google.com) under your MG Buildcon account.
 * 2. Create a GA4 Property -> Web Stream for your domain (https://mgbuildcon.in).
 * 3. Copy your Measurement ID (format: G-DYK1NRLFQZ).
 * 4. Replace 'G-DYK1NRLFQZ' in the HTML <head> gtag snippet and below with your real ID.
 * 5. In GA4 Admin -> Events, mark 'generate_lead', 'whatsapp_click', 'phone_call_click',
 *    'calculator_used', and 'contact_form_submit' as Key Events (Conversions).
 */
(function () {
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function () {
      window.dataLayer.push(arguments);
    };
  }

  const MG_TRACKING = {
    ga4Id: 'G-DYK1NRLFQZ',
    gtmId: 'GTM-T5B2C3K4',
    adsConversionId: '' // Optional: e.g. 'AW-XXXXXXXXXX/label'
  };

  function trackEvent(eventName, params = {}) {
    const payload = {
      ...params,
      page_path: window.location.pathname,
      page_title: document.title
    };

    const gtmLoaded = Boolean(window.google_tag_manager && window.google_tag_manager[MG_TRACKING.gtmId]);

    if (gtmLoaded) {
      // GTM container fires GA4 Event - Conversion KPIs / Engagement KPIs from dataLayer
      try {
        window.dataLayer.push({
          event: eventName,
          ...payload
        });
      } catch (_) {}
    } else if (document.readyState !== 'complete') {
      // Page is still loading so gtm.js may not have finished initializing yet; queue for GTM
      try {
        window.dataLayer.push({
          event: eventName,
          ...payload
        });
      } catch (_) {}
    } else {
      // Fallback directly to gtag.js only if GTM was blocked or unavailable after page load
      try {
        window.gtag('event', eventName, payload);
      } catch (_) {}
    }
  }

  function trackConversion(eventName, params = {}) {
    trackEvent(eventName, params);
    if (MG_TRACKING.adsConversionId) {
      try {
        window.gtag('event', 'conversion', {
          send_to: MG_TRACKING.adsConversionId,
          ...params
        });
      } catch (_) {}
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindOutboundAndContactClicks();
    bindUiEngagementKPIs();
    bindScrollDepthKPIs();
  });

  function bindOutboundAndContactClicks() {
    document.addEventListener('click', (e) => {
      const link = e.target.closest('a');
      if (!link) return;
      const href = link.getAttribute('href') || '';

      // WhatsApp click tracking
      if (href.includes('wa.me')) {
        let loc = 'inline_link';
        if (link.closest('.floating-social-stack')) loc = 'floating_button';
        else if (link.closest('.site-footer')) loc = 'footer';
        else if (link.closest('.calc-result-panel')) loc = 'calculator_cta';
        else if (link.closest('#heroFormStatus')) loc = 'hero_form_status';
        else if (link.closest('#modalFormStatus')) loc = 'modal_form_status';

        trackConversion('whatsapp_click', {
          click_location: loc,
          link_url: href
        });
      }

      // Phone call click tracking
      if (href.startsWith('tel:')) {
        let loc = 'inline_link';
        if (link.closest('.site-header')) loc = 'header';
        else if (link.closest('.site-footer')) loc = 'footer';
        else if (link.closest('.page-hero')) loc = 'page_hero';
        else if (link.closest('.contact-detail-box')) loc = 'contact_card';

        trackConversion('phone_call_click', {
          click_location: loc,
          phone_number: href.replace('tel:', '')
        });
      }

      // Instagram social click tracking
      if (href.includes('instagram.com')) {
        let loc = 'inline_link';
        if (link.closest('.site-header')) loc = 'header_pill';
        else if (link.closest('.floating-social-stack')) loc = 'floating_button';
        else if (link.closest('.site-footer')) loc = 'footer';

        trackEvent('instagram_click', {
          click_location: loc
        });
      }

      // Email click tracking
      if (href.startsWith('mailto:')) {
        trackEvent('email_click', {
          email_address: href.replace('mailto:', '').split('?')[0]
        });
      }
    });
  }

  function bindUiEngagementKPIs() {
    // Track Get Quote modal open & package enquiry buttons
    document.querySelectorAll('[data-open-quote]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pkg = btn.getAttribute('data-package') || '';
        const source = btn.classList.contains('sticky-quote-tab')
          ? 'sticky_tab'
          : btn.classList.contains('nav-cta')
            ? 'header_cta'
            : pkg
              ? 'package_card'
              : 'page_cta';

        trackEvent('quote_modal_open', {
          trigger_source: source,
          selected_package: pkg || 'none'
        });

        if (pkg) {
          trackEvent('package_enquire_click', {
            package_name: pkg
          });
        }
      });
    });

    // Track package spec accordion expansion
    document.querySelectorAll('.pkg-acc-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pkgName = btn.closest('.pkg-card')?.querySelector('h3')?.textContent.trim() || 'Unknown';
        const specTitle = btn.textContent.trim();
        trackEvent('package_spec_toggle', {
          package_name: pkgName,
          spec_category: specTitle
        });
      });
    });

    // Track interactive 6-step process stepper clicks
    document.querySelectorAll('.process-step-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        trackEvent('process_step_click', {
          step_number: tab.getAttribute('data-step'),
          step_label: tab.textContent.trim()
        });
      });
    });

    // Track project/department filter clicks
    document.querySelectorAll('.filter-pill[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        trackEvent('project_filter_click', {
          filter_category: btn.getAttribute('data-filter')
        });
      });
    });

    // Track FAQ opens
    document.querySelectorAll('.faq-trigger').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = btn.closest('.faq-item-v2');
        if (item && !item.classList.contains('open')) {
          trackEvent('faq_expand', {
            question: btn.textContent.trim().slice(0, 100)
          });
        }
      });
    });
  }

  function bindScrollDepthKPIs() {
    const thresholds = [25, 50, 75, 90];
    const fired = new Set();

    const checkScroll = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) return;
      const pct = Math.round((window.scrollY / docHeight) * 100);

      thresholds.forEach((mark) => {
        if (pct >= mark && !fired.has(mark)) {
          fired.add(mark);
          trackEvent('scroll_depth', {
            percent_scrolled: mark
          });
        }
      });
    };

    window.addEventListener('scroll', checkScroll, { passive: true });
  }

  window.MGAnalytics = {
    trackEvent,
    trackConversion,
    config: MG_TRACKING
  };
})();
