/**
 * MG Buildcon Pvt Ltd — Construction Cost Calculator Module
 * Powers both the homepage quick estimator bar and the dedicated calculator.html page.
 */
document.addEventListener('DOMContentLoaded', () => {
  initQuickEstimator();
  initDetailedCalculator();
});

function formatINR(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(amount);
}

function initQuickEstimator() {
  const plotInput = document.getElementById('quickPlotSize');
  const floorsSelect = document.getElementById('quickFloors');
  const pkgSelect = document.getElementById('quickPackage');
  const estimateOut = document.getElementById('quickEstimateValue');
  const areaOut = document.getElementById('quickAreaNote');

  if (!plotInput || !floorsSelect || !pkgSelect || !estimateOut) return;

  const updateQuickEstimate = () => {
    const plotSqft = Math.max(400, parseFloat(plotInput.value) || 1200);
    const floors = parseInt(floorsSelect.value, 10) || 2;
    const rate = parseFloat(pkgSelect.value) || 2249;

    // Standard residential FAR/built-up factor (~80% ground coverage per floor)
    const builtUpArea = Math.round(plotSqft * 0.8 * floors);
    const totalCost = Math.round(builtUpArea * rate);
    const lakhs = (totalCost / 100000).toFixed(2);

    estimateOut.textContent = `${formatINR(totalCost)} (~₹${lakhs} Lakhs)`;
    if (areaOut) {
      areaOut.textContent = `Est. Built-up: ${builtUpArea.toLocaleString('en-IN')} sq.ft. (${floors} floors)`;
    }
  };

  let quickTrackTimer = null;
  [plotInput, floorsSelect, pkgSelect].forEach((el) => {
    el.addEventListener('input', () => {
      updateQuickEstimate();
      clearTimeout(quickTrackTimer);
      quickTrackTimer = setTimeout(() => {
        if (window.MGAnalytics) {
          window.MGAnalytics.trackEvent('calculator_used', {
            calculator_type: 'quick_estimator',
            plot_area_sqft: parseFloat(plotInput.value) || 1200,
            floors: parseInt(floorsSelect.value, 10) || 2,
            package_rate: parseFloat(pkgSelect.value) || 2249
          });
        }
      }, 600);
    });
    el.addEventListener('change', updateQuickEstimate);
  });

  updateQuickEstimate();
}

function initDetailedCalculator() {
  const form = document.getElementById('detailedCostCalculator');
  if (!form) return;

  const packageEl = document.getElementById('calcPackage');
  const locationEl = document.getElementById('calcLocation');
  const plotEl = document.getElementById('calcPlotArea');
  const floorsEl = document.getElementById('calcFloors');
  const typeEl = document.getElementById('calcType');

  const totalCostEl = document.getElementById('resTotalCost');
  const rateEl = document.getElementById('resPackageRate');
  const areaEl = document.getElementById('resBuiltUpArea');
  const locFactorEl = document.getElementById('resLocationFactor');
  const typeFactorEl = document.getElementById('resTypeFactor');
  const timelineEl = document.getElementById('resTimeline');
  const statusEl = document.getElementById('calcFormStatus');

  const locationRates = {
    bangalore_south: { factor: 0, label: 'Standard (South Bengaluru)' },
    bangalore_east: { factor: 0.03, label: '+3% (East Bengaluru)' },
    bangalore_north: { factor: 0.03, label: '+3% (North Bengaluru)' },
    bangalore_west: { factor: 0, label: 'Standard (West Bengaluru)' },
    mysuru: { factor: -0.05, label: '-5% (Mysuru)' },
    other_karnataka: { factor: 0.05, label: '+5% (Outside Bengaluru)' }
  };

  const typeFactors = {
    residential: { multiplier: 1.0, label: 'Residential House / Villa' },
    rental_res: { multiplier: 1.05, label: 'Rental + Residential (+5%)' },
    commercial: { multiplier: 1.18, label: 'Commercial Building (+18%)' }
  };

  function computeEstimate() {
    const rate = parseFloat(packageEl.value) || 2249;
    const plotArea = Math.max(300, parseFloat(plotEl.value) || 1200);
    const floors = parseInt(floorsEl.value, 10) || 2;
    const loc = locationRates[locationEl.value] || locationRates.bangalore_south;
    const bType = typeFactors[typeEl.value] || typeFactors.residential;

    const builtUpArea = Math.round(plotArea * 0.8 * floors);
    const baseCost = builtUpArea * rate;
    const finalCost = Math.round(baseCost * (1 + loc.factor) * bType.multiplier);

    const estMonths = floors <= 2 ? '8–10 Months' : floors === 3 ? '10–12 Months' : '12–15 Months';

    if (totalCostEl) totalCostEl.textContent = formatINR(finalCost);
    if (rateEl) rateEl.textContent = `₹${rate.toLocaleString('en-IN')} / sq.ft.`;
    if (areaEl) areaEl.textContent = `${builtUpArea.toLocaleString('en-IN')} sq.ft.`;
    if (locFactorEl) locFactorEl.textContent = loc.label;
    if (typeFactorEl) typeFactorEl.textContent = bType.label;
    if (timelineEl) timelineEl.textContent = estMonths;

    return { rate, builtUpArea, finalCost, loc: loc.label, bType: bType.label };
  }

  [packageEl, locationEl, plotEl, floorsEl, typeEl].forEach((input) => {
    if (input) {
      input.addEventListener('change', computeEstimate);
      input.addEventListener('input', computeEstimate);
    }
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const res = computeEstimate();

    const name = document.getElementById('calcName')?.value.trim() || 'Homeowner';
    const phone = document.getElementById('calcPhone')?.value.trim() || '';

    if (window.MGAnalytics) {
      window.MGAnalytics.trackConversion('calculator_used', {
        calculator_type: 'detailed_calculator',
        package_rate: res.rate,
        built_up_area: res.builtUpArea,
        estimated_cost: res.finalCost,
        location_zone: res.loc,
        building_type: res.bType
      });
    }

    if (statusEl) {
      statusEl.className = 'form-status-msg success';
      statusEl.innerHTML = `<i class="fas fa-check-circle"></i> Estimate generated for <strong>${name}</strong> (${formatINR(res.finalCost)}). Our Jayanagar engineering team will reach out on ${phone || 'your number'} with an itemized BOQ.`;
    }
  });

  computeEstimate();
}
