const STORE_KEYS = {
  settings: "rp_settings",
  dataFiles: "rp_data_files",
  activeFileId: "rp_active_file",
};

function uid() {
  return "id-" + Math.random().toString(36).slice(2, 10);
}

function readStore(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_e) {
    return fallback;
  }
}

function writeStore(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function ensureDefaults() {
  const settings = readStore(STORE_KEYS.settings, null);
  if (!settings) {
    writeStore(STORE_KEYS.settings, {
      siteTitle: "Executive Reports Portal",
      subTitle: "Analytics and statistics list",
      defaultCurrency: "SAR",
      cardsPerRow: 4,
      customSettings: [],
    });
  }

  const files = readStore(STORE_KEYS.dataFiles, null);
  if (!files) {
    writeStore(STORE_KEYS.dataFiles, [
      {
        id: "seed-xl1",
        name: "XL1.xlsx (local sample)",
        mode: "relative-url",
        value: "data/XL1.xlsx",
      },
    ]);
    writeStore(STORE_KEYS.activeFileId, "seed-xl1");
  }
}

function fmtNumber(value) {
  const n = Number(value || 0);
  return Number.isFinite(n) ? n.toLocaleString("en-US") : "-";
}

function inferNumericColumns(rows) {
  if (!rows.length) return [];
  const cols = Object.keys(rows[0]);
  return cols.filter((c) => {
    let checked = 0;
    let valid = 0;
    for (const row of rows.slice(0, 200)) {
      const v = row[c];
      if (v === "" || v === null || v === undefined) continue;
      checked += 1;
      const num = Number(String(v).replaceAll(",", ""));
      if (!Number.isNaN(num)) valid += 1;
    }
    return checked > 0 && valid / checked > 0.7;
  });
}

function toNum(v) {
  const n = Number(String(v ?? "").replaceAll(",", ""));
  return Number.isNaN(n) ? 0 : n;
}

ensureDefaults();
