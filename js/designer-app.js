(function () {
  window.MGStudio = window.MGStudio || {};
  const {
    createBlankProject, nextId, StudioState,
    deleteProjectFromDB, exportProjectJsonBlob, listProjectsFromDB,
    loadPreferences, readProjectJsonFile, savePreferences, saveProjectToDB,
    calculateDetailedEstimate, formatCurrencyINR, generateMaterialCsv,
    Planner2D, Engine3D,
    buildCompletePdfReport, buildWhatsAppEnquiryMessage, captureAllViews,
    exportCompleteZipPackage, triggerDownload
  } = window.MGStudio;

/**
 * MG Buildcon 3D Studio — Main Application Controller
 * Orchestrates all 8 stages, Konva 2D, Three.js 3D, Estimator, IndexedDB & Exports.
 */

let catalog = null;
let pricing = null;
let state = null;
let planner2d = null;
let engine3d = null;
let currentStage = 'plot';
let prefs = loadPreferences();
let matSearch = '';
let matCatFilter = 'All';
let furnCatFilter = 'All';

const toastEl = document.getElementById('studioToast');
function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toastEl.classList.remove('show'), 3200);
}

async function boot() {
  if (window.location.protocol.startsWith('http')) {
    try {
      const [catRes, priceRes] = await Promise.all([
        fetch('data/catalog.json?v=20261219'),
        fetch('data/pricing.json?v=20261219')
      ]);
      if (catRes.ok && priceRes.ok) {
        catalog = await catRes.json();
        pricing = await priceRes.json();
      }
    } catch (_) {}
  }
  if (!catalog) catalog = window.MGStudio.CATALOG;
  if (!pricing) pricing = window.MGStudio.PRICING;

  const freshProject = createBlankProject('Residential', 'Individual House');
  state = new StudioState(freshProject);
  const titleEl = document.getElementById('projectTitleInput');
  if (titleEl) titleEl.value = freshProject.projectName;

  planner2d = new Planner2D('konvaContainer', state, {
    onSelectRoom: (roomId) => {
      state.selectedRoomId = roomId;
      state.selectedWallId = null;
      state.selectedFurnitureId = null;
      if (roomId) {
        const fl = state.getActiveFloor();
        const rm = fl?.rooms.find((r) => r.id === roomId);
        const fIdx = state.project.floors.findIndex((f) => f.floorId === fl.floorId);
        if (rm) engine3d?.focusOnRoom(rm, fIdx);
      }
      renderInspector();
    },
    onSelectWall: (wallId) => {
      state.selectedWallId = wallId;
      state.selectedRoomId = null;
      state.selectedFurnitureId = null;
      renderInspector();
    },
    onSelectFurniture: (furnId) => {
      state.selectedFurnitureId = furnId;
      state.selectedRoomId = null;
      state.selectedWallId = null;
      renderInspector();
    },
    onAddWall: ({ x1, y1, x2, y2 }) => {
      state.mutate((p) => {
        const fl = p.floors.find((f) => f.floorId === state.activeFloorId);
        fl?.walls.push({
          id: nextId('wl'),
          type: 'internal',
          x1, y1, x2, y2,
          thickness: 0.4,
          height: p.building.floorHeight || 10,
          material: 'wl-paint-alabaster',
          color: '#F7F4EF'
        });
      }, 'wall_added');
      showToast('Wall added!');
    },
    onPlaceDoor: (wallId, offset) => {
      const res = state.validateAndAddOpening(state.activeFloorId, 'door', {
        wallId,
        type: 'Single Door',
        offset,
        width: 3.5,
        height: 7.0,
        color: '#7B4F32',
        material: 'fn-natural-wood'
      });
      if (!res.ok) showToast(res.error);
      else showToast('Door placed on wall.');
    },
    onPlaceWindow: (wallId, offset) => {
      const res = state.validateAndAddOpening(state.activeFloorId, 'window', {
        wallId,
        type: 'Sliding Window',
        offset,
        width: 4.5,
        height: 4.5,
        sillHeight: 3.0,
        color: '#BAE6FD'
      });
      if (!res.ok) showToast(res.error);
      else showToast('Window placed on wall.');
    },
    onNotify: showToast,
    onWarn: showToast
  });

  engine3d = new Engine3D('threeContainer', state, catalog, {
    onSelectRoom: (roomId, floorId) => {
      if (floorId) state.activeFloorId = floorId;
      state.selectedRoomId = roomId;
      state.selectedWallId = null;
      state.selectedFurnitureId = null;
      syncFloorDropdowns();
      planner2d.render();
      renderInspector();
    },
    onSelectFurniture: (furnId) => {
      state.selectedFurnitureId = furnId;
      state.selectedRoomId = null;
      state.selectedWallId = null;
      planner2d.render();
      renderInspector();
    },
    onCollisionWarning: (msg) => {
      const el = document.getElementById('collisionBanner');
      if (!el) return;
      if (msg) {
        el.textContent = `Placement Warning: ${msg}`;
        el.style.display = 'block';
      } else {
        el.style.display = 'none';
      }
    }
  });

  state.subscribe(() => {
    refreshEstimateHeader();
    syncFloorDropdowns();
    planner2d.render();
    engine3d.rebuild();
    renderInspector();
    if (['estimate', 'floorplan', 'structure'].includes(currentStage)) {
      renderLeftStage();
    }
    saveProjectToDB(state.project).catch(() => {});
  });

  bindGlobalEvents();
  syncFloorDropdowns();
  refreshEstimateHeader();
  renderLeftStage();
  renderInspector();

  if (window.MGAnalytics) {
    window.MGAnalytics.trackEvent('designer_studio_opened', {
      category: state.project.building.category
    });
  }
}

function refreshEstimateHeader() {
  const est = calculateDetailedEstimate(state.project, pricing, prefs.packageTier || 'standard');
  state.project.estimate = { currency: est.currency, packageTier: est.packageTier, total: est.totalCost, breakdown: est.categories };
  const totalEl = document.getElementById('liveEstimateTotal');
  const sqftEl = document.getElementById('liveBuiltUpBadge');
  if (totalEl) totalEl.textContent = formatCurrencyINR(est.totalCost);
  if (sqftEl) sqftEl.textContent = `${est.totalBuiltUpSqft.toLocaleString('en-IN')} sq.ft.`;
  const projTitle = document.getElementById('projectTitleInput');
  if (projTitle && projTitle.value !== state.project.projectName) {
    projTitle.value = state.project.projectName;
  }
}

function syncFloorDropdowns() {
  const sel = document.getElementById('activeFloorSelect');
  const filter3d = document.getElementById('threeFloorFilter');
  if (sel) {
    sel.innerHTML = state.project.floors
      .map((f) => `<option value="${f.floorId}" ${f.floorId === state.activeFloorId ? 'selected' : ''}>${f.floorName}</option>`)
      .join('');
  }
  if (filter3d) {
    const prev = filter3d.value;
    const floorOpts = state.project.floors
      .map((f) => `<option value="${f.floorId}">${f.floorName} Only</option>`)
      .join('');
    filter3d.innerHTML = `
      <option value="all">Entire Building</option>
      ${floorOpts}
      <option value="interior_only">Interior Only</option>
      <option value="exterior_only">Exterior Only</option>
    `;
    if ([...filter3d.options].some((o) => o.value === prev)) filter3d.value = prev;
  }
}

function bindGlobalEvents() {
  document.getElementById('projectTitleInput')?.addEventListener('input', (e) => {
    state.project.projectName = e.target.value || 'My Dream Building';
  });

  document.getElementById('btnUndo')?.addEventListener('click', () => {
    if (!state.undo()) showToast('Nothing to undo.');
  });
  document.getElementById('btnRedo')?.addEventListener('click', () => {
    if (!state.redo()) showToast('Nothing to redo.');
  });

  document.getElementById('btnSaveLocal')?.addEventListener('click', async () => {
    state.project.projectId = state.project.projectId || nextId('MG');
    await saveProjectToDB(state.project);
    showToast(`Saved "${state.project.projectName}" to browser IndexedDB.`);
  });

  document.getElementById('btnOpenSaved')?.addEventListener('click', openSavedModal);
  document.getElementById('closeSavedModal')?.addEventListener('click', () => {
    document.getElementById('savedProjectsModal').classList.remove('open');
  });

  document.getElementById('importJsonInput')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const loaded = await readProjectJsonFile(file);
      state.setProject(loaded);
      planner2d.fitToView();
      engine3d.setViewPreset('isometric');
      showToast(`Imported "${loaded.projectName}" successfully!`);
    } catch (err) {
      showToast(err.message || 'Failed to import JSON.');
    }
    e.target.value = '';
  });

  // Stage Tabs
  document.querySelectorAll('#stageTabs .stage-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('#stageTabs .stage-tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      currentStage = tab.getAttribute('data-stage');
      renderLeftStage();
    });
  });

  // View Mode Switch (2D | Split | 3D)
  document.querySelectorAll('[data-viewmode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-viewmode]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const mode = btn.getAttribute('data-viewmode');
      const split = document.getElementById('canvasSplit');
      split.className = `canvas-split mode-${mode}`;
      setTimeout(() => {
        planner2d.resize();
        planner2d.fitToView();
        engine3d.resize();
      }, 40);
    });
  });

  // 2D Tool Mode
  document.querySelectorAll('[data-tool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-tool]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      planner2d.setToolMode(btn.getAttribute('data-tool'));
    });
  });

  document.getElementById('activeFloorSelect')?.addEventListener('change', (e) => {
    state.activeFloorId = e.target.value;
    state.selectedRoomId = null;
    planner2d.render();
    renderInspector();
  });

  document.getElementById('btnZoomIn2D')?.addEventListener('click', () => planner2d.zoom(1.18));
  document.getElementById('btnZoomOut2D')?.addEventListener('click', () => planner2d.zoom(0.85));
  document.getElementById('btnFit2D')?.addEventListener('click', () => planner2d.fitToView());
  document.getElementById('btnToggleFullscreen')?.addEventListener('click', () => {
    const vp = document.getElementById('studioViewport');
    if (!document.fullscreenElement) vp.requestFullscreen?.();
    else document.exitFullscreen?.();
  });

  // 3D Camera & Mode Controls
  document.querySelectorAll('[data-cam]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-cam]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      engine3d.setViewPreset(btn.getAttribute('data-cam'));
    });
  });

  document.getElementById('btnCutaway')?.addEventListener('click', (e) => {
    const next = !engine3d.cutaway;
    e.currentTarget.classList.toggle('active', next);
    engine3d.setCutaway(next);
  });

  document.getElementById('btnWalkthrough')?.addEventListener('click', (e) => {
    const next = !engine3d.walkthrough;
    e.currentTarget.classList.toggle('active', next);
    engine3d.setWalkthrough(next);
    if (next) showToast('Walkthrough Mode ON: Use W/A/S/D or Arrow keys + drag to look.');
  });

  document.getElementById('btnDayNight')?.addEventListener('click', (e) => {
    const nextDay = !engine3d.isDay;
    e.currentTarget.textContent = nextDay ? 'Night' : 'Day';
    e.currentTarget.classList.toggle('active', !nextDay);
    engine3d.setDayNight(nextDay);
  });

  document.getElementById('threeFloorFilter')?.addEventListener('change', (e) => {
    engine3d.setViewFilter(e.target.value);
  });

  // WhatsApp & Completion Modal
  document.getElementById('btnFinishWhatsapp')?.addEventListener('click', openWhatsappModal);
  document.getElementById('closeWaModal')?.addEventListener('click', () => {
    document.getElementById('whatsappModal').classList.remove('open');
  });
  document.getElementById('modalBtnEdit')?.addEventListener('click', () => {
    document.getElementById('whatsappModal').classList.remove('open');
  });
  document.getElementById('modalBtnZip')?.addEventListener('click', handleZipExport);
  document.getElementById('modalBtnPdf')?.addEventListener('click', handlePdfExport);

  document.getElementById('studioWhatsappForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const est = calculateDetailedEstimate(state.project, pricing, prefs.packageTier || 'standard');
    const customer = {
      name: document.getElementById('waCustName').value.trim(),
      phone: document.getElementById('waCustPhone').value.trim(),
      location: document.getElementById('waCustLoc').value.trim(),
      email: document.getElementById('waCustEmail').value.trim(),
      budget: document.getElementById('waCustBudget').value.trim(),
      consultTime: document.getElementById('waCustTime').value.trim()
    };
    const msg = buildWhatsAppEnquiryMessage(state.project, est, catalog, customer);
    const url = `https://wa.me/919880166879?text=${encodeURIComponent(msg)}`;
    if (window.MGAnalytics) {
      window.MGAnalytics.trackConversion('generate_lead', {
        lead_source: '3d_studio_whatsapp',
        plot_location: customer.location,
        plot_size: `${state.project.plot.width}x${state.project.plot.length}`,
        budget_or_package: est.packageTier
      });
    }
    window.open(url, '_blank', 'noopener');
  });
}

function openWhatsappModal() {
  const est = calculateDetailedEstimate(state.project, pricing, prefs.packageTier || 'standard');
  const bInput = document.getElementById('waCustBudget');
  if (bInput && !bInput.value) bInput.value = formatCurrencyINR(est.totalCost);
  document.getElementById('whatsappModal').classList.add('open');
}

async function openSavedModal() {
  const modal = document.getElementById('savedProjectsModal');
  const listEl = document.getElementById('savedProjectsList');
  const projects = await listProjectsFromDB();
  if (!projects.length) {
    listEl.innerHTML = '<p style="font-size:0.9rem;color:var(--st-muted);">No saved projects found yet. Click Save to store your current design in browser IndexedDB.</p>';
  } else {
    listEl.innerHTML = projects
      .map((p) => `
        <div class="panel-card" style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;gap:10px;">
          <div>
            <strong>${p.projectName}</strong>
            <div style="font-size:0.76rem;color:var(--st-muted);">${p.building?.category} (${p.plot?.width}x${p.plot?.length}) • ${p.floors?.length} floor(s)</div>
          </div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="st-btn st-btn-primary" data-load-proj="${p.projectId}">Load</button>
            <button type="button" class="st-btn st-btn-light" data-del-proj="${p.projectId}"><i class="fas fa-trash"></i></button>
          </div>
        </div>
      `)
      .join('');

    listEl.querySelectorAll('[data-load-proj]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = projects.find((x) => x.projectId === btn.getAttribute('data-load-proj'));
        if (found) {
          state.setProject(found);
          planner2d.fitToView();
          modal.classList.remove('open');
          showToast(`Loaded "${found.projectName}".`);
        }
      });
    });
    listEl.querySelectorAll('[data-del-proj]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await deleteProjectFromDB(btn.getAttribute('data-del-proj'));
        openSavedModal();
      });
    });
  }
  modal.classList.add('open');
}

function handlePdfExport() {
  const est = calculateDetailedEstimate(state.project, pricing, prefs.packageTier || 'standard');
  const views = captureAllViews(planner2d, engine3d);
  const customer = {
    name: document.getElementById('waCustName')?.value.trim(),
    location: document.getElementById('waCustLoc')?.value.trim(),
    phone: document.getElementById('waCustPhone')?.value.trim()
  };
  const doc = buildCompletePdfReport(state.project, est, catalog, views, customer);
  doc.save(`${state.project.projectName.replace(/[^a-z0-9]+/gi, '-')}-report.pdf`);
  if (window.MGAnalytics) window.MGAnalytics.trackEvent('designer_export', { format: 'pdf' });
  showToast('Complete PDF report downloaded!');
}

async function handleZipExport() {
  showToast('Bundling complete ZIP (JSON, PDF, CSV, PNGs, GLB)...');
  const est = calculateDetailedEstimate(state.project, pricing, prefs.packageTier || 'standard');
  await exportCompleteZipPackage(state.project, est, catalog, planner2d, engine3d);
  if (window.MGAnalytics) window.MGAnalytics.trackEvent('designer_export', { format: 'zip' });
  showToast('Complete ZIP package downloaded!');
}

/* ==========================================================================
   Left Stage Panel Renderers (Modules 1 to 8)
   ========================================================================== */
function renderLeftStage() {
  const panel = document.getElementById('leftStagePanel');
  if (!panel || !state || !catalog) return;
  const p = state.project;

  if (currentStage === 'plot') {
    const catOpts = catalog.categories.map((c) => `<option value="${c.id}" ${p.building.category === c.id ? 'selected' : ''}>${c.name}</option>`).join('');
    const activeCat = catalog.categories.find((c) => c.id === p.building.category) || catalog.categories[0];
    const typeOpts = activeCat.types.map((t) => `<option value="${t}" ${p.building.type === t ? 'selected' : ''}>${t}</option>`).join('');

    panel.innerHTML = `
      <div class="panel-card">
        <h4>Building Category &amp; Type</h4>
        <div class="st-field">
          <label>Building Category</label>
          <select id="inpCat" class="st-input">${catOpts}</select>
        </div>
        <div class="st-field">
          <label>Building Type</label>
          <select id="inpType" class="st-input">${typeOpts}</select>
        </div>
        <button type="button" id="btnApplyTemplate" class="st-btn st-btn-light" style="width:100%;justify-content:center;">Reset / Start Fresh Blank Canvas</button>
      </div>

      <div class="panel-card">
        <h4>Plot &amp; Site Dimensions</h4>
        <div class="form-row-2">
          <div class="st-field"><label>Width</label><input id="inpPlotW" type="number" class="st-input" value="${p.plot.width}" min="10"></div>
          <div class="st-field"><label>Length</label><input id="inpPlotL" type="number" class="st-input" value="${p.plot.length}" min="10"></div>
        </div>
        <div class="form-row-2">
          <div class="st-field">
            <label>Units</label>
            <select id="inpUnits" class="st-input">
              <option value="feet" ${p.units === 'feet' ? 'selected' : ''}>Feet (ft)</option>
              <option value="metres" ${p.units === 'metres' ? 'selected' : ''}>Metres (m)</option>
            </select>
          </div>
          <div class="st-field">
            <label>Plot Shape</label>
            <select id="inpShape" class="st-input">
              <option value="rectangle" ${p.plot.shape === 'rectangle' ? 'selected' : ''}>Rectangle</option>
              <option value="square" ${p.plot.shape === 'square' ? 'selected' : ''}>Square</option>
              <option value="l-shape" ${p.plot.shape === 'l-shape' ? 'selected' : ''}>L-Shape</option>
            </select>
          </div>
        </div>
        <div class="form-row-2">
          <div class="st-field">
            <label>Road Facing</label>
            <select id="inpRoadDir" class="st-input">
              ${['North', 'South', 'East', 'West'].map((d) => `<option value="${d}" ${p.plot.roadDirection === d ? 'selected' : ''}>${d}</option>`).join('')}
            </select>
          </div>
          <div class="st-field">
            <label>Road Width</label>
            <input id="inpRoadW" type="number" class="st-input" value="${p.plot.roadWidth}" min="10">
          </div>
        </div>
        <div class="form-row-2">
          <div class="st-field">
            <label>Road Sides</label>
            <select id="inpRoadSides" class="st-input">${[1, 2, 3, 4].map((n) => `<option value="${n}" ${p.plot.roadSides == n ? 'selected' : ''}>${n} Side(s)</option>`).join('')}</select>
          </div>
          <div class="st-field">
            <label>Site Slope</label>
            <select id="inpSlope" class="st-input">
              <option value="Flat" ${p.plot.slope === 'Flat' ? 'selected' : ''}>Flat</option>
              <option value="Sloped" ${p.plot.slope === 'Sloped' ? 'selected' : ''}>Sloped</option>
            </select>
          </div>
        </div>
      </div>

      <div class="panel-card">
        <h4>Setbacks &amp; Obstacles</h4>
        <div class="form-row-2">
          <div class="st-field"><label>Front</label><input id="sbFront" type="number" step="0.5" class="st-input" value="${p.plot.setbacks.front}"></div>
          <div class="st-field"><label>Rear</label><input id="sbRear" type="number" step="0.5" class="st-input" value="${p.plot.setbacks.rear}"></div>
          <div class="st-field"><label>Left</label><input id="sbLeft" type="number" step="0.5" class="st-input" value="${p.plot.setbacks.left}"></div>
          <div class="st-field"><label>Right</label><input id="sbRight" type="number" step="0.5" class="st-input" value="${p.plot.setbacks.right}"></div>
        </div>
        <div style="display:flex;gap:6px;">
          <button type="button" id="btnAddTreeObs" class="st-btn st-btn-light" style="flex:1;">+ Tree Obstacle</button>
          <button type="button" id="btnClearObs" class="st-btn st-btn-light">Clear</button>
        </div>
      </div>
    `;

    document.getElementById('inpCat').addEventListener('change', (e) => {
      const cat = catalog.categories.find((c) => c.id === e.target.value);
      state.mutate((proj) => {
        proj.building.category = e.target.value;
        proj.building.type = cat?.types?.[0] || 'Custom';
      });
      renderLeftStage();
    });
    document.getElementById('inpType').addEventListener('change', (e) => {
      state.mutate((proj) => { proj.building.type = e.target.value; });
    });
    document.getElementById('btnApplyTemplate').addEventListener('click', () => {
      const fresh = createBlankProject(state.project.building.category, state.project.building.type);
      state.setProject(fresh);
      const tEl = document.getElementById('projectTitleInput');
      if (tEl) tEl.value = fresh.projectName;
      planner2d.fitToView();
      engine3d.setViewPreset('isometric');
      showToast(`Started fresh blank ${fresh.building.category} canvas!`);
    });

    const bindPlotNum = (id, fn) => {
      document.getElementById(id)?.addEventListener('change', (e) => {
        state.mutate((proj) => fn(proj, parseFloat(e.target.value) || 0));
        planner2d.fitToView();
      });
    };
    bindPlotNum('inpPlotW', (proj, v) => { proj.plot.width = Math.max(10, v); if (proj.plot.shape === 'square') proj.plot.length = proj.plot.width; });
    bindPlotNum('inpPlotL', (proj, v) => { proj.plot.length = Math.max(10, v); });
    bindPlotNum('inpRoadW', (proj, v) => { proj.plot.roadWidth = Math.max(8, v); });
    bindPlotNum('sbFront', (proj, v) => { proj.plot.setbacks.front = Math.max(0, v); });
    bindPlotNum('sbRear', (proj, v) => { proj.plot.setbacks.rear = Math.max(0, v); });
    bindPlotNum('sbLeft', (proj, v) => { proj.plot.setbacks.left = Math.max(0, v); });
    bindPlotNum('sbRight', (proj, v) => { proj.plot.setbacks.right = Math.max(0, v); });

    document.getElementById('inpUnits')?.addEventListener('change', (e) => {
      state.mutate((proj) => { proj.units = e.target.value; });
    });
    document.getElementById('inpShape')?.addEventListener('change', (e) => {
      state.mutate((proj) => {
        proj.plot.shape = e.target.value;
        if (e.target.value === 'square') proj.plot.length = proj.plot.width;
      });
      planner2d.fitToView();
    });
    document.getElementById('inpRoadDir')?.addEventListener('change', (e) => {
      state.mutate((proj) => { proj.plot.roadDirection = e.target.value; proj.plot.orientation = e.target.value; });
    });
    document.getElementById('inpRoadSides')?.addEventListener('change', (e) => {
      state.mutate((proj) => { proj.plot.roadSides = parseInt(e.target.value, 10); });
    });
    document.getElementById('inpSlope')?.addEventListener('change', (e) => {
      state.mutate((proj) => { proj.plot.slope = e.target.value; });
    });
    document.getElementById('btnAddTreeObs')?.addEventListener('click', () => {
      state.mutate((proj) => {
        proj.plot.obstacles.push({ id: nextId('obs'), type: 'Tree', x: 4, y: 4 });
      });
    });
    document.getElementById('btnClearObs')?.addEventListener('click', () => {
      state.mutate((proj) => { proj.plot.obstacles = []; });
    });
  }

  else if (currentStage === 'structure') {
    panel.innerHTML = `
      <div class="panel-card">
        <h4>Floors Management (${p.floors.length})</h4>
        <div style="display:flex;gap:6px;margin-bottom:10px;">
          <button type="button" id="btnAddFloor" class="st-btn st-btn-primary" style="flex:1;">+ Add Floor</button>
          <button type="button" id="btnDupFloor" class="st-btn st-btn-light" style="flex:1;">Duplicate Floor</button>
        </div>
        ${p.floors.map((f) => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 8px;background:#fff;border:1px solid var(--st-border);border-radius:6px;margin-bottom:5px;font-size:0.8rem;">
            <strong>${f.floorName} (${f.rooms.length} rooms)</strong>
            ${p.floors.length > 1 ? `<button type="button" class="st-btn st-btn-light" data-rm-floor="${f.floorId}" style="padding:3px 7px;"><i class="fas fa-trash"></i></button>` : ''}
          </div>
        `).join('')}
      </div>

      <div class="panel-card">
        <h4>Structure &amp; Features</h4>
        <div class="form-row-2">
          <div class="st-field"><label>Floor Height</label><input id="inpFloorH" type="number" class="st-input" value="${p.building.floorHeight}" min="8" max="20"></div>
          <div class="st-field">
            <label>Roof Type</label>
            <select id="inpRoof" class="st-input">
              ${catalog.roofTypes.map((r) => `<option value="${r}" ${p.building.roofType === r ? 'selected' : ''}>${r}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="st-field">
          <label>Staircase Type</label>
          <select id="inpStair" class="st-input">
            ${['Dog-Legged RCC', 'Spiral Steel', 'L-Shaped Open', 'Floating Cantilever'].map((s) => `<option value="${s}" ${p.building.staircaseType === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </div>
        <label class="st-check"><input type="checkbox" id="chkLift" ${p.building.hasLift ? 'checked' : ''}> Include Passenger Lift</label>
        <label class="st-check"><input type="checkbox" id="chkBalcony" ${p.building.hasBalcony ? 'checked' : ''}> Front Balconies</label>
        <label class="st-check"><input type="checkbox" id="chkPool" ${p.building.swimmingPool ? 'checked' : ''}> Swimming Pool</label>
        <label class="st-check"><input type="checkbox" id="chkWall" ${p.building.compoundWall ? 'checked' : ''}> Compound Wall</label>
        <label class="st-check"><input type="checkbox" id="chkGate" ${p.building.mainGate ? 'checked' : ''}> Main Gate</label>
        <label class="st-check"><input type="checkbox" id="chkTerraceGarden" ${p.building.terraceGarden ? 'checked' : ''}> Terrace Garden</label>
      </div>
    `;

    document.getElementById('btnAddFloor').addEventListener('click', () => {
      state.mutate((proj) => {
        const n = proj.floors.length;
        const base = proj.floors[0];
        const newFl = {
          floorId: nextId('flr'),
          floorName: `Floor ${n}`,
          levelIndex: n,
          rooms: JSON.parse(JSON.stringify(base?.rooms || [])).map((r) => ({ ...r, id: nextId('rm') })),
          walls: JSON.parse(JSON.stringify(base?.walls || [])).map((w) => ({ ...w, id: nextId('wl') })),
          doors: [],
          windows: []
        };
        proj.floors.push(newFl);
        state.activeFloorId = newFl.floorId;
      });
      showToast('New floor added!');
    });

    document.getElementById('btnDupFloor').addEventListener('click', () => {
      const cur = state.getActiveFloor();
      if (!cur) return;
      state.mutate((proj) => {
        const wallMap = {};
        const newWalls = cur.walls.map((w) => {
          const nid = nextId('wl');
          wallMap[w.id] = nid;
          return { ...w, id: nid };
        });
        const newFl = {
          floorId: nextId('flr'),
          floorName: `${cur.floorName} Copy`,
          levelIndex: proj.floors.length,
          rooms: cur.rooms.map((r) => ({ ...r, id: nextId('rm') })),
          walls: newWalls,
          doors: cur.doors.map((d) => ({ ...d, id: nextId('dr'), wallId: wallMap[d.wallId] || d.wallId })),
          windows: cur.windows.map((wn) => ({ ...wn, id: nextId('wn'), wallId: wallMap[wn.wallId] || wn.wallId }))
        };
        proj.floors.push(newFl);
        const furnCopies = proj.interior.furniture
          .filter((f) => f.floorId === cur.floorId)
          .map((f) => ({ ...f, id: nextId('furn'), floorId: newFl.floorId }));
        proj.interior.furniture.push(...furnCopies);
        state.activeFloorId = newFl.floorId;
      });
      showToast('Active floor duplicated!');
    });

    panel.querySelectorAll('[data-rm-floor]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const fid = btn.getAttribute('data-rm-floor');
        state.mutate((proj) => {
          proj.floors = proj.floors.filter((f) => f.floorId !== fid);
          proj.interior.furniture = proj.interior.furniture.filter((f) => f.floorId !== fid);
          if (state.activeFloorId === fid) state.activeFloorId = proj.floors[0]?.floorId;
        });
      });
    });

    document.getElementById('inpFloorH').addEventListener('change', (e) => {
      state.mutate((proj) => { proj.building.floorHeight = Math.max(8, parseFloat(e.target.value) || 10); });
    });
    document.getElementById('inpRoof').addEventListener('change', (e) => {
      state.mutate((proj) => { proj.building.roofType = e.target.value; });
    });
    document.getElementById('inpStair').addEventListener('change', (e) => {
      state.mutate((proj) => { proj.building.staircaseType = e.target.value; });
    });
    const bindChk = (id, key) => {
      document.getElementById(id)?.addEventListener('change', (e) => {
        state.mutate((proj) => { proj.building[key] = e.target.checked; });
      });
    };
    bindChk('chkLift', 'hasLift');
    bindChk('chkBalcony', 'hasBalcony');
    bindChk('chkPool', 'swimmingPool');
    bindChk('chkWall', 'compoundWall');
    bindChk('chkGate', 'mainGate');
    bindChk('chkTerraceGarden', 'terraceGarden');
  }

  else if (currentStage === 'floorplan') {
    const cat = catalog.categories.find((c) => c.id === p.building.category) || catalog.categories[0];
    const roomList = [...cat.defaultRooms, 'Custom Space'];

    panel.innerHTML = `
      <div class="panel-card">
        <h4>Room Library (${p.building.category})</h4>
        <div class="catalog-grid">
          ${roomList.map((rName) => {
            const def = catalog.roomDefaults[rName] || { w: 12, l: 10, color: '#EFE6DD' };
            return `
              <button type="button" class="catalog-item-btn" data-add-room="${rName}">
                <strong>+ ${rName}</strong>
                <span>${def.w} × ${def.l} ${p.units === 'metres' ? 'm' : 'ft'}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>

      <div class="panel-card">
        <h4>2D Planner Settings</h4>
        <label class="st-check"><input type="checkbox" id="chkSnap" ${prefs.snapGrid ? 'checked' : ''}> Snap to 0.5 Grid</label>
        <label class="st-check"><input type="checkbox" id="chkDims" ${prefs.showDimensions ? 'checked' : ''}> Show Room Dimensions</label>
        <p style="font-size:0.75rem;color:var(--st-muted);margin-top:6px;">
          Tip: Click any room in 2D to drag, resize corners, or rotate. Use "+ Door" or "+ Window" and click directly on a wall segment.
        </p>
      </div>
    `;

    panel.querySelectorAll('[data-add-room]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rName = btn.getAttribute('data-add-room');
        const def = catalog.roomDefaults[rName] || { w: 12, l: 10, color: '#EFE6DD' };
        state.mutate((proj) => {
          const fl = proj.floors.find((f) => f.floorId === state.activeFloorId);
          if (!fl) return;
          const newRm = {
            id: nextId('rm'),
            name: rName,
            category: rName,
            x: proj.plot.setbacks.left + 1,
            y: proj.plot.setbacks.front + 1,
            width: def.w,
            length: def.l,
            rotation: 0,
            color: def.color,
            flooring: proj.interior.materials.flooring,
            wallFinish: proj.interior.materials.wallFinish,
            ceiling: proj.interior.materials.ceiling
          };
          fl.rooms.push(newRm);
          state.selectedRoomId = newRm.id;
        });
        showToast(`Added ${rName} to active floor.`);
      });
    });

    document.getElementById('chkSnap')?.addEventListener('change', (e) => {
      prefs.snapGrid = e.target.checked;
      savePreferences(prefs);
      planner2d.setOptions({ snapGrid: prefs.snapGrid });
    });
    document.getElementById('chkDims')?.addEventListener('change', (e) => {
      prefs.showDimensions = e.target.checked;
      savePreferences(prefs);
      planner2d.setOptions({ showDimensions: prefs.showDimensions });
    });
  }

  else if (currentStage === 'interiors') {
    const furnCats = ['All', ...new Set(catalog.furniture.map((f) => f.category))];
    const filteredFurn = catalog.furniture.filter((f) => furnCatFilter === 'All' || f.category === furnCatFilter);

    const matCats = ['All', 'Flooring', 'Wall Finishes', 'Ceiling', 'Furniture Materials'];
    const filteredMats = catalog.materials.filter((m) =>
      (matCatFilter === 'All' || m.category === matCatFilter) &&
      (!matSearch || m.name.toLowerCase().includes(matSearch.toLowerCase()))
    );

    panel.innerHTML = `
      <div class="panel-card">
        <h4>Furniture &amp; Object Library</h4>
        <div class="st-field">
          <select id="selFurnCat" class="st-input">
            ${furnCats.map((c) => `<option value="${c}" ${furnCatFilter === c ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </div>
        <div class="catalog-grid">
          ${filteredFurn.map((f) => `
            <button type="button" class="catalog-item-btn" data-add-furn="${f.id}">
              <strong>+ ${f.name}</strong>
              <span>${f.dims.w}×${f.dims.d} ft • ₹${(f.price / 1000).toFixed(0)}k</span>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="panel-card">
        <h4>Material &amp; Finish Catalogue</h4>
        <input type="text" id="inpMatSearch" class="st-input" placeholder="Search marble, teak, tiles..." value="${matSearch}" style="margin-bottom:6px;">
        <select id="selMatCat" class="st-input" style="margin-bottom:8px;">
          ${matCats.map((c) => `<option value="${c}" ${matCatFilter === c ? 'selected' : ''}>${c}</option>`).join('')}
        </select>
        <div style="max-height:240px;overflow-y:auto;">
          ${filteredMats.map((m) => `
            <div class="mat-swatch" data-apply-mat="${m.id}" data-mat-cat="${m.category}">
              <span class="mat-color-dot" style="background:${m.color};"></span>
              <div style="flex:1;">
                <strong>${m.name}</strong>
                <div style="font-size:0.68rem;color:var(--st-muted);">${m.category} • ₹${m.priceSqft}/sq.ft.</div>
              </div>
              <span style="font-size:0.7rem;color:var(--st-primary);font-weight:700;">Apply</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    document.getElementById('selFurnCat')?.addEventListener('change', (e) => {
      furnCatFilter = e.target.value;
      renderLeftStage();
    });

    panel.querySelectorAll('[data-add-furn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const obj = catalog.furniture.find((f) => f.id === btn.getAttribute('data-add-furn'));
        if (!obj) return;
        const fl = state.getActiveFloor();
        const targetRoom = fl?.rooms.find((r) => r.id === state.selectedRoomId) || fl?.rooms[0];
        const px = targetRoom ? targetRoom.x + targetRoom.width / 2 : p.plot.width / 2;
        const pz = targetRoom ? targetRoom.y + targetRoom.length / 2 : p.plot.length / 2;

        state.mutate((proj) => {
          const item = {
            id: nextId('furn'),
            objectId: obj.id,
            name: obj.name,
            geom: obj.geom,
            floorId: state.activeFloorId,
            roomId: targetRoom?.id || null,
            x: +px.toFixed(1),
            y: 0,
            z: +pz.toFixed(1),
            rotation: 0,
            width: obj.dims.w,
            height: obj.dims.h,
            depth: obj.dims.d,
            color: obj.color,
            material: 'fn-natural-wood',
            price: obj.price,
            rule: obj.rule,
            locked: false
          };
          proj.interior.furniture.push(item);
          state.selectedFurnitureId = item.id;
        });
        showToast(`Placed ${obj.name}.`);
      });
    });

    document.getElementById('inpMatSearch')?.addEventListener('input', (e) => {
      matSearch = e.target.value;
      renderLeftStage();
    });
    document.getElementById('selMatCat')?.addEventListener('change', (e) => {
      matCatFilter = e.target.value;
      renderLeftStage();
    });

    panel.querySelectorAll('[data-apply-mat]').forEach((el) => {
      el.addEventListener('click', () => {
        const matId = el.getAttribute('data-apply-mat');
        const catName = el.getAttribute('data-mat-cat');
        state.mutate((proj) => {
          if (state.selectedFurnitureId && catName === 'Furniture Materials') {
            const f = proj.interior.furniture.find((x) => x.id === state.selectedFurnitureId);
            if (f) f.material = matId;
          } else if (state.selectedRoomId) {
            const fl = proj.floors.find((f) => f.floorId === state.activeFloorId);
            const rm = fl?.rooms.find((r) => r.id === state.selectedRoomId);
            if (rm) {
              if (catName === 'Flooring') rm.flooring = matId;
              else if (catName === 'Wall Finishes') rm.wallFinish = matId;
              else if (catName === 'Ceiling') rm.ceiling = matId;
            }
          } else {
            if (catName === 'Flooring') proj.interior.materials.flooring = matId;
            else if (catName === 'Wall Finishes') proj.interior.materials.wallFinish = matId;
            else if (catName === 'Ceiling') proj.interior.materials.ceiling = matId;
          }
        });
        showToast('Material applied!');
      });
    });
  }

  else if (currentStage === 'exterior') {
    const extMats = catalog.materials.filter((m) => m.category === 'Wall Finishes');
    panel.innerHTML = `
      <div class="panel-card">
        <h4>Exterior Style &amp; Facade</h4>
        <div class="st-field">
          <label>Architectural Style</label>
          <select id="selExtStyle" class="st-input">
            ${catalog.exteriorStyles.map((s) => `<option value="${s}" ${p.exterior.style === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </div>
        <div class="st-field">
          <label>Facade Finish / Cladding</label>
          <select id="selExtMat" class="st-input">
            ${extMats.map((m) => `<option value="${m.id}" ${p.exterior.frontMaterial === m.id ? 'selected' : ''}>${m.name}</option>`).join('')}
          </select>
        </div>
        <div class="st-field">
          <label>Balcony Railing</label>
          <select id="selRailing" class="st-input">
            ${['Glass Railing', 'Metal Railing', 'Concrete Railing'].map((r) => `<option value="${r}" ${p.exterior.railingType === r ? 'selected' : ''}>${r}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="panel-card">
        <h4>Landscaping &amp; Outdoor Features</h4>
        <label class="st-check"><input type="checkbox" id="chkGarden" ${p.exterior.garden ? 'checked' : ''}> Lawn &amp; Garden Landscaping</label>
        <div style="display:flex;gap:6px;margin-top:8px;">
          <button type="button" id="btnAddLandTree" class="st-btn st-btn-primary" style="flex:1;">+ Add Canopy Tree</button>
          <button type="button" id="btnClearLand" class="st-btn st-btn-light">Clear Trees</button>
        </div>
      </div>
    `;

    document.getElementById('selExtStyle')?.addEventListener('change', (e) => {
      state.mutate((proj) => { proj.exterior.style = e.target.value; });
    });
    document.getElementById('selExtMat')?.addEventListener('change', (e) => {
      state.mutate((proj) => { proj.exterior.frontMaterial = e.target.value; });
    });
    document.getElementById('selRailing')?.addEventListener('change', (e) => {
      state.mutate((proj) => { proj.exterior.railingType = e.target.value; });
    });
    document.getElementById('chkGarden')?.addEventListener('change', (e) => {
      state.mutate((proj) => { proj.exterior.garden = e.target.checked; });
    });
    document.getElementById('btnAddLandTree')?.addEventListener('click', () => {
      state.mutate((proj) => {
        proj.exterior.landscaping.push({
          id: nextId('land'),
          type: 'Tree',
          x: +(Math.random() * (proj.plot.width - 4) + 2).toFixed(1),
          y: +(Math.random() * (proj.plot.length - 4) + 2).toFixed(1)
        });
      });
    });
    document.getElementById('btnClearLand')?.addEventListener('click', () => {
      state.mutate((proj) => { proj.exterior.landscaping = []; });
    });
  }

  else if (currentStage === 'mep') {
    const layers = Object.keys(catalog.mepItems);
    panel.innerHTML = `
      <div class="disclaimer-box">
        <strong>Visual Planning Only:</strong> Electrical, plumbing, HVAC, smart &amp; sustainability markers are conceptual layout guides and are not validated engineering designs.
      </div>
      <div class="panel-card">
        <h4>Toggle Planning Layers</h4>
        ${layers.map((lyr) => `
          <label class="st-check">
            <input type="checkbox" data-mep-toggle="${lyr}" ${p.mep.enabledLayers[lyr] ? 'checked' : ''}> ${lyr} Layer
          </label>
        `).join('')}
      </div>
      <div class="panel-card">
        <h4>Add Layer Marker</h4>
        ${layers.map((lyr) => `
          <div style="margin-bottom:8px;">
            <div style="font-size:0.74rem;font-weight:700;color:var(--st-muted);margin-bottom:4px;">${lyr}</div>
            <div style="display:flex;flex-wrap:wrap;gap:4px;">
              ${catalog.mepItems[lyr].map((item) => `
                <button type="button" class="st-btn st-btn-light" style="padding:4px 7px;font-size:0.72rem;" data-add-mep="${lyr}::${item}">+ ${item}</button>
              `).join('')}
            </div>
          </div>
        `).join('')}
      </div>
    `;

    panel.querySelectorAll('[data-mep-toggle]').forEach((chk) => {
      chk.addEventListener('change', (e) => {
        const lyr = chk.getAttribute('data-mep-toggle');
        state.mutate((proj) => { proj.mep.enabledLayers[lyr] = e.target.checked; });
      });
    });
    panel.querySelectorAll('[data-add-mep]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [layer, type] = btn.getAttribute('data-add-mep').split('::');
        state.mutate((proj) => {
          proj.mep.enabledLayers[layer] = true;
          proj.mep.markers.push({
            id: nextId('mep'),
            layer,
            type,
            floorId: state.activeFloorId,
            x: +(proj.plot.width / 2).toFixed(1),
            y: +(proj.plot.length / 2).toFixed(1)
          });
        });
        showToast(`Added ${type} (${layer}).`);
      });
    });
  }

  else if (currentStage === 'estimate') {
    const est = calculateDetailedEstimate(p, pricing, prefs.packageTier || 'standard');
    panel.innerHTML = `
      <div class="panel-card">
        <h4>Package Tier &amp; Summary</h4>
        <div class="st-field">
          <label>Construction Package</label>
          <select id="selPkgTier" class="st-input">
            ${Object.entries(pricing.constructionRates).map(([t, r]) => `<option value="${t}" ${est.packageTier === t ? 'selected' : ''}>${t.replace(/_/g, ' ').toUpperCase()} (₹${r}/sq.ft.)</option>`).join('')}
          </select>
        </div>
        <div style="font-size:0.82rem;margin-bottom:6px;">Built-up Area: <strong>${est.totalBuiltUpSqft.toLocaleString('en-IN')} sq.ft.</strong></div>
        <div style="font-size:0.82rem;margin-bottom:6px;">Est. Labour Share: <strong>${formatCurrencyINR(est.labourEstimate)}</strong></div>
        <div style="font-size:0.95rem;color:var(--st-primary);font-weight:800;">Total Indicative: ${formatCurrencyINR(est.totalCost)}</div>
      </div>

      <div class="panel-card">
        <h4>14-Category Breakdown</h4>
        ${Object.entries(est.categories).map(([cat, amt]) => `
          <div style="display:flex;justify-content:space-between;font-size:0.77rem;padding:4px 0;border-bottom:1px solid var(--st-border);">
            <span>${cat}</span>
            <strong>${formatCurrencyINR(amt)}</strong>
          </div>
        `).join('')}
      </div>

      <div class="panel-card">
        <h4>Illustrative Material Quantities</h4>
        <div style="font-size:0.78rem;line-height:1.7;">
          Cement: <strong>${est.quantities.cementBags} bags</strong><br>
          Steel: <strong>${est.quantities.steelKg} kg</strong><br>
          Blocks: <strong>${est.quantities.solidBlocks} nos</strong><br>
          Paint: <strong>${est.quantities.paintLitres} litres</strong>
        </div>
      </div>
    `;

    document.getElementById('selPkgTier')?.addEventListener('change', (e) => {
      prefs.packageTier = e.target.value;
      savePreferences(prefs);
      refreshEstimateHeader();
      renderLeftStage();
    });
  }

  else if (currentStage === 'export') {
    panel.innerHTML = `
      <div class="panel-card">
        <h4>Download Center</h4>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button type="button" id="expPdfFull" class="st-btn st-btn-primary"><i class="fas fa-file-pdf"></i> Complete Project Report (.PDF)</button>
          <button type="button" id="expZipFull" class="st-btn st-btn-gold"><i class="fas fa-file-archive"></i> Complete Project Package (.ZIP)</button>
          <button type="button" id="expJson" class="st-btn st-btn-light"><i class="fas fa-code"></i> Editable Project (.JSON)</button>
          <button type="button" id="expCsv" class="st-btn st-btn-light"><i class="fas fa-table"></i> Material &amp; Cost List (.CSV)</button>
          <button type="button" id="exp2dPng" class="st-btn st-btn-light"><i class="fas fa-drafting-compass"></i> 2D Floor Plan (.PNG)</button>
          <button type="button" id="exp3dExtPng" class="st-btn st-btn-light"><i class="fas fa-cube"></i> 3D Exterior Screenshot (.PNG)</button>
          <button type="button" id="exp3dIntPng" class="st-btn st-btn-light"><i class="fas fa-couch"></i> 3D Interior Screenshot (.PNG)</button>
          <button type="button" id="expGlb" class="st-btn st-btn-light"><i class="fas fa-cubes"></i> 3D Model (.GLB)</button>
        </div>
      </div>

      <div class="panel-card">
        <h4>Send to MG Buildcon</h4>
        <p style="font-size:0.78rem;color:var(--st-muted);margin-bottom:10px;">Send your complete room schedule, dimensions, styles &amp; budget summary to MG Buildcon on WhatsApp.</p>
        <button type="button" id="expOpenWaModal" class="st-btn st-btn-wa" style="width:100%;justify-content:center;"><i class="fab fa-whatsapp"></i> Open WhatsApp Enquiry</button>
      </div>
    `;

    document.getElementById('expPdfFull').addEventListener('click', handlePdfExport);
    document.getElementById('expZipFull').addEventListener('click', handleZipExport);
    document.getElementById('expJson').addEventListener('click', () => {
      triggerDownload(exportProjectJsonBlob(state.project), `${state.project.projectName.replace(/[^a-z0-9]+/gi, '-')}.json`);
      showToast('Project JSON downloaded!');
    });
    document.getElementById('expCsv').addEventListener('click', () => {
      const est = calculateDetailedEstimate(state.project, pricing, prefs.packageTier || 'standard');
      triggerDownload(new Blob([generateMaterialCsv(state.project, est)], { type: 'text/csv' }), 'mg-buildcon-materials.csv');
      showToast('Material CSV downloaded!');
    });
    document.getElementById('exp2dPng').addEventListener('click', () => {
      triggerDownload(planner2d.captureDataURL(), '2d-floor-plan.png');
    });
    document.getElementById('exp3dExtPng').addEventListener('click', () => {
      engine3d.setCutaway(false);
      triggerDownload(engine3d.captureScreenshot('image/png'), '3d-exterior.png');
    });
    document.getElementById('exp3dIntPng').addEventListener('click', () => {
      engine3d.setCutaway(true);
      triggerDownload(engine3d.captureScreenshot('image/png'), '3d-interior.png');
    });
    document.getElementById('expGlb').addEventListener('click', async () => {
      const blob = await engine3d.exportGLB();
      triggerDownload(blob, 'mg-buildcon-model.glb');
      showToast('3D .GLB model exported!');
    });
    document.getElementById('expOpenWaModal').addEventListener('click', openWhatsappModal);
  }
}

/* ==========================================================================
   Right Inspector Panel (Room / Wall / Furniture Object Controls)
   ========================================================================== */
function renderInspector() {
  const el = document.getElementById('rightInspectorContent');
  if (!el || !state) return;

  const fl = state.getActiveFloor();

  if (state.selectedFurnitureId) {
    const f = state.project.interior.furniture.find((x) => x.id === state.selectedFurnitureId);
    if (!f) { state.selectedFurnitureId = null; renderInspector(); return; }

    el.innerHTML = `
      <div class="panel-card">
        <h4>Selected Object <span style="font-size:0.7rem;color:var(--st-primary);">${f.locked ? 'LOCKED' : 'EDITABLE'}</span></h4>
        <div class="st-field"><label>Name</label><input id="insFName" class="st-input" value="${f.name}"></div>
        <div class="form-row-2">
          <div class="st-field"><label>Pos X</label><input id="insFX" type="number" step="0.5" class="st-input" value="${f.x}" ${f.locked ? 'disabled' : ''}></div>
          <div class="st-field"><label>Pos Z</label><input id="insFZ" type="number" step="0.5" class="st-input" value="${f.z}" ${f.locked ? 'disabled' : ''}></div>
          <div class="st-field"><label>Elev Y</label><input id="insFY" type="number" step="0.5" class="st-input" value="${f.y || 0}" ${f.locked ? 'disabled' : ''}></div>
          <div class="st-field"><label>Rotate (°)</label><input id="insFRot" type="number" step="15" class="st-input" value="${f.rotation || 0}" ${f.locked ? 'disabled' : ''}></div>
          <div class="st-field"><label>Width</label><input id="insFW" type="number" step="0.5" class="st-input" value="${f.width}" ${f.locked ? 'disabled' : ''}></div>
          <div class="st-field"><label>Depth</label><input id="insFD" type="number" step="0.5" class="st-input" value="${f.depth}" ${f.locked ? 'disabled' : ''}></div>
        </div>
        <div class="form-row-2">
          <div class="st-field"><label>Height</label><input id="insFH" type="number" step="0.5" class="st-input" value="${f.height}" ${f.locked ? 'disabled' : ''}></div>
          <div class="st-field"><label>Color</label><input id="insFCol" type="color" class="st-input" style="height:34px;padding:2px;" value="${f.color || '#C84B24'}"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px;">
          <button type="button" id="btnFLock" class="st-btn st-btn-light">${f.locked ? 'Unlock' : 'Lock'}</button>
          <button type="button" id="btnFDup" class="st-btn st-btn-light">Duplicate</button>
          <button type="button" id="btnFDel" class="st-btn st-btn-primary" style="grid-column:1/-1;justify-content:center;">Delete Object</button>
        </div>
      </div>
    `;

    const bindNum = (id, key) => {
      document.getElementById(id)?.addEventListener('change', (e) => {
        state.mutate((p) => {
          const item = p.interior.furniture.find((x) => x.id === f.id);
          if (item) item[key] = parseFloat(e.target.value) || 0;
        });
      });
    };
    bindNum('insFX', 'x'); bindNum('insFZ', 'z'); bindNum('insFY', 'y');
    bindNum('insFRot', 'rotation'); bindNum('insFW', 'width'); bindNum('insFD', 'depth'); bindNum('insFH', 'height');
    document.getElementById('insFCol')?.addEventListener('input', (e) => {
      state.mutate((p) => {
        const item = p.interior.furniture.find((x) => x.id === f.id);
        if (item) item.color = e.target.value;
      }, 'color_change', true);
    });
    document.getElementById('btnFLock')?.addEventListener('click', () => {
      state.mutate((p) => {
        const item = p.interior.furniture.find((x) => x.id === f.id);
        if (item) item.locked = !item.locked;
      });
    });
    document.getElementById('btnFDup')?.addEventListener('click', () => {
      state.mutate((p) => {
        const copy = { ...f, id: nextId('furn'), x: +(f.x + 2).toFixed(1), z: +(f.z + 2).toFixed(1), locked: false };
        p.interior.furniture.push(copy);
        state.selectedFurnitureId = copy.id;
      });
    });
    document.getElementById('btnFDel')?.addEventListener('click', () => {
      state.mutate((p) => {
        p.interior.furniture = p.interior.furniture.filter((x) => x.id !== f.id);
        state.selectedFurnitureId = null;
      });
    });
    return;
  }

  if (state.selectedRoomId && fl) {
    const rm = fl.rooms.find((r) => r.id === state.selectedRoomId);
    if (!rm) { state.selectedRoomId = null; renderInspector(); return; }

    el.innerHTML = `
      <div class="panel-card">
        <h4>Room Inspector</h4>
        <div class="st-field"><label>Room Label</label><input id="insRName" class="st-input" value="${rm.name}"></div>
        <div class="form-row-2">
          <div class="st-field"><label>Width</label><input id="insRW" type="number" step="0.5" class="st-input" value="${rm.width}"></div>
          <div class="st-field"><label>Length</label><input id="insRL" type="number" step="0.5" class="st-input" value="${rm.length}"></div>
          <div class="st-field"><label>Pos X</label><input id="insRX" type="number" step="0.5" class="st-input" value="${rm.x}"></div>
          <div class="st-field"><label>Pos Y</label><input id="insRY" type="number" step="0.5" class="st-input" value="${rm.y}"></div>
        </div>
        <div class="st-field">
          <label>Move To Floor</label>
          <select id="insRMoveFl" class="st-input">
            ${state.project.floors.map((x) => `<option value="${x.floorId}" ${x.floorId === fl.floorId ? 'selected' : ''}>${x.floorName}</option>`).join('')}
          </select>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px;">
          <button type="button" id="btnRDup" class="st-btn st-btn-light">Duplicate</button>
          <button type="button" id="btnRSplit" class="st-btn st-btn-light">Split Room</button>
          <button type="button" id="btnRDel" class="st-btn st-btn-primary" style="grid-column:1/-1;justify-content:center;">Delete Room</button>
        </div>
      </div>
    `;

    document.getElementById('insRName')?.addEventListener('change', (e) => {
      state.mutate((p) => { const r = p.floors.find((x) => x.floorId === fl.floorId)?.rooms.find((x) => x.id === rm.id); if (r) r.name = e.target.value; });
    });
    const bindRNum = (id, key) => {
      document.getElementById(id)?.addEventListener('change', (e) => {
        state.mutate((p) => { const r = p.floors.find((x) => x.floorId === fl.floorId)?.rooms.find((x) => x.id === rm.id); if (r) r[key] = Math.max(2, parseFloat(e.target.value) || 4); });
      });
    };
    bindRNum('insRW', 'width'); bindRNum('insRL', 'length'); bindRNum('insRX', 'x'); bindRNum('insRY', 'y');
    document.getElementById('insRMoveFl')?.addEventListener('change', (e) => {
      const destId = e.target.value;
      if (destId === fl.floorId) return;
      state.mutate((p) => {
        const src = p.floors.find((x) => x.floorId === fl.floorId);
        const dst = p.floors.find((x) => x.floorId === destId);
        if (!src || !dst) return;
        src.rooms = src.rooms.filter((x) => x.id !== rm.id);
        dst.rooms.push(rm);
        state.activeFloorId = destId;
      });
    });
    document.getElementById('btnRDup')?.addEventListener('click', () => {
      state.mutate((p) => {
        const f = p.floors.find((x) => x.floorId === fl.floorId);
        const copy = { ...rm, id: nextId('rm'), name: `${rm.name} Copy`, x: rm.x + 2, y: rm.y + 2 };
        f?.rooms.push(copy);
        state.selectedRoomId = copy.id;
      });
    });
    document.getElementById('btnRSplit')?.addEventListener('click', () => {
      if (rm.width < 8) { showToast('Room too narrow to split.'); return; }
      state.mutate((p) => {
        const f = p.floors.find((x) => x.floorId === fl.floorId);
        const target = f?.rooms.find((x) => x.id === rm.id);
        if (!target) return;
        const half = +(target.width / 2).toFixed(1);
        target.width = half;
        f.rooms.push({ ...target, id: nextId('rm'), name: `${target.name} 2`, x: +(target.x + half).toFixed(1), width: half });
      });
      showToast('Room split into two spaces.');
    });
    document.getElementById('btnRDel')?.addEventListener('click', () => {
      state.mutate((p) => {
        const f = p.floors.find((x) => x.floorId === fl.floorId);
        if (f) f.rooms = f.rooms.filter((x) => x.id !== rm.id);
        state.selectedRoomId = null;
      });
    });
    return;
  }

  if (state.selectedWallId && fl) {
    const wl = fl.walls.find((w) => w.id === state.selectedWallId);
    if (!wl) { state.selectedWallId = null; renderInspector(); return; }

    el.innerHTML = `
      <div class="panel-card">
        <h4>Wall Properties</h4>
        <div class="st-field">
          <label>Wall Type</label>
          <select id="insWType" class="st-input">
            ${catalog.wallTypes.map((wt) => `<option value="${wt.id}" ${wl.type === wt.id ? 'selected' : ''}>${wt.name}</option>`).join('')}
          </select>
        </div>
        <div class="st-field"><label>Thickness (ft)</label><input id="insWThick" type="number" step="0.05" class="st-input" value="${wl.thickness}"></div>
        <button type="button" id="btnWDel" class="st-btn st-btn-primary" style="width:100%;justify-content:center;">Delete Wall</button>
      </div>
    `;
    document.getElementById('insWType')?.addEventListener('change', (e) => {
      const wt = catalog.wallTypes.find((x) => x.id === e.target.value);
      state.mutate((p) => {
        const w = p.floors.find((x) => x.floorId === fl.floorId)?.walls.find((x) => x.id === wl.id);
        if (w && wt) { w.type = wt.id; w.thickness = wt.thicknessFt; w.color = wt.color; }
      });
    });
    document.getElementById('insWThick')?.addEventListener('change', (e) => {
      state.mutate((p) => {
        const w = p.floors.find((x) => x.floorId === fl.floorId)?.walls.find((x) => x.id === wl.id);
        if (w) w.thickness = Math.max(0.15, parseFloat(e.target.value) || 0.4);
      });
    });
    document.getElementById('btnWDel')?.addEventListener('click', () => {
      state.mutate((p) => {
        const f = p.floors.find((x) => x.floorId === fl.floorId);
        if (f) {
          f.walls = f.walls.filter((x) => x.id !== wl.id);
          f.doors = f.doors.filter((d) => d.wallId !== wl.id);
          f.windows = f.windows.filter((wn) => wn.wallId !== wl.id);
        }
        state.selectedWallId = null;
      });
    });
    return;
  }

  // Default Summary Inspector when nothing selected
  const roomsCount = fl?.rooms.length || 0;
  el.innerHTML = `
    <div class="panel-card">
      <h4>Inspector</h4>
      <p style="font-size:0.8rem;color:var(--st-muted);margin-bottom:10px;">Click any <strong>Room</strong>, <strong>Wall</strong>, or <strong>Furniture</strong> item in 2D or 3D to customize its dimensions, material, rotation, or floor.</p>
      <div style="font-size:0.8rem;line-height:1.7;">
        Category: <strong>${state.project.building.category}</strong><br>
        Active Floor: <strong>${fl?.floorName || '-'}</strong> (${roomsCount} rooms)<br>
        Total Furniture: <strong>${state.project.interior.furniture.length} items</strong>
      </div>
    </div>
  `;
}

boot();
})();
