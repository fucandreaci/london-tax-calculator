chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "calculateTax",
    title: 'Calculate after-tax for "%s"',
    contexts: ["selection"],
  });
});

function parseSalary(raw) {
  let s = raw.replace(/[£$€\s]/g, "").trim();

  // Handle k/K suffix (e.g. 110k → 110000)
  const hasK = /[kK]$/.test(s);
  if (hasK) s = s.replace(/[kK]$/, "");

  // Strip commas used as thousand separators (e.g. 110,000 or 1,10,000)
  s = s.replace(/,/g, "");

  // Strip dots used as thousand separators only when followed by exactly 3 digits
  // e.g. 110.000 → 110000, but 55.5 stays as 55.5
  if (/^\d+\.\d{3}$/.test(s)) s = s.replace(".", "");

  const num = parseFloat(s);
  if (isNaN(num) || num <= 0 || num > 10_000_000) return null;

  return Math.round(hasK ? num * 1000 : num);
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== "calculateTax") return;

  const salary = parseSalary(info.selectionText);
  const isValid = salary !== null;

  // Inject the modal directly into the page - openPopup() is blocked in service workers
  chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: injectTaxModal,
    args: [isValid ? salary : null],
  });
});

// This function is serialised and injected into the page - no outside references allowed
function injectTaxModal(salary) {
  const EXISTING_ID = "__london_tax_modal__";
  const existing = document.getElementById(EXISTING_ID);
  if (existing) existing.remove();

  // ── Tax calculation (duplicated here so it runs in page context) ──
  const PERSONAL_ALLOWANCE = 12570;
  const BASIC_RATE_LIMIT = 50270;
  const HIGHER_RATE_LIMIT = 125140;
  const PA_TAPER_THRESHOLD = 100000;

  function getPA(gross) {
    if (gross <= PA_TAPER_THRESHOLD) return PERSONAL_ALLOWANCE;
    return Math.max(0, PERSONAL_ALLOWANCE - Math.floor((gross - PA_TAPER_THRESHOLD) / 2));
  }

  function calcTax(gross) {
    const pa = getPA(gross);
    const taxable = Math.max(0, gross - pa);
    let tax = 0;
    const basicTop = Math.max(0, BASIC_RATE_LIMIT - pa);
    tax += Math.min(taxable, basicTop) * 0.20;
    const higherTop = Math.max(0, HIGHER_RATE_LIMIT - BASIC_RATE_LIMIT);
    tax += Math.min(Math.max(0, taxable - basicTop), higherTop) * 0.40;
    tax += Math.max(0, taxable - basicTop - higherTop) * 0.45;
    return { tax, pa };
  }

  function calcNI(gross) {
    let ni = 0;
    if (gross > 12570) ni += (Math.min(gross, 50270) - 12570) * 0.08;
    if (gross > 50270) ni += (gross - 50270) * 0.02;
    return ni;
  }

  function fmt(n) {
    return "£" + Math.round(n).toLocaleString("en-GB");
  }

  // ── Build modal HTML ──
  const host = document.createElement("div");
  host.id = EXISTING_ID;
  host.style.cssText = `
    all: initial;
    position: fixed;
    top: 0; left: 0; right: 0; bottom: 0;
    z-index: 2147483647;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  `;

  const shadow = host.attachShadow({ mode: "closed" });

  let content;

  if (!salary) {
    content = `
      <style>
        .overlay { position:fixed;inset:0;background:rgba(0,0,0,0.6);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center; }
        .modal { background:#1a1a2e;border:1.5px solid #3d2020;border-radius:20px;padding:32px 28px;text-align:center;max-width:320px;animation:pop .25s ease; }
        @keyframes pop { from{opacity:0;transform:scale(.92)} to{opacity:1;transform:scale(1)} }
        .icon { font-size:36px;margin-bottom:12px; }
        .title { font-size:16px;font-weight:700;color:#f87171;margin-bottom:8px; }
        .msg { font-size:13px;color:#9d9dbf;line-height:1.5; }
        .close { margin-top:20px;background:linear-gradient(135deg,#7c3aed,#4f46e5);border:none;border-radius:10px;padding:10px 24px;color:#fff;font-size:13px;font-weight:600;cursor:pointer; }
        .close:hover { opacity:.85; }
      </style>
      <div class="overlay">
        <div class="modal">
          <div class="icon">⚠️</div>
          <div class="title">Invalid Number</div>
          <div class="msg">The selected text is not a valid salary. Please select a plain number like <strong>55000</strong> or <strong>£55,000</strong>.</div>
          <button class="close" id="cls">Got it</button>
        </div>
      </div>
    `;
  } else {
    const { tax, pa } = calcTax(salary);
    const ni = calcNI(salary);
    const total = tax + ni;
    const net = salary - total;
    const effectiveRate = ((tax / salary) * 100).toFixed(1);

    let paNote = "";
    if (salary > PA_TAPER_THRESHOLD) {
      const reduced = PERSONAL_ALLOWANCE - pa;
      paNote = pa === 0
        ? `Personal allowance fully withdrawn (income over £125,140).`
        : `Personal allowance reduced by £${reduced.toLocaleString()} (income over £100,000).`;
    }

    content = `
      <style>
        * { box-sizing:border-box;margin:0;padding:0; }
        .overlay { position:fixed;inset:0;background:rgba(0,0,0,0.65);backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center; }
        .modal { background:#0f0f1a;border:1.5px solid #2d2d4e;border-radius:20px;padding:0;width:360px;overflow:hidden;animation:pop .25s ease;box-shadow:0 24px 60px rgba(0,0,0,0.6); }
        @keyframes pop { from{opacity:0;transform:scale(.92) translateY(10px)} to{opacity:1;transform:scale(1) translateY(0)} }

        .modal-header { background:linear-gradient(135deg,#1f1040,#1a1a2e);padding:20px 22px 16px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #2d2d4e; }
        .header-left { display:flex;align-items:center;gap:12px; }
        .header-icon { width:40px;height:40px;background:linear-gradient(135deg,#7c3aed,#4f46e5);border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:700;color:#fff;flex-shrink:0; }
        .header-title { font-size:15px;font-weight:700;color:#a78bfa; }
        .header-sub { font-size:11px;color:#6b6b8a;margin-top:2px; }
        .close-btn { width:28px;height:28px;background:#1a1a2e;border:1px solid #2d2d4e;border-radius:8px;color:#6b6b8a;font-size:16px;cursor:pointer;display:flex;align-items:center;justify-content:center;line-height:1;flex-shrink:0; }
        .close-btn:hover { background:#2d2d4e;color:#e8e8f0; }

        .modal-body { padding:18px 22px 20px;display:flex;flex-direction:column;gap:12px; }

        .cards { display:grid;grid-template-columns:1fr 1fr;gap:10px; }
        .card { border-radius:14px;padding:14px 12px; }
        .card.gross { background:#1a1a2e;border:1.5px solid #2d2d4e; }
        .card.net { background:linear-gradient(135deg,#1f1040,#1a1a2e);border:1.5px solid #5b21b6;box-shadow:0 4px 20px rgba(124,58,237,.2); }
        .card-label { font-size:10px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;margin-bottom:8px; }
        .gross .card-label { color:#6b6b8a; }
        .net .card-label { color:#a78bfa; }
        .card-amount { font-size:18px;font-weight:700;line-height:1;margin-bottom:3px; }
        .gross .card-amount { color:#9ca3af; }
        .net .card-amount { background:linear-gradient(135deg,#a78bfa,#60a5fa);-webkit-background-clip:text;-webkit-text-fill-color:transparent; }
        .card-sub { font-size:10px;color:#4d4d6a;font-weight:500; }
        .net .card-sub { color:#7c6db5; }

        .deductions { background:#1a1a2e;border:1.5px solid #2d2d4e;border-radius:14px;padding:12px 14px; }
        .section-title { font-size:10px;font-weight:700;color:#6b6b8a;letter-spacing:.6px;text-transform:uppercase;margin-bottom:10px; }
        .row { display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid #1f1f38; }
        .row:last-child { border-bottom:none;padding-bottom:0; }
        .row.total { margin-top:4px;padding-top:8px;border-top:1px solid #2d2d4e; }
        .row-name { font-size:12px;color:#c4c4dc; }
        .row.total .row-name { font-weight:700;color:#e8e8f0; }
        .row-right { display:flex;flex-direction:column;align-items:flex-end;gap:1px; }
        .row-year { font-size:12px;font-weight:600;color:#ef4444; }
        .row-month { font-size:10px;color:#5a3d5c; }
        .badge { font-size:10px;color:#f59e0b;background:rgba(245,158,11,.1);padding:1px 5px;border-radius:4px;margin-top:2px; }

        .pa-note { font-size:11px;color:#6b6b8a;text-align:center;padding:8px 10px;background:rgba(245,158,11,.05);border:1px solid rgba(245,158,11,.15);border-radius:8px;line-height:1.5; }
      </style>
      <div class="overlay">
        <div class="modal">
          <div class="modal-header">
            <div class="header-left">
              <div class="header-icon">£</div>
              <div>
                <div class="header-title">London Tax Calculator</div>
                <div class="header-sub">UK 2025/26 · ${fmt(salary)} gross</div>
              </div>
            </div>
            <button class="close-btn" id="cls">✕</button>
          </div>
          <div class="modal-body">
            <div class="cards">
              <div class="card gross">
                <div class="card-label">Gross Salary</div>
                <div class="card-amount">${fmt(salary)}/yr</div>
                <div class="card-sub">${fmt(salary / 12)} per month</div>
              </div>
              <div class="card net">
                <div class="card-label">Take-Home Pay</div>
                <div class="card-amount">${fmt(net)}/yr</div>
                <div class="card-sub">${fmt(net / 12)} per month</div>
              </div>
            </div>

            <div class="deductions">
              <div class="section-title">Deductions</div>
              <div class="row">
                <div>
                  <div class="row-name">Income Tax</div>
                  <div class="badge">${effectiveRate}% effective</div>
                </div>
                <div class="row-right">
                  <span class="row-year">-${fmt(tax)}</span>
                  <span class="row-month">-${fmt(tax / 12)}/mo</span>
                </div>
              </div>
              <div class="row">
                <div class="row-name">National Insurance</div>
                <div class="row-right">
                  <span class="row-year">-${fmt(ni)}</span>
                  <span class="row-month">-${fmt(ni / 12)}/mo</span>
                </div>
              </div>
              <div class="row total">
                <div class="row-name">Total Deductions</div>
                <div class="row-right">
                  <span class="row-year">-${fmt(total)}</span>
                  <span class="row-month">-${fmt(total / 12)}/mo</span>
                </div>
              </div>
            </div>

            ${paNote ? `<div class="pa-note">${paNote}</div>` : ""}
          </div>
        </div>
      </div>
    `;
  }

  shadow.innerHTML = content;

  // Close on button or overlay click
  shadow.getElementById("cls").addEventListener("click", () => host.remove());
  shadow.querySelector(".overlay").addEventListener("click", (e) => {
    if (e.target === shadow.querySelector(".overlay")) host.remove();
  });

  // Close on Escape
  const onKey = (e) => { if (e.key === "Escape") { host.remove(); document.removeEventListener("keydown", onKey); } };
  document.addEventListener("keydown", onKey);

  document.documentElement.appendChild(host);
}
