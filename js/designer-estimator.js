(function () {
  window.MGStudio = window.MGStudio || {};
/**
 * MG Buildcon 3D Studio — 14-Category Building Cost Estimator
 * Uses editable local JSON price catalogue (data/pricing.json).
 * Produces indicative estimates (NOT formal quotations).
 */

function calculateDetailedEstimate(project, pricingConfig, packageTier = 'standard') {
  const rates = pricingConfig?.constructionRates || { standard: 1999, premium: 2249, luxury: 2699, ultra_luxury: 3499 };
  const ratePerSqft = rates[packageTier] || rates.standard || 1999;
  const toSqft = project.units === 'metres' ? 10.7639 : 1;

  // Plot area
  const plotAreaSqft = +(project.plot.width * project.plot.length * toSqft).toFixed(0);

  // Floor-wise & room-wise areas
  const floorBreakdown = project.floors.map((floor) => {
    const roomAreas = floor.rooms.map((rm) => ({
      id: rm.id,
      name: rm.name,
      areaSqft: +(rm.width * rm.length * toSqft).toFixed(0)
    }));
    const totalRoomSqft = roomAreas.reduce((sum, r) => sum + r.areaSqft, 0);
    // Fallback only if user has drawn walls without room boxes
    const fallbackSqft = Math.max(0, (project.plot.width - project.plot.setbacks.left - project.plot.setbacks.right) * (project.plot.length - project.plot.setbacks.front - project.plot.setbacks.rear) * toSqft);
    const builtUpSqft = totalRoomSqft > 0 ? totalRoomSqft : ((floor.walls && floor.walls.length > 0) ? +fallbackSqft.toFixed(0) : 0);
    return {
      floorId: floor.floorId,
      floorName: floor.floorName,
      builtUpSqft,
      rooms: roomAreas
    };
  });

  const totalBuiltUpSqft = floorBreakdown.reduce((sum, f) => sum + f.builtUpSqft, 0);
  const baseConstructionCost = Math.round(totalBuiltUpSqft * ratePerSqft);

  const shares = pricingConfig?.categoryShares || {};
  const extrasCfg = pricingConfig?.extras || {};

  // Furniture & Kitchen/Bath extras from placed items
  const placedFurnitureCost = (project.interior?.furniture || []).reduce((sum, item) => sum + (Number(item.price) || 0), 0);

  // Additional facilities
  let additionalCost = 0;
  if (project.building?.hasLift) additionalCost += (extrasCfg.liftPerFloor || 185000) * Math.max(2, project.floors.length);
  if (project.building?.swimmingPool) additionalCost += (extrasCfg.swimmingPool || 650000);
  if (project.building?.terraceGarden) additionalCost += Math.round((totalBuiltUpSqft / Math.max(1, project.floors.length)) * 0.4 * (extrasCfg.terraceGardenPerSqft || 220));
  if (project.building?.compoundWall) additionalCost += Math.round(2 * (project.plot.width + project.plot.length) * (project.units === 'metres' ? 3.28084 : 1) * (extrasCfg.compoundWallPerRft || 1450));
  if (project.building?.mainGate) additionalCost += (extrasCfg.mainGate || 85000);

  const hasSolar = (project.mep?.markers || []).some((m) => m.type === 'Solar Panels');
  const hasRwh = (project.mep?.markers || []).some((m) => m.type === 'Rainwater Harvesting Pit');
  if (hasSolar) additionalCost += (extrasCfg.solarPerKw || 62000) * 3;
  if (hasRwh) additionalCost += (extrasCfg.rainwaterHarvesting || 55000);

  const categories = {
    'Civil Construction': Math.round(baseConstructionCost * (shares.civilConstruction || 0.28)),
    'Structural Materials': Math.round(baseConstructionCost * (shares.structuralMaterials || 0.24)),
    'Flooring': Math.round(baseConstructionCost * (shares.flooring || 0.08)),
    'Painting': Math.round(baseConstructionCost * (shares.painting || 0.05)),
    'Electrical': Math.round(baseConstructionCost * (shares.electrical || 0.06)),
    'Plumbing': Math.round(baseConstructionCost * (shares.plumbing || 0.06)),
    'Interior Furniture': Math.round(baseConstructionCost * (shares.interiorFurniture || 0.07)) + placedFurnitureCost,
    'Kitchen': Math.round(baseConstructionCost * (shares.kitchen || 0.04)),
    'Bathroom': Math.round(baseConstructionCost * (shares.bathroom || 0.03)),
    'Doors & Windows': Math.round(baseConstructionCost * (shares.doorsAndWindows || 0.04)),
    'Exterior Finishing': Math.round(baseConstructionCost * (shares.exteriorFinishing || 0.03)),
    'Landscaping': Math.round(baseConstructionCost * (shares.landscaping || 0.01)) + (project.exterior?.landscaping?.length || 0) * 8500,
    'Additional Facilities': Math.round(baseConstructionCost * (shares.additionalFacilities || 0.01)) + additionalCost
  };

  const subtotal = Object.values(categories).reduce((a, b) => a + b, 0);
  const contingency = Math.round(subtotal * (pricingConfig?.contingencyPercent || 0.05));
  categories['Contingency (5%)'] = contingency;

  const totalCost = subtotal + contingency;
  const labourEstimate = Math.round(baseConstructionCost * (pricingConfig?.labourRatio || 0.32));

  // Illustrative material quantity approximations
  const quantities = {
    cementBags: Math.round(totalBuiltUpSqft * 0.42),
    steelKg: Math.round(totalBuiltUpSqft * 4.0),
    solidBlocks: Math.round(totalBuiltUpSqft * 12.5),
    flooringSqft: Math.round(totalBuiltUpSqft * 0.92),
    paintLitres: Math.round(totalBuiltUpSqft * 0.18)
  };

  const packageComparison = Object.entries(rates).map(([tier, rate]) => ({
    tier,
    rate,
    indicativeTotal: Math.round(totalBuiltUpSqft * rate + placedFurnitureCost + additionalCost)
  }));

  return {
    currency: pricingConfig?.currency || 'INR',
    lastUpdated: pricingConfig?.lastUpdated || '2026-12-19',
    packageTier,
    ratePerSqft,
    plotAreaSqft,
    totalBuiltUpSqft,
    floorBreakdown,
    categories,
    placedFurnitureCost,
    labourEstimate,
    quantities,
    packageComparison,
    totalCost
  };
}

function formatCurrencyINR(val) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(val || 0);
}

function generateMaterialCsv(project, estimate) {
  const rows = [
    ['Section', 'Item / Category', 'Quantity / Spec', 'Estimated Cost (INR)'],
    ['Summary', 'Project Name', project.projectName, ''],
    ['Summary', 'Building Category / Type', `${project.building.category} - ${project.building.type}`, ''],
    ['Summary', 'Total Plot Area', `${estimate.plotAreaSqft} sq.ft.`, ''],
    ['Summary', 'Total Built-Up Area', `${estimate.totalBuiltUpSqft} sq.ft.`, ''],
    ['Material Qty', 'Cement (43/53 Grade)', `${estimate.quantities.cementBags} bags`, 'Included in Structural'],
    ['Material Qty', 'Steel Reinforcement (Fe-550D)', `${estimate.quantities.steelKg} kg`, 'Included in Structural'],
    ['Material Qty', 'Concrete Blocks / Bricks', `${estimate.quantities.solidBlocks} units`, 'Included in Civil'],
    ['Material Qty', 'Flooring Tiles / Marble', `${estimate.quantities.flooringSqft} sq.ft.`, estimate.categories['Flooring']],
    ['Material Qty', 'Interior & Exterior Paint', `${estimate.quantities.paintLitres} litres`, estimate.categories['Painting']]
  ];

  Object.entries(estimate.categories).forEach(([cat, cost]) => {
    rows.push(['Cost Breakdown', cat, estimate.packageTier.toUpperCase(), cost]);
  });

  (project.interior?.furniture || []).forEach((f) => {
    rows.push(['Furniture', f.name, `${f.width}x${f.depth}x${f.height} (${f.floorId})`, f.price || 0]);
  });

  return rows.map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
}

  window.MGStudio.calculateDetailedEstimate = calculateDetailedEstimate;
  window.MGStudio.formatCurrencyINR = formatCurrencyINR;
  window.MGStudio.generateMaterialCsv = generateMaterialCsv;
})();
