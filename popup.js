// LogWatchAI Popup JS — v1.1 (auto-detect + selection + paste)

const $ = id => document.getElementById(id);

// ── View helpers ────────────────────────────────────────────────────────────
function showView(name) {
  document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
  const el = $("view-" + name);
  if (el) el.classList.add("active");
}

function showState(name) {
  ["empty", "loading", "clean", "error", "results"].forEach(s => {
    const el = $("state-" + s);
    if (!el) return;
    el.style.display = s === name ? (s === "results" ? "block" : "flex") : "none";
  });
}

// ── Init ────────────────────────────────────────────────────────────────────
let currentBlocks = [];
let currentApiKey = "";
let activeTab = "auto";        // "auto" | "selection" | "paste"
let capturedSelection = null;  // { code, language }

async function init() {
  const { apiKey } = await chrome.storage.local.get("apiKey");
  if (apiKey) {
    currentApiKey = apiKey;
    showView("main");
    loadBlocks();
    updateKeyDisplay(apiKey);
  } else {
    showView("setup");
  }
}

// ── Source Tabs ──────────────────────────────────────────────────────────────
document.querySelectorAll(".source-tab").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".source-tab").forEach(t => t.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
    btn.classList.add("active");
    activeTab = btn.dataset.tab;
    $("tab-" + activeTab).classList.add("active");
    showState("empty");
  });
});

// ── API Key ──────────────────────────────────────────────────────────────────
$("save-key-btn").addEventListener("click", async () => {
  const key = $("api-key-input").value.replace(/\s/g, "");
  const errEl = $("key-error");
  errEl.style.display = "none";
  $("api-key-input").style.borderColor = "";

  if (key.length < 20) {
    $("api-key-input").style.borderColor = "var(--critical)";
    errEl.textContent = "Key is too short — paste your full Anthropic API key.";
    errEl.style.display = "block";
    return;
  }

  const btn = $("save-key-btn");
  btn.textContent = "Testing key\u2026";
  btn.disabled = true;

  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${key}`
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        max_tokens: 10,
        messages: [{ role: "user", content: "hi" }]
      })
    });

    if (res.status === 401) {
      $("api-key-input").style.borderColor = "var(--critical)";
      errEl.innerHTML = "\u274c Invalid Groq API key (401). Copy the full key from <a href=\'https://console.groq.com/keys\' target=\'_blank\' style=\'color:var(--purple2)\'>console.groq.com/keys</a>.";
      errEl.style.display = "block";
      return;
    }
    if (res.status === 403) {
      $("api-key-input").style.borderColor = "var(--critical)";
      errEl.textContent = "\u274c Access denied (403). Your key may lack API permissions.";
      errEl.style.display = "block";
      return;
    }
    // Any non-401/403 status means the key is valid
    await chrome.storage.local.set({ apiKey: key });
    currentApiKey = key;
    updateKeyDisplay(key);
    showView("main");
    loadBlocks();
  } catch (e) {
    errEl.textContent = "Network error testing key — check your internet connection.";
    errEl.style.display = "block";
  } finally {
    btn.textContent = "Test & Save Key \u2192";
    btn.disabled = false;
  }
});

$("api-key-input").addEventListener("input", () => {
  $("api-key-input").style.borderColor = "";
});

function updateKeyDisplay(key) {
  const masked = key.slice(0, 10) + "••••••••••••" + key.slice(-4);
  $("key-display-text").textContent = masked;
}

// ── Settings ─────────────────────────────────────────────────────────────────
$("settings-toggle").addEventListener("click", () => {
  const current = document.querySelector(".view.active")?.id;
  if (current === "view-settings") {
    showView(currentApiKey ? "main" : "setup");
  } else {
    showView("settings");
  }
});
$("back-btn").addEventListener("click", () => showView(currentApiKey ? "main" : "setup"));
$("clear-key-btn").addEventListener("click", async () => {
  await chrome.storage.local.remove("apiKey");
  currentApiKey = "";
  showView("setup");
});

// ── AUTO-DETECT: load code blocks from page ──────────────────────────────────
async function loadBlocks() {
  showState("empty");
  $("analyze-btn-auto").disabled = true;
  $("code-preview").style.display = "none";
  $("block-select").innerHTML = '<option value="">Scanning page…</option>';

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) {
    $("block-select").innerHTML = '<option value="">No active tab found</option>';
    return;
  }

  const url = tab.url || "";
  if (url.startsWith("chrome://") || url.startsWith("chrome-extension://") ||
      url.startsWith("about:") || url.startsWith("edge://") || url === "") {
    $("block-select").innerHTML = '<option value="">Cannot scan browser internal pages</option>';
    showErrorMsg("Open a regular webpage (e.g. GitHub, Stack Overflow) and try again.");
    return;
  }

  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
  } catch {
    $("block-select").innerHTML = '<option value="">Cannot inject on this page type</option>';
    showErrorMsg("This page type doesn't allow extensions to run. Try a normal web page.");
    return;
  }

  await new Promise(r => setTimeout(r, 80));

  try {
    const response = await chrome.tabs.sendMessage(tab.id, { type: "GET_CODE_BLOCKS" });
    currentBlocks = response?.blocks || [];
    const select = $("block-select");
    select.innerHTML = "";

    if (currentBlocks.length === 0) {
      select.innerHTML = '<option value="">No code blocks found — try Selection or Paste tab</option>';
      showErrorMsg("No <pre> or <code> blocks detected. Use the Selection tab to highlight code, or Paste tab to type it in.");
      return;
    }

    currentBlocks.forEach((block, i) => {
      const opt = document.createElement("option");
      opt.value = i;
      const lang = block.language ? `[${block.language}] ` : "";
      const preview = block.code.replace(/\s+/g, " ").slice(0, 45);
      opt.textContent = `${lang}${preview}`;
      select.appendChild(opt);
    });

    select.dispatchEvent(new Event("change"));
  } catch {
    $("block-select").innerHTML = '<option value="">Could not read page — try refreshing</option>';
    showErrorMsg("Extension couldn't communicate with the page. Refresh the tab and try again.");
  }
}

function showErrorMsg(msg) {
  $("state-error").textContent = msg;
  showState("error");
}

// ── AUTO-DETECT: block selection preview ────────────────────────────────────
$("block-select").addEventListener("change", () => {
  const idx = $("block-select").value;
  if (idx === "" || !currentBlocks[idx]) {
    $("analyze-btn-auto").disabled = true;
    $("code-preview").style.display = "none";
    showState("empty");
    return;
  }
  const block = currentBlocks[idx];
  $("analyze-btn-auto").disabled = false;
  $("preview-lang").textContent = block.language || "code";
  $("preview-chars").textContent = `${block.fullCode.length} chars`;
  $("preview-code").textContent = block.fullCode.slice(0, 300) + (block.fullCode.length > 300 ? "\n…" : "");
  $("code-preview").style.display = "block";
  showState("empty");
});

// ── SELECTION: capture selected text from active tab ─────────────────────────
$("capture-btn").addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;

  const url = tab.url || "";
  if (url.startsWith("chrome://") || url.startsWith("chrome-extension://") ||
      url.startsWith("about:") || url.startsWith("edge://")) {
    showState("error");
    $("state-error").textContent = "Cannot access browser internal pages. Go to a regular webpage first.";
    return;
  }

  try {
    // Inject content script first (idempotent)
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
    await new Promise(r => setTimeout(r, 60));

    const response = await chrome.tabs.sendMessage(tab.id, { type: "GET_SELECTION" });
    const text = response?.text?.trim();

    if (!text) {
      showState("error");
      $("state-error").textContent = "No text selected. Highlight code on the page first, then click Capture.";
      return;
    }

    capturedSelection = { code: text, language: response.language || null };

    // Update preview
    $("selected-lang").textContent = capturedSelection.language || "code";
    $("selected-chars").textContent = `${text.length} chars`;
    $("selected-code").textContent = text.slice(0, 300) + (text.length > 300 ? "\n…" : "");
    $("selected-preview").style.display = "block";
    $("analyze-btn-selection").disabled = false;
    showState("empty");
  } catch (err) {
    showState("error");
    $("state-error").textContent = "Could not capture selection: " + err.message;
  }
});

// ── PASTE: live char count + enable button ───────────────────────────────────
$("paste-input").addEventListener("input", () => {
  const len = $("paste-input").value.length;
  $("paste-chars").textContent = `${len} chars`;
  $("analyze-btn-paste").disabled = len < 10;
  if (len < 10) showState("empty");
});

$("clear-paste-btn").addEventListener("click", () => {
  $("paste-input").value = "";
  $("paste-chars").textContent = "0 chars";
  $("analyze-btn-paste").disabled = true;
  showState("empty");
});

// ── ANALYZE (shared logic) ───────────────────────────────────────────────────
const loadingMessages = [
  "Scanning for issues…",
  "Checking logic errors…",
  "Looking for security holes…",
  "Reviewing edge cases…",
  "Almost done…"
];

async function runAnalysis(code, language) {
  showState("loading");
  let msgIdx = 0;
  const msgInterval = setInterval(() => {
    msgIdx = (msgIdx + 1) % loadingMessages.length;
    $("loading-text").textContent = loadingMessages[msgIdx];
  }, 1800);

  try {
    const result = await chrome.runtime.sendMessage({
      type: "ANALYZE_CODE",
      payload: { code, language, apiKey: currentApiKey }
    });

    clearInterval(msgInterval);

    if (result.error) {
      $("state-error").textContent = "Error: " + result.error;
      showState("error");
      return;
    }

    const issues = result.issues || [];
    if (issues.length === 0) { showState("clean"); return; }
    renderResults(issues, result.source);
    showState("results");
  } catch (err) {
    clearInterval(msgInterval);
    $("state-error").textContent = "Extension error: " + err.message;
    showState("error");
  }
}

// Auto-detect analyze button
$("analyze-btn-auto").addEventListener("click", async () => {
  const idx = $("block-select").value;
  if (idx === "" || !currentBlocks[idx]) return;
  const block = currentBlocks[idx];
  $("analyze-btn-auto").disabled = true;
  await runAnalysis(block.fullCode, block.language);
  $("analyze-btn-auto").disabled = false;
});

// Selection analyze button
$("analyze-btn-selection").addEventListener("click", async () => {
  if (!capturedSelection) return;
  $("analyze-btn-selection").disabled = true;
  await runAnalysis(capturedSelection.code, capturedSelection.language);
  $("analyze-btn-selection").disabled = false;
});

// Paste analyze button
$("analyze-btn-paste").addEventListener("click", async () => {
  const code = $("paste-input").value.trim();
  if (!code) return;
  const lang = $("paste-lang").value || null;
  $("analyze-btn-paste").disabled = true;
  await runAnalysis(code, lang);
  $("analyze-btn-paste").disabled = false;
});

// ── Render results ───────────────────────────────────────────────────────────
function renderResults(issues, source) {
  // Show AI vs offline badge in footer
  const modelEl = document.querySelector(".footer-model");
  if (modelEl) {
    if (source === "offline") {
      modelEl.innerHTML = `<div class="model-dot" style="background:var(--warning);box-shadow:0 0 6px var(--warning)"></div> offline rules`;
    } else {
      modelEl.innerHTML = `<div class="model-dot"></div> llama-3.3-70b`;
    }
  }
  const counts = { critical: 0, warning: 0, info: 0 };
  issues.forEach(i => { if (counts[i.severity] !== undefined) counts[i.severity]++; });

  const pills = $("summary-pills");
  pills.innerHTML = "";
  if (counts.critical > 0) pills.innerHTML += `<span class="pill pill-critical">${counts.critical} critical</span>`;
  if (counts.warning  > 0) pills.innerHTML += `<span class="pill pill-warning">${counts.warning} warning</span>`;
  if (counts.info     > 0) pills.innerHTML += `<span class="pill pill-info">${counts.info} info</span>`;

  const order = { critical: 0, warning: 1, info: 2 };
  const sorted = [...issues].sort((a, b) => (order[a.severity] ?? 3) - (order[b.severity] ?? 3));

  const list = $("issues-list");
  list.innerHTML = "";

  sorted.forEach((issue, idx) => {
    const card = document.createElement("div");
    card.className = "issue-card";
    card.dataset.severity = issue.severity || "info";
    const lineStr = issue.line ? `Line ${issue.line}` : "General";
    card.innerHTML = `
      <div class="issue-top">
        <div class="severity-dot"></div>
        <div class="issue-meta">
          <div class="issue-title">${escHtml(issue.issue)}</div>
          <div class="issue-tags">
            ${issue.category ? `<span class="tag">${escHtml(issue.category)}</span>` : ""}
            <span class="issue-line">${lineStr}</span>
          </div>
        </div>
      </div>
      <div class="issue-detail">${escHtml(issue.detail)}</div>
      ${issue.fix ? `
      <div class="issue-fix">
        <div class="fix-header">
          <span class="fix-label">Suggested Fix</span>
          <button class="copy-btn" data-idx="${idx}">Copy</button>
        </div>
        <pre class="fix-code">${escHtml(issue.fix)}</pre>
      </div>` : ""}
    `;
    list.appendChild(card);
  });

  list.querySelectorAll(".copy-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const fix = sorted[btn.dataset.idx]?.fix || "";
      navigator.clipboard.writeText(fix).then(() => {
        btn.textContent = "Copied!";
        setTimeout(() => btn.textContent = "Copy", 1800);
      });
    });
  });
}

function escHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// ── Go ───────────────────────────────────────────────────────────────────────
init();
