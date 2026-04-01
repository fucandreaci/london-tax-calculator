// UK 2025/26 Tax Constants
const PERSONAL_ALLOWANCE = 12570;
const BASIC_RATE_LIMIT = 50270;
const HIGHER_RATE_LIMIT = 125140;
const PA_TAPER_THRESHOLD = 100000; // PA reduced by £1 for every £2 over this

const TAX_RATES = {
  basic: 0.20,
  higher: 0.40,
  additional: 0.45,
};

const NI_RATES = {
  lower: 0.08,
  upper: 0.02,
  lowerThreshold: 12570,
  upperThreshold: 50270,
};

const BAND_COLORS = {
  personalAllowance: "#10b981",
  basic: "#6366f1",
  higher: "#f59e0b",
  additional: "#ef4444",
};

function calculatePersonalAllowance(grossSalary) {
  if (grossSalary <= PA_TAPER_THRESHOLD) return PERSONAL_ALLOWANCE;
  const reduction = Math.floor((grossSalary - PA_TAPER_THRESHOLD) / 2);
  return Math.max(0, PERSONAL_ALLOWANCE - reduction);
}

function calculateIncomeTax(grossSalary) {
  const pa = calculatePersonalAllowance(grossSalary);
  const taxable = Math.max(0, grossSalary - pa);
  const bands = [];
  let totalTax = 0;

  // Personal allowance band (0%)
  const paAmount = Math.min(grossSalary, pa);
  if (paAmount > 0) {
    bands.push({
      label: "Personal Allowance (0%)",
      taxable: paAmount,
      tax: 0,
      rate: "0%",
      color: BAND_COLORS.personalAllowance,
    });
  }

  // Basic rate band (20%)
  const basicRateTop = Math.max(0, BASIC_RATE_LIMIT - pa);
  const basicTaxable = Math.min(taxable, basicRateTop);
  if (basicTaxable > 0) {
    const tax = basicTaxable * TAX_RATES.basic;
    totalTax += tax;
    bands.push({
      label: "Basic Rate (20%)",
      taxable: basicTaxable,
      tax,
      rate: "20%",
      color: BAND_COLORS.basic,
    });
  }

  // Higher rate band (40%)
  const higherRateTop = Math.max(0, HIGHER_RATE_LIMIT - BASIC_RATE_LIMIT);
  const higherTaxable = Math.min(Math.max(0, taxable - basicRateTop), higherRateTop);
  if (higherTaxable > 0) {
    const tax = higherTaxable * TAX_RATES.higher;
    totalTax += tax;
    bands.push({
      label: "Higher Rate (40%)",
      taxable: higherTaxable,
      tax,
      rate: "40%",
      color: BAND_COLORS.higher,
    });
  }

  // Additional rate band (45%)
  const additionalTaxable = Math.max(0, taxable - basicRateTop - higherTaxable);
  if (additionalTaxable > 0) {
    const tax = additionalTaxable * TAX_RATES.additional;
    totalTax += tax;
    bands.push({
      label: "Additional Rate (45%)",
      taxable: additionalTaxable,
      tax,
      rate: "45%",
      color: BAND_COLORS.additional,
    });
  }

  return { totalTax, bands, personalAllowance: pa };
}

function calculateNI(grossSalary) {
  let ni = 0;
  if (grossSalary > NI_RATES.lowerThreshold) {
    const lowerBand = Math.min(grossSalary, NI_RATES.upperThreshold) - NI_RATES.lowerThreshold;
    ni += lowerBand * NI_RATES.lower;
  }
  if (grossSalary > NI_RATES.upperThreshold) {
    ni += (grossSalary - NI_RATES.upperThreshold) * NI_RATES.upper;
  }
  return ni;
}

function fmt(amount) {
  return "£" + Math.round(amount).toLocaleString("en-GB");
}

function fmtDecimal(amount) {
  return "£" + amount.toLocaleString("en-GB", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function calculate() {
  const raw = document.getElementById("salary").value.trim();
  if (!raw || isNaN(raw) || Number(raw) < 0) {
    shakeInput();
    return;
  }

  const gross = Number(raw);
  const { totalTax, bands, personalAllowance } = calculateIncomeTax(gross);
  const ni = calculateNI(gross);
  const totalDeductions = totalTax + ni;
  const netPay = gross - totalDeductions;

  // Update gross
  document.getElementById("grossYear").textContent = fmt(gross) + "/yr";
  document.getElementById("grossMonth").textContent = fmt(gross / 12) + " per month";

  // Update net
  document.getElementById("netYear").textContent = fmt(netPay) + "/yr";
  document.getElementById("netMonth").textContent = fmt(netPay / 12) + " per month";

  // Effective tax rate
  const effectiveRate = gross > 0 ? ((totalTax / gross) * 100).toFixed(1) : 0;
  document.getElementById("effectiveTaxRate").textContent = effectiveRate + "% effective";

  // Income tax
  document.getElementById("incomeTaxYear").textContent = "-" + fmt(totalTax);
  document.getElementById("incomeTaxMonth").textContent = "-" + fmt(totalTax / 12) + "/mo";

  // NI
  document.getElementById("niYear").textContent = "-" + fmt(ni);
  document.getElementById("niMonth").textContent = "-" + fmt(ni / 12) + "/mo";

  // Total deductions
  document.getElementById("totalDeductYear").textContent = "-" + fmt(totalDeductions);
  document.getElementById("totalDeductMonth").textContent = "-" + fmt(totalDeductions / 12) + "/mo";

  // Tax bands
  const container = document.getElementById("taxBandsContainer");
  container.innerHTML = "";
  bands.forEach((band) => {
    const div = document.createElement("div");
    div.className = "band-item";
    div.innerHTML = `
      <div class="band-dot" style="background:${band.color}"></div>
      <span class="band-label">${band.label}</span>
      <span class="band-taxable">${fmt(band.taxable)}</span>
      <span class="band-tax">${band.tax > 0 ? "-" + fmt(band.tax) : "£0"}</span>
    `;
    container.appendChild(div);
  });

  // PA note
  const paNote = document.getElementById("paNote");
  if (gross > PA_TAPER_THRESHOLD) {
    const reduced = PERSONAL_ALLOWANCE - personalAllowance;
    if (personalAllowance === 0) {
      paNote.textContent =
        "Your personal allowance has been fully withdrawn (income over £125,140).";
    } else {
      paNote.textContent = `Your personal allowance is reduced by £${reduced.toLocaleString()} due to income over £100,000.`;
    }
  } else {
    paNote.textContent = "";
  }

  // Show results
  const results = document.getElementById("results");
  results.classList.remove("hidden");
  results.style.animation = "none";
  requestAnimationFrame(() => {
    results.style.animation = "";
  });
}

function shakeInput() {
  const wrapper = document.querySelector(".input-wrapper");
  wrapper.style.animation = "none";
  wrapper.style.borderColor = "#ef4444";
  wrapper.style.boxShadow = "0 0 0 3px rgba(239, 68, 68, 0.2)";
  setTimeout(() => {
    wrapper.style.borderColor = "";
    wrapper.style.boxShadow = "";
  }, 800);
}

document.getElementById("calculateBtn").addEventListener("click", calculate);

document.getElementById("salary").addEventListener("keydown", (e) => {
  if (e.key === "Enter") calculate();
});

