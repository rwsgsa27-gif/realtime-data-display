const siteTitleInput = document.getElementById("site-title-input");
const siteSubtitleInput = document.getElementById("site-subtitle-input");
const currencyInput = document.getElementById("currency-input");
const cardsPerRowInput = document.getElementById("cards-per-row-input");
const generalStatus = document.getElementById("general-status");
const fileStatus = document.getElementById("file-status");
const customList = document.getElementById("custom-settings-list");
const filesTable = document.getElementById("files-table");

let importedFiles = [];

function loadGeneral() {
  const settings = readStore(STORE_KEYS.settings, {});
  siteTitleInput.value = settings.siteTitle || "";
  siteSubtitleInput.value = settings.subTitle || "";
  currencyInput.value = settings.defaultCurrency || "SAR";
  cardsPerRowInput.value = settings.cardsPerRow || 4;
}

function saveGeneral() {
  const settings = readStore(STORE_KEYS.settings, {});
  settings.siteTitle = siteTitleInput.value.trim() || "Executive Reports Portal";
  settings.subTitle = siteSubtitleInput.value.trim() || "Analytics and statistics list";
  settings.defaultCurrency = currencyInput.value.trim() || "SAR";
  settings.cardsPerRow = Math.max(2, Math.min(6, Number(cardsPerRowInput.value || 4)));
  writeStore(STORE_KEYS.settings, settings);
  generalStatus.textContent = "General settings saved.";
}

function renderCustomSettings() {
  const settings = readStore(STORE_KEYS.settings, {});
  const arr = settings.customSettings || [];
  customList.innerHTML = "";
  arr.forEach((item) => {
    const row = document.createElement("div");
    row.className = "setting-item";
    row.innerHTML = `
      <input value="${item.key}" data-id="${item.id}" data-role="key" />
      <input value="${item.value}" data-id="${item.id}" data-role="value" />
      <button class="btn" data-id="${item.id}" data-role="delete">Delete</button>
    `;
    customList.appendChild(row);
  });
}

function addCustomSetting() {
  const k = document.getElementById("new-setting-key").value.trim();
  const v = document.getElementById("new-setting-value").value.trim();
  if (!k) return;
  const settings = readStore(STORE_KEYS.settings, {});
  settings.customSettings = settings.customSettings || [];
  settings.customSettings.push({ id: uid(), key: k, value: v });
  writeStore(STORE_KEYS.settings, settings);
  document.getElementById("new-setting-key").value = "";
  document.getElementById("new-setting-value").value = "";
  renderCustomSettings();
}

function syncCustomSettingsFromUi() {
  const settings = readStore(STORE_KEYS.settings, {});
  settings.customSettings = settings.customSettings || [];
  const map = new Map(settings.customSettings.map((x) => [x.id, x]));

  customList.querySelectorAll("input[data-role='key']").forEach((i) => {
    const id = i.getAttribute("data-id");
    if (map.has(id)) map.get(id).key = i.value;
  });
  customList.querySelectorAll("input[data-role='value']").forEach((i) => {
    const id = i.getAttribute("data-id");
    if (map.has(id)) map.get(id).value = i.value;
  });
  writeStore(STORE_KEYS.settings, settings);
}

function deleteCustomSetting(id) {
  const settings = readStore(STORE_KEYS.settings, {});
  settings.customSettings = (settings.customSettings || []).filter((x) => x.id !== id);
  writeStore(STORE_KEYS.settings, settings);
  renderCustomSettings();
}

function renderFilesTable() {
  const files = readStore(STORE_KEYS.dataFiles, []);
  const active = readStore(STORE_KEYS.activeFileId, "");
  const rows = files
    .map(
      (f) => `<tr>
      <td><input type="radio" name="active-file" value="${f.id}" ${active === f.id ? "checked" : ""} /></td>
      <td>${f.name}</td>
      <td>${f.mode}</td>
      <td><button class="btn" data-role="remove-file" data-id="${f.id}">Remove</button></td>
    </tr>`
    )
    .join("");

  filesTable.innerHTML = `
    <thead><tr><th>Active</th><th>File Name</th><th>Type</th><th>Action</th></tr></thead>
    <tbody>${rows}</tbody>
  `;
}

function handleImportSelection() {
  const input = document.getElementById("excel-upload");
  importedFiles = [...input.files];
  fileStatus.textContent = `${importedFiles.length} file(s) ready to import.`;
}

function importFiles() {
  if (!importedFiles.length) return;
  const files = readStore(STORE_KEYS.dataFiles, []);
  const tasks = importedFiles.map(
    (file) =>
      new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => {
          files.push({
            id: uid(),
            name: file.name,
            mode: "base64",
            value: reader.result,
          });
          resolve();
        };
        reader.readAsDataURL(file);
      })
  );

  Promise.all(tasks).then(() => {
    writeStore(STORE_KEYS.dataFiles, files);
    fileStatus.textContent = "Files imported successfully.";
    importedFiles = [];
    document.getElementById("excel-upload").value = "";
    renderFilesTable();
  });
}

function setActiveFile() {
  const selected = document.querySelector("input[name='active-file']:checked");
  if (!selected) return;
  writeStore(STORE_KEYS.activeFileId, selected.value);
  fileStatus.textContent = "Active data source updated.";
  renderFilesTable();
}

function removeFile(id) {
  const files = readStore(STORE_KEYS.dataFiles, []);
  const next = files.filter((f) => f.id !== id);
  writeStore(STORE_KEYS.dataFiles, next);
  const active = readStore(STORE_KEYS.activeFileId, null);
  if (active === id) {
    writeStore(STORE_KEYS.activeFileId, next[0]?.id || null);
  }
  renderFilesTable();
}

document.getElementById("save-general-btn").addEventListener("click", saveGeneral);
document.getElementById("add-setting-btn").addEventListener("click", addCustomSetting);
document.getElementById("excel-upload").addEventListener("change", handleImportSelection);
document.getElementById("import-btn").addEventListener("click", importFiles);
document.getElementById("set-active-btn").addEventListener("click", setActiveFile);

customList.addEventListener("input", syncCustomSettingsFromUi);
customList.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-role='delete']");
  if (btn) deleteCustomSetting(btn.getAttribute("data-id"));
});

filesTable.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-role='remove-file']");
  if (btn) removeFile(btn.getAttribute("data-id"));
});

loadGeneral();
renderCustomSettings();
renderFilesTable();
