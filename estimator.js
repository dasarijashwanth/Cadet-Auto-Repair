/* Cadet Auto Repair — Interactive Repair & Maintenance Cost Estimators.
   Pure client-side. Estimates are transparent shop ranges confirmed after physical inspection. */
(() => {
"use strict";

const nf0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const USD = (v) => (!isFinite(v) ? "–" : (v < -0.5 ? "−$" : "$") + nf0.format(Math.round(Math.abs(v))));
const USD2 = (v) => (!isFinite(v) ? "–" : (v < 0 ? "−$" : "$") + nf2.format(Math.abs(v)));
const PCT = (v) => (!isFinite(v) ? "–" : nf2.format(v) + "%");
const NUM = (v) => (!isFinite(v) ? "–" : nf2.format(v));
const FMT = { usd: USD, usd2: USD2, pct: PCT, num: NUM, txt: (v) => String(v) };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;

const C = { parts: "#94a3b8", labor: "#1d4ed8", gold: "#f59e0b", rose: "#e11d48", sky: "#0ea5e9" };

const num = (k, label, v, min, max, step, unit = "usd", extra = {}) => ({ t: "num", k, label, v, min, max, step, unit, ...extra });
const seg = (k, label, v, options) => ({ t: "seg", k, label, v, options });

const CATS = [
  ["maint", "Maintenance"],
  ["brakes", "Brakes & Ride"],
  ["diag", "Diagnostics & A/C"],
  ["plan", "Budget & Fleet"],
];
const CAT_COLOR = { maint: "#1d4ed8", brakes: "#d97706", diag: "#059669", plan: "#4f46e5" };

const CALCS = [
  {
    id: "oil", cat: "maint", name: "Oil Change & 40-Point Service", short: "OIL",
    blurb: "Instant estimate by vehicle size, oil spec, and filter add-ons.",
    inputs: () => [
      seg("cls", "Vehicle class", "sedan", [["sedan", "Sedan"], ["suv", "SUV / 4x4"], ["euro", "Euro / Turbo"]]),
      seg("oil", "Oil grade", "syn", [["syn", "Full Synthetic"], ["euro", "Euro Long-Life"]]),
      seg("filters", "Add air + cabin filters", "no", [["no", "Oil + Filter only"], ["yes", "+ Air & Cabin"]]),
      num("cars", "Vehicles booked together", 1, 1, 6, 1, "num"),
    ],
    compute(v) {
      const base = { sedan: 89, suv: 109, euro: 139 }[v.cls];
      const oilAdd = v.oil === "euro" && v.cls !== "euro" ? 24 : 0;
      const filt = v.filters === "yes" ? 58 : 0;
      const single = base + oilAdd + filt;
      const discRate = v.cars >= 2 ? 0.1 : 0;
      const total = single * v.cars * (1 - discRate);
      const parts = total * 0.56, labor = total - parts;
      return {
        stats: [
          { l: "Estimated total", v: total, f: "usd", big: true, hl: "win" },
          { l: "Per vehicle", v: single * (1 - discRate), f: "usd", big: true },
          { l: "Multi-car savings", v: single * v.cars * discRate, f: "usd", hl: discRate ? "gold" : "" },
          { l: "Est. shop time", v: `${45 + (v.filters === "yes" ? 15 : 0)} min`, f: "txt" },
        ],
        donut: { parts: [{ l: "Parts & Oil", v: parts, c: C.parts }, { l: "Certified Labor", v: labor, c: C.labor }] },
        table: {
          head: ["Item", "Amount"],
          rows: [
            ["Oil, OEM filter & 40-pt check", USD(base + oilAdd)],
            ["Engine & cabin air filters", USD(filt)],
            ["Multi-vehicle discount (10% on 2+)", discRate ? `−${USD(single * v.cars * discRate)}` : "$0"],
            ["Estimated total", USD(total)],
          ],
        },
        notes: ["Includes complimentary tire pressure calibration, fluid top-offs, and digital inspection photos."],
      };
    },
  },
  {
    id: "brakes", cat: "brakes", name: "Brake Pads & Rotors", short: "BRK",
    blurb: "Compare pads-only vs ceramic pads + coated rotors across front, rear, or all four wheels.",
    inputs: () => [
      seg("cls", "Vehicle class", "sedan", [["sedan", "Sedan"], ["suv", "SUV / Truck"], ["lux", "Luxury / Perf"]]),
      seg("axle", "Axles needed", "front", [["front", "Front only"], ["rear", "Rear only"], ["both", "All 4 wheels"]]),
      seg("scope", "Rotor service", "replace", [["pads", "Pads only"], ["replace", "Pads + Coated Rotors"]]),
      seg("flush", "Brake fluid flush", "no", [["no", "Skip"], ["yes", "+ DOT4 Flush"]]),
    ],
    compute(v) {
      const mul = { sedan: 1, suv: 1.15, lux: 1.35 }[v.cls];
      const axles = v.axle === "both" ? 2 : 1;
      const perAxle = (v.scope === "replace" ? 325 : 185) * mul;
      const bundle = axles === 2 ? 0.94 : 1;
      const brakeCost = perAxle * axles * bundle;
      const flushCost = v.flush === "yes" ? 89 : 0;
      const total = brakeCost + flushCost;
      return {
        stats: [
          { l: "Estimated brake total", v: total, f: "usd", big: true, hl: "win" },
          { l: "Warranty included", v: "24 mo / 24,000 mi", f: "txt", big: true, hl: "gold" },
          { l: "Parts & rotors", v: total * 0.58, f: "usd" },
          { l: "Labor & road test", v: total * 0.42, f: "usd" },
        ],
        donut: { parts: [{ l: "Ceramic Parts", v: total * 0.58, c: C.parts }, { l: "Labor", v: total * 0.42, c: C.labor }] },
        notes: [
          axles === 2 ? "6% 4-wheel brake bundle savings applied automatically." : "Exact rotor thickness is measured with a micrometer before recommending rotor replacement.",
        ],
      };
    },
  },
  {
    id: "diag", cat: "diag", name: "Diagnostics & Pre-Purchase", short: "OBD",
    blurb: "See diagnostic fee credit when you complete the repair at Cadet Auto Repair.",
    inputs: () => [
      seg("type", "Inspection type", "obd", [["obd", "Check Engine / OBD"], ["elec", "Electrical Draw"], ["ppi", "Pre-Purchase (120-pt)"]]),
      seg("repair", "Approve repair with Cadet?", "yes", [["yes", "Yes (Fee Credited)"], ["no", "Report Only"]]),
      num("est", "Estimated repair (if any)", 280, 0, 3000, 20, "usd", { show: (v) => v.type !== "ppi" }),
    ],
    compute(v) {
      const fee = { obd: 95, elec: 145, ppi: 135 }[v.type];
      const credited = v.type !== "ppi" && v.repair === "yes" ? fee : 0;
      const net = v.type === "ppi" ? fee : Math.max(fee, (v.est || 0) + fee - credited);
      return {
        stats: [
          { l: "Net diagnostic fee", v: fee - credited, f: "usd", big: true, hl: credited ? "win" : "" },
          { l: "Estimated out-the-door", v: net, f: "usd", big: true },
          { l: "Diagnostic credit applied", v: credited, f: "usd", hl: credited ? "gold" : "" },
        ],
        notes: [v.type === "ppi" ? "Pre-Purchase Inspection includes lift check, paint gauge, all-module scan, and road test." : "100% of your diagnostic fee is credited toward the approved repair invoice."],
      };
    },
  },
  {
    id: "ac", cat: "diag", name: "A/C Recharge & Cooling", short: "A/C",
    blurb: "Estimate R-134a or R-1234yf evacuation, vacuum leak test, recharge, and cabin air filter.",
    inputs: () => [
      seg("gas", "Refrigerant spec", "134a", [["134a", "R-134a (Most cars)"], ["1234yf", "R-1234yf (Newer / EV)"]]),
      seg("cabin", "Carbon cabin filter", "yes", [["yes", "Include ($42)"], ["no", "Skip"]]),
      seg("flush", "Coolant flush", "no", [["no", "Skip"], ["yes", "+ Coolant Flush ($115)"]]),
    ],
    compute(v) {
      const base = v.gas === "1234yf" ? 249 : 149;
      const cab = v.cabin === "yes" ? 42 : 0;
      const fl = v.flush === "yes" ? 115 : 0;
      const tot = base + cab + fl;
      return {
        stats: [
          { l: "Estimated A/C total", v: tot, f: "usd", big: true, hl: "win" },
          { l: "A/C recharge + UV dye", v: base, f: "usd" },
          { l: "Add-ons", v: cab + fl, f: "usd" },
        ],
        notes: ["Includes 20-minute deep vacuum leak hold and center-vent temperature verification."],
      };
    },
  },
  {
    id: "align", cat: "brakes", name: "Alignment, Rotation & Shocks", short: "ALN",
    blurb: "Plan 4-wheel laser alignment, tire rotation/balance, and shock or strut replacement.",
    inputs: () => [
      seg("align", "4-Wheel alignment", "yes", [["yes", "Yes ($119)"], ["no", "Skip"]]),
      seg("rot", "Rotation & road-force balance", "yes", [["yes", "Yes ($55)"], ["no", "Skip"]]),
      seg("shocks", "Shock / strut pair", "none", [["none", "None"], ["rear", "Rear pair ($390)"], ["front", "Front struts ($640)"]]),
    ],
    compute(v) {
      const a = v.align === "yes" ? 119 : 0, r = v.rot === "yes" ? 55 : 0;
      const s = { none: 0, rear: 390, front: 640 }[v.shocks];
      const bundle = a && r ? 5 : 0;
      const tot = a + r + s - bundle;
      return {
        stats: [
          { l: "Estimated total", v: tot, f: "usd", big: true, hl: "win" },
          { l: "Bundle savings", v: bundle, f: "usd", hl: bundle ? "gold" : "" },
          { l: "Includes printout", v: a ? "Before & After Spec" : "Visual check", f: "txt" },
        ],
      };
    },
  },
  {
    id: "battery", cat: "diag", name: "Battery & Charging System", short: "BAT",
    blurb: "Flooded vs AGM start-stop battery cost with BMS registration and alternator ripple test.",
    inputs: () => [
      seg("bat", "Battery type", "agm", [["std", "Standard Flooded"], ["agm", "AGM Start-Stop"]]),
      seg("bms", "BMS coding / reset", "yes", [["yes", "Needed (+$25)"], ["no", "Standard install"]]),
      seg("alt", "Alternator check", "inc", [["inc", "Included free"]]),
    ],
    compute(v) {
      const base = v.bat === "agm" ? 274 : 189;
      const bms = v.bms === "yes" ? 25 : 0;
      const tot = base + bms;
      return {
        stats: [
          { l: "Installed total", v: tot, f: "usd", big: true, hl: "win" },
          { l: "Free replacement warranty", v: "36 Months", f: "txt", big: true, hl: "gold" },
          { l: "Core recycling", v: "Included", f: "txt" },
        ],
      };
    },
  },
  {
    id: "annual", cat: "plan", name: "Annual Maintenance Budget", short: "PLAN",
    blurb: "Project yearly & 5-year upkeep based on annual mileage, vehicle age, and class.",
    inputs: () => [
      seg("cls", "Vehicle class", "sedan", [["sedan", "Sedan / Hatch"], ["suv", "SUV / Crossover"], ["lux", "Luxury / Euro"]]),
      num("miles", "Miles driven per year", 12000, 3000, 35000, 1000, "num"),
      num("age", "Vehicle age (years)", 5, 1, 20, 1, "yr"),
    ],
    compute(v) {
      const clsMul = { sedan: 1, suv: 1.18, lux: 1.45 }[v.cls];
      const oilYear = Math.max(1, v.miles / 6000) * 95 * clsMul;
      const wearYear = (v.miles / 12000) * (240 + Math.max(0, v.age - 3) * 48) * clsMul;
      const annual = oilYear + wearYear;
      const pts = Array.from({ length: 5 }, (_, i) => ({
        y: i + 1,
        prev: annual * (1 + i * 0.05),
        cum: Array.from({ length: i + 1 }, (__, k) => annual * (1 + k * 0.05)).reduce((a, b) => a + b, 0),
      }));
      return {
        stats: [
          { l: "Estimated annual budget", v: annual, f: "usd", big: true, hl: "win" },
          { l: "Monthly set-aside", v: annual / 12, f: "usd", big: true },
          { l: "Cost per mile", v: annual / v.miles, f: "usd2" },
          { l: "5-year projected upkeep", v: pts[4].cum, f: "usd" },
        ],
        donut: { parts: [{ l: "Routine Oil & Filters", v: oilYear, c: C.labor }, { l: "Wear & Milestones", v: wearYear, c: C.gold }] },
        chart: {
          x: pts.map((p) => "Yr " + p.y),
          series: [
            { name: "Cumulative upkeep", data: pts.map((p) => p.cum), c: C.labor, area: true },
            { name: "Annual cost", data: pts.map((p) => p.prev), c: C.gold },
          ],
        },
        table: {
          head: ["Year", "Annual Est.", "Monthly", "Cumulative"],
          rows: pts.map((p) => [`Year ${p.y}`, USD(p.prev), USD(p.prev / 12), USD(p.cum)]),
        },
        notes: ["Preventive maintenance typically saves 30–40% vs reactive breakdown repairs and beats dealer pricing."],
      };
    },
  },
  {
    id: "fleet", cat: "plan", name: "Family & Fleet Multi-Car Bundle", short: "FLOT",
    blurb: "Bundle annual maintenance across 2–10 household or business vehicles with fleet savings.",
    inputs: () => [
      num("cars", "Number of vehicles", 3, 2, 12, 1, "num"),
      seg("tier", "Plan tier", "plus", [["basic", "Essential (2× Oil + Align)"], ["plus", "Complete (+ Brakes/Fluid Reserve)"]]),
    ],
    compute(v) {
      const perCar = v.tier === "plus" ? 680 : 340;
      const disc = v.cars >= 5 ? 0.15 : 0.1;
      const net = perCar * v.cars * (1 - disc);
      const saved = perCar * v.cars * disc;
      return {
        stats: [
          { l: "Annual bundle total", v: net, f: "usd", big: true, hl: "win" },
          { l: "Annual savings", v: saved, f: "usd", big: true, hl: "gold" },
          { l: "Per vehicle / month", v: net / v.cars / 12, f: "usd" },
        ],
        notes: [`Includes ${Math.round(disc * 100)}% multi-vehicle discount and priority same-day service bays.`],
      };
    },
  },
  {
    id: "cooling", cat: "maint", name: "Cooling System, Thermostat & Water Pump", short: "COOL",
    blurb: "Prevent Florida overheating with OEM coolant exchange, thermostat, or water pump pricing.",
    inputs: () => [
      seg("cls", "Vehicle class", "sedan", [["sedan", "4-Cyl / Sedan"], ["suv", "V6 / SUV / Truck"], ["lux", "European / Turbo"]]),
      seg("scope", "Service scope", "thermostat", [["flush", "Coolant Exchange + Pressure Test"], ["thermostat", "Thermostat + Coolant"], ["pump", "Water Pump + Belt + Flush"]]),
    ],
    compute(v) {
      const mul = { sedan: 1, suv: 1.16, lux: 1.38 }[v.cls];
      const base = { flush: 165, thermostat: 345, pump: 620 }[v.scope];
      const tot = base * mul;
      return {
        stats: [
          { l: "Estimated cooling total", v: tot, f: "usd", big: true, hl: "win" },
          { l: "Parts & OEM coolant", v: tot * 0.48, f: "usd" },
          { l: "Labor & vacuum bleed", v: tot * 0.52, f: "usd" },
          { l: "Warranty included", v: "24 mo / 24,000 mi", f: "txt", hl: "gold" },
        ],
        donut: { parts: [{ l: "OEM Parts & Coolant", v: tot * 0.48, c: C.parts }, { l: "Certified Labor", v: tot * 0.52, c: C.labor }] },
        notes: ["Includes 18-PSI pressure leak test, combustion gas check, and cooling fan engagement verification."],
      };
    },
  },
  {
    id: "tires", cat: "brakes", name: "Tires, Road-Force Balance & TPMS", short: "TIRE",
    blurb: "Price 4-tire mounting, road-force vibration balancing, TPMS sensors, and alignment bundles.",
    inputs: () => [
      seg("svc", "Tire service", "mount", [["rot", "Rotate & Road-Force Balance"], ["mount", "4-Tire Mount & Balance"]]),
      num("tpms", "TPMS sensors to replace", 0, 0, 4, 1, "num"),
      seg("align", "Add 4-wheel alignment", "yes", [["yes", "+ Laser Alignment ($109)"], ["no", "Skip"]]),
    ],
    compute(v) {
      const base = v.svc === "mount" ? 185 : 95;
      const tpmsCost = v.tpms * 95;
      const aln = v.align === "yes" ? 109 : 0;
      const tot = base + tpmsCost + aln;
      return {
        stats: [
          { l: "Estimated tire total", v: tot, f: "usd", big: true, hl: "win" },
          { l: "Bundle savings", v: v.align === "yes" ? 10 : 0, f: "usd", hl: v.align === "yes" ? "gold" : "" },
          { l: "TPMS programming", v: v.tpms ? `${v.tpms} sensor${v.tpms > 1 ? "s" : ""}` : "Relearn included", f: "txt" },
        ],
        notes: ["Includes alloy-safe mounting, valve stems, calibrated lug torque, and tread 32nds report."],
      };
    },
  },
];

let root, active = null, values = {}, cat = "all", query = "";

function tiles() {
  const q = query.trim().toLowerCase();
  const list = CALCS.filter((c) => (cat === "all" || c.cat === cat) && (!q || `${c.name} ${c.blurb}`.toLowerCase().includes(q)));
  return list.map((c, i) => `<button type="button" class="ctile reveal ${active?.id === c.id ? "on" : ""}" data-calc="${c.id}" style="--d:${Math.min(i, 12)};--cc:${CAT_COLOR[c.cat]}">
      <span class="cmono">${esc(c.short)}</span><span class="ct"><b>${esc(c.name)}</b><span>${esc(c.blurb)}</span></span><span class="carrow">→</span></button>`).join("")
    || `<div class="cempty">No estimator matches “${esc(query)}”.</div>`;
}

function renderShell() {
  const counts = Object.fromEntries(CATS.map(([k]) => [k, CALCS.filter((c) => c.cat === k).length]));
  root.innerHTML = `
    <div class="calc-bar reveal">
      <div class="calc-cats" role="tablist">${[["all", "All", CALCS.length], ...CATS.map(([k, l]) => [k, l, counts[k]])].map(([k, l, n]) => `<button type="button" data-cat="${k}" class="${cat === k ? "on" : ""}">${esc(l)}<span>${n}</span></button>`).join("")}</div>
      <div class="search"><input type="search" id="calcSearch" placeholder="Search estimators (oil, brakes, A/C…)" value="${esc(query)}" aria-label="Search estimators"></div>
    </div>
    <div id="calcWork"></div>
    <div class="ctiles" id="calcTiles">${tiles()}</div>`;
  if (active) renderWork(false);
}

function inputHTML(f, v) {
  if (f.show && !f.show(v)) return "";
  if (f.t === "seg") return `<div class="cin"><label>${esc(f.label)}</label><div class="cseg">${f.options.map(([val, l]) => `<button type="button" data-k="${f.k}" data-val="${esc(val)}" class="${String(v[f.k]) === String(val) ? "on" : ""}">${esc(l)}</button>`).join("")}</div></div>`;
  const pct = ((clamp(v[f.k], f.min, f.max) - f.min) / (f.max - f.min)) * 100;
  const unit = { usd: "$", yr: "yrs", num: "" }[f.unit] || "";
  const pre = f.unit === "usd";
  return `<div class="cin"><div class="cin-top"><label for="ci-${f.k}">${esc(f.label)}</label>
      <span class="cbox">${pre ? `<i>$</i>` : ""}<input type="text" inputmode="decimal" id="ci-${f.k}" data-k="${f.k}" data-num value="${nf2.format(v[f.k])}">${!pre && unit ? `<i>${unit}</i>` : ""}</span></div>
    <input type="range" data-k="${f.k}" data-range min="${f.min}" max="${f.max}" step="${f.step}" value="${clamp(v[f.k], f.min, f.max)}" style="--p:${pct}%" aria-label="${esc(f.label)}"></div>`;
}

function statHTML(s) {
  const val = typeof s.v === "number" ? FMT[s.f](s.v) : esc(s.v);
  return `<div class="cstat ${s.big ? "big" : ""} ${s.hl || ""}"><span>${esc(s.l)}</span><b class="num" ${typeof s.v === "number" ? `data-to="${s.v}" data-f="${s.f}"` : ""}>${val}</b></div>`;
}

function donutSVG(parts) {
  const tot = parts.reduce((s, p) => s + Math.max(0, p.v), 0) || 1;
  const R = 62, C2 = 2 * Math.PI * R; let off = 0;
  const arcs = parts.map((p) => {
    const len = (Math.max(0, p.v) / tot) * C2;
    const el = `<circle cx="80" cy="80" r="${R}" fill="none" stroke="${p.c}" stroke-width="20" stroke-dasharray="${len} ${C2 - len}" stroke-dashoffset="${-off}" transform="rotate(-90 80 80)" style="transition:stroke-dasharray .7s cubic-bezier(.16,1,.3,1)"/>`;
    off += len; return el;
  }).join("");
  return `<div class="calc-donut"><svg viewBox="0 0 160 160" width="150" height="150" class="donut-svg">${arcs}<text x="80" y="76" text-anchor="middle" class="d-lbl">Total</text><text x="80" y="96" text-anchor="middle" class="d-val">${USD(tot)}</text></svg>
    <div class="calc-legend">${parts.map((p) => `<div><i style="background:${p.c}"></i><span>${esc(p.l)}</span><b>${USD(p.v)}</b></div>`).join("")}</div></div>`;
}

function lineSVG(ch) {
  const W = 640, H = 220, L = 64, B = 28, T = 16, Rp = 12, n = ch.x.length;
  const all = ch.series.flatMap((s) => s.data), max = Math.max(...all, 0) * 1.08 || 1, min = Math.min(0, ...all);
  const X = (i) => L + (n === 1 ? (W - L - Rp) / 2 : (i * (W - L - Rp)) / (n - 1));
  const Y = (v) => T + (H - T - B) * (1 - (v - min) / (max - min));
  const grid = [0, 0.25, 0.5, 0.75, 1].map((f) => { const v = min + (max - min) * f; return `<line x1="${L}" x2="${W - Rp}" y1="${Y(v)}" y2="${Y(v)}" class="g"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${USD(v)}</text>`; }).join("");
  const xl = ch.x.map((l, i) => `<text x="${X(i)}" y="${H - 8}" text-anchor="middle">${esc(l)}</text>`).join("");
  const paths = ch.series.map((s, k) => {
    const d = s.data.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join("");
    const area = s.area ? `<path d="${d}L${X(n - 1)},${Y(min)}L${X(0)},${Y(min)}Z" fill="url(#cg${k})" class="area"/>` : "";
    return `<defs><linearGradient id="cg${k}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${s.c}" stop-opacity=".28"/><stop offset="1" stop-color="${s.c}" stop-opacity="0"/></linearGradient></defs>${area}<path d="${d}" fill="none" stroke="${s.c}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>`;
  }).join("");
  return `<div class="calc-chart"><div class="calc-keys">${ch.series.map((s) => `<span><i style="background:${s.c}"></i>${esc(s.name)}</span>`).join("")}</div>
    <div class="chart-box"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="line-svg">${grid}${xl}${paths}</svg></div></div>`;
}

function renderWork(scroll = true) {
  const box = root.querySelector("#calcWork");
  if (!active) { box.innerHTML = ""; return; }
  const fields = active.inputs();
  box.innerHTML = `<article class="cwork" style="--cc:${CAT_COLOR[active.cat]}">
    <header class="cw-head"><div><span class="cw-cat">${esc(CATS.find(([k]) => k === active.cat)[1])}</span><h3>${esc(active.name)}</h3><p>${esc(active.blurb)}</p></div>
      <div class="cw-actions"><button type="button" class="btn sm" data-reset>Reset</button><button type="button" class="icon-btn" data-close aria-label="Close estimator">✕</button></div></header>
    <div class="cw-body"><div class="cw-inputs" id="cwInputs">${fields.map((f) => inputHTML(f, values)).join("")}</div><div class="cw-out" id="cwOut"></div></div>
  </article>`;
  compute(true);
  if (scroll) box.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
}

function compute(first = false) {
  const r = active.compute(values);
  const out = root.querySelector("#cwOut");
  const prevVals = {};
  out.querySelectorAll("[data-to]").forEach((el, i) => (prevVals[i] = Number(el.dataset.cur ?? el.dataset.to)));
  out.innerHTML = `<div class="cstats">${r.stats.map(statHTML).join("")}</div>
    ${r.donut || r.chart ? `<div class="cviz ${r.donut && r.chart ? "two" : ""}">${r.donut ? donutSVG(r.donut.parts) : ""}${r.chart ? lineSVG(r.chart) : ""}</div>` : ""}
    ${r.table ? `<details class="ctable" open><summary>Breakdown</summary><div class="ctable-wrap"><table><thead><tr>${r.table.head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${r.table.rows.map((row) => `<tr>${row.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></details>` : ""}
    ${r.notes?.length ? `<ul class="cnotes">${r.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}
    <div style="margin-top:12px;display:flex;gap:10px;align-items:center;flex-wrap:wrap">
      <a class="btn dark sm" href="#book" data-book-calc="${esc(active.id)}">Book this service →</a>
      <a class="btn sm" href="tel:+15616745061">Call (561) 674-5061</a>
      <span class="cdisc" style="margin:0">Written shop quote confirmed after visual inspection at our Delray Beach bays.</span>
    </div>`;
  out.querySelectorAll("[data-to]").forEach((el, i) => {
    const to = Number(el.dataset.to), from = first ? 0 : prevVals[i] ?? to, f = FMT[el.dataset.f];
    if (REDUCED || from === to) return;
    const t0 = performance.now(), dur = first ? 700 : 350, tok = (el._t = Symbol());
    const step = (t) => { if (el._t !== tok) return; const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3), v = from + (to - from) * e; el.textContent = f(v); el.dataset.cur = v; if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}

function openCalc(id, scroll = true) {
  const c = CALCS.find((x) => x.id === id); if (!c) return;
  active = c; values = {};
  for (const f of c.inputs()) values[f.k] = f.v;
  renderWork(scroll);
  root.querySelectorAll(".ctile").forEach((t) => t.classList.toggle("on", t.dataset.calc === id));
}

function bind() {
  root.addEventListener("click", (e) => {
    const t = e.target;
    const tile = t.closest("[data-calc]"); if (tile) { openCalc(tile.dataset.calc); return; }
    const cb = t.closest("[data-cat]"); if (cb) { cat = cb.dataset.cat; root.querySelectorAll("[data-cat]").forEach((b) => b.classList.toggle("on", b === cb)); const tl = root.querySelector("#calcTiles"); tl.innerHTML = tiles(); tl.querySelectorAll(".reveal").forEach((x) => requestAnimationFrame(() => x.classList.add("in"))); return; }
    if (t.closest("[data-close]")) { active = null; renderWork(false); root.querySelectorAll(".ctile").forEach((x) => x.classList.remove("on")); return; }
    if (t.closest("[data-reset]")) { openCalc(active.id, false); return; }
    const sg = t.closest(".cseg [data-val]");
    if (sg) { values[sg.dataset.k] = sg.dataset.val; root.querySelector("#cwInputs").innerHTML = active.inputs().map((f) => inputHTML(f, values)).join(""); compute(); }
  });
  root.addEventListener("input", (e) => {
    const t = e.target;
    if (t.id === "calcSearch") { query = t.value; root.querySelector("#calcTiles").innerHTML = tiles(); root.querySelectorAll("#calcTiles .reveal").forEach((x) => x.classList.add("in")); return; }
    if (!active || !t.dataset.k) return;
    const k = t.dataset.k;
    if (t.dataset.range !== undefined) {
      values[k] = Number(t.value);
      const f = active.inputs().find((x) => x.k === k); t.style.setProperty("--p", ((values[k] - f.min) / (f.max - f.min)) * 100 + "%");
      const box = root.querySelector(`[data-k="${k}"][data-num]`); if (box) box.value = nf2.format(values[k]);
      compute(); return;
    }
    if (t.dataset.num !== undefined) {
      const n = parseFloat(t.value.replace(/[^\d.-]/g, ""));
      if (isFinite(n)) { values[k] = n; const f = active.inputs().find((x) => x.k === k); const rg = root.querySelector(`[data-k="${k}"][data-range]`); if (rg) { rg.value = clamp(n, f.min, f.max); rg.style.setProperty("--p", ((clamp(n, f.min, f.max) - f.min) / (f.max - f.min)) * 100 + "%"); } compute(); }
    }
  });
}

function init(el) {
  root = el; if (!root) return;
  renderShell(); bind();
  openCalc("oil", false);
}

window.CadetEstimator = { init, openCalc, CALCS };
})();
