(function () {
  window.MGStudio = window.MGStudio || {};
  const { formatCurrencyINR, generateMaterialCsv, exportProjectJsonBlob } = window.MGStudio;
/**
 * MG Buildcon 3D Studio — Browser-Based Export Center (PNG, JPG, PDF, CSV, JSON, ZIP, GLB)
 * & Dynamic WhatsApp Enquiry Generator (Zero Backend)
 */

function triggerDownload(blobOrUrl, filename) {
  const a = document.createElement('a');
  if (typeof blobOrUrl === 'string') {
    a.href = blobOrUrl;
  } else {
    a.href = URL.createObjectURL(blobOrUrl);
  }
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (typeof blobOrUrl !== 'string') {
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
}

function captureAllViews(planner2d, engine3d) {
  const img2d = planner2d?.captureDataURL() || '';

  const prevCut = engine3d.cutaway;
  const prevFilter = engine3d.viewFilter;

  engine3d.setViewFilter('all');
  engine3d.setCutaway(false);
  engine3d.setViewPreset('isometric');
  const img3dExt = engine3d.captureScreenshot('image/png');

  engine3d.setCutaway(true);
  engine3d.setViewPreset('isometric');
  const img3dInt = engine3d.captureScreenshot('image/png');

  // Restore user view
  engine3d.setViewFilter(prevFilter);
  engine3d.setCutaway(prevCut);

  return { img2d, img3dExt, img3dInt };
}

function buildCompletePdfReport(project, estimate, catalog, views, customer = {}) {
  const { jsPDF } = window.jspdf || {};
  if (!jsPDF) throw new Error('jsPDF library is not loaded.');

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const unitLbl = project.units === 'metres' ? 'm' : 'ft';

  const findMatName = (id) => catalog?.materials?.find((m) => m.id === id)?.name || id;

  // Page 1: Cover & Project Summary
  doc.setFillColor(24, 26, 31);
  doc.rect(0, 0, pageW, 92, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.text('MG BUILDCON PVT LTD — 3D STUDIO REPORT', 36, 44);
  doc.setFontSize(10);
  doc.setTextColor(212, 155, 53);
  doc.text('Turnkey Construction, Architecture & Interiors | Bengaluru | +91 98801 66879 | mgbuildcon.in', 36, 66);

  let y = 122;
  doc.setTextColor(24, 26, 31);
  doc.setFontSize(15);
  doc.text(`Project: ${project.projectName}`, 36, y);
  y += 20;
  doc.setFontSize(10);
  doc.setTextColor(74, 78, 87);
  doc.text(`Customer Name: ${customer.name || 'Valued Client'}   |   Location: ${customer.location || 'Bengaluru'}   |   Mobile: ${customer.phone || '-'}`, 36, y);
  y += 18;
  doc.text(`Building Category: ${project.building.category} (${project.building.type})   |   Package Tier: ${estimate.packageTier.toUpperCase()}`, 36, y);
  y += 18;
  doc.text(`Plot Dimensions: ${project.plot.width} x ${project.plot.length} ${unitLbl} (${estimate.plotAreaSqft} sq.ft.)   |   Road Facing: ${project.plot.roadDirection}`, 36, y);
  y += 18;
  doc.text(`Building Config: ${project.floors.length} Floor(s), Floor Height ${project.building.floorHeight} ${unitLbl}, Roof: ${project.building.roofType}`, 36, y);
  y += 24;

  // Floor & Room Schedule
  doc.setTextColor(200, 75, 36);
  doc.setFontSize(12);
  doc.text('Floor-Wise & Room-Wise Dimensions', 36, y);
  y += 16;
  doc.setFontSize(9.5);
  doc.setTextColor(24, 26, 31);

  project.floors.forEach((fl) => {
    if (y > 740) { doc.addPage(); y = 48; }
    doc.setFont(undefined, 'bold');
    doc.text(`${fl.floorName} (${fl.rooms.length} rooms, ${fl.doors.length} doors, ${fl.windows.length} windows)`, 36, y);
    doc.setFont(undefined, 'normal');
    y += 14;
    const roomStr = fl.rooms.map((r) => `${r.name}: ${r.width}x${r.length}${unitLbl}`).join('  |  ') || 'Custom Open Plan';
    const lines = doc.splitTextToSize(roomStr, pageW - 72);
    doc.text(lines, 44, y);
    y += lines.length * 12 + 8;
  });

  // Materials & Exterior Specs
  if (y > 620) { doc.addPage(); y = 48; }
  y += 8;
  doc.setTextColor(200, 75, 36);
  doc.setFontSize(12);
  doc.text('Material, Interior & Exterior Specifications', 36, y);
  y += 16;
  doc.setFontSize(9.5);
  doc.setTextColor(24, 26, 31);
  doc.text(`Architectural Style: ${project.exterior.style}   |   Interior Style: ${project.interior.style}`, 36, y); y += 14;
  doc.text(`Flooring: ${findMatName(project.interior.materials.flooring)}   |   Wall Finish: ${findMatName(project.interior.materials.wallFinish)}`, 36, y); y += 14;
  doc.text(`Ceiling: ${findMatName(project.interior.materials.ceiling)}   |   Exterior Facade: ${findMatName(project.exterior.frontMaterial)}`, 36, y); y += 14;
  const furnNames = (project.interior?.furniture || []).map((f) => f.name).slice(0, 12).join(', ') || 'None selected';
  const fLines = doc.splitTextToSize(`Selected Furniture (${project.interior?.furniture?.length || 0} items): ${furnNames}`, pageW - 72);
  doc.text(fLines, 36, y);
  y += fLines.length * 12 + 16;

  // Cost Estimate Summary
  if (y > 540) { doc.addPage(); y = 48; }
  doc.setTextColor(200, 75, 36);
  doc.setFontSize(12);
  doc.text(`Indicative Cost Estimate — Total: ${formatCurrencyINR(estimate.totalCost)} (${estimate.totalBuiltUpSqft} sq.ft.)`, 36, y);
  y += 16;
  doc.setFontSize(9);
  doc.setTextColor(24, 26, 31);
  Object.entries(estimate.categories).forEach(([cat, amt]) => {
    if (y > 760) { doc.addPage(); y = 48; }
    doc.text(cat, 44, y);
    doc.text(formatCurrencyINR(amt), 320, y);
    y += 13;
  });

  // Page 2: Visual Captures (2D + 3D Exterior + 3D Interior Cutaway)
  doc.addPage();
  doc.setFontSize(13);
  doc.setTextColor(200, 75, 36);
  doc.text('2D Floor Plan & 3D Architectural Visualizations', 36, 42);

  if (views.img2d) {
    doc.setFontSize(10); doc.setTextColor(24, 26, 31);
    doc.text('2D Floor Plan', 36, 62);
    doc.addImage(views.img2d, 'PNG', 36, 68, 250, 195);
  }
  if (views.img3dExt) {
    doc.setFontSize(10); doc.setTextColor(24, 26, 31);
    doc.text('3D Exterior Elevation', 305, 62);
    doc.addImage(views.img3dExt, 'PNG', 305, 68, 250, 195);
  }
  if (views.img3dInt) {
    doc.setFontSize(10); doc.setTextColor(24, 26, 31);
    doc.text('3D Interior Cutaway View', 36, 286);
    doc.addImage(views.img3dInt, 'PNG', 36, 294, 520, 265);
  }

  // Disclaimer & Notes
  doc.setFontSize(8.5);
  doc.setTextColor(100, 100, 100);
  const notesText = customer.notes ? `Project Notes: ${customer.notes}\n` : '';
  const disc = `${notesText}Disclaimer: All construction costs, material quantities, and visual electrical/plumbing/smart layouts in this report are indicative conceptual planning outputs only and do not represent a formal quotation or validated structural/MEP engineering certification. Contact MG Buildcon Pvt Ltd at No. 96/127, 1st Floor, 7th Main Road, 4th Block Jayanagar, Bengaluru - 560011 | +91 98801 66879 | mgbuildcon2025@gmail.com.`;
  doc.text(doc.splitTextToSize(disc, pageW - 72), 36, 595);

  return doc;
}

async function exportCompleteZipPackage(project, estimate, catalog, planner2d, engine3d, customer = {}) {
  const JSZip = window.JSZip;
  if (!JSZip) throw new Error('JSZip library not loaded.');

  const zip = new JSZip();
  const views = captureAllViews(planner2d, engine3d);
  const slug = (project.projectName || 'mg-buildcon-design').toLowerCase().replace(/[^a-z0-9]+/g, '-');

  zip.file(`${slug}-project.json`, exportProjectJsonBlob(project));
  zip.file(`${slug}-materials-cost.csv`, generateMaterialCsv(project, estimate));

  if (views.img2d) zip.file('2d-floor-plan.png', views.img2d.split(',')[1], { base64: true });
  if (views.img3dExt) zip.file('3d-exterior.png', views.img3dExt.split(',')[1], { base64: true });
  if (views.img3dInt) zip.file('3d-interior-cutaway.png', views.img3dInt.split(',')[1], { base64: true });

  try {
    const pdfDoc = buildCompletePdfReport(project, estimate, catalog, views, customer);
    zip.file(`${slug}-report.pdf`, pdfDoc.output('blob'));
  } catch (_) {}

  try {
    const glbBlob = await engine3d.exportGLB();
    zip.file(`${slug}-model.glb`, glbBlob);
  } catch (_) {}

  zip.file(
    'README.txt',
    `MG Buildcon Pvt Ltd — 3D Building & Interior Design Package\n` +
    `Project: ${project.projectName}\n` +
    `To reopen this project, click "Import JSON" inside the MG Buildcon 3D Designer Studio and select ${slug}-project.json.\n` +
    `Contact: +91 98801 66879 | mgbuildcon2025@gmail.com | https://mgbuildcon.in\n`
  );

  const blob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(blob, `${slug}-package.zip`);
}

function buildWhatsAppEnquiryMessage(project, estimate, catalog, customer = {}) {
  const unitLbl = project.units === 'metres' ? 'm' : 'ft';
  const allRooms = project.floors.flatMap((f) => f.rooms || []);

  const countBy = (kw) => allRooms.filter((r) => r.name.toLowerCase().includes(kw)).length;
  const bedrooms = countBy('bedroom') + countBy('suite') + countBy('guest room');
  const bathrooms = countBy('bath') + countBy('washroom');
  const kitchens = countBy('kitchen') + countBy('pantry');
  const living = countBy('living') + countBy('family') + countBy('reception');
  const dining = countBy('dining');
  const other = Math.max(0, allRooms.length - bedrooms - bathrooms - kitchens - living - dining);

  const findMat = (id) => catalog?.materials?.find((m) => m.id === id)?.name || id;
  const furnSummary = (project.interior?.furniture || [])
    .slice(0, 6)
    .map((f) => f.name)
    .join(', ') || 'Standard Selections';

  return [
    'Hello MG Buildcon,',
    '',
    'I have completed my building design',
    'using your 3D Designer Studio.',
    '',
    'CUSTOMER DETAILS',
    '',
    `Name: ${customer.name || 'N/A'}`,
    `Location: ${customer.location || 'Bengaluru'}`,
    `Mobile: ${customer.phone || 'N/A'}`,
    customer.email ? `Email: ${customer.email}` : null,
    customer.consultTime ? `Preferred Consultation Time: ${customer.consultTime}` : null,
    '',
    'PROJECT DETAILS',
    '',
    `Building Type: ${project.building.category} - ${project.building.type}`,
    `Plot Width: ${project.plot.width} ${unitLbl}`,
    `Plot Length: ${project.plot.length} ${unitLbl}`,
    `Total Plot Area: ${estimate.plotAreaSqft} sq.ft.`,
    `Number of Floors: ${project.floors.length} (Built-up ~${estimate.totalBuiltUpSqft} sq.ft.)`,
    '',
    'ROOM DETAILS',
    '',
    `Bedrooms: ${bedrooms}`,
    `Bathrooms: ${bathrooms}`,
    `Kitchen: ${kitchens}`,
    `Living Room: ${living}`,
    `Dining Room: ${dining}`,
    `Other Rooms: ${other}`,
    '',
    'DESIGN DETAILS',
    '',
    `Architectural Style: ${project.exterior.style}`,
    `Interior Style: ${project.interior.style}`,
    `Exterior Style: ${project.building.roofType}, ${project.exterior.railingType}`,
    `Flooring: ${findMat(project.interior.materials.flooring)}`,
    `Wall Finish: ${findMat(project.interior.materials.wallFinish)}`,
    `Furniture: ${furnSummary} (${project.interior?.furniture?.length || 0} items)`,
    '',
    'PROJECT ESTIMATE',
    '',
    `Approximate Budget: ${customer.budget || formatCurrencyINR(estimate.totalCost)} (${estimate.packageTier.toUpperCase()} Package)`,
    '',
    'I would like to discuss this project',
    'and request a professional quotation.',
    '',
    'Please contact me.',
    '',
    'Thank you.'
  ].filter((line) => line !== null).join('\n');
}

  window.MGStudio.triggerDownload = triggerDownload;
  window.MGStudio.captureAllViews = captureAllViews;
  window.MGStudio.buildCompletePdfReport = buildCompletePdfReport;
  window.MGStudio.exportCompleteZipPackage = exportCompleteZipPackage;
  window.MGStudio.buildWhatsAppEnquiryMessage = buildWhatsAppEnquiryMessage;
})();
