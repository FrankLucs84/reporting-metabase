"use strict";
const NS = "http://www.w3.org/2000/svg";
const NON_INDICATO = "Non indicato";
const APPROCCI = ["Predittivo", "Agile", "Ibrido", NON_INDICATO]; // ordine fisso: colore = approccio
const SLOT = { Predittivo: "--series-1", Agile: "--series-2", Ibrido: "--series-3", [NON_INDICATO]: "--series-none" };
const approccio = p => p.approccio || NON_INDICATO;
const ORG_SLOTS = ["--series-1", "--series-2", "--series-3"];
// Colore della cronologia: per approccio se almeno un progetto lo indica, altrimenti per organizzazione.
// L'assegnazione è fissa (ordine alfabetico), quindi i filtri non ricolorano le barre.
let colorKey = approccio, colorSlot = k => SLOT[k], colorValues = [];
function setupColors() {
  if (DATA.progetti.some(p => p.approccio)) {
    colorKey = approccio; colorSlot = k => SLOT[k];
    colorValues = APPROCCI.filter(a => DATA.progetti.some(p => approccio(p) === a));
  } else {
    const orgs = [...new Set(DATA.progetti.map(p => p.organizzazione || "Altro"))].sort((a, b) => a.localeCompare(b, "it"));
    colorKey = p => p.organizzazione || "Altro";
    colorSlot = k => orgs.indexOf(k) < ORG_SLOTS.length ? ORG_SLOTS[orgs.indexOf(k)] : "--series-none";
    colorValues = orgs;
  }
}
const fmtYear = s => s ? s.slice(0, 4) : "";
const fmtPct = v => (v > 0 ? "+" : "") + (v * 100).toLocaleString("it-IT", { maximumFractionDigits: 1 }) + "%";
const fmtNum = v => Number(v).toLocaleString("it-IT", { maximumFractionDigits: 1 });
const fmtDate = s => s ? new Date(s + "T00:00:00").toLocaleDateString("it-IT", { year: "numeric", month: "short" }) : "–";
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

let DATA = null;
const state = { cerca: "", approccio: "", settore: "", stato: "" };

function el(tag, attrs = {}, text) {
  const node = tag.startsWith("svg:") ? document.createElementNS(NS, tag.slice(4)) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  return node;
}

// ---- tooltip -------------------------------------------------------------
const tip = document.getElementById("tooltip");
function showTip(evt, value, label, extra) {
  tip.replaceChildren(el("strong", {}, value), el("div", {}, label));
  if (extra) tip.append(el("div", { class: "muted" }, extra));
  tip.style.display = "block";
  const r = evt.target.getBoundingClientRect();
  const x = evt.clientX ?? (r.left + r.width / 2), y = evt.clientY ?? r.top;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.min(window.innerWidth - w - 8, Math.max(8, x + 12)) + "px";
  tip.style.top = Math.max(8, y - h - 12) + "px";
}
const hideTip = () => { tip.style.display = "none"; };
function bindTip(hit, value, label, extra) {
  hit.setAttribute("tabindex", "0");
  hit.setAttribute("aria-label", `${label}: ${value}`);
  hit.addEventListener("pointermove", e => showTip(e, value, label, extra));
  hit.addEventListener("focus", e => showTip(e, value, label, extra));
  hit.addEventListener("pointerleave", hideTip);
  hit.addEventListener("blur", hideTip);
}

// ---- filtri ----------------------------------------------------------------
function filtered() {
  return DATA.progetti.filter(p =>
    [p.nome, p.organizzazione, p.ruolo].join(" ").toLowerCase().includes(state.cerca) &&
    (!state.approccio || approccio(p) === state.approccio) &&
    (!state.settore || p.settore === state.settore) &&
    (!state.stato || p.stato === state.stato));
}
function fillSelect(id, values, key) {
  const sel = document.getElementById(id);
  sel.closest("label").hidden = values.length < 2;   // un filtro con una sola scelta non serve
  sel.replaceChildren(el("option", { value: "" }, "Tutti"));
  values.forEach(v => sel.append(el("option", { value: v }, v)));
  sel.addEventListener("change", () => { state[key] = sel.value; render(); });
}

// ---- grafici ---------------------------------------------------------------
function width(container) { return Math.max(280, container.clientWidth); }
// Taglia un'etichetta perché stia nello spazio disponibile (circa 6,6 px per carattere a 12,5 px).
function fit(text, px) {
  const max = Math.max(6, Math.floor(px / 6.6));
  return text.length > max ? text.slice(0, max - 1) + "…" : text;
}

function gantt(container, rows) {
  container.replaceChildren();
  if (!rows.length) { container.append(el("div", { class: "empty" }, "Nessun progetto con questi filtri.")); return; }
  const W = width(container), labelW = Math.min(240, W * 0.38), rowH = 30, top = 4, axisH = 26;
  const H = top + rows.length * rowH + axisH;
  const oggi = DATA.aggiornato_il;
  const end = p => p.data_fine_effettiva || p.data_fine_prevista || oggi;
  const t0 = new Date(Math.min(...rows.map(p => +new Date(p.data_inizio))));
  const t1 = new Date(Math.max(...rows.map(p => +new Date(end(p)))));
  const y0 = t0.getFullYear(), y1 = t1.getFullYear() + 1;
  const from = +new Date(y0, 0, 1), to = +new Date(y1, 0, 1);
  const x = d => labelW + (W - labelW - 8) * (+new Date(d + "T00:00:00") - from) / (to - from);
  const svg = el("svg:svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Cronologia dei progetti" });
  for (let y = y0; y <= y1; y++) {
    const gx = labelW + (W - labelW - 8) * (+new Date(y, 0, 1) - from) / (to - from);
    svg.append(el("svg:line", { x1: gx, x2: gx, y1: top, y2: H - axisH, stroke: css("--grid"), "stroke-width": 1 }));
    if (y < y1 && (y-y0) % Math.ceil(38*(y1-y0)/(W-labelW-8)) === 0) svg.append(el("svg:text", { x: gx + 4, y: H - 8, "font-size": 12, fill: css("--text-muted") }, String(y)));
  }
  rows.forEach((p, i) => {
    const cy = top + i * rowH + rowH / 2, color = css(colorSlot(colorKey(p)));
    const name = fit(p.nome, labelW - 14);
    svg.append(el("svg:text", { x: labelW - 10, y: cy + 4, "text-anchor": "end", "font-size": 12.5, fill: css("--text-secondary") }, name));
    const xs = x(p.data_inizio), xe = Math.max(xs + 6, x(end(p)));
    const done = p.stato === "Completato";
    const hit = el("svg:rect", { class: "hit", x: xs - 4, y: cy - rowH / 2, width: xe - xs + 8, height: rowH, fill: "transparent" });
    const bar = el("svg:rect", { class: "mark", x: xs, y: cy - 7, width: xe - xs, height: 14, rx: 4,
      fill: done ? color : css("--surface"), stroke: color, "stroke-width": done ? 0 : 2 });
    svg.append(hit, bar);
    const fine = p.data_fine_effettiva || p.data_fine_prevista;
    bindTip(hit, `${fmtDate(p.data_inizio)} – ${fine ? fmtDate(fine) : "in corso"}`, p.nome,
      [p.organizzazione, p.ruolo, p.stato, p.approccio ? `approccio ${p.approccio.toLowerCase()}` : null,
       p.date_indicative ? "date indicative: periodo del ruolo" : null].filter(Boolean).join(" · "));
  });
  container.append(svg);
}

function diverging(container, rows, field, lowLabel, highLabel) {
  container.replaceChildren();
  const data = rows.filter(p => p.stato === "Completato" && p[field] !== null && p[field] !== undefined);
  if (!data.length) { container.append(el("div", { class: "empty" }, "Nessun progetto completato con questi filtri.")); return; }
  const W = width(container), labelW = Math.min(170, W * 0.38), rowH = 28, axisH = 24, pad = W < 420 ? 40 : 48;
  const H = data.length * rowH + axisH;
  const m = Math.max(0.05, ...data.map(p => Math.abs(p[field])));
  const plotL = labelW + pad, plotR = W - pad, zero = (plotL + plotR) / 2;
  const sx = v => zero + (plotR - zero) * v / m;
  const svg = el("svg:svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `Scostamento ${field.includes("tempi") ? "dei tempi" : "dei costi"}` });
  svg.append(el("svg:line", { x1: zero, x2: zero, y1: 0, y2: H - axisH, stroke: css("--axis"), "stroke-width": 1 }));
  if (plotR - plotL >= 170) {   // su schermi stretti il significato resta nel sottotitolo e nel tooltip
    svg.append(el("svg:text", { x: plotL, y: H - 6, "font-size": 12, fill: css("--text-muted") }, lowLabel));
    svg.append(el("svg:text", { x: plotR, y: H - 6, "text-anchor": "end", "font-size": 12, fill: css("--text-muted") }, highLabel));
  }
  data.forEach((p, i) => {
    const cy = i * rowH + rowH / 2, v = p[field], xv = sx(v);
    const name = fit(p.nome, labelW - 12);
    svg.append(el("svg:text", { x: labelW - 8, y: cy + 4, "text-anchor": "end", "font-size": 12.5, fill: css("--text-secondary") }, name));
    const x0 = Math.min(zero, xv), w = Math.max(2, Math.abs(xv - zero));
    const hit = el("svg:rect", { class: "hit", x: Math.min(x0, zero - 20), y: cy - rowH / 2, width: Math.max(w, 40), height: rowH, fill: "transparent" });
    const bar = el("svg:rect", { class: "mark", x: x0, y: cy - 7, width: w, height: 14, rx: 4,
      fill: css(v > 0 ? "--div-high" : "--div-low") });
    svg.append(hit, bar);
    svg.append(el("svg:text", { x: v > 0 ? xv + 6 : xv - 6, y: cy + 4, "text-anchor": v > 0 ? "start" : "end",
      "font-size": 12, fill: css("--text-primary") }, fmtPct(v)));
    bindTip(hit, fmtPct(v), p.nome, v > 0 ? highLabel : (v < 0 ? lowLabel : "In linea"));
  });
  container.append(svg);
}

function hbar(container, items, maxItems) {
  container.replaceChildren();
  const data = items.slice(0, maxItems);
  if (!data.length) { container.append(el("div", { class: "empty" }, "Nessun dato con questi filtri.")); return; }
  const W = width(container), labelW = Math.min(220, W * 0.45), rowH = 28, pad = 36;
  const H = data.length * rowH;
  const m = Math.max(...data.map(d => d.value));
  const svg = el("svg:svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Competenze più usate" });
  data.forEach((d, i) => {
    const cy = i * rowH + rowH / 2, w = Math.max(4, (W - labelW - pad) * d.value / m);
    svg.append(el("svg:text", { x: labelW - 8, y: cy + 4, "text-anchor": "end", "font-size": 12.5, fill: css("--text-secondary") }, fit(d.label, labelW - 12)));
    const hit = el("svg:rect", { class: "hit", x: labelW, y: cy - rowH / 2, width: W - labelW, height: rowH, fill: "transparent" });
    const bar = el("svg:rect", { class: "mark", x: labelW, y: cy - 7, width: w, height: 14, rx: 4, fill: css("--series-1") });
    svg.append(hit, bar, el("svg:text", { x: labelW + w + 6, y: cy + 4, "font-size": 12, fill: css("--text-primary") }, String(d.value)));
    bindTip(hit, `${d.value} ${d.value === 1 ? "progetto" : "progetti"}`, d.label, d.extra);
  });
  container.append(svg);
}

function vbar(container, items) {
  container.replaceChildren();
  if (!items.length) { container.append(el("div", { class: "empty" }, "Nessun dato.")); return; }
  const W = width(container), H = 220, axisH = 24, top = 20, gap = 2;
  const m = Math.max(...items.map(d => d.value));
  const bw = Math.min(64, (W - 16) / items.length - 12);
  const svg = el("svg:svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Ore di formazione per anno" });
  svg.append(el("svg:line", { x1: 0, x2: W, y1: H - axisH, y2: H - axisH, stroke: css("--axis"), "stroke-width": 1 }));
  const step = W / items.length;
  items.forEach((d, i) => {
    const h = Math.max(4, (H - axisH - top) * d.value / m), cx = step * i + step / 2;
    const hit = el("svg:rect", { class: "hit", x: cx - bw / 2 - 6, y: top - 16, width: bw + 12, height: H - axisH - top + 16, fill: "transparent" });
    const bar = el("svg:path", { class: "mark", fill: css("--series-1"),
      d: `M${cx - bw / 2},${H - axisH - gap} V${H - axisH - h + 4} q0,-4 4,-4 H${cx + bw / 2 - 4} q4,0 4,4 V${H - axisH - gap} Z` });
    svg.append(hit, bar,
      el("svg:text", { x: cx, y: H - axisH - h - 6, "text-anchor": "middle", "font-size": 12, fill: css("--text-primary") }, fmtNum(d.value)),
      el("svg:text", { x: cx, y: H - 6, "text-anchor": "middle", "font-size": 12, fill: css("--text-muted") }, d.label));
    bindTip(hit, `${fmtNum(d.value)} ore`, d.label);
  });
  container.append(svg);
}

// ---- tabelle e liste ----------------------------------------------------------
function table(id, columns, rows) {
  const t = document.getElementById(id);
  const head = el("tr");
  columns.forEach(c => head.append(el("th", {}, c.label)));
  const body = rows.map(r => {
    const tr = el("tr");
    columns.forEach(c => tr.append(el("td", c.num ? { class: "num" } : {}, c.get(r))));
    return tr;
  });
  t.replaceChildren(el("thead"), el("tbody"));
  t.tHead.append(head);
  t.tBodies[0].append(...body);
}

function renderStatic() {
  const f = DATA.formazione;
  const conOre = f.filter(x => x.ore), conPdu = f.filter(x => x.pdu);
  document.getElementById("k-ore").textContent = fmtNum(conOre.reduce((s, x) => s + x.ore, 0));
  document.getElementById("k-cert").textContent = f.filter(x => x.tipo === "Certificazione").length;
  document.getElementById("k-corsi").textContent = f.filter(x => x.tipo !== "Certificazione").length;
  document.getElementById("k-pdu").textContent = fmtNum(conPdu.reduce((s, x) => s + x.pdu, 0));
  // Si mostra solo ciò che è documentato: niente ore o PDU a zero se non sono indicate.
  document.getElementById("tile-ore").hidden = !conOre.length;
  document.getElementById("tile-pdu").hidden = !conPdu.length;
  document.getElementById("card-ore").hidden = !conOre.some(x => x.data_conseguimento);
  const perAnno = {};
  conOre.filter(x => x.data_conseguimento).forEach(x => { const y = x.data_conseguimento.slice(0, 4); perAnno[y] = (perAnno[y] || 0) + x.ore; });
  vbar(document.getElementById("chart-ore"), Object.keys(perAnno).sort().map(y => ({ label: y, value: perAnno[y] })));
  document.getElementById("sub-formazione").textContent = f.some(x => !x.data_conseguimento) ? "Dal più recente; in fondo le voci senza data." : "Dal più recente.";

  const lf = document.getElementById("l-formazione");
  const ordinata = [...f].sort((a, b) => (b.data_conseguimento || "").localeCompare(a.data_conseguimento || "") || a.titolo.localeCompare(b.titolo, "it"));
  const datate = ordinata.filter(x => x.data_conseguimento), senza = ordinata.filter(x => !x.data_conseguimento);
  lf.replaceChildren(...[...datate, ...senza].map(x => {
    const item = el("div", { class: "item" });
    const h = el("h4");
    if (x.credenziale_url && /^https:\/\//.test(x.credenziale_url)) h.append(el("a", { href: x.credenziale_url, rel: "noopener" }, x.titolo));
    else h.textContent = x.titolo;
    item.append(h, el("div", { class: "meta" }, [x.tipo, x.ente, fmtYear(x.data_conseguimento), x.ore ? `${fmtNum(x.ore)} ore` : null].filter(Boolean).join(" · ")));
    return item;
  }));

  const aree = [...new Set(DATA.competenze.map(c => c.area))];
  document.getElementById("l-competenze").replaceChildren(...aree.map(a => {
    const box = el("div", { class: "area" });
    const chips = el("div", { class: "chips" });
    DATA.competenze.filter(c => c.area === a).forEach(c => chips.append(el("span", { class: "chip" }, c.nome)));
    box.append(el("h4", {}, a), chips);
    return box;
  }));

  const lc = document.getElementById("l-casi");
  if (!DATA.casi.length) { lc.replaceChildren(el("div", { class: "empty" }, "Nessun caso pubblicato.")); return; }
  lc.replaceChildren(...DATA.casi.map(c => {
    const card = el("div", { class: "card item" });
    const h = el("h4");
    if (c.link_url && /^https:\/\//.test(c.link_url)) h.append(el("a", { href: c.link_url, rel: "noopener" }, c.titolo));
    else h.textContent = c.titolo;
    card.append(h);
    if (c.descrizione) card.append(el("p", {}, c.descrizione));
    card.append(el("div", { class: "meta" }, `${c.strumenti} · ${c.dataset} · ${fmtDate(c.data_pubblicazione)}`));
    return card;
  }));
}

function render() {
  const rows = filtered();
  document.getElementById("k-attivi").textContent = rows.filter(p => p.stato === "In corso").length;
  const completati = rows.filter(p => p.stato === "Completato");
  // Puntualità solo su date reali (non indicative) con fine prevista ed effettiva.
  const misurabili = completati.filter(p => !p.date_indicative && p.data_fine_prevista && p.data_fine_effettiva);
  const puntuali = misurabili.filter(p => p.data_fine_effettiva <= p.data_fine_prevista);
  document.getElementById("k-progetti").textContent = rows.length;
  document.getElementById("k-completati").textContent = completati.length;
  document.getElementById("k-puntualita").textContent =
    misurabili.length ? Math.round(100 * puntuali.length / misurabili.length) + "%" : "–";
  document.getElementById("tile-puntualita").hidden = !DATA.progetti.some(p => !p.date_indicative && p.data_fine_prevista && p.data_fine_effettiva);
  document.getElementById("grid-scostamenti").hidden = !DATA.progetti.some(p => p.scostamento_tempi_pct !== null || p.scostamento_costi_pct !== null);
  document.getElementById("sub-gantt").textContent = rows.some(p => p.date_indicative)
    ? "Dall'inizio alla fine di ogni progetto. Dove le date non sono note si usa il periodo del ruolo (date indicative); le barre a contorno sono attività in corso."
    : "Dall'inizio alla fine effettiva (o prevista, se il progetto non è concluso).";
  document.getElementById("k-settori").textContent = new Set(rows.map(p => p.settore)).size;

  gantt(document.getElementById("chart-gantt"), rows);
  diverging(document.getElementById("chart-tempi"), rows, "scostamento_tempi_pct", "in anticipo", "in ritardo");
  diverging(document.getElementById("chart-costi"), rows, "scostamento_costi_pct", "sotto budget", "sopra budget");

  const codici = new Set(rows.map(p => p.codice)), count = {};
  DATA.progetto_competenze.filter(l => codici.has(l.codice)).forEach(l => { count[l.competenza] = (count[l.competenza] || 0) + 1; });
  const area = Object.fromEntries(DATA.competenze.map(c => [c.nome, c.area]));
  hbar(document.getElementById("chart-competenze"),
    Object.entries(count).map(([k, v]) => ({ label: k, value: v, extra: area[k] }))
      .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label, "it")), 10);

  table("t-progetti", [
    { label: "Progetto", get: p => p.nome },
    { label: "Organizzazione", get: p => p.organizzazione || "–" },
    { label: "Settore", get: p => p.settore },
    { label: "Approccio", get: p => approccio(p) },
    { label: "Ruolo", get: p => p.ruolo },
    { label: "Stato", get: p => p.stato },
    { label: "Inizio", get: p => fmtDate(p.data_inizio) },
    { label: "Fine", get: p => (p.data_fine_effettiva || p.data_fine_prevista) ? fmtDate(p.data_fine_effettiva || p.data_fine_prevista) : "in corso" },
    { label: "Date", get: p => p.date_indicative ? "indicative" : "effettive" },
    { label: "Scost. tempi", num: true, get: p => p.stato === "Completato" && p.scostamento_tempi_pct !== null ? fmtPct(p.scostamento_tempi_pct) : "–" },
    { label: "Scost. costi", num: true, get: p => p.scostamento_costi_pct !== null ? fmtPct(p.scostamento_costi_pct) : "–" },
  ], rows);
}

function legend() {
  const lg = document.getElementById("legend-gantt");
  lg.replaceChildren(...colorValues.map(a => {
    const s = el("span"); const sw = el("i", { class: "swatch" });
    sw.style.background = `var(${colorSlot(a)})`; s.append(sw, document.createTextNode(a)); return s;
  }));
  const s = el("span"); const sw = el("i", { class: "swatch outline" });
  sw.style.borderColor = "var(--text-muted)"; s.append(sw, document.createTextNode("contorno = non ancora concluso"));
  lg.append(s);
}

async function main() {
  const [data, profilo] = await Promise.all([
    fetch("data.json", { cache: "no-store" }).then(r => r.json()),
    fetch("profilo.json", { cache: "no-store" }).then(r => r.ok ? r.json() : {}).catch(() => ({})),
  ]);
  DATA = data;
  const updated = document.getElementById("updated");
  updated.dateTime = data.aggiornato_il;
  updated.textContent = "Ultima esportazione · " + new Date(data.aggiornato_il + "T00:00:00").toLocaleDateString("it-IT");
  const sectors = new Map();
  for (const p of data.progetti) sectors.set(p.settore, (sectors.get(p.settore) || 0) + 1);
  for (const [name, count] of [...sectors].sort((a,b) => b[1]-a[1])) {
    const row = el("div", {}, name);
    row.append(el("b", {}, count), el("progress", { value: count, max: data.progetti.length }));
    document.getElementById("mix").append(row);
  }
  document.getElementById("f-cerca").addEventListener("input", e => {
    state.cerca = e.target.value.trim().toLowerCase();
    render();
  });
  if (profilo.nome) { document.getElementById("titolo").textContent = profilo.nome; document.title = `${profilo.nome} · Dashboard PMO`; }
  if (profilo.titolo) document.getElementById("sottotitolo").textContent = profilo.titolo;
  if (profilo.sintesi) { const si = document.getElementById("sintesi"); si.textContent = profilo.sintesi; si.hidden = false; }
  const links = document.getElementById("links");
  (profilo.link || []).filter(l => /^https:\/\//.test(l.url)).forEach(l => links.append(el("a", { href: l.url, rel: "noopener" }, l.testo)));
  document.getElementById("banner").hidden = !DATA.contiene_esempi;
  document.getElementById("footer").textContent =
    `Dati aggiornati al ${new Date(DATA.aggiornato_il + "T00:00:00").toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" })}. ` +
    "Generato da SQL Server tramite Metabase: sono pubblicati solo i dati contrassegnati come pubblicabili e nessun importo economico.";

  const uniq = k => [...new Set(DATA.progetti.map(p => p[k]))].sort((a, b) => a.localeCompare(b, "it"));
  fillSelect("f-approccio", APPROCCI.filter(a => DATA.progetti.some(p => approccio(p) === a)), "approccio");
  fillSelect("f-settore", uniq("settore"), "settore");
  fillSelect("f-stato", uniq("stato"), "stato");
  document.getElementById("f-reset").addEventListener("click", () => {
    Object.keys(state).forEach(k => { state[k] = ""; document.getElementById("f-" + k).value = ""; });
    render();
  });
  setupColors(); legend(); renderStatic(); render();
  let t; window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { renderStatic(); render(); }, 150); });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { renderStatic(); render(); });
}
main().catch(err => {
  document.querySelector(".wrap").append(el("p", { class: "empty" }, "Impossibile caricare i dati (data.json)."));
  console.error(err);
});
