const stepsEl = document.getElementById("steps");
const stepsListEl = document.getElementById("stepsList");
const statusEl = document.getElementById("status");
const helpEl = document.getElementById("help");
const captureBtn = document.getElementById("capture");
const dropHintEl = document.getElementById("dropHint");
const scriptNameEl = document.getElementById("scriptName");
const playScriptBtn = document.getElementById("playScript");
const editScriptBtn = document.getElementById("editScript");

const exampleSteps = [
  { type: "click", selector: "#login" },
  { type: "type", selector: "#email", text: "user@example.com", clear: true },
  { type: "wait", ms: 800 },
  { type: "loop", count: 2 },
  { type: "type", selector: "#search", text: "hello" },
  { type: "key", selector: "#search", key: "Enter" },
  { type: "endloop" }
];

const helpText = `Each step is an object in a JSON array.
\nTypes:
- click: { type: "click", selector: "#id" }
- type:  { type: "type", selector: "#id", text: "hello", clear: true }
- key:   { type: "key", selector: "#id", key: "Enter" }
- wait:  { type: "wait", ms: 1000 }
- loop:  { type: "loop", count: 3 }
- end:   { type: "endloop" }
\nNotes:
- selector uses CSS selectors
- "clear" removes existing value before typing
- waits are in milliseconds
`;

helpEl.textContent = helpText;

let steps = [];
let selectedIndex = -1;
let syncing = false;
let currentScriptName = "";

function setScriptName(name) {
  currentScriptName = name || "";
  scriptNameEl.textContent = currentScriptName || "No script";
}

function setStatus(msg, isError = false) {
  statusEl.textContent = msg;
  statusEl.style.color = isError ? "#7b1d1d" : "#2a5d2a";
}

function syncRaw() {
  syncing = true;
  stepsEl.value = JSON.stringify(steps, null, 2);
  syncing = false;
}

function selectIndex(idx) {
  selectedIndex = idx;
  updateSelectedClass();
}

function renderSteps() {
  stepsListEl.innerHTML = "";
  steps.forEach((step, idx) => {
    const li = document.createElement("li");
    li.className = "step";
    if (idx === selectedIndex) li.classList.add("selected");
    li.draggable = true;
    li.dataset.index = String(idx);

    li.addEventListener("click", () => selectIndex(idx));
    li.addEventListener("dragstart", (e) => {
      e.dataTransfer.setData("text/plain", String(idx));
      e.dataTransfer.setData("application/x-step-move", String(idx));
    });

    const left = document.createElement("div");

    const header = document.createElement("div");
    header.className = "step-header";
    const num = document.createElement("span");
    num.className = "step-num";
    num.textContent = `#${idx + 1}`;
    header.appendChild(num);
    const badge = document.createElement("span");
    badge.className = "step-type";
    badge.textContent = step.type || "unknown";
    header.appendChild(badge);
    left.appendChild(header);

    const selectorInput = document.createElement("input");
    selectorInput.className = "step-input";
    selectorInput.placeholder = "CSS selector";
    selectorInput.value = step.selector || "";
    selectorInput.addEventListener("focus", () => selectIndex(idx));
    selectorInput.addEventListener("input", () => {
      step.selector = selectorInput.value;
      syncRaw();
    });

    if (step.type === "click" || step.type === "type" || step.type === "key") {
      left.appendChild(selectorInput);
    }

    if (step.type === "type") {
      const textInput = document.createElement("input");
      textInput.className = "step-input";
      textInput.placeholder = "Text to type";
      textInput.value = step.text || "";
      textInput.addEventListener("focus", () => selectIndex(idx));
      textInput.addEventListener("input", () => {
        step.text = textInput.value;
        syncRaw();
      });
      left.appendChild(textInput);

      const clearWrap = document.createElement("label");
      clearWrap.className = "subtle";
      const clearBox = document.createElement("input");
      clearBox.type = "checkbox";
      clearBox.checked = !!step.clear;
      clearBox.addEventListener("change", () => {
        step.clear = clearBox.checked;
        syncRaw();
      });
      clearWrap.appendChild(clearBox);
      clearWrap.appendChild(document.createTextNode(" Clear before typing"));
      left.appendChild(clearWrap);
    }

    if (step.type === "wait") {
      const waitInput = document.createElement("input");
      waitInput.className = "step-input";
      waitInput.type = "number";
      waitInput.placeholder = "Wait ms";
      waitInput.value = step.ms ?? 0;
      waitInput.addEventListener("focus", () => selectIndex(idx));
      waitInput.addEventListener("input", () => {
        step.ms = Number(waitInput.value || 0);
        syncRaw();
      });
      left.appendChild(waitInput);
    }

    if (step.type === "loop") {
      const countInput = document.createElement("input");
      countInput.className = "step-input";
      countInput.type = "number";
      countInput.placeholder = "Loop count";
      countInput.value = step.count ?? 1;
      countInput.addEventListener("focus", () => selectIndex(idx));
      countInput.addEventListener("input", () => {
        step.count = Number(countInput.value || 0);
        syncRaw();
      });
      left.appendChild(countInput);
    }

    if (step.type === "key") {
      const keyInput = document.createElement("input");
      keyInput.className = "step-input";
      keyInput.placeholder = "Key (e.g., Enter)";
      keyInput.value = step.key || "";
      keyInput.addEventListener("focus", () => selectIndex(idx));
      keyInput.addEventListener("input", () => {
        step.key = keyInput.value;
        syncRaw();
      });
      left.appendChild(keyInput);
    }

    const actions = document.createElement("div");
    actions.className = "step-actions";
    const removeBtn = document.createElement("button");
    removeBtn.textContent = "Remove";
    removeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      steps.splice(idx, 1);
      if (selectedIndex >= steps.length) selectedIndex = steps.length - 1;
      renderSteps();
      syncRaw();
    });
    actions.appendChild(removeBtn);

    li.appendChild(left);
    li.appendChild(actions);
    stepsListEl.appendChild(li);
  });
}

function updateSelectedClass() {
  document.querySelectorAll(".step").forEach((el) => {
    const idx = Number(el.dataset.index);
    el.classList.toggle("selected", idx === selectedIndex);
  });
}

function addStep(step, atIndex = steps.length) {
  const index = Math.max(0, Math.min(atIndex, steps.length));
  steps.splice(index, 0, step);
  renderSteps();
  selectIndex(index);
  syncRaw();
}

function moveStep(from, to) {
  if (from === to) return;
  const [item] = steps.splice(from, 1);
  steps.splice(to, 0, item);
  renderSteps();
  selectIndex(to);
  syncRaw();
}

async function loadSaved() {
  const { savedSteps, scripts, lastScriptName } = await chrome.storage.local.get([
    "savedSteps",
    "scripts",
    "lastScriptName"
  ]);

  if (lastScriptName) setScriptName(lastScriptName);

  if (savedSteps) {
    stepsEl.value = savedSteps;
    try {
      const parsed = JSON.parse(savedSteps);
      if (Array.isArray(parsed)) steps = parsed;
    } catch {
      setStatus("Saved steps JSON is invalid.", true);
    }
  } else if (lastScriptName && scripts && scripts[lastScriptName]) {
    stepsEl.value = scripts[lastScriptName];
    try {
      const parsed = JSON.parse(scripts[lastScriptName]);
      if (Array.isArray(parsed)) steps = parsed;
    } catch {
      setStatus("Saved steps JSON is invalid.", true);
    }
  }
  if (!steps.length) steps = [];
  renderSteps();
  updateSelectedClass();
}

async function saveSteps() {
  syncRaw();
  const name = (window.prompt("Script name:", currentScriptName || "") || "").trim();
  if (!name) {
    setStatus("Save cancelled.", true);
    return;
  }

  const { scripts } = await chrome.storage.local.get("scripts");
  const nextScripts = { ...(scripts || {}) };
  nextScripts[name] = stepsEl.value;

  await chrome.storage.local.set({
    savedSteps: stepsEl.value,
    scripts: nextScripts,
    lastScriptName: name
  });
  setScriptName(name);
  setStatus("Saved.");
}

async function runSteps() {
  let runStepsArr;
  try {
    runStepsArr = JSON.parse(stepsEl.value);
    if (!Array.isArray(runStepsArr)) throw new Error("Steps must be an array.");
  } catch (err) {
    setStatus(`Invalid JSON: ${err.message}`, true);
    return;
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) {
    setStatus("No active tab.", true);
    return;
  }

  chrome.tabs.sendMessage(tab.id, { type: "RUN_STEPS", steps: runStepsArr }, (response) => {
    const lastError = chrome.runtime.lastError;
    if (lastError) {
      setStatus(`Error: ${lastError.message}`, true);
      return;
    }
    if (response?.ok) {
      setStatus("Run complete.");
    } else {
      setStatus(response?.error || "Run failed.", true);
    }
  });
}

function insertExample() {
  steps = structuredClone(exampleSteps);
  renderSteps();
  selectIndex(0);
  syncRaw();
}

function clearSteps() {
  steps = [];
  selectedIndex = -1;
  renderSteps();
  syncRaw();
  setStatus("");
}

async function captureSelector() {
  if (selectedIndex < 0 || !steps[selectedIndex]) {
    setStatus("Select a step to capture.", true);
    return;
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) {
    setStatus("No active tab.", true);
    return;
  }
  if (tab.url && /^(chrome|edge|about|chrome-extension):\/\//.test(tab.url)) {
    setStatus("Capture only works on normal web pages.", true);
    return;
  }

  setStatus("Capture mode: click a target in the page.");
  captureBtn.disabled = true;

  chrome.tabs.sendMessage(tab.id, { type: "CAPTURE" }, (response) => {
    captureBtn.disabled = false;
    const lastError = chrome.runtime.lastError;
    if (lastError) {
      setStatus("Error: open a normal web page and try capture again.", true);
      return;
    }
    if (response?.ok && response.selector) {
      steps[selectedIndex].selector = response.selector;
      renderSteps();
      syncRaw();
      setStatus("Captured selector.");
    } else {
      setStatus(response?.error || "Capture failed.", true);
    }
  });
}

async function playScript() {
  if (!currentScriptName) {
    setStatus("Save a script first.", true);
    return;
  }
  const { scripts } = await chrome.storage.local.get("scripts");
  const raw = scripts?.[currentScriptName];
  if (!raw) {
    setStatus("Script not found.", true);
    return;
  }

  stepsEl.value = raw;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) steps = parsed;
  } catch {
    setStatus("Saved script JSON is invalid.", true);
    return;
  }
  renderSteps();
  syncRaw();
  await runSteps();
}

async function editScript() {
  if (!currentScriptName) {
    setStatus("Save a script first.", true);
    return;
  }
  const { scripts } = await chrome.storage.local.get("scripts");
  const raw = scripts?.[currentScriptName];
  if (!raw) {
    setStatus("Script not found.", true);
    return;
  }

  stepsEl.value = raw;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) steps = parsed;
  } catch {
    setStatus("Saved script JSON is invalid.", true);
    return;
  }
  renderSteps();
  syncRaw();
  setStatus(`Editing: ${currentScriptName}`);
}

stepsEl.addEventListener("input", () => {
  if (syncing) return;
  try {
    const parsed = JSON.parse(stepsEl.value || "[]");
    if (!Array.isArray(parsed)) throw new Error("Steps must be an array.");
    steps = parsed;
    selectedIndex = Math.min(selectedIndex, steps.length - 1);
    renderSteps();
    setStatus("JSON applied.");
  } catch (err) {
    setStatus(`Invalid JSON: ${err.message}`, true);
  }
});

document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("dragstart", (e) => {
    e.dataTransfer.setData("application/x-step-new", chip.dataset.stepType);
  });
});

function handleDragOver(e) {
  e.preventDefault();
}

function handleDrop(e) {
  e.preventDefault();
  const newType = e.dataTransfer.getData("application/x-step-new");
  const moveIndexStr = e.dataTransfer.getData("application/x-step-move");
  const targetItem = e.target.closest(".step");
  const targetIndex = targetItem ? Number(targetItem.dataset.index) : steps.length;

  if (newType) {
    if (newType === "click") addStep({ type: "click", selector: "" }, targetIndex);
    else if (newType === "type") addStep({ type: "type", selector: "", text: "", clear: true }, targetIndex);
    else if (newType === "wait") addStep({ type: "wait", ms: 1000 }, targetIndex);
    else if (newType === "loop") addStep({ type: "loop", count: 2 }, targetIndex);
    else if (newType === "endloop") addStep({ type: "endloop" }, targetIndex);
    return;
  }

  if (moveIndexStr) {
    const from = Number(moveIndexStr);
    const to = Number.isNaN(targetIndex) ? steps.length - 1 : targetIndex;
    moveStep(from, to);
  }
}

stepsListEl.addEventListener("dragover", handleDragOver);
stepsListEl.addEventListener("drop", handleDrop);
dropHintEl.addEventListener("dragover", handleDragOver);
dropHintEl.addEventListener("drop", handleDrop);

document.getElementById("save").addEventListener("click", saveSteps);
document.getElementById("run").addEventListener("click", runSteps);
document.getElementById("insertExample").addEventListener("click", insertExample);
document.getElementById("clear").addEventListener("click", clearSteps);
captureBtn.addEventListener("click", captureSelector);
playScriptBtn.addEventListener("click", playScript);
editScriptBtn.addEventListener("click", editScript);

loadSaved();
