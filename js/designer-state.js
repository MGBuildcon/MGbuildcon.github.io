(function () {
  window.MGStudio = window.MGStudio || {};
/**
 * MG Buildcon 3D Studio — Central Project State Store, Templates & Undo/Redo
 */
let _uidCounter = 100;
function nextId(prefix = 'id') {
  _uidCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${_uidCounter}`;
}

function createBlankProject(category = 'Residential', buildingType = 'Individual House') {
  const isLarge = ['Commercial', 'Industrial', 'Institutional', 'Hospitality', 'Special-purpose'].includes(category);
  const plotW = isLarge ? 50 : 30;
  const plotL = isLarge ? 70 : 40;
  const setbacks = isLarge
    ? { front: 8, rear: 6, left: 5, right: 5 }
    : { front: 4, rear: 3, left: 2.5, right: 2.5 };

  return {
    projectId: nextId('MG'),
    projectName: 'Untitled Building Project',
    version: '1.0',
    units: 'feet',
    building: {
      category,
      type: buildingType,
      structure: buildingType,
      floors: 1,
      floorHeight: category === 'Industrial' ? 14 : 10,
      hasBasement: false,
      hasTerrace: false,
      staircaseType: 'Dog-Legged RCC',
      hasLift: false,
      parking: 'None',
      hasBalcony: false,
      terraceGarden: false,
      roofType: category === 'Industrial' ? 'Sloped Roof' : 'Flat Roof',
      swimmingPool: false,
      compoundWall: false,
      mainGate: false,
      outdoorSeating: false
    },
    plot: {
      width: plotW,
      length: plotL,
      shape: 'rectangle',
      roadDirection: 'East',
      roadWidth: 30,
      orientation: 'East',
      slope: 'Flat',
      roadSides: 1,
      setbacks,
      customPolygon: [],
      obstacles: []
    },
    floors: [
      {
        floorId: 'ground',
        floorName: 'Ground Floor',
        levelIndex: 0,
        rooms: [],
        walls: [],
        doors: [],
        windows: []
      }
    ],
    interior: {
      style: 'Contemporary Warm',
      furniture: [],
      materials: {
        flooring: 'fl-vitrified-ivory',
        wallFinish: 'wl-paint-alabaster',
        ceiling: 'cl-gypsum-false',
        furnitureFinish: 'fn-natural-wood'
      },
      lighting: {
        ambientIntensity: 0.75,
        warmth: 'Warm White (3000K)'
      },
      favoriteMaterials: []
    },
    exterior: {
      style: 'Modern',
      frontMaterial: 'wl-paint-sand',
      accentCladding: 'wl-wood-fluted',
      rearColor: '#EFEAE4',
      leftColor: '#EAE3DC',
      rightColor: '#EAE3DC',
      railingType: 'Glass Railing',
      entranceCanopy: false,
      porch: false,
      driveway: false,
      garden: false,
      landscaping: []
    },
    mep: {
      enabledLayers: {
        Electrical: false,
        Plumbing: false,
        HVAC: false,
        'Smart Home': false,
        Sustainability: false
      },
      markers: []
    },
    estimate: {
      currency: 'INR',
      packageTier: 'standard',
      total: 0,
      breakdown: {}
    }
  };
}

function createStarterProject(category = 'Residential', buildingType = 'Duplex', catalog = null) {
  const isLarge = ['Commercial', 'Industrial', 'Institutional', 'Hospitality', 'Special-purpose'].includes(category);
  const plotW = isLarge ? 50 : 30;
  const plotL = isLarge ? 70 : 40;
  const setbacks = isLarge
    ? { front: 8, rear: 6, left: 5, right: 5 }
    : { front: 4, rear: 3, left: 2.5, right: 2.5 };

  const floorsCount = category === 'Industrial' ? 1 : 2;
  const floorHeight = category === 'Industrial' ? 14 : 10;

  const project = {
    projectId: 'MG-001',
    projectName: `My Dream ${buildingType}`,
    version: '1.0',
    units: 'feet',
    building: {
      category,
      type: buildingType,
      structure: buildingType,
      floors: floorsCount,
      floorHeight,
      hasBasement: false,
      hasTerrace: true,
      staircaseType: 'Dog-Legged RCC',
      hasLift: isLarge,
      parking: isLarge ? 'Basement + Surface' : 'Stilt / Porch',
      hasBalcony: !isLarge,
      terraceGarden: false,
      roofType: category === 'Industrial' ? 'Sloped Roof' : 'Flat Roof',
      swimmingPool: false,
      compoundWall: true,
      mainGate: true,
      outdoorSeating: true
    },
    plot: {
      width: plotW,
      length: plotL,
      shape: 'rectangle',
      roadDirection: 'East',
      roadWidth: 30,
      orientation: 'East',
      slope: 'Flat',
      roadSides: 1,
      setbacks,
      customPolygon: [],
      obstacles: [
        { id: nextId('obs'), type: 'Tree', x: 3, y: 3, label: 'Existing Tree' }
      ]
    },
    floors: [],
    interior: {
      style: 'Contemporary Warm',
      furniture: [],
      materials: {
        flooring: 'fl-vitrified-ivory',
        wallFinish: 'wl-paint-alabaster',
        ceiling: 'cl-gypsum-false',
        furnitureFinish: 'fn-natural-wood'
      },
      lighting: {
        ambientIntensity: 0.75,
        warmth: 'Warm White (3000K)'
      },
      favoriteMaterials: ['fl-marble-white', 'wl-wood-fluted']
    },
    exterior: {
      style: 'Modern',
      frontMaterial: 'wl-paint-sand',
      accentCladding: 'wl-wood-fluted',
      rearColor: '#EFEAE4',
      leftColor: '#EAE3DC',
      rightColor: '#EAE3DC',
      railingType: 'Glass Railing',
      entranceCanopy: true,
      porch: true,
      driveway: true,
      garden: true,
      landscaping: [
        { id: nextId('land'), type: 'Tree', x: plotW - 4, y: 3.5 },
        { id: nextId('land'), type: 'Tree', x: 3.5, y: plotL - 3.5 }
      ]
    },
    mep: {
      enabledLayers: {
        Electrical: false,
        Plumbing: false,
        HVAC: false,
        'Smart Home': false,
        Sustainability: false
      },
      markers: [
        { id: nextId('mep'), layer: 'Sustainability', type: 'Solar Panels', floorId: 'terrace', x: 10, y: 12 },
        { id: nextId('mep'), layer: 'Sustainability', type: 'Rainwater Harvesting Pit', floorId: 'ground', x: 3, y: plotL - 4 }
      ]
    },
    estimate: {
      currency: 'INR',
      packageTier: 'standard',
      total: 0,
      breakdown: {}
    }
  };

  // Build footprint bounds inside setbacks
  const bx = setbacks.left;
  const by = setbacks.front;
  const bw = Math.max(16, plotW - setbacks.left - setbacks.right);
  const bl = Math.max(20, plotL - setbacks.front - setbacks.rear);

  const ground = buildTemplateFloor('ground', 'Ground Floor', 0, category, bx, by, bw, bl, catalog);
  project.floors.push(ground);

  if (floorsCount >= 2) {
    const first = buildTemplateFloor('floor-1', 'First Floor', 1, category, bx, by, bw, bl, catalog, true);
    project.floors.push(first);
  }

  // Starter furniture on ground floor
  populateStarterFurniture(project, bx, by, bw, bl);

  return project;
}

function buildTemplateFloor(floorId, floorName, levelIndex, category, bx, by, bw, bl, catalog, isUpper = false) {
  const rooms = [];
  const walls = [];
  const doors = [];
  const windows = [];

  if (category === 'Residential' || category === 'Mixed-use') {
    const halfW = +(bw / 2).toFixed(1);
    const livingL = +(bl * 0.42).toFixed(1);
    const midL = +(bl * 0.30).toFixed(1);
    const backL = +(bl - livingL - midL).toFixed(1);

    if (!isUpper) {
      rooms.push(
        { id: nextId('rm'), name: 'Living Room', category: 'Living Room', x: bx, y: by, width: +(bw * 0.62).toFixed(1), length: livingL, rotation: 0, color: '#EFE6DD', flooring: 'fl-vitrified-ivory', wallFinish: 'wl-paint-alabaster', ceiling: 'cl-gypsum-false' },
        { id: nextId('rm'), name: 'Dining Room', category: 'Dining Room', x: +(bx + bw * 0.62).toFixed(1), y: by, width: +(bw * 0.38).toFixed(1), length: livingL, rotation: 0, color: '#F5EBE1', flooring: 'fl-vitrified-ivory', wallFinish: 'wl-paint-alabaster', ceiling: 'cl-gypsum-false' },
        { id: nextId('rm'), name: 'Kitchen', category: 'Kitchen', x: +(bx + bw * 0.55).toFixed(1), y: +(by + livingL).toFixed(1), width: +(bw * 0.45).toFixed(1), length: midL, rotation: 0, color: '#F8ECE3', flooring: 'fl-granite-black', wallFinish: 'wl-paint-alabaster', ceiling: 'cl-normal-white' },
        { id: nextId('rm'), name: 'Pooja Room', category: 'Pooja Room', x: bx, y: +(by + livingL).toFixed(1), width: +(bw * 0.25).toFixed(1), length: midL, rotation: 0, color: '#FFF6DF', flooring: 'fl-marble-white', wallFinish: 'wl-wood-fluted', ceiling: 'cl-wood-rafters' },
        { id: nextId('rm'), name: 'Common Washroom', category: 'Common Washroom', x: +(bx + bw * 0.25).toFixed(1), y: +(by + livingL).toFixed(1), width: +(bw * 0.30).toFixed(1), length: midL, rotation: 0, color: '#E5F2F4', flooring: 'fl-ceramic-slate', wallFinish: 'wl-paint-alabaster', ceiling: 'cl-normal-white' },
        { id: nextId('rm'), name: 'Guest Bedroom', category: 'Guest Bedroom', x: bx, y: +(by + livingL + midL).toFixed(1), width: halfW, length: backL, rotation: 0, color: '#EAF1EE', flooring: 'fl-wood-oak', wallFinish: 'wl-paint-sand', ceiling: 'cl-gypsum-false' },
        { id: nextId('rm'), name: 'Utility Room', category: 'Utility Room', x: +(bx + halfW).toFixed(1), y: +(by + livingL + midL).toFixed(1), width: +(bw - halfW).toFixed(1), length: backL, rotation: 0, color: '#EFECE8', flooring: 'fl-ceramic-slate', wallFinish: 'wl-paint-alabaster', ceiling: 'cl-normal-white' }
      );
    } else {
      const topL = +(bl * 0.48).toFixed(1);
      const botL = +(bl - topL).toFixed(1);
      rooms.push(
        { id: nextId('rm'), name: 'Master Bedroom', category: 'Master Bedroom', x: bx, y: by, width: +(bw * 0.62).toFixed(1), length: topL, rotation: 0, color: '#E6EDF5', flooring: 'fl-wood-oak', wallFinish: 'wl-wood-fluted', ceiling: 'cl-gypsum-false' },
        { id: nextId('rm'), name: 'Attached Bathroom', category: 'Attached Bathroom', x: +(bx + bw * 0.62).toFixed(1), y: by, width: +(bw * 0.38).toFixed(1), length: topL, rotation: 0, color: '#E5F2F4', flooring: 'fl-marble-white', wallFinish: 'wl-marble-travertine', ceiling: 'cl-normal-white' },
        { id: nextId('rm'), name: "Children's Bedroom", category: 'Children\'s Bedroom', x: bx, y: +(by + topL).toFixed(1), width: +(bw * 0.58).toFixed(1), length: botL, rotation: 0, color: '#FDF2E9', flooring: 'fl-laminate-walnut', wallFinish: 'wl-paint-alabaster', ceiling: 'cl-gypsum-false' },
        { id: nextId('rm'), name: 'Family Room', category: 'Family Room', x: +(bx + bw * 0.58).toFixed(1), y: +(by + topL).toFixed(1), width: +(bw * 0.42).toFixed(1), length: botL, rotation: 0, color: '#F1E9E0', flooring: 'fl-vitrified-ivory', wallFinish: 'wl-paint-sand', ceiling: 'cl-gypsum-false' }
      );
    }
  } else if (category === 'Commercial') {
    const halfW = +(bw / 2).toFixed(1);
    const frontL = +(bl * 0.35).toFixed(1);
    const backL = +(bl - frontL).toFixed(1);
    rooms.push(
      { id: nextId('rm'), name: 'Reception', category: 'Reception', x: bx, y: by, width: bw, length: frontL, rotation: 0, color: '#F5EFEA', flooring: 'fl-marble-white', wallFinish: 'wl-wood-fluted', ceiling: 'cl-gypsum-false' },
      { id: nextId('rm'), name: 'Open Workspace', category: 'Open Workspace', x: bx, y: +(by + frontL).toFixed(1), width: +(bw * 0.65).toFixed(1), length: backL, rotation: 0, color: '#EDF1F6', flooring: 'fl-vinyl-ash', wallFinish: 'wl-paint-alabaster', ceiling: 'cl-gypsum-false' },
      { id: nextId('rm'), name: 'Conference Room', category: 'Conference Room', x: +(bx + bw * 0.65).toFixed(1), y: +(by + frontL).toFixed(1), width: +(bw * 0.35).toFixed(1), length: +(backL * 0.6).toFixed(1), rotation: 0, color: '#E9ECF2', flooring: 'fl-laminate-walnut', wallFinish: 'wl-deco-charcoal', ceiling: 'cl-gypsum-false' },
      { id: nextId('rm'), name: 'Washroom', category: 'Washroom', x: +(bx + bw * 0.65).toFixed(1), y: +(by + frontL + backL * 0.6).toFixed(1), width: +(bw * 0.35).toFixed(1), length: +(backL * 0.4).toFixed(1), rotation: 0, color: '#E5F2F4', flooring: 'fl-ceramic-slate', wallFinish: 'wl-paint-alabaster', ceiling: 'cl-normal-white' }
    );
  } else {
    // Institutional / Industrial / Hospitality / Special-purpose smart template
    const names = catalog?.categories?.find((c) => c.id === category)?.defaultRooms || ['Main Hall', 'Office', 'Storage', 'Washroom'];
    const halfW = +(bw / 2).toFixed(1);
    const halfL = +(bl / 2).toFixed(1);
    rooms.push(
      { id: nextId('rm'), name: names[0] || 'Main Zone', category: names[0] || 'Custom Space', x: bx, y: by, width: bw, length: halfL, rotation: 0, color: '#EFF3F8', flooring: 'fl-concrete-polished', wallFinish: 'wl-paint-alabaster', ceiling: 'cl-normal-white' },
      { id: nextId('rm'), name: names[1] || 'Zone 2', category: names[1] || 'Custom Space', x: bx, y: +(by + halfL).toFixed(1), width: halfW, length: +(bl - halfL).toFixed(1), rotation: 0, color: '#F4EFE9', flooring: 'fl-vitrified-ivory', wallFinish: 'wl-paint-alabaster', ceiling: 'cl-normal-white' },
      { id: nextId('rm'), name: names[2] || 'Zone 3', category: names[2] || 'Custom Space', x: +(bx + halfW).toFixed(1), y: +(by + halfL).toFixed(1), width: +(bw - halfW).toFixed(1), length: +(bl - halfL).toFixed(1), rotation: 0, color: '#E5F2F4', flooring: 'fl-ceramic-slate', wallFinish: 'wl-paint-alabaster', ceiling: 'cl-normal-white' }
    );
  }

  // Generate clean perimeter external walls + interior divider walls
  const wTop = { id: nextId('wl'), type: 'external', x1: bx, y1: by, x2: +(bx + bw).toFixed(1), y2: by, thickness: 0.75, height: 10, material: 'wl-paint-sand', color: '#E6D9CC' };
  const wRight = { id: nextId('wl'), type: 'external', x1: +(bx + bw).toFixed(1), y1: by, x2: +(bx + bw).toFixed(1), y2: +(by + bl).toFixed(1), thickness: 0.75, height: 10, material: 'wl-paint-sand', color: '#E6D9CC' };
  const wBottom = { id: nextId('wl'), type: 'external', x1: +(bx + bw).toFixed(1), y1: +(by + bl).toFixed(1), x2: bx, y2: +(by + bl).toFixed(1), thickness: 0.75, height: 10, material: 'wl-paint-sand', color: '#E6D9CC' };
  const wLeft = { id: nextId('wl'), type: 'external', x1: bx, y1: +(by + bl).toFixed(1), x2: bx, y2: by, thickness: 0.75, height: 10, material: 'wl-paint-sand', color: '#E6D9CC' };

  walls.push(wTop, wRight, wBottom, wLeft);

  // Add interior partition walls derived from room divisions
  const seenWallKeys = new Set();
  rooms.forEach((rm) => {
    const candidates = [
      [rm.x, rm.y, rm.x + rm.width, rm.y],
      [rm.x + rm.width, rm.y, rm.x + rm.width, rm.y + rm.length],
      [rm.x, rm.y + rm.length, rm.x + rm.width, rm.y + rm.length],
      [rm.x, rm.y, rm.x, rm.y + rm.length]
    ];
    candidates.forEach(([ax, ay, cx, cy]) => {
      const onOuter =
        (Math.abs(ay - by) < 0.2 && Math.abs(cy - by) < 0.2) ||
        (Math.abs(ay - (by + bl)) < 0.2 && Math.abs(cy - (by + bl)) < 0.2) ||
        (Math.abs(ax - bx) < 0.2 && Math.abs(cx - bx) < 0.2) ||
        (Math.abs(ax - (bx + bw)) < 0.2 && Math.abs(cx - (bx + bw)) < 0.2);
      if (onOuter) return;
      const key = `${Math.min(ax, cx).toFixed(1)},${Math.min(ay, cy).toFixed(1)}-${Math.max(ax, cx).toFixed(1)},${Math.max(ay, cy).toFixed(1)}`;
      if (seenWallKeys.has(key)) return;
      seenWallKeys.add(key);
      walls.push({
        id: nextId('wl'),
        type: 'internal',
        x1: +ax.toFixed(1),
        y1: +ay.toFixed(1),
        x2: +cx.toFixed(1),
        y2: +cy.toFixed(1),
        thickness: 0.4,
        height: 10,
        material: 'wl-paint-alabaster',
        color: '#F7F4EF'
      });
    });
  });

  // Front entrance door + architectural windows on valid wall segments
  if (!isUpper) {
    doors.push({
      id: nextId('dr'),
      wallId: wTop.id,
      type: 'Main Entrance Door',
      offset: +(bw * 0.25).toFixed(1),
      width: 4.0,
      height: 7.5,
      color: '#6E4228',
      material: 'fn-natural-wood'
    });
  } else {
    doors.push({
      id: nextId('dr'),
      wallId: wTop.id,
      type: 'French Door',
      offset: +(bw * 0.25).toFixed(1),
      width: 5.0,
      height: 7.2,
      color: '#5C3A24',
      material: 'fn-glass-tinted'
    });
  }

  windows.push(
    { id: nextId('wn'), wallId: wTop.id, type: 'Floor-to-Ceiling Window', offset: +(bw * 0.65).toFixed(1), width: 5.5, height: 6.0, sillHeight: 1.5, color: '#BAE6FD' },
    { id: nextId('wn'), wallId: wLeft.id, type: 'Casement Window', offset: +(bl * 0.35).toFixed(1), width: 4.5, height: 4.5, sillHeight: 3.0, color: '#BAE6FD' },
    { id: nextId('wn'), wallId: wRight.id, type: 'Sliding Window', offset: +(bl * 0.45).toFixed(1), width: 4.5, height: 4.5, sillHeight: 3.0, color: '#BAE6FD' },
    { id: nextId('wn'), wallId: wBottom.id, type: 'Sliding Window', offset: +(bw * 0.5).toFixed(1), width: 5.0, height: 4.5, sillHeight: 3.0, color: '#BAE6FD' }
  );

  // Add internal doors on first 2 internal walls so rooms connect visually
  const internalWalls = walls.filter((w) => w.type === 'internal');
  internalWalls.slice(0, 2).forEach((iw) => {
    const len = Math.hypot(iw.x2 - iw.x1, iw.y2 - iw.y1);
    if (len >= 5) {
      doors.push({
        id: nextId('dr'),
        wallId: iw.id,
        type: 'Single Door',
        offset: +(len * 0.5).toFixed(1),
        width: 3.0,
        height: 7.0,
        color: '#8E5A36',
        material: 'fn-natural-wood'
      });
    }
  });

  return {
    floorId,
    floorName,
    levelIndex,
    rooms,
    walls,
    doors,
    windows
  };
}

function populateStarterFurniture(project, bx, by, bw, bl) {
  const gFloor = project.floors[0];
  if (!gFloor) return;

  const findRoom = (substr) => gFloor.rooms.find((r) => r.name.toLowerCase().includes(substr));
  const living = findRoom('living') || findRoom('reception') || gFloor.rooms[0];
  const dining = findRoom('dining');
  const kitchen = findRoom('kitchen');
  const bedroom = findRoom('bedroom');
  const office = findRoom('workspace') || findRoom('office');

  if (living) {
    project.interior.furniture.push(
      {
        id: nextId('furn'),
        objectId: 'obj-sofa-l',
        name: 'L-Shaped Sectional Sofa',
        geom: 'sofa_l',
        floorId: gFloor.floorId,
        roomId: living.id,
        x: +(living.x + living.width * 0.48).toFixed(1),
        y: 0,
        z: +(living.y + living.length * 0.55).toFixed(1),
        rotation: 0,
        width: Math.min(8.0, +(living.width * 0.6).toFixed(1)),
        height: 2.8,
        depth: Math.min(5.2, +(living.length * 0.42).toFixed(1)),
        color: '#D4C5B4',
        material: 'fn-fabric-beige',
        price: 58000,
        locked: false
      },
      {
        id: nextId('furn'),
        objectId: 'obj-coffee-table',
        name: 'Marble Coffee Table',
        geom: 'table',
        floorId: gFloor.floorId,
        roomId: living.id,
        x: +(living.x + living.width * 0.5).toFixed(1),
        y: 0,
        z: +(living.y + living.length * 0.28).toFixed(1),
        rotation: 0,
        width: 3.6,
        height: 1.4,
        depth: 2.2,
        color: '#EAE4DC',
        material: 'fl-marble-white',
        price: 14000,
        locked: false
      }
    );
  }

  if (dining) {
    project.interior.furniture.push({
      id: nextId('furn'),
      objectId: 'obj-dining-6',
      name: '6-Seater Dining Table Set',
      geom: 'dining_set',
      floorId: gFloor.floorId,
      roomId: dining.id,
      x: +(dining.x + dining.width * 0.5).toFixed(1),
      y: 0,
      z: +(dining.y + dining.length * 0.5).toFixed(1),
      rotation: 0,
      width: Math.min(6.0, +(dining.width * 0.65).toFixed(1)),
      height: 2.5,
      depth: 4.0,
      color: '#7B4F32',
      material: 'fn-natural-wood',
      price: 54000,
      locked: false
    });
  }

  if (kitchen) {
    project.interior.furniture.push({
      id: nextId('furn'),
      objectId: 'obj-kitchen-l',
      name: 'L-Shape Modular Kitchen',
      geom: 'kitchen_l',
      floorId: gFloor.floorId,
      roomId: kitchen.id,
      x: +(kitchen.x + kitchen.width * 0.5).toFixed(1),
      y: 0,
      z: +(kitchen.y + kitchen.length * 0.5).toFixed(1),
      rotation: 0,
      width: Math.min(8.5, +(kitchen.width * 0.75).toFixed(1)),
      height: 7.0,
      depth: Math.min(6.5, +(kitchen.length * 0.7).toFixed(1)),
      color: '#EDE4DA',
      material: 'fn-laminate-cream',
      price: 185000,
      locked: false
    });
  }

  if (bedroom) {
    project.interior.furniture.push({
      id: nextId('furn'),
      objectId: 'obj-bed-king',
      name: 'King Size Upholstered Bed',
      geom: 'bed',
      floorId: gFloor.floorId,
      roomId: bedroom.id,
      x: +(bedroom.x + bedroom.width * 0.5).toFixed(1),
      y: 0,
      z: +(bedroom.y + bedroom.length * 0.5).toFixed(1),
      rotation: 0,
      width: Math.min(6.2, +(bedroom.width * 0.55).toFixed(1)),
      height: 3.4,
      depth: Math.min(6.8, +(bedroom.length * 0.6).toFixed(1)),
      color: '#DED5CA',
      material: 'fn-fabric-beige',
      price: 52000,
      locked: false
    });
  }

  if (office) {
    project.interior.furniture.push({
      id: nextId('furn'),
      objectId: 'obj-desk-exec',
      name: 'Executive Office Desk + Chair',
      geom: 'office_desk',
      floorId: gFloor.floorId,
      roomId: office.id,
      x: +(office.x + office.width * 0.5).toFixed(1),
      y: 0,
      z: +(office.y + office.length * 0.5).toFixed(1),
      rotation: 0,
      width: 5.5,
      height: 2.5,
      depth: 3.0,
      color: '#6B452B',
      material: 'fn-natural-wood',
      price: 32000,
      locked: false
    });
  }

  const fFloor = project.floors[1];
  if (fFloor) {
    const mBed = fFloor.rooms.find((r) => r.name.toLowerCase().includes('master')) || fFloor.rooms[0];
    if (mBed) {
      project.interior.furniture.push({
        id: nextId('furn'),
        objectId: 'obj-bed-king',
        name: 'King Size Upholstered Bed',
        geom: 'bed',
        floorId: fFloor.floorId,
        roomId: mBed.id,
        x: +(mBed.x + mBed.width * 0.48).toFixed(1),
        y: 0,
        z: +(mBed.y + mBed.length * 0.5).toFixed(1),
        rotation: 0,
        width: 6.2,
        height: 3.5,
        depth: 6.8,
        color: '#DED5CA',
        material: 'fn-fabric-beige',
        price: 52000,
        locked: false
      });
    }
  }
}

class StudioState {
  constructor(initialProject) {
    this.project = initialProject;
    this.activeFloorId = initialProject.floors[0]?.floorId || 'ground';
    this.selectedRoomId = null;
    this.selectedWallId = null;
    this.selectedFurnitureId = null;
    this.undoStack = [];
    this.redoStack = [];
    this.listeners = new Set();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify(reason = 'update') {
    this.listeners.forEach((fn) => fn(this.project, reason));
  }

  snapshot() {
    this.undoStack.push(JSON.stringify({
      project: this.project,
      activeFloorId: this.activeFloorId
    }));
    if (this.undoStack.length > 40) this.undoStack.shift();
    this.redoStack = [];
  }

  undo() {
    if (!this.undoStack.length) return false;
    this.redoStack.push(JSON.stringify({
      project: this.project,
      activeFloorId: this.activeFloorId
    }));
    const prev = JSON.parse(this.undoStack.pop());
    this.project = prev.project;
    this.activeFloorId = prev.activeFloorId;
    this.notify('undo');
    return true;
  }

  redo() {
    if (!this.redoStack.length) return false;
    this.undoStack.push(JSON.stringify({
      project: this.project,
      activeFloorId: this.activeFloorId
    }));
    const nxt = JSON.parse(this.redoStack.pop());
    this.project = nxt.project;
    this.activeFloorId = nxt.activeFloorId;
    this.notify('redo');
    return true;
  }

  getActiveFloor() {
    return this.project.floors.find((f) => f.floorId === this.activeFloorId) || this.project.floors[0];
  }

  setProject(newProject) {
    this.snapshot();
    this.project = newProject;
    this.activeFloorId = newProject.floors[0]?.floorId || 'ground';
    this.selectedRoomId = null;
    this.selectedWallId = null;
    this.selectedFurnitureId = null;
    this.notify('project_replaced');
  }

  mutate(fn, reason = 'update', skipSnapshot = false) {
    if (!skipSnapshot) this.snapshot();
    fn(this.project);
    this.notify(reason);
  }

  validateAndAddOpening(floorId, kind, opening) {
    const floor = this.project.floors.find((f) => f.floorId === floorId);
    if (!floor) return { ok: false, error: 'Active floor not found.' };
    const wall = floor.walls.find((w) => w.id === opening.wallId);
    if (!wall) return { ok: false, error: 'Doors and windows must be attached to a valid wall segment.' };

    const wallLen = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1);
    const width = Math.max(1.5, parseFloat(opening.width) || 3);
    if (width >= wallLen - 0.5) {
      return { ok: false, error: `Opening (${width} ft) is too wide for selected wall (${wallLen.toFixed(1)} ft).` };
    }
    const clampedOffset = Math.max(width / 2 + 0.3, Math.min(wallLen - width / 2 - 0.3, parseFloat(opening.offset) || wallLen / 2));

    this.snapshot();
    const record = { ...opening, id: nextId(kind === 'door' ? 'dr' : 'wn'), width, offset: +clampedOffset.toFixed(2) };
    if (kind === 'door') floor.doors.push(record);
    else floor.windows.push(record);
    this.notify('opening_added');
    return { ok: true, record };
  }
}

  window.MGStudio.nextId = nextId;
  window.MGStudio.createBlankProject = createBlankProject;
  window.MGStudio.createStarterProject = createStarterProject;
  window.MGStudio.StudioState = StudioState;
})();
