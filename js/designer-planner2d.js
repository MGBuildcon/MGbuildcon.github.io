(function () {
  window.MGStudio = window.MGStudio || {};
/**
 * MG Buildcon 3D Studio — Konva.js 2D Plot & Floor Plan Designer
 * Stores structured coordinates & dimensions; validates wall openings.
 */

class Planner2D {
  constructor(containerId, state, callbacks = {}) {
    this.container = document.getElementById(containerId);
    this.state = state;
    this.callbacks = callbacks;
    this.pxPerUnit = 13;
    this.toolMode = 'select'; // 'select' | 'draw_wall' | 'place_door' | 'place_window'
    this.wallDraftStart = null;
    this.snapGrid = true;
    this.showDimensions = true;
    this.stage = null;
    this.transformer = null;
    this.init();
  }

  init() {
    if (!this.container || !window.Konva) return;
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(320, rect.width || 700);
    const h = Math.max(320, rect.height || 520);

    this.stage = new window.Konva.Stage({
      container: this.container.id,
      width: w,
      height: h,
      draggable: true
    });

    this.gridLayer = new window.Konva.Layer();
    this.plotLayer = new window.Konva.Layer();
    this.floorLayer = new window.Konva.Layer();
    this.uiLayer = new window.Konva.Layer();

    this.stage.add(this.gridLayer, this.plotLayer, this.floorLayer, this.uiLayer);

    this.transformer = new window.Konva.Transformer({
      rotateEnabled: true,
      keepRatio: false,
      boundBoxFunc: (oldBox, newBox) => {
        if (newBox.width < 24 || newBox.height < 24) return oldBox;
        return newBox;
      }
    });
    this.uiLayer.add(this.transformer);

    this.bindStageEvents();
    this.fitToView();
    this.render();

    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    if (!this.stage || !this.container) return;
    const rect = this.container.getBoundingClientRect();
    if (rect.width > 50 && rect.height > 50) {
      this.stage.width(rect.width);
      this.stage.height(rect.height);
    }
  }

  setToolMode(mode) {
    this.toolMode = mode;
    this.wallDraftStart = null;
    this.stage.draggable(mode === 'select');
    this.container.style.cursor = mode === 'select' ? 'grab' : 'crosshair';
    this.render();
  }

  setOptions({ snapGrid, showDimensions }) {
    if (typeof snapGrid === 'boolean') this.snapGrid = snapGrid;
    if (typeof showDimensions === 'boolean') this.showDimensions = showDimensions;
    this.render();
  }

  snap(val) {
    if (!this.snapGrid) return +val.toFixed(1);
    return Math.round(val * 2) / 2; // 0.5 unit snap
  }

  fitToView() {
    if (!this.stage) return;
    const plot = this.state.project.plot;
    const plotPxW = plot.width * this.pxPerUnit;
    const plotPxH = plot.length * this.pxPerUnit;
    const sw = this.stage.width();
    const sh = this.stage.height();
    const scale = Math.min((sw - 110) / plotPxW, (sh - 110) / plotPxH, 1.5);
    const safeScale = Math.max(0.35, scale);
    this.stage.scale({ x: safeScale, y: safeScale });
    this.stage.position({
      x: (sw - plotPxW * safeScale) / 2,
      y: (sh - plotPxH * safeScale) / 2
    });
  }

  zoom(factor) {
    if (!this.stage) return;
    const oldScale = this.stage.scaleX();
    const newScale = Math.max(0.25, Math.min(3.5, oldScale * factor));
    const center = { x: this.stage.width() / 2, y: this.stage.height() / 2 };
    const mousePointTo = {
      x: (center.x - this.stage.x()) / oldScale,
      y: (center.y - this.stage.y()) / oldScale
    };
    this.stage.scale({ x: newScale, y: newScale });
    this.stage.position({
      x: center.x - mousePointTo.x * newScale,
      y: center.y - mousePointTo.y * newScale
    });
  }

  bindStageEvents() {
    this.stage.on('wheel', (e) => {
      e.evt.preventDefault();
      const scaleBy = 1.08;
      const oldScale = this.stage.scaleX();
      const pointer = this.stage.getPointerPosition();
      const mousePointTo = {
        x: (pointer.x - this.stage.x()) / oldScale,
        y: (pointer.y - this.stage.y()) / oldScale
      };
      const direction = e.evt.deltaY > 0 ? -1 : 1;
      const newScale = Math.max(0.25, Math.min(3.5, direction > 0 ? oldScale * scaleBy : oldScale / scaleBy));
      this.stage.scale({ x: newScale, y: newScale });
      this.stage.position({
        x: pointer.x - mousePointTo.x * newScale,
        y: pointer.y - mousePointTo.y * newScale
      });
    });

    this.stage.on('click tap', (e) => {
      const pointer = this.stage.getRelativePointerPosition();
      if (!pointer) return;
      const ux = this.snap(pointer.x / this.pxPerUnit);
      const uy = this.snap(pointer.y / this.pxPerUnit);

      if (this.toolMode === 'draw_wall') {
        if (!this.wallDraftStart) {
          this.wallDraftStart = { x: ux, y: uy };
          this.callbacks.onNotify?.(`Wall start at (${ux}, ${uy}). Click end point.`);
        } else {
          const x1 = this.wallDraftStart.x;
          const y1 = this.wallDraftStart.y;
          const len = Math.hypot(ux - x1, uy - y1);
          if (len >= 2) {
            this.callbacks.onAddWall?.({ x1, y1, x2: ux, y2: uy });
          } else {
            this.callbacks.onWarn?.('Wall segment must be at least 2 units long.');
          }
          this.wallDraftStart = null;
        }
        return;
      }

      if (this.toolMode === 'place_door' || this.toolMode === 'place_window') {
        const hit = this.findNearestWall(ux, uy);
        if (!hit || hit.dist > 2.2) {
          this.callbacks.onWarn?.('Doors and windows can only be placed on a valid wall segment.');
          return;
        }
        if (this.toolMode === 'place_door') {
          this.callbacks.onPlaceDoor?.(hit.wall.id, hit.offset);
        } else {
          this.callbacks.onPlaceWindow?.(hit.wall.id, hit.offset);
        }
        return;
      }

      if (e.target === this.stage) {
        this.transformer.nodes([]);
        this.callbacks.onSelectRoom?.(null);
        this.callbacks.onSelectWall?.(null);
        this.callbacks.onSelectFurniture?.(null);
      }
    });
  }

  findNearestWall(ux, uy) {
    const floor = this.state.getActiveFloor();
    if (!floor) return null;
    let best = null;
    floor.walls.forEach((w) => {
      const dx = w.x2 - w.x1;
      const dy = w.y2 - w.y1;
      const lenSq = dx * dx + dy * dy;
      if (lenSq === 0) return;
      let t = ((ux - w.x1) * dx + (uy - w.y1) * dy) / lenSq;
      t = Math.max(0, Math.min(1, t));
      const px = w.x1 + t * dx;
      const py = w.y1 + t * dy;
      const dist = Math.hypot(ux - px, uy - py);
      const offset = t * Math.sqrt(lenSq);
      if (!best || dist < best.dist) {
        best = { wall: w, dist, offset };
      }
    });
    return best;
  }

  render() {
    if (!this.stage) return;
    this.gridLayer.destroyChildren();
    this.plotLayer.destroyChildren();
    this.floorLayer.destroyChildren();
    this.transformer.nodes([]);

    const project = this.state.project;
    const plot = project.plot;
    const s = this.pxPerUnit;
    const pw = plot.width * s;
    const pl = plot.length * s;
    const unitLbl = project.units === 'metres' ? 'm' : 'ft';

    // 1. Grid + Road + Compass
    const pad = 120;
    for (let x = -pad; x <= pw + pad; x += s * 2) {
      this.gridLayer.add(new window.Konva.Line({
        points: [x, -pad, x, pl + pad],
        stroke: x % (s * 10) === 0 ? '#DDD5CC' : '#EFEAE4',
        strokeWidth: 1
      }));
    }
    for (let y = -pad; y <= pl + pad; y += s * 2) {
      this.gridLayer.add(new window.Konva.Line({
        points: [-pad, y, pw + pad, y],
        stroke: y % (s * 10) === 0 ? '#DDD5CC' : '#EFEAE4',
        strokeWidth: 1
      }));
    }

    // Road strip indicator
    const roadSize = Math.min(72, Math.max(34, (plot.roadWidth || 30) * 1.3));
    const dir = plot.roadDirection || 'East';
    let rx = 0, ry = -roadSize, rw = pw, rh = roadSize;
    if (dir === 'South') { ry = pl; }
    else if (dir === 'West') { rx = -roadSize; ry = 0; rw = roadSize; rh = pl; }
    else if (dir === 'East') { rx = pw; ry = 0; rw = roadSize; rh = pl; }

    this.gridLayer.add(new window.Konva.Rect({
      x: rx, y: ry, width: rw, height: rh,
      fill: '#374151', opacity: 0.85
    }));
    this.gridLayer.add(new window.Konva.Text({
      x: rx + 8, y: ry + rh / 2 - 7, width: rw - 16, align: 'center',
      text: `${dir.toUpperCase()} ROAD (${plot.roadWidth || 30}${unitLbl})`,
      fontSize: 11, fontStyle: 'bold', fill: '#FDE68A'
    }));

    // 2. Plot Polygon & Setback Footprint
    let plotPts = [0, 0, pw, 0, pw, pl, 0, pl];
    if (plot.shape === 'l-shape') {
      plotPts = [0, 0, pw * 0.65, 0, pw * 0.65, pl * 0.45, pw, pl * 0.45, pw, pl, 0, pl];
    } else if (plot.shape === 'custom' && Array.isArray(plot.customPolygon) && plot.customPolygon.length >= 3) {
      plotPts = plot.customPolygon.flatMap((pt) => [pt.x * s, pt.y * s]);
    }

    this.plotLayer.add(new window.Konva.Line({
      points: plotPts,
      closed: true,
      fill: '#FAF7F3',
      stroke: '#181A1F',
      strokeWidth: 2.5
    }));

    // Setback footprint
    const sb = plot.setbacks || { front: 4, rear: 3, left: 2.5, right: 2.5 };
    const fX = sb.left * s;
    const fY = sb.front * s;
    const fW = Math.max(20, (plot.width - sb.left - sb.right) * s);
    const fL = Math.max(20, (plot.length - sb.front - sb.rear) * s);

    this.plotLayer.add(new window.Konva.Rect({
      x: fX, y: fY, width: fW, height: fL,
      stroke: '#C84B24', strokeWidth: 1.5, dash: [6, 4],
      fill: 'rgba(200, 75, 36, 0.03)'
    }));

    if (this.showDimensions) {
      this.plotLayer.add(new window.Konva.Text({
        x: 0, y: -22, width: pw, align: 'center',
        text: `Plot Width: ${plot.width} ${unitLbl} | Area: ${(plot.width * plot.length).toFixed(0)} sq.${unitLbl}`,
        fontSize: 12, fontStyle: 'bold', fill: '#181A1F'
      }));
      this.plotLayer.add(new window.Konva.Text({
        x: -24, y: pl / 2 + 40, rotation: -90,
        text: `Length: ${plot.length} ${unitLbl}`,
        fontSize: 12, fontStyle: 'bold', fill: '#181A1F'
      }));
    }

    // Site Obstacles (draggable)
    (plot.obstacles || []).forEach((obs) => {
      const grp = new window.Konva.Group({ x: obs.x * s, y: obs.y * s, draggable: true });
      grp.add(new window.Konva.Circle({ radius: 10, fill: obs.type === 'Tree' ? '#2E6F40' : '#B45309', stroke: '#fff', strokeWidth: 1.5 }));
      grp.add(new window.Konva.Text({ x: -24, y: 12, width: 48, align: 'center', text: obs.type, fontSize: 9, fill: '#181A1F' }));
      grp.on('dragend', () => {
        this.state.mutate((p) => {
          const target = p.plot.obstacles.find((o) => o.id === obs.id);
          if (target) {
            target.x = this.snap(grp.x() / s);
            target.y = this.snap(grp.y() / s);
          }
        }, 'obstacle_moved');
      });
      this.plotLayer.add(grp);
    });

    // 3. Active Floor Rooms
    const floor = this.state.getActiveFloor();
    if (!floor) return;

    floor.rooms.forEach((rm) => {
      const isSelected = this.state.selectedRoomId === rm.id;
      const grp = new window.Konva.Group({
        x: rm.x * s,
        y: rm.y * s,
        width: rm.width * s,
        height: rm.length * s,
        rotation: rm.rotation || 0,
        draggable: this.toolMode === 'select'
      });

      const rect = new window.Konva.Rect({
        width: rm.width * s,
        height: rm.length * s,
        fill: rm.color || '#EFE6DD',
        stroke: isSelected ? '#C84B24' : '#6E737D',
        strokeWidth: isSelected ? 2.5 : 1,
        opacity: 0.9
      });
      grp.add(rect);

      const labelText = this.showDimensions
        ? `${rm.name}\n${rm.width} × ${rm.length} ${unitLbl}\n(${(rm.width * rm.length).toFixed(0)} sq.${unitLbl})`
        : rm.name;

      grp.add(new window.Konva.Text({
        x: 4, y: Math.max(4, (rm.length * s) / 2 - 18),
        width: Math.max(20, rm.width * s - 8),
        align: 'center',
        text: labelText,
        fontSize: 10.5,
        fontStyle: 'bold',
        fill: '#181A1F',
        listening: false
      }));

      grp.on('click tap', (e) => {
        if (this.toolMode !== 'select') return;
        e.cancelBubble = true;
        this.callbacks.onSelectRoom?.(rm.id);
        this.transformer.nodes([grp]);
      });

      grp.on('dragend', () => {
        this.state.mutate((p) => {
          const fl = p.floors.find((f) => f.floorId === floor.floorId);
          const target = fl?.rooms.find((r) => r.id === rm.id);
          if (target) {
            target.x = this.snap(grp.x() / s);
            target.y = this.snap(grp.y() / s);
          }
        }, 'room_moved');
      });

      grp.on('transformend', () => {
        const newW = this.snap((grp.width() * grp.scaleX()) / s);
        const newL = this.snap((grp.height() * grp.scaleY()) / s);
        grp.scaleX(1);
        grp.scaleY(1);
        this.state.mutate((p) => {
          const fl = p.floors.find((f) => f.floorId === floor.floorId);
          const target = fl?.rooms.find((r) => r.id === rm.id);
          if (target) {
            target.x = this.snap(grp.x() / s);
            target.y = this.snap(grp.y() / s);
            target.width = Math.max(3, newW);
            target.length = Math.max(3, newL);
            target.rotation = Math.round(grp.rotation());
          }
        }, 'room_resized');
      });

      this.floorLayer.add(grp);
      if (isSelected && this.toolMode === 'select') {
        this.transformer.nodes([grp]);
      }
    });

    // 4. Walls
    floor.walls.forEach((w) => {
      const isSelected = this.state.selectedWallId === w.id;
      const line = new window.Konva.Line({
        points: [w.x1 * s, w.y1 * s, w.x2 * s, w.y2 * s],
        stroke: isSelected ? '#C84B24' : (w.type === 'glass' ? '#0284C7' : '#181A1F'),
        strokeWidth: Math.max(3, (w.thickness || 0.5) * s),
        lineCap: 'square',
        hitStrokeWidth: 14
      });
      line.on('click tap', (e) => {
        if (this.toolMode !== 'select') return;
        e.cancelBubble = true;
        this.callbacks.onSelectWall?.(w.id);
      });
      this.floorLayer.add(line);
    });

    // 5. Doors & Windows along valid wall segments
    floor.doors.forEach((dr) => {
      const w = floor.walls.find((wl) => wl.id === dr.wallId);
      if (!w) return;
      const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
      if (!len) return;
      const ux = (w.x2 - w.x1) / len;
      const uy = (w.y2 - w.y1) / len;
      const cx = (w.x1 + ux * dr.offset) * s;
      const cy = (w.y1 + uy * dr.offset) * s;
      const angle = (Math.atan2(uy, ux) * 180) / Math.PI;
      const dw = dr.width * s;

      const dGrp = new window.Konva.Group({ x: cx, y: cy, rotation: angle });
      dGrp.add(new window.Konva.Rect({ x: -dw / 2, y: -4, width: dw, height: 8, fill: '#FFFFFF', stroke: '#9B6239', strokeWidth: 1.5 }));
      dGrp.add(new window.Konva.Arc({ x: -dw / 2, y: 0, innerRadius: 0, outerRadius: dw, angle: 90, stroke: '#9B6239', strokeWidth: 1, dash: [3, 3] }));
      this.floorLayer.add(dGrp);
    });

    floor.windows.forEach((wn) => {
      const w = floor.walls.find((wl) => wl.id === wn.wallId);
      if (!w) return;
      const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
      if (!len) return;
      const ux = (w.x2 - w.x1) / len;
      const uy = (w.y2 - w.y1) / len;
      const cx = (w.x1 + ux * wn.offset) * s;
      const cy = (w.y1 + uy * wn.offset) * s;
      const angle = (Math.atan2(uy, ux) * 180) / Math.PI;
      const ww = wn.width * s;

      const wGrp = new window.Konva.Group({ x: cx, y: cy, rotation: angle });
      wGrp.add(new window.Konva.Rect({ x: -ww / 2, y: -4, width: ww, height: 8, fill: '#E0F2FE', stroke: '#0284C7', strokeWidth: 1.5 }));
      wGrp.add(new window.Konva.Line({ points: [-ww / 2, 0, ww / 2, 0], stroke: '#0284C7', strokeWidth: 1 }));
      this.floorLayer.add(wGrp);
    });

    // 6. Furniture Top-Down Footprints on Active Floor
    (project.interior?.furniture || [])
      .filter((f) => f.floorId === floor.floorId)
      .forEach((item) => {
        const isSel = this.state.selectedFurnitureId === item.id;
        const fw = (item.width || 3) * s;
        const fd = (item.depth || 3) * s;
        const fGrp = new window.Konva.Group({
          x: item.x * s,
          y: item.z * s,
          rotation: item.rotation || 0,
          draggable: !item.locked && this.toolMode === 'select'
        });
        fGrp.add(new window.Konva.Rect({
          x: -fw / 2, y: -fd / 2, width: fw, height: fd,
          fill: item.color || '#C84B24', opacity: 0.72,
          stroke: isSel ? '#181A1F' : '#5C3A24', strokeWidth: isSel ? 2.5 : 1, cornerRadius: 3
        }));
        fGrp.add(new window.Konva.Text({
          x: -fw / 2, y: -6, width: fw, align: 'center',
          text: item.name.split(' ')[0], fontSize: 8.5, fill: '#181A1F', listening: false
        }));
        fGrp.on('click tap', (e) => {
          if (this.toolMode !== 'select') return;
          e.cancelBubble = true;
          this.callbacks.onSelectFurniture?.(item.id);
        });
        fGrp.on('dragend', () => {
          this.state.mutate((p) => {
            const target = p.interior.furniture.find((fi) => fi.id === item.id);
            if (target) {
              target.x = this.snap(fGrp.x() / s);
              target.z = this.snap(fGrp.y() / s);
            }
          }, 'furniture_moved_2d');
        });
        this.floorLayer.add(fGrp);
      });

    // 7. MEP / Smart / Sustainability visual overlay markers
    const enabledMep = project.mep?.enabledLayers || {};
    const mepColors = {
      Electrical: '#F59E0B',
      Plumbing: '#0284C7',
      HVAC: '#0D9488',
      'Smart Home': '#7C3AED',
      Sustainability: '#16A34A'
    };
    (project.mep?.markers || [])
      .filter((m) => enabledMep[m.layer] && (m.floorId === floor.floorId || m.floorId === 'ground'))
      .forEach((m) => {
        const grp = new window.Konva.Group({ x: m.x * s, y: m.y * s, draggable: true });
        grp.add(new window.Konva.Circle({ radius: 7, fill: mepColors[m.layer] || '#C84B24', stroke: '#fff', strokeWidth: 1.5 }));
        grp.add(new window.Konva.Text({ x: -30, y: 9, width: 60, align: 'center', text: m.type, fontSize: 8.5, fontStyle: 'bold', fill: '#181A1F' }));
        grp.on('dragend', () => {
          this.state.mutate((p) => {
            const t = p.mep.markers.find((mk) => mk.id === m.id);
            if (t) {
              t.x = this.snap(grp.x() / s);
              t.y = this.snap(grp.y() / s);
            }
          }, 'mep_moved');
        });
        this.floorLayer.add(grp);
      });

    this.gridLayer.batchDraw();
    this.plotLayer.batchDraw();
    this.floorLayer.batchDraw();
  }

  captureDataURL() {
    if (!this.stage) return '';
    return this.stage.toDataURL({ pixelRatio: 2, mimeType: 'image/png' });
  }
}

  window.MGStudio.Planner2D = Planner2D;
})();
