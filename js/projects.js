/**
 * MG Buildcon Pvt Ltd — Projects Sliders, Card Galleries, Fit-Full Framing & Lightbox
 */
document.addEventListener('DOMContentLoaded', () => {
  initFitFullBackdrops();
  initProjectGalleries();
  initHorizontalSliders();
  initProjectFilters();
  initProjectLightbox();
});

function initFitFullBackdrops() {
  document.querySelectorAll('.project-slide').forEach((slide) => {
    const img = slide.querySelector('img');
    if (!img) return;
    const rawSrc = img.getAttribute('src');
    if (rawSrc) {
      const resolvedSrc = img.src || new URL(rawSrc, window.location.href).href;
      slide.style.setProperty('--slide-bg', `url("${resolvedSrc}")`);
    }

    const applyOrientationClass = () => {
      if (!img.naturalWidth || !img.naturalHeight) return;
      const isPortrait = img.naturalHeight > img.naturalWidth;
      slide.classList.toggle('is-portrait', isPortrait);
      slide.classList.toggle('is-landscape', !isPortrait);
    };

    if (img.complete) {
      applyOrientationClass();
    } else {
      img.addEventListener('load', applyOrientationClass, { once: true });
    }
  });
}

function initProjectFilters() {
  const filterButtons = document.querySelectorAll('.filter-pill[data-filter]');
  const cards = document.querySelectorAll('.project-card-v2[data-category]');
  if (!filterButtons.length || !cards.length) return;

  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      filterButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');

      const target = btn.getAttribute('data-filter');
      cards.forEach((card) => {
        const categories = (card.getAttribute('data-category') || '').split(/\s+/);
        card.style.display = (target === 'all' || categories.includes(target)) ? 'flex' : 'none';
      });

      // Reset homepage slider position if filtering inside a slider
      const sliderWrap = btn.closest('.section')?.querySelector('.bx-slider-wrap');
      if (sliderWrap && sliderWrap._resetSlider) {
        sliderWrap._resetSlider();
      }
    });
  });
}

function initHorizontalSliders() {
  document.querySelectorAll('.bx-slider-wrap').forEach((wrap) => {
    const track = wrap.querySelector('.bx-slider-track');
    const prevBtn = wrap.querySelector('.bx-nav-btn.prev');
    const nextBtn = wrap.querySelector('.bx-nav-btn.next');
    const dotsContainer = wrap.querySelector('.bx-dots');
    if (!track) return;

    let currentIndex = 0;
    let autoTimer = null;

    function getVisibleSlides() {
      return Array.from(track.children).filter((el) => el.style.display !== 'none');
    }

    function getPerView() {
      if (window.innerWidth <= 680) return 1;
      if (window.innerWidth <= 1040) return 2;
      return 3;
    }

    function getMaxIndex() {
      const visible = getVisibleSlides().length;
      return Math.max(0, visible - getPerView());
    }

    function renderDots() {
      if (!dotsContainer) return;
      const maxIdx = getMaxIndex();
      dotsContainer.innerHTML = '';
      for (let i = 0; i <= maxIdx; i++) {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'bx-dot' + (i === currentIndex ? ' active' : '');
        dot.setAttribute('aria-label', `Slide ${i + 1}`);
        dot.addEventListener('click', () => {
          currentIndex = i;
          updateSlider();
        });
        dotsContainer.appendChild(dot);
      }
    }

    function updateSlider() {
      const visible = getVisibleSlides();
      const maxIdx = getMaxIndex();
      if (currentIndex > maxIdx) currentIndex = 0;
      if (currentIndex < 0) currentIndex = maxIdx;

      if (visible.length > 0) {
        const firstCard = visible[0];
        const gap = parseFloat(getComputedStyle(track).gap) || 24;
        const stepWidth = firstCard.getBoundingClientRect().width + gap;
        track.style.transform = `translateX(-${currentIndex * stepWidth}px)`;
      }

      if (dotsContainer) {
        Array.from(dotsContainer.children).forEach((d, idx) => {
          d.classList.toggle('active', idx === currentIndex);
        });
      }
    }

    wrap._resetSlider = () => {
      currentIndex = 0;
      renderDots();
      updateSlider();
    };

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        const maxIdx = getMaxIndex();
        currentIndex = currentIndex > 0 ? currentIndex - 1 : maxIdx;
        updateSlider();
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        const maxIdx = getMaxIndex();
        currentIndex = currentIndex < maxIdx ? currentIndex + 1 : 0;
        updateSlider();
      });
    }

    function startAuto() {
      stopAuto();
      autoTimer = setInterval(() => {
        const maxIdx = getMaxIndex();
        if (maxIdx > 0) {
          currentIndex = currentIndex < maxIdx ? currentIndex + 1 : 0;
          updateSlider();
        }
      }, 5000);
    }

    function stopAuto() {
      if (autoTimer) clearInterval(autoTimer);
    }

    wrap.addEventListener('mouseenter', stopAuto);
    wrap.addEventListener('mouseleave', startAuto);
    window.addEventListener('resize', () => {
      renderDots();
      updateSlider();
    });

    renderDots();
    updateSlider();
    startAuto();
  });
}

function initProjectGalleries() {
  document.querySelectorAll('.project-media').forEach((media) => {
    const track = media.querySelector('.project-slides');
    const prevBtn = media.querySelector('.gallery-arrow.prev');
    const nextBtn = media.querySelector('.gallery-arrow.next');
    if (!track) return;

    const total = track.children.length;
    if (total <= 1) {
      if (prevBtn) prevBtn.style.display = 'none';
      if (nextBtn) nextBtn.style.display = 'none';
      return;
    }

    let current = 0;
    const updateSlide = () => {
      track.style.transform = `translateX(-${current * 100}%)`;
    };

    if (prevBtn) {
      prevBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        current = (current - 1 + total) % total;
        updateSlide();
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        current = (current + 1) % total;
        updateSlide();
      });
    }
  });
}

function initProjectLightbox() {
  const lightbox = document.getElementById('projectLightbox');
  const lightboxImg = document.getElementById('lightboxImage');
  const lightboxCaption = document.getElementById('lightboxCaption');
  if (!lightbox || !lightboxImg) return;

  document.querySelectorAll('.project-slide img, .gallery-tile img').forEach((img) => {
    img.style.cursor = 'zoom-in';
    img.addEventListener('click', () => {
      lightboxImg.src = img.src;
      lightboxImg.alt = img.alt;
      if (lightboxCaption) lightboxCaption.textContent = img.alt || '';
      lightbox.classList.add('active');
    });
  });

  const closeBtn = lightbox.querySelector('.lightbox-close');
  if (closeBtn) {
    closeBtn.addEventListener('click', () => lightbox.classList.remove('active'));
  }

  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) lightbox.classList.remove('active');
  });
}
