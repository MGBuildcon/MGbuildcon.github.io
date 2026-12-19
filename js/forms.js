/**
 * MG Buildcon Pvt Ltd — Direct WhatsApp Quote, Contact & Careers Handlers
 */
document.addEventListener('DOMContentLoaded', () => {
  bindDirectWhatsAppQuote('heroQuoteForm', 'heroFormStatus');
  bindDirectWhatsAppQuote('modalQuoteForm', 'modalFormStatus');
  bindContactForm();
  bindCareersForm();
});

const FORMSPREE_ENDPOINT = 'https://formspree.io/f/mjkwpzed';
const WHATSAPP_NUMBER = '919880166879';

function buildFullQuoteMessage(formData) {
  const name = (formData.get('name') || '').toString().trim();
  const phone = (formData.get('phone') || '').toString().trim();
  const email = (formData.get('email') || '').toString().trim();
  const location = (formData.get('location') || '').toString().trim();
  const plotSize = (formData.get('plotSize') || '').toString().trim();
  const budget = (formData.get('budget') || '').toString().trim();
  const pkg = (formData.get('package') || '').toString().trim();

  const lines = [
    'Hello *MG Buildcon Pvt Ltd*,',
    'I would like to request an instant construction quotation with my details below:',
    '',
    `*Name:* ${name}`,
    `*Mobile:* +91 ${phone}`,
  ];

  if (email) lines.push(`*Email:* ${email}`);
  if (location) lines.push(`*Plot Location:* ${location}`);
  if (plotSize) lines.push(`*Plot Size:* ${plotSize}`);
  if (budget) lines.push(`*Estimated Budget:* ${budget}`);
  if (pkg) lines.push(`*Selected Package:* ${pkg}`);

  lines.push('', 'Please share the floor plan consultation & itemized estimate.');
  return lines.join('\n');
}

function bindDirectWhatsAppQuote(formId, statusId) {
  const form = document.getElementById(formId);
  const statusEl = document.getElementById(statusId);
  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const formData = new FormData(form);
    const name = (formData.get('name') || '').toString().trim();
    const phone = (formData.get('phone') || '').toString().trim();

    if (!name || phone.replace(/\D/g, '').length < 8) {
      showStatus(statusEl, 'error', 'Please enter your full name and a valid 10-digit mobile number.');
      return;
    }

    const fullMessage = buildFullQuoteMessage(formData);
    const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(fullMessage)}`;

    if (window.MGAnalytics) {
      window.MGAnalytics.trackConversion('generate_lead', {
        lead_source: formId,
        plot_location: (formData.get('location') || '').toString().trim(),
        plot_size: (formData.get('plotSize') || '').toString().trim(),
        budget_or_package: (formData.get('package') || formData.get('budget') || '').toString().trim()
      });
      window.MGAnalytics.trackConversion('whatsapp_click', {
        click_location: formId === 'heroQuoteForm' ? 'hero_quote_submit' : 'modal_quote_submit'
      });
    }

    // Open WhatsApp directly with the full pre-filled message
    window.open(waUrl, '_blank', 'noopener');

    // Also fire Formspree asynchronously without blocking WhatsApp redirect
    try {
      fetch(FORMSPREE_ENDPOINT, {
        method: 'POST',
        body: formData,
        headers: { Accept: 'application/json' },
        keepalive: true
      }).catch(() => {});
    } catch (_) {}

    showStatus(
      statusEl,
      'success',
      `<i class="fab fa-whatsapp"></i> Opening WhatsApp with your complete quote details for <strong>${name}</strong>. <a href="${waUrl}" target="_blank" rel="noopener" style="text-decoration:underline;font-weight:700;">Click here if WhatsApp didn't open →</a>`
    );
  });
}

function bindContactForm() {
  const form = document.getElementById('contactForm');
  const statusEl = document.getElementById('contactFormStatus');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(form);
    const first = (formData.get('firstName') || '').toString().trim();
    const last = (formData.get('lastName') || '').toString().trim();
    const phone = (formData.get('phone') || '').toString().trim();
    const email = (formData.get('email') || '').toString().trim();
    const message = (formData.get('message') || '').toString().trim();

    const waText = encodeURIComponent(
      `Hello *MG Buildcon*, I am reaching out from your Contact page:\n*Name:* ${first} ${last}\n*Phone:* ${phone}\n*Email:* ${email}\n*Message:* ${message}`
    );
    const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${waText}`;

    try {
      await fetch(FORMSPREE_ENDPOINT, {
        method: 'POST',
        body: formData,
        headers: { Accept: 'application/json' }
      });
    } catch (_) {}

    if (window.MGAnalytics) {
      window.MGAnalytics.trackConversion('contact_form_submit', {
        form_id: 'contactForm'
      });
    }

    showStatus(
      statusEl,
      'success',
      `<i class="fas fa-check-circle"></i> Thank you, <strong>${first}</strong>! Your message is ready. <a href="${waUrl}" target="_blank" rel="noopener" style="text-decoration:underline;font-weight:700;">Send directly on WhatsApp →</a>`
    );
  });
}

function bindCareersForm() {
  const form = document.getElementById('jobApplicationForm');
  const statusEl = document.getElementById('careersFormStatus');
  const positionSelect = document.getElementById('positionSelect');
  const deptFilters = document.querySelectorAll('.filter-pill[data-department]');
  const jobCards = document.querySelectorAll('.job-card[data-department]');

  if (deptFilters.length && jobCards.length) {
    deptFilters.forEach((btn) => {
      btn.addEventListener('click', () => {
        deptFilters.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const dept = btn.getAttribute('data-department');
        jobCards.forEach((card) => {
          card.style.display = (dept === 'all' || card.getAttribute('data-department') === dept) ? 'flex' : 'none';
        });
      });
    });
  }

  document.querySelectorAll('.apply-btn[data-job]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const job = btn.getAttribute('data-job');
      if (positionSelect && job) {
        positionSelect.value = job;
      }
      if (window.MGAnalytics) {
        window.MGAnalytics.trackEvent('job_application_click', {
          job_title: job
        });
      }
      const applySection = document.getElementById('apply-form');
      if (applySection) {
        applySection.scrollIntoView({ behavior: 'smooth' });
      }
    });
  });

  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('applicantName')?.value.trim() || 'Candidate';
    const position = positionSelect?.value || 'Construction Role';
    const phone = document.getElementById('applicantPhone')?.value.trim() || '';
    const note = document.getElementById('applicantNote')?.value.trim() || '';

    if (window.MGAnalytics) {
      window.MGAnalytics.trackConversion('job_application_submit', {
        job_title: position
      });
    }

    const subject = encodeURIComponent(`Job Application: ${position} — ${name}`);
    const body = encodeURIComponent(
      `Dear Hiring Manager,\n\nI am applying for the ${position} position at MG Buildcon Pvt Ltd.\nName: ${name}\nPhone: ${phone}\nExperience: ${note}\n\nPlease find my resume attached.\n\nBest regards,\n${name}`
    );

    const waText = encodeURIComponent(
      `Hello MG Buildcon HR,\nI am applying for *${position}*.\n*Name:* ${name}\n*Phone:* ${phone}\n*Note:* ${note}`
    );

    showStatus(
      statusEl,
      'success',
      `<i class="fas fa-check-circle"></i> Application ready for <strong>${position}</strong>! <a href="mailto:mgbuildcon2025@gmail.com?subject=${subject}&body=${body}" style="text-decoration:underline;font-weight:700;">Email Resume to HR</a> or <a href="https://wa.me/${WHATSAPP_NUMBER}?text=${waText}" target="_blank" rel="noopener" style="text-decoration:underline;font-weight:700;">Send on WhatsApp →</a>`
    );
  });
}

function showStatus(el, type, html) {
  if (!el) return;
  el.className = `form-status-msg ${type}`;
  el.innerHTML = html;
}
