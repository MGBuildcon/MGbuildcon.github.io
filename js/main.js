/**
 * MG Buildcon Pvt Ltd — Core UI & Interactive Components
 */
document.addEventListener('DOMContentLoaded', () => {
  initPageLoader();
  initHeroBgSlider();
  initHeaderScroll();
  initMobileNav();
  initPackageAccordions();
  initProcessStepper();
  initFaqAccordions();
  initQuoteModal();
});

function initPageLoader() {
  const loader = document.querySelector('.mg-loader');
  if (!loader) return;

  const hideLoader = () => {
    setTimeout(() => {
      loader.classList.add('fade-out');
      setTimeout(() => loader.remove(), 450);
    }, 950);
  };

  if (document.readyState === 'complete') {
    hideLoader();
  } else {
    window.addEventListener('load', hideLoader, { once: true });
    setTimeout(() => {
      if (document.body.contains(loader)) {
        loader.classList.add('fade-out');
        setTimeout(() => loader.remove(), 450);
      }
    }, 2000);
  }
}

function initHeroBgSlider() {
  const slides = document.querySelectorAll('.hero-bg-slide');
  const dots = document.querySelectorAll('.hero-slider-dot');
  if (!slides.length) return;

  let current = 0;
  let timer = null;

  function showSlide(index) {
    current = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => slide.classList.toggle('active', i === current));
    dots.forEach((dot, i) => dot.classList.toggle('active', i === current));
  }

  function startAuto() {
    if (timer) clearInterval(timer);
    timer = setInterval(() => showSlide(current + 1), 4500);
  }

  dots.forEach((dot, idx) => {
    dot.addEventListener('click', () => {
      showSlide(idx);
      startAuto();
    });
  });

  startAuto();
}

function initHeaderScroll() {
  const header = document.querySelector('.site-header');
  if (!header) return;

  const onScroll = () => {
    header.classList.toggle('scrolled', window.scrollY > 30);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

function initMobileNav() {
  const hamburger = document.querySelector('.hamburger');
  const navMenu = document.querySelector('.nav-menu');
  const dropdowns = document.querySelectorAll('.nav-item.dropdown');

  if (!hamburger || !navMenu) return;

  hamburger.addEventListener('click', () => {
    const isOpen = navMenu.classList.toggle('active');
    const icon = hamburger.querySelector('i');
    if (icon) {
      icon.classList.toggle('fa-bars', !isOpen);
      icon.classList.toggle('fa-times', isOpen);
    }
  });

  dropdowns.forEach((item) => {
    const trigger = item.querySelector('.nav-link');
    if (!trigger) return;
    trigger.addEventListener('click', (e) => {
      if (window.innerWidth <= 1040) {
        e.preventDefault();
        item.classList.toggle('open');
      }
    });
  });

  document.addEventListener('click', (e) => {
    if (window.innerWidth <= 1040 && !e.target.closest('.navbar') && navMenu.classList.contains('active')) {
      navMenu.classList.remove('active');
      const icon = hamburger.querySelector('i');
      if (icon) {
        icon.classList.add('fa-bars');
        icon.classList.remove('fa-times');
      }
    }
  });
}

function initPackageAccordions() {
  const accButtons = document.querySelectorAll('.pkg-acc-btn');
  accButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.pkg-acc-item');
      if (!item) return;
      item.classList.toggle('open');
    });
  });
}

function initProcessStepper() {
  const stepTabs = document.querySelectorAll('.process-step-tab');
  const detailCard = document.getElementById('processDetailCard');
  if (!stepTabs.length || !detailCard) return;

  const stepsData = {
    1: {
      badge: 'Step 01 of 06 • Free Consultation',
      title: 'Raise a Request & Share Your Plot Vision',
      desc: 'Tell us your plot location, dimensions, floor requirements, and budget. Our senior project advisor connects within 2 hours to schedule a complimentary site evaluation anywhere in Bengaluru.',
      checks: [
        'Free site visit & feasibility check',
        'Preliminary budget estimation',
        'Floor plan requirement brief',
        'Transparent package comparison'
      ],
      ctaText: 'Book Free Site Visit',
      ctaAction: 'open-quote',
      icon: 'fa-phone-volume',
      visualTitle: 'Zero-Obligation Discovery',
      visualSub: 'Response within 2 business hours'
    },
    2: {
      badge: 'Step 02 of 06 • Technical Assessment',
      title: 'Meet Our Structural & Design Experts',
      desc: 'Visit our Jayanagar 4th Block office or meet our engineers on site. Review soil considerations, setback bylaws (BBMP/BDA), Vastu alignment, and real material samples.',
      checks: [
        'BBMP & local setback guidance',
        '100% Vastu-aligned planning',
        'Material brand & grade samples',
        'Dedicated civil engineer briefing'
      ],
      ctaText: 'Schedule Expert Meet',
      ctaAction: 'open-quote',
      icon: 'fa-compass-drafting',
      visualTitle: 'On-Site Soil & Bylaw Audit',
      visualSub: 'Tailored for 20x30, 30x40 & 40x60 plots'
    },
    3: {
      badge: 'Step 03 of 06 • Fixed Price Contract',
      title: 'Receive Architectural Plans & Transparent Quote',
      desc: 'We deliver custom 2D floor plans, 3D elevation renders, and a line-by-line Bill of Quantities (BOQ). Every steel brand, cement grade, and fitting allowance is locked in writing.',
      checks: [
        'Custom 2D & 3D elevation renders',
        'Itemized zero-hidden-cost BOQ',
        'Stage-wise payment schedule',
        'Price-lock protection guarantee'
      ],
      ctaText: 'View Turnkey Packages',
      ctaHref: '#packages',
      icon: 'fa-file-signature',
      visualTitle: '100% Price Transparency',
      visualSub: 'Zero surprise escalations mid-build'
    },
    4: {
      badge: 'Step 04 of 06 • Permits & Mobilization',
      title: 'Plan Sanctions, Approvals & Site Setup',
      desc: 'Our in-house team handles structural drawings, municipal approvals, BESCOM/BWSSB temporary connections, borewell marking, and site mobilization before excavation begins.',
      checks: [
        'Architectural & structural GFCs',
        'BBMP sanction plan assistance',
        'Temporary power & water setup',
        'In-house labour mobilization'
      ],
      ctaText: 'Explore Architecture',
      ctaHref: 'archii.html',
      icon: 'fa-stamp',
      visualTitle: 'Zero Subcontractor Policy',
      visualSub: 'Executed by MG Buildcon in-house teams'
    },
    5: {
      badge: 'Step 05 of 06 • Track & Quality Audit',
      title: 'Precision Execution with 154+ Quality Checks',
      desc: 'From foundation PCC and plinth beams to slab curing and luxury finishes, our site engineers verify 154 quality checkpoints and share regular photo/video updates on WhatsApp.',
      checks: [
        '154 stage-wise quality inspections',
        'Concrete cube & steel checks',
        'Regular site photo & video logs',
        'Dedicated site engineer supervision'
      ],
      ctaText: 'See Completed Projects',
      ctaHref: 'project.html',
      icon: 'fa-hard-hat',
      visualTitle: '154-Point Quality Audit',
      visualSub: 'Daily engineer supervision on site'
    },
    6: {
      badge: 'Step 06 of 06 • Handover & Warranty',
      title: 'On-Time Key Handover & Post-Build Warranty',
      desc: 'After thorough plumbing pressure testing, electrical load checks, and deep cleaning, we hand over your dream home keys with structural warranty coverage and complete as-built drawings.',
      checks: [
        'Final 154-point handover sign-off',
        'Up to 5-year construction warranty',
        'Electrical & plumbing as-built docs',
        'Dedicated post-handover support'
      ],
      ctaText: 'Start Your Build Today',
      ctaAction: 'open-quote',
      icon: 'fa-key',
      visualTitle: 'Guaranteed On-Time Move-In',
      visualSub: 'Backed by MG Buildcon warranty'
    }
  };

  function renderStep(stepNum) {
    const data = stepsData[stepNum];
    if (!data) return;

    const checksHtml = data.checks
      .map((item) => `<li><i class="fas fa-check-circle"></i> ${item}</li>`)
      .join('');

    const ctaHtml = data.ctaAction === 'open-quote'
      ? `<button type="button" class="btn btn-primary" data-open-quote>${data.ctaText} <i class="fas fa-arrow-right"></i></button>`
      : `<a href="${data.ctaHref}" class="btn btn-primary">${data.ctaText} <i class="fas fa-arrow-right"></i></a>`;

    detailCard.innerHTML = `
      <div class="process-detail-content">
        <span class="process-detail-badge">${data.badge}</span>
        <h3>${data.title}</h3>
        <p>${data.desc}</p>
        <ul class="process-checklist">${checksHtml}</ul>
        ${ctaHtml}
      </div>
      <div class="process-visual-box">
        <div class="process-visual-icon"><i class="fas ${data.icon}"></i></div>
        <strong>${data.visualTitle}</strong>
        <span>${data.visualSub}</span>
      </div>
    `;

    // Rebind quote modal button if dynamically rendered
    detailCard.querySelectorAll('[data-open-quote]').forEach((btn) => {
      btn.addEventListener('click', () => openQuoteModal());
    });
  }

  stepTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      stepTabs.forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      renderStep(tab.getAttribute('data-step'));
    });
  });
}

function initFaqAccordions() {
  const triggers = document.querySelectorAll('.faq-trigger');
  triggers.forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const item = trigger.closest('.faq-item-v2');
      if (!item) return;

      const wasOpen = item.classList.contains('open');
      const container = item.closest('.faq-list');
      if (container) {
        container.querySelectorAll('.faq-item-v2.open').forEach((openItem) => {
          openItem.classList.remove('open');
        });
      }
      if (!wasOpen) {
        item.classList.add('open');
      }
    });
  });
}

function openQuoteModal(packageName) {
  const modal = document.getElementById('quoteModal');
  if (!modal) return;
  if (packageName) {
    const pkgSelect = modal.querySelector('#modalPackage');
    if (pkgSelect) {
      pkgSelect.value = packageName;
    }
  }
  modal.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closeQuoteModal() {
  const modal = document.getElementById('quoteModal');
  if (!modal) return;
  modal.classList.remove('active');
  document.body.style.overflow = '';
}

function initQuoteModal() {
  const modal = document.getElementById('quoteModal');
  if (!modal) return;

  document.querySelectorAll('[data-open-quote]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const pkg = btn.getAttribute('data-package') || '';
      openQuoteModal(pkg);
    });
  });

  const closeBtn = modal.querySelector('.modal-close');
  if (closeBtn) {
    closeBtn.addEventListener('click', closeQuoteModal);
  }

  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeQuoteModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('active')) {
      closeQuoteModal();
    }
  });
}

window.MGBuildconUI = {
  openQuoteModal,
  closeQuoteModal
};
