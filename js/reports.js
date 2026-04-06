let rawWorkbook = null;
let currentRows = [];
let filteredRows = [];
let catChart = null;
let numChart = null;

const sourceSelect = document.getElementById("source-select");
const sheetSelect = document.getElementById("sheet-select");
const dynamicFilters = document.getElementById("dynamic-filters");
const kpiCards = document.getElementById("kpi-cards");
const dataTable = document.getElementById("data-table");
const statsList = document.getElementById("stats-list");
const applyButton = document.getElementById("apply-btn");

function initBrand() {
  const settings = readStore(STORE_KEYS.settings, {});
  document.getElementById("site-title").textContent = settings.siteTitle || "Reports Portal";
  document.getElementById("site-subtitle").textContent = settings.subTitle || "";
  const custom = (settings.customSettings || [])
    .filter((x) => x.key)
    .map((x) => `${x.key}: ${x.value || "-"}`)
    .join(" | ");
  document.getElementById("custom-settings-summary").textContent = custom
    ? `Applied website settings -> ${custom}`
    : "No custom website settings applied.";
  const cardsPerRow = Math.max(2, Math.min(6, Number(settings.cardsPerRow || 4)));
  kpiCards.style.gridTemplateColumns = `repeat(${cardsPerRow}, minmax(150px, 1fr))`;
}

function renderSourceOptions() {
  const files = readStore(STORE_KEYS.dataFiles, []);
  const activeFileId = readStore(STORE_KEYS.activeFileId, null);
  sourceSelect.innerHTML = files
    .map((f) => `<option value="${f.id}" ${f.id === activeFileId ? "selected" : ""}>${f.name}</option>`)
    .join("");
}

async function fileToArrayBuffer(fileObj) {
  if (fileObj.mode === "relative-url") {
    const res = await fetch(fileObj.value);
    if (!res.ok) throw new Error(`Could not load ${fileObj.value}`);
    return res.arrayBuffer();
  }

  if (fileObj.mode === "base64") {
    const b64 = fileObj.value.split(",")[1] || fileObj.value;
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  throw new Error("Unsupported file mode");
}

async function loadWorkbook() {
  const files = readStore(STORE_KEYS.dataFiles, []);
  const selected = files.find((f) => f.id === sourceSelect.value) || files[0];
  if (!selected) {
    dynamicFilters.innerHTML = "<div class='muted'>No data source found. Add an Excel file in Settings.</div>";
    applyButton.disabled = true;
    return;
  }
  try {
    writeStore(STORE_KEYS.activeFileId, selected.id);
    const buffer = await fileToArrayBuffer(selected);
    rawWorkbook = XLSX.read(buffer, { type: "array" });
    applyButton.disabled = false;
    renderSheetOptions();
  } catch (error) {
    dynamicFilters.innerHTML = `
      <div class='muted'>
        Could not load selected source (${selected.name}). Please import an Excel file from Settings.
      </div>`;
    kpiCards.innerHTML = "";
    statsList.innerHTML = "<div class='muted'>No statistics yet.</div>";
    dataTable.innerHTML = "<thead><tr><th>No data loaded</th></tr></thead>";
    applyButton.disabled = true;
    console.error(error);
  }
}

function renderSheetOptions() {
  sheetSelect.innerHTML = rawWorkbook.SheetNames.map((name) => `<option>${name}</option>`).join("");
  readRowsFromSheet();
}

function readRowsFromSheet() {
  const sheet = rawWorkbook.Sheets[sheetSelect.value];
  currentRows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
  buildDynamicFilters(currentRows);
  runFiltersAndRender();
}

function buildDynamicFilters(rows) {
  dynamicFilters.innerHTML = "";
  if (!rows.length) return;
  const cols = Object.keys(rows[0]).slice(0, 8);
  cols.forEach((col) => {
    const distinct = [...new Set(rows.map((r) => String(r[col]).trim()).filter(Boolean))];
    if (distinct.length === 0 || distinct.length > 25) return;
    const wrapper = document.createElement("div");
    wrapper.className = "field";
    wrapper.innerHTML = `
      <label>${col}</label>
      <select data-filter-col="${col}">
        <option value="">All</option>
        ${distinct.map((v) => `<option>${v}</option>`).join("")}
      </select>
    `;
    dynamicFilters.appendChild(wrapper);
  });
}

function runFiltersAndRender() {
  filteredRows = [...currentRows];
  dynamicFilters.querySelectorAll("select[data-filter-col]").forEach((s) => {
    if (!s.value) return;
    const col = s.getAttribute("data-filter-col");
    filteredRows = filteredRows.filter((r) => String(r[col]).trim() === s.value);
  });
  renderKPIs(filteredRows);
  renderStatsList(filteredRows);
  renderTable(filteredRows);
  renderCharts(filteredRows);
}

function renderKPIs(rows) {
  const numericCols = inferNumericColumns(rows);
  let sum = 0;
  for (const c of numericCols) {
    sum += rows.reduce((acc, r) => acc + toNum(r[c]), 0);
  }

  const avg = rows.length ? sum / Math.max(rows.length * Math.max(numericCols.length, 1), 1) : 0;
  const completion = rows.length ? Math.min(100, Math.round((rows.length / Math.max(currentRows.length, 1)) * 100)) : 0;
  const latestRow = rows.length ? rows[rows.length - 1] : null;
  const latestDim = latestRow ? Object.values(latestRow).find((v) => String(v).trim()) : "-";
  const settings = readStore(STORE_KEYS.settings, {});
  const currency = settings.defaultCurrency || "SAR";

  kpiCards.innerHTML = `
    <div class="kpi"><div class="label">Filtered Records</div><div class="value">${fmtNumber(rows.length)}</div></div>
    <div class="kpi"><div class="label">Data Coverage</div><div class="value">${completion}%</div></div>
    <div class="kpi"><div class="label">Numeric Total (${currency})</div><div class="value">${fmtNumber(sum)}</div></div>
    <div class="kpi"><div class="label">Average Value</div><div class="value">${fmtNumber(avg)}</div></div>
    <div class="kpi"><div class="label">Numeric Columns</div><div class="value">${fmtNumber(numericCols.length)}</div></div>
    <div class="kpi"><div class="label">Latest Indicator</div><div class="value" style="font-size:16px;">${latestDim ?? "-"}</div></div>
  `;
}

function renderStatsList(rows) {
  const numericCols = inferNumericColumns(rows).slice(0, 10);
  if (!numericCols.length) {
    statsList.innerHTML = "<div class='muted'>No numeric columns detected for statistics.</div>";
    return;
  }

  const lines = numericCols.map((c) => {
    const nums = rows.map((r) => toNum(r[c])).filter((n) => Number.isFinite(n));
    const total = nums.reduce((a, b) => a + b, 0);
    const max = nums.length ? Math.max(...nums) : 0;
    const min = nums.length ? Math.min(...nums) : 0;
    const avg = nums.length ? total / nums.length : 0;
    return `<tr>
      <td>${c}</td>
      <td>${fmtNumber(total)}</td>
      <td>${fmtNumber(avg)}</td>
      <td>${fmtNumber(min)}</td>
      <td>${fmtNumber(max)}</td>
    </tr>`;
  });

  statsList.innerHTML = `
    <table>
      <thead><tr><th>Metric</th><th>Total</th><th>Average</th><th>Min</th><th>Max</th></tr></thead>
      <tbody>${lines.join("")}</tbody>
    </table>
  `;
}

function renderTable(rows) {
  if (!rows.length) {
    dataTable.innerHTML = "<thead><tr><th>No data</th></tr></thead>";
    return;
  }

  const cols = Object.keys(rows[0]);
  const head = `<thead><tr>${cols.map((c) => `<th>${c}</th>`).join("")}</tr></thead>`;
  const body = rows
    .slice(0, 400)
    .map((r) => `<tr>${cols.map((c) => `<td>${r[c] ?? ""}</td>`).join("")}</tr>`)
    .join("");
  dataTable.innerHTML = `${head}<tbody>${body}</tbody>`;
}

function destroyChart(ch) {
  if (ch) ch.destroy();
}

function renderCharts(rows) {
  const allCols = rows.length ? Object.keys(rows[0]) : [];
  const firstDim = allCols.find((c) => !inferNumericColumns(rows).includes(c)) || allCols[0];
  const numeric = inferNumericColumns(rows)[0];

  destroyChart(catChart);
  destroyChart(numChart);

  if (firstDim) {
    const map = new Map();
    rows.forEach((r) => {
      const key = String(r[firstDim] || "N/A");
      map.set(key, (map.get(key) || 0) + 1);
    });
    const top = [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
    catChart = new Chart(document.getElementById("cat-chart"), {
      type: "bar",
      data: {
        labels: top.map((x) => x[0]),
        datasets: [{ label: "Count", data: top.map((x) => x[1]), backgroundColor: "#c89f2f" }],
      },
      options: { responsive: true, plugins: { legend: { display: false } } },
    });
  }

  if (numeric) {
    const values = rows.map((r) => toNum(r[numeric])).slice(0, 120);
    numChart = new Chart(document.getElementById("num-chart"), {
      type: "line",
      data: {
        labels: values.map((_, i) => `#${i + 1}`),
        datasets: [{ label: numeric, data: values, borderColor: "#4c5565", backgroundColor: "#d5dae3" }],
      },
      options: { responsive: true, elements: { point: { radius: 1 } } },
    });
  }
}

function exportStatsCsv() {
  const rows = [["Metric", "Total", "Average", "Min", "Max"]];
  inferNumericColumns(filteredRows).forEach((c) => {
    const nums = filteredRows.map((r) => toNum(r[c]));
    const total = nums.reduce((a, b) => a + b, 0);
    const min = nums.length ? Math.min(...nums) : 0;
    const max = nums.length ? Math.max(...nums) : 0;
    const avg = nums.length ? total / nums.length : 0;
    rows.push([c, total, avg, min, max]);
  });
  const csv = rows.map((r) => r.join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "statistics-list.csv";
  a.click();
}

document.getElementById("apply-btn").addEventListener("click", runFiltersAndRender);
document.getElementById("reset-btn").addEventListener("click", () => {
  dynamicFilters.querySelectorAll("select[data-filter-col]").forEach((s) => {
    s.value = "";
  });
  runFiltersAndRender();
});
document.getElementById("export-btn").addEventListener("click", exportStatsCsv);
sourceSelect.addEventListener("change", loadWorkbook);
sheetSelect.addEventListener("change", readRowsFromSheet);

initBrand();
renderSourceOptions();
loadWorkbook();
