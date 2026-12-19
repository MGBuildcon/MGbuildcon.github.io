(function () {
  window.MGStudio = window.MGStudio || {};
  const THREE = window.THREE;
/**
 * MG Buildcon 3D Studio — Three.js Interactive 3D Building & Interior Engine
 * Supports OrbitControls, Day/Night, Cutaway, Floor/Room Focus, Walkthrough,
 * Procedural PBR Textures, GLTFLoader/GLTFExporter, and Collision Warnings.
 */

class Engine3D {
  constructor(containerId, state, catalog, callbacks = {}) {
    this.container = document.getElementById(containerId);
    this.state = state;
    this.catalog = catalog;
    this.callbacks = callbacks;

    this.viewFilter = 'all';       // 'all' | floorId | 'interior_only' | 'exterior_only'
    this.cutaway = false;
    this.isDay = true;
    this.walkthrough = false;
    this.keys = {};
    this.textureCache = new Map();
    this.gltfLoader = new THREE.GLTFLoader();
    this.pickables = [];

    this.init();
  }

  init() {
    if (!this.container) return;
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(320, rect.width || 700);
    const h = Math.max(320, rect.height || 520);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#E8EFF5');
    this.scene.fog = new THREE.Fog('#E8EFF5', 110, 260);

    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.2, 500);
    this.camera.position.set(45, 34, 52);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.02;

    this.buildingGroup = new THREE.Group();
    this.scene.add(this.buildingGroup);

    this.setupLights();
    this.bindEvents();
    this.rebuild();
    this.animate();
  }

  setupLights() {
    this.hemiLight = new THREE.HemisphereLight('#FFFFFF', '#D6CEC4', 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#FFF8EC', 1.35);
    this.sunLight.position.set(48, 72, 36);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.left = -70;
    this.sunLight.shadow.camera.right = 70;
    this.sunLight.shadow.camera.top = 70;
    this.sunLight.shadow.camera.bottom = -70;
    this.scene.add(this.sunLight);

    this.nightLightsGroup = new THREE.Group();
    this.scene.add(this.nightLightsGroup);
  }

  bindEvents() {
    window.addEventListener('resize', () => this.resize());

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };

    this.renderer.domElement.addEventListener('pointerdown', (e) => {
      downPos = { x: e.clientX, y: e.clientY };
    });

    this.renderer.domElement.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 5) return;
      const rect = this.renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, this.camera);
      const hits = raycaster.intersectObjects(this.pickables, true);
      if (!hits.length) return;

      let obj = hits[0].object;
      while (obj && !obj.userData?.kind) obj = obj.parent;
      if (!obj) return;

      if (obj.userData.kind === 'furniture') {
        this.callbacks.onSelectFurniture?.(obj.userData.id);
      } else if (obj.userData.kind === 'room') {
        this.callbacks.onSelectRoom?.(obj.userData.id, obj.userData.floorId);
      }
    });

    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });
  }

  resize() {
    if (!this.container || !this.renderer) return;
    const rect = this.container.getBoundingClientRect();
    if (rect.width > 50 && rect.height > 50) {
      this.camera.aspect = rect.width / rect.height;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(rect.width, rect.height);
    }
  }

  setDayNight(isDay) {
    this.isDay = isDay;
    if (isDay) {
      this.scene.background = new THREE.Color('#E8EFF5');
      this.scene.fog.color.set('#E8EFF5');
      this.hemiLight.intensity = 0.85;
      this.sunLight.intensity = 1.35;
      this.sunLight.color.set('#FFF8EC');
    } else {
      this.scene.background = new THREE.Color('#0F172A');
      this.scene.fog.color.set('#0F172A');
      this.hemiLight.intensity = 0.35;
      this.sunLight.intensity = 0.25;
      this.sunLight.color.set('#93C5FD');
    }
    this.rebuild();
  }

  setViewFilter(filter) {
    this.viewFilter = filter;
    this.rebuild();
  }

  setCutaway(enabled) {
    this.cutaway = enabled;
    this.rebuild();
  }

  setWalkthrough(enabled) {
    this.walkthrough = enabled;
    const plot = this.state.project.plot;
    if (enabled) {
      this.camera.position.set(plot.width * 0.5, 5.5, plot.length * 0.5 + 8);
      this.controls.target.set(plot.width * 0.5, 5.2, plot.length * 0.3);
      this.controls.update();
    } else {
      this.setViewPreset('isometric');
    }
  }

  setViewPreset(preset) {
    const plot = this.state.project.plot;
    const cx = plot.width / 2;
    const cz = plot.length / 2;
    const dist = Math.max(plot.width, plot.length) * 1.45;
    const h = (this.state.project.floors.length || 1) * (this.state.project.building.floorHeight || 10);

    this.controls.target.set(cx, h * 0.38, cz);
    switch (preset) {
      case 'front':
        this.camera.position.set(cx, h * 0.5, cz - dist);
        break;
      case 'rear':
        this.camera.position.set(cx, h * 0.5, cz + dist);
        break;
      case 'left':
        this.camera.position.set(cx - dist, h * 0.5, cz);
        break;
      case 'right':
        this.camera.position.set(cx + dist, h * 0.5, cz);
        break;
      case 'top':
        this.camera.position.set(cx, dist * 1.35, cz + 0.1);
        break;
      default:
        this.camera.position.set(cx + dist * 0.72, dist * 0.62, cz - dist * 0.72);
    }
    this.controls.update();
  }

  focusOnRoom(room, floorIndex = 0) {
    if (!room) return;
    const fh = this.state.project.building.floorHeight || 10;
    const ry = floorIndex * fh + 3;
    const rx = room.x + room.width / 2;
    const rz = room.y + room.length / 2;
    this.controls.target.set(rx, ry, rz);
    this.camera.position.set(rx + 14, ry + 14, rz + 14);
    this.controls.update();
  }

  getMaterialById(id, fallbackColor = '#EAE3D9') {
    const matDef = this.catalog?.materials?.find((m) => m.id === id);
    const color = matDef?.color || fallbackColor;
    const pattern = matDef?.pattern || 'solid';
    const key = `${pattern}_${color}`;

    let texture = this.textureCache.get(key);
    if (!texture && pattern !== 'solid') {
      texture = this.generateProceduralTexture(pattern, color);
      this.textureCache.set(key, texture);
    }

    return new THREE.MeshStandardMaterial({
      color: texture ? '#FFFFFF' : color,
      map: texture || null,
      roughness: matDef?.roughness ?? 0.65,
      metalness: matDef?.metalness ?? 0.05
    });
  }

  generateProceduralTexture(pattern, hexColor) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = hexColor;
    ctx.fillRect(0, 0, 256, 256);

    if (pattern === 'tile') {
      ctx.strokeStyle = 'rgba(0,0,0,0.14)';
      ctx.lineWidth = 3;
      for (let i = 0; i <= 256; i += 64) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
      }
    } else if (pattern === 'wood') {
      for (let i = 0; i < 256; i += 16) {
        ctx.fillStyle = i % 32 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.04)';
        ctx.fillRect(0, i, 256, 12);
      }
    } else if (pattern === 'brick' || pattern === 'stone') {
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 3;
      for (let y = 0; y < 256; y += 32) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
        const offset = (y / 32) % 2 === 0 ? 0 : 32;
        for (let x = offset; x < 256; x += 64) {
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 32); ctx.stroke();
        }
      }
    } else if (pattern === 'marble') {
      ctx.strokeStyle = 'rgba(120,120,130,0.18)';
      ctx.lineWidth = 2;
      for (let v = 0; v < 8; v++) {
        ctx.beginPath();
        ctx.moveTo(0, v * 32);
        ctx.bezierCurveTo(85, v * 32 + 20, 170, v * 32 - 20, 256, v * 32 + 10);
        ctx.stroke();
      }
    } else {
      for (let n = 0; n < 350; n++) {
        ctx.fillStyle = n % 2 === 0 ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.04)';
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
  }

  rebuild() {
    if (!this.buildingGroup) return;
    this.buildingGroup.clear();
    this.nightLightsGroup.clear();
    this.pickables = [];

    const project = this.state.project;
    const plot = project.plot;
    const bld = project.building;
    const fh = bld.floorHeight || 10;
    const scale = project.units === 'metres' ? 3.28084 : 1; // work cleanly in feet internally
    const pw = plot.width * scale;
    const pl = plot.length * scale;

    // 1. Ground & Site (hidden only in pure interior_only mode)
    if (this.viewFilter !== 'interior_only') {
      const envFloor = new THREE.Mesh(
        new THREE.PlaneGeometry(320, 320),
        new THREE.MeshStandardMaterial({ color: this.isDay ? '#CBD5CE' : '#1E293B', roughness: 0.95 })
      );
      envFloor.rotation.x = -Math.PI / 2;
      envFloor.position.set(pw / 2, -0.08, pl / 2);
      envFloor.receiveShadow = true;
      this.buildingGroup.add(envFloor);

      // Plot surface
      const plotMat = new THREE.MeshStandardMaterial({ color: project.exterior.garden ? '#6E9A5A' : '#CFC7BE', roughness: 0.9 });
      const plotMesh = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.25, pl), plotMat);
      plotMesh.position.set(pw / 2, -0.1, pl / 2);
      plotMesh.receiveShadow = true;
      this.buildingGroup.add(plotMesh);

      // Road strip
      const rw = (plot.roadWidth || 30) * scale * 0.65;
      const roadMat = new THREE.MeshStandardMaterial({ color: '#374151', roughness: 0.85 });
      let roadMesh;
      const dir = plot.roadDirection || 'East';
      if (dir === 'North') {
        roadMesh = new THREE.Mesh(new THREE.BoxGeometry(pw + 40, 0.15, rw), roadMat);
        roadMesh.position.set(pw / 2, -0.06, -rw / 2 - 1);
      } else if (dir === 'South') {
        roadMesh = new THREE.Mesh(new THREE.BoxGeometry(pw + 40, 0.15, rw), roadMat);
        roadMesh.position.set(pw / 2, -0.06, pl + rw / 2 + 1);
      } else if (dir === 'West') {
        roadMesh = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.15, pl + 40), roadMat);
        roadMesh.position.set(-rw / 2 - 1, -0.06, pl / 2);
      } else {
        roadMesh = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.15, pl + 40), roadMat);
        roadMesh.position.set(pw + rw / 2 + 1, -0.06, pl / 2);
      }
      roadMesh.receiveShadow = true;
      this.buildingGroup.add(roadMesh);

      // Compound Wall & Main Gate
      if (bld.compoundWall) {
        this.buildCompoundWall(pw, pl, bld.mainGate, dir);
      }

      // Swimming Pool
      if (bld.swimmingPool) {
        const poolGroup = new THREE.Group();
        const basin = new THREE.Mesh(new THREE.BoxGeometry(10, 0.6, 6), new THREE.MeshStandardMaterial({ color: '#E2E8F0' }));
        const water = new THREE.Mesh(
          new THREE.BoxGeometry(9.2, 0.5, 5.2),
          new THREE.MeshStandardMaterial({ color: '#38BDF8', roughness: 0.1, metalness: 0.15, transparent: true, opacity: 0.85 })
        );
        water.position.y = 0.15;
        poolGroup.add(basin, water);
        poolGroup.position.set(pw - 6, 0.05, pl - 4.5);
        this.buildingGroup.add(poolGroup);
      }

      // Trees & Landscaping
      (project.exterior?.landscaping || []).forEach((item) => {
        const tree = this.createTreeMesh();
        tree.position.set(item.x * scale, 0, item.y * scale);
        this.buildingGroup.add(tree);
      });
    }

    // 2. Floors & Rooms
    const visibleFloors = project.floors.filter((f) => {
      if (['all', 'interior_only', 'exterior_only'].includes(this.viewFilter)) return true;
      return f.floorId === this.viewFilter;
    });

    const warnings = [];

    visibleFloors.forEach((floor, idx) => {
      const actualIdx = project.floors.findIndex((f) => f.floorId === floor.floorId);
      const baseY = actualIdx * fh;
      const wallCutH = this.cutaway ? fh * 0.44 : fh;

      // Room slabs & ceilings
      floor.rooms.forEach((rm) => {
        const rx = rm.x * scale;
        const rz = rm.y * scale;
        const rw = rm.width * scale;
        const rl = rm.length * scale;

        const flMat = this.getMaterialById(rm.flooring || project.interior.materials.flooring, '#EAE3D9');
        const slab = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.35, rl), flMat);
        slab.position.set(rx + rw / 2, baseY + 0.17, rz + rl / 2);
        slab.receiveShadow = true;
        slab.castShadow = true;
        slab.userData = { kind: 'room', id: rm.id, floorId: floor.floorId };
        this.pickables.push(slab);
        this.buildingGroup.add(slab);

        // Room ceiling (hide on cutaway or top floor open view)
        if (!this.cutaway && this.viewFilter !== floor.floorId) {
          const ceilMat = this.getMaterialById(rm.ceiling || project.interior.materials.ceiling, '#FAFAFA');
          const ceil = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.25, rl), ceilMat);
          ceil.position.set(rx + rw / 2, baseY + fh - 0.12, rz + rl / 2);
          this.buildingGroup.add(ceil);
        }

        // Night interior warm light
        if (!this.isDay && idx === 0) {
          const pt = new THREE.PointLight('#FDBA74', 18, 22);
          pt.position.set(rx + rw / 2, baseY + fh - 2, rz + rl / 2);
          this.nightLightsGroup.add(pt);
        }
      });

      // Walls with real Door & Window cutouts
      floor.walls.forEach((w) => {
        if (this.viewFilter === 'interior_only' && w.type === 'external') return;
        const wallMesh = this.buildWallWithOpenings(w, floor, baseY, wallCutH, scale, project);
        this.buildingGroup.add(wallMesh);
      });

      // Balcony on upper floor
      if (bld.hasBalcony && actualIdx >= 1) {
        const sb = plot.setbacks || { front: 4, left: 2.5, right: 2.5 };
        const bx = sb.left * scale;
        const bw = (plot.width - sb.left - sb.right) * scale;
        const balc = new THREE.Mesh(
          new THREE.BoxGeometry(bw * 0.55, 0.35, 4.2),
          new THREE.MeshStandardMaterial({ color: '#D4C9BE', roughness: 0.7 })
        );
        balc.position.set(bx + bw * 0.3, baseY + 0.17, sb.front * scale - 2.1);
        balc.castShadow = true;
        this.buildingGroup.add(balc);

        const railMat = project.exterior.railingType === 'Glass Railing'
          ? new THREE.MeshStandardMaterial({ color: '#93C5FD', transparent: true, opacity: 0.45, roughness: 0.1 })
          : new THREE.MeshStandardMaterial({ color: '#374151', metalness: 0.6, roughness: 0.35 });
        const rail = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.55, 3.2, 0.15), railMat);
        rail.position.set(bx + bw * 0.3, baseY + 1.8, sb.front * scale - 4.1);
        this.buildingGroup.add(rail);
      }

      // Furniture on this floor
      if (this.viewFilter !== 'exterior_only') {
        const floorFurn = (project.interior?.furniture || []).filter((f) => f.floorId === floor.floorId);
        floorFurn.forEach((item) => {
          const mesh = this.buildFurnitureMesh(item, scale);
          mesh.position.set(item.x * scale, baseY + 0.35 + (item.y || 0), item.z * scale);
          mesh.rotation.y = -((item.rotation || 0) * Math.PI) / 180;
          mesh.userData = { kind: 'furniture', id: item.id };

          // Boundary / collision check
          const sb = plot.setbacks || { front: 4, rear: 3, left: 2.5, right: 2.5 };
          const minX = sb.left * scale;
          const maxX = (plot.width - sb.right) * scale;
          const minZ = sb.front * scale;
          const maxZ = (plot.length - sb.rear) * scale;
          const fx = item.x * scale;
          const fz = item.z * scale;
          if (item.rule !== 'exterior' && (fx < minX || fx > maxX || fz < minZ || fz > maxZ)) {
            warnings.push(`${item.name} is outside the building footprint.`);
          }

          this.pickables.push(mesh);
          this.buildingGroup.add(mesh);
        });
      }
    });

    // 3. Roof & Sustainability features (only render roof once rooms or walls exist)
    const hasStructure = project.floors.some((f) => (f.rooms && f.rooms.length > 0) || (f.walls && f.walls.length > 0));
    if (hasStructure && !this.cutaway && this.viewFilter !== 'interior_only' && visibleFloors.length === project.floors.length) {
      this.buildRoof(project, pw, pl, project.floors.length * fh, scale);
    }

    if (warnings.length) {
      this.callbacks.onCollisionWarning?.(warnings[0]);
    } else {
      this.callbacks.onCollisionWarning?.('');
    }
  }

  buildCompoundWall(pw, pl, hasGate, roadDir) {
    const wallMat = new THREE.MeshStandardMaterial({ color: '#DFD5CA', roughness: 0.85 });
    const h = 5.5;
    const t = 0.6;
    const segments = [
      { w: pw, d: t, x: pw / 2, z: 0, side: 'North' },
      { w: pw, d: t, x: pw / 2, z: pl, side: 'South' },
      { w: t, d: pl, x: 0, z: pl / 2, side: 'West' },
      { w: t, d: pl, x: pw, z: pl / 2, side: 'East' }
    ];

    segments.forEach((seg) => {
      if (hasGate && seg.side === roadDir) {
        // Split for 10ft gate opening
        const isHoriz = seg.side === 'North' || seg.side === 'South';
        const total = isHoriz ? pw : pl;
        const part = Math.max(2, (total - 10) / 2);
        const gateMat = new THREE.MeshStandardMaterial({ color: '#6E4228', metalness: 0.3, roughness: 0.5 });

        if (isHoriz) {
          const leftW = new THREE.Mesh(new THREE.BoxGeometry(part, h, t), wallMat);
          leftW.position.set(part / 2, h / 2, seg.z);
          const rightW = new THREE.Mesh(new THREE.BoxGeometry(part, h, t), wallMat);
          rightW.position.set(pw - part / 2, h / 2, seg.z);
          const gate = new THREE.Mesh(new THREE.BoxGeometry(9.6, h - 0.5, 0.35), gateMat);
          gate.position.set(pw / 2, (h - 0.5) / 2, seg.z);
          this.buildingGroup.add(leftW, rightW, gate);
        } else {
          const topW = new THREE.Mesh(new THREE.BoxGeometry(t, h, part), wallMat);
          topW.position.set(seg.x, h / 2, part / 2);
          const botW = new THREE.Mesh(new THREE.BoxGeometry(t, h, part), wallMat);
          botW.position.set(seg.x, h / 2, pl - part / 2);
          const gate = new THREE.Mesh(new THREE.BoxGeometry(0.35, h - 0.5, 9.6), gateMat);
          gate.position.set(seg.x, (h - 0.5) / 2, pl / 2);
          this.buildingGroup.add(topW, botW, gate);
        }
      } else {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(seg.w, h, seg.d), wallMat);
        mesh.position.set(seg.x, h / 2, seg.z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.buildingGroup.add(mesh);
      }
    });
  }

  buildWallWithOpenings(w, floor, baseY, wallH, scale, project) {
    const grp = new THREE.Group();
    const x1 = w.x1 * scale;
    const z1 = w.y1 * scale;
    const x2 = w.x2 * scale;
    const z2 = w.y2 * scale;
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 0.1) return grp;

    const angle = Math.atan2(z2 - z1, x2 - x1);
    grp.position.set(x1, baseY, z1);
    grp.rotation.y = -angle;

    const thick = (w.thickness || 0.5) * scale;
    const mat = w.type === 'glass'
      ? new THREE.MeshStandardMaterial({ color: '#93C5FD', transparent: true, opacity: 0.45, roughness: 0.1 })
      : this.getMaterialById(w.type === 'external' ? project.exterior.frontMaterial : w.material, w.color || '#E6D9CC');

    // Collect openings attached to this wall
    const openings = [];
    floor.doors.filter((d) => d.wallId === w.id).forEach((d) => {
      openings.push({ kind: 'door', start: (d.offset - d.width / 2) * scale, end: (d.offset + d.width / 2) * scale, sill: 0, top: Math.min(wallH - 0.4, d.height || 7), data: d });
    });
    floor.windows.filter((wn) => wn.wallId === w.id).forEach((wn) => {
      const sill = wn.sillHeight ?? 2.8;
      openings.push({ kind: 'window', start: (wn.offset - wn.width / 2) * scale, end: (wn.offset + wn.width / 2) * scale, sill, top: Math.min(wallH - 0.4, sill + (wn.height || 4.5)), data: wn });
    });
    openings.sort((a, b) => a.start - b.start);

    let cursor = 0;
    openings.forEach((op) => {
      const s = Math.max(cursor, Math.min(len, op.start));
      const e = Math.max(s, Math.min(len, op.end));
      if (s - cursor > 0.05) {
        const segW = s - cursor;
        const m = new THREE.Mesh(new THREE.BoxGeometry(segW, wallH, thick), mat);
        m.position.set(cursor + segW / 2, wallH / 2, 0);
        m.castShadow = true; m.receiveShadow = true;
        grp.add(m);
      }

      const opW = e - s;
      if (opW > 0.1) {
        // Sill wall below window
        if (op.sill > 0.05 && op.sill < wallH) {
          const sillMesh = new THREE.Mesh(new THREE.BoxGeometry(opW, op.sill, thick), mat);
          sillMesh.position.set(s + opW / 2, op.sill / 2, 0);
          sillMesh.castShadow = true;
          grp.add(sillMesh);
        }
        // Header lintel above opening
        if (wallH - op.top > 0.05) {
          const headH = wallH - op.top;
          const headMesh = new THREE.Mesh(new THREE.BoxGeometry(opW, headH, thick), mat);
          headMesh.position.set(s + opW / 2, op.top + headH / 2, 0);
          headMesh.castShadow = true;
          grp.add(headMesh);
        }
        // Render door leaf or window glass pane
        const opH = Math.max(0.5, op.top - op.sill);
        if (op.kind === 'door') {
          const doorMat = new THREE.MeshStandardMaterial({ color: op.data.color || '#7B4F32', roughness: 0.55 });
          const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(opW * 0.94, opH, 0.2), doorMat);
          doorLeaf.position.set(s + opW / 2, op.sill + opH / 2, 0);
          grp.add(doorLeaf);
        } else {
          const glassMat = new THREE.MeshStandardMaterial({ color: '#BAE6FD', transparent: true, opacity: 0.55, roughness: 0.1, metalness: 0.2 });
          const glassPane = new THREE.Mesh(new THREE.BoxGeometry(opW * 0.94, opH, 0.15), glassMat);
          glassPane.position.set(s + opW / 2, op.sill + opH / 2, 0);
          grp.add(glassPane);
        }
      }
      cursor = e;
    });

    if (len - cursor > 0.05) {
      const remW = len - cursor;
      const m = new THREE.Mesh(new THREE.BoxGeometry(remW, wallH, thick), mat);
      m.position.set(cursor + remW / 2, wallH / 2, 0);
      m.castShadow = true; m.receiveShadow = true;
      grp.add(m);
    }

    return grp;
  }

  buildRoof(project, pw, pl, roofY, scale) {
    const sb = project.plot.setbacks || { front: 4, rear: 3, left: 2.5, right: 2.5 };
    const bx = sb.left * scale;
    const bz = sb.front * scale;
    const bw = Math.max(12, (project.plot.width - sb.left - sb.right) * scale);
    const bl = Math.max(12, (project.plot.length - sb.front - sb.rear) * scale);
    const rType = project.building.roofType || 'Flat Roof';
    const roofMat = new THREE.MeshStandardMaterial({ color: rType === 'Terrace Garden' ? '#4F8A47' : '#D4C9BE', roughness: 0.85 });

    if (rType === 'Sloped Roof' || rType === 'Gable Roof' || rType === 'Hip Roof') {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(Math.max(bw, bl) * 0.72, 7.5, 4), new THREE.MeshStandardMaterial({ color: '#9F4024', roughness: 0.75 }));
      cone.rotation.y = Math.PI / 4;
      cone.position.set(bx + bw / 2, roofY + 3.75, bz + bl / 2);
      cone.castShadow = true;
      this.buildingGroup.add(cone);
    } else {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(bw + 1.2, 0.5, bl + 1.2), roofMat);
      slab.position.set(bx + bw / 2, roofY + 0.25, bz + bl / 2);
      slab.castShadow = true; slab.receiveShadow = true;
      this.buildingGroup.add(slab);

      // Parapet wall
      const pMat = new THREE.MeshStandardMaterial({ color: '#EAE3D9', roughness: 0.8 });
      const pH = 2.6;
      const pFront = new THREE.Mesh(new THREE.BoxGeometry(bw + 1.2, pH, 0.4), pMat);
      pFront.position.set(bx + bw / 2, roofY + pH / 2, bz - 0.4);
      const pBack = new THREE.Mesh(new THREE.BoxGeometry(bw + 1.2, pH, 0.4), pMat);
      pBack.position.set(bx + bw / 2, roofY + pH / 2, bz + bl + 0.4);
      const pLeft = new THREE.Mesh(new THREE.BoxGeometry(0.4, pH, bl + 1.2), pMat);
      pLeft.position.set(bx - 0.4, roofY + pH / 2, bz + bl / 2);
      const pRight = new THREE.Mesh(new THREE.BoxGeometry(0.4, pH, bl + 1.2), pMat);
      pRight.position.set(bx + bw + 0.4, roofY + pH / 2, bz + bl / 2);
      this.buildingGroup.add(pFront, pBack, pLeft, pRight);
    }

    // Solar panels if enabled in MEP
    const hasSolar = (project.mep?.markers || []).some((m) => m.type === 'Solar Panels');
    if (hasSolar) {
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(8, 0.2, 5),
        new THREE.MeshStandardMaterial({ color: '#1E3A8A', metalness: 0.6, roughness: 0.2 })
      );
      panel.rotation.x = 0.35;
      panel.position.set(bx + bw / 2, roofY + 1.5, bz + bl / 2);
      this.buildingGroup.add(panel);
    }
  }

  buildFurnitureMesh(item, scale) {
    const grp = new THREE.Group();
    const w = (item.width || 3) * scale;
    const h = (item.height || 2.5) * scale;
    const d = (item.depth || 3) * scale;
    const mat = this.getMaterialById(item.material || 'fn-natural-wood', item.color || '#C84B24');
    if (item.color) mat.color = new THREE.Color(item.color);

    const gType = item.geom || 'cabinet';
    if (gType === 'bed') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.45, d), mat);
      base.position.y = h * 0.22;
      const mattress = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, h * 0.25, d * 0.9), new THREE.MeshStandardMaterial({ color: '#F8FAFC' }));
      mattress.position.y = h * 0.55;
      const head = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.35), mat);
      head.position.set(0, h / 2, -d / 2 + 0.18);
      grp.add(base, mattress, head);
    } else if (gType === 'sofa_l' || gType === 'sofa_3') {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.45, d * 0.55), mat);
      seat.position.set(0, h * 0.22, -d * 0.15);
      const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, d * 0.18), mat);
      back.position.set(0, h / 2, -d * 0.38);
      grp.add(seat, back);
      if (gType === 'sofa_l') {
        const chaise = new THREE.Mesh(new THREE.BoxGeometry(w * 0.38, h * 0.45, d * 0.85), mat);
        chaise.position.set(-w * 0.3, h * 0.22, 0);
        grp.add(chaise);
      }
    } else if (gType === 'kitchen_l' || gType === 'kitchen_u') {
      const mainC = new THREE.Mesh(new THREE.BoxGeometry(w, 3, 2.2), mat);
      mainC.position.set(0, 1.5, -d / 2 + 1.1);
      const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.2, 2.3), new THREE.MeshStandardMaterial({ color: '#1F2937', roughness: 0.2 }));
      top.position.set(0, 3.05, -d / 2 + 1.1);
      const sideC = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3, d), mat);
      sideC.position.set(-w / 2 + 1.1, 1.5, 0);
      grp.add(mainC, top, sideC);
    } else if (gType === 'dining_set' || gType === 'conf_table') {
      const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.25, d * 0.65), mat);
      top.position.y = h;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, h, d * 0.3), new THREE.MeshStandardMaterial({ color: '#27272A' }));
      leg.position.y = h / 2;
      grp.add(top, leg);
    } else if (gType === 'tree' || gType === 'plant') {
      return this.createTreeMesh(gType === 'plant' ? 0.38 : 1);
    } else {
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      box.position.y = h / 2;
      box.castShadow = true;
      box.receiveShadow = true;
      grp.add(box);
    }

    grp.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    return grp;
  }

  createTreeMesh(scaleFactor = 1) {
    const grp = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35 * scaleFactor, 0.5 * scaleFactor, 4 * scaleFactor, 8),
      new THREE.MeshStandardMaterial({ color: '#6B4423', roughness: 0.9 })
    );
    trunk.position.y = 2 * scaleFactor;
    const crown = new THREE.Mesh(
      new THREE.DodecahedronGeometry(2.8 * scaleFactor),
      new THREE.MeshStandardMaterial({ color: '#2E6F40', roughness: 0.85 })
    );
    crown.position.y = 5.4 * scaleFactor;
    trunk.castShadow = true;
    crown.castShadow = true;
    grp.add(trunk, crown);
    return grp;
  }

  captureScreenshot(mimeType = 'image/png') {
    if (!this.renderer || !this.scene || !this.camera) return '';
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL(mimeType, 0.92);
  }

  exportGLB() {
    return new Promise((resolve, reject) => {
      const exporter = new THREE.GLTFExporter();
      exporter.parse(
        this.buildingGroup,
        (result) => {
          const blob = result instanceof ArrayBuffer
            ? new Blob([result], { type: 'model/gltf-binary' })
            : new Blob([JSON.stringify(result)], { type: 'model/gltf+json' });
          resolve(blob);
        },
        (err) => reject(err),
        { binary: true }
      );
    });
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    if (this.walkthrough) {
      const speed = 0.45;
      const forward = new THREE.Vector3();
      this.camera.getWorldDirection(forward);
      forward.y = 0;
      forward.normalize();
      const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

      if (this.keys['KeyW'] || this.keys['ArrowUp']) {
        this.camera.position.addScaledVector(forward, speed);
        this.controls.target.addScaledVector(forward, speed);
      }
      if (this.keys['KeyS'] || this.keys['ArrowDown']) {
        this.camera.position.addScaledVector(forward, -speed);
        this.controls.target.addScaledVector(forward, -speed);
      }
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) {
        this.camera.position.addScaledVector(right, -speed);
        this.controls.target.addScaledVector(right, -speed);
      }
      if (this.keys['KeyD'] || this.keys['ArrowRight']) {
        this.camera.position.addScaledVector(right, speed);
        this.controls.target.addScaledVector(right, speed);
      }
    }

    this.controls?.update();
    this.renderer?.render(this.scene, this.camera);
  }
}

  window.MGStudio.Engine3D = Engine3D;
})();
