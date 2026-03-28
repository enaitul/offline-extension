// CodeLens Content Script — robust version
// Handles re-injection gracefully and catches far more code block patterns

(function () {
  if (window.__codeLensInjected) return;
  window.__codeLensInjected = true;

  // ── Block detection ────────────────────────────────────────────────────────
  function findCodeBlocks() {
    const seen = new Set();
    const blocks = [];

    function add(el, codeEl) {
      if (!codeEl) codeEl = el;
      const text = (codeEl.innerText || codeEl.textContent || "").trim();
      if (!text || text.length < 20) return;
      if (seen.has(codeEl)) return;
      seen.add(codeEl);

      if (!el.dataset.codelensId) {
        el.dataset.codelensId = "cl-" + Math.random().toString(36).slice(2, 8);
      }
      blocks.push({ el, codeEl, id: el.dataset.codelensId });
    }

    // 1. <pre> blocks (with or without inner <code>)
    document.querySelectorAll("pre").forEach(pre => {
      const inner = pre.querySelector("code");
      add(pre, inner || pre);
    });

    // 2. Standalone <code> blocks NOT inside a <pre>
    document.querySelectorAll("code").forEach(code => {
      if (code.closest("pre")) return;
      add(code, code);
    });

    // 3. GitHub: blob file view
    document.querySelectorAll(".js-file-line-container, .blob-wrapper table").forEach(el => {
      add(el, el);
    });

    // 4. CodeMirror 6
    document.querySelectorAll(".cm-content").forEach(el => add(el, el));

    // 5. Monaco (VS Code web, GitHub Codespaces)
    document.querySelectorAll(".monaco-editor .view-lines").forEach(el => add(el, el));

    // 6. Ace editor
    document.querySelectorAll(".ace_content").forEach(el => add(el, el));

    // 7. Highlight.js / Prism blocks that may not use <pre>
    document.querySelectorAll("[class*='language-'], [class*='lang-'], [class*='highlight-']").forEach(el => {
      if (!el.closest("pre") && !el.closest("code")) add(el, el);
    });

    return blocks;
  }

  function detectLanguage(el, codeEl) {
    const candidates = [el, codeEl, el.querySelector && el.querySelector("code"), el.closest && el.closest("[data-file-type]")].filter(Boolean);
    for (const node of candidates) {
      for (const cls of (node.className || "").split(/\s+/)) {
        const m = cls.match(/^(?:language|lang|highlight)-(\w+)$/i);
        if (m && m[1] !== "none") return m[1].toLowerCase();
      }
      const ft = node.dataset?.fileType || node.dataset?.lang || node.dataset?.language;
      if (ft) return ft.toLowerCase();
    }
    return null;
  }

  // ── Button injection ───────────────────────────────────────────────────────
  function injectButton(block) {
    if (block.el.querySelector("[data-cl-btn]")) return;

    const btn = document.createElement("button");
    btn.dataset.clBtn = block.id;
    btn.className = "codelens-btn";
    btn.innerHTML = `<span class="codelens-icon">⬡</span> Analyze`;
    btn.title = "Analyze this code with CodeLens";

    const wrapper = document.createElement("div");
    wrapper.className = "codelens-btn-wrapper";
    wrapper.appendChild(btn);

    block.el.style.position = "relative";
    block.el.appendChild(wrapper);
  }

  function scanPage() {
    findCodeBlocks().forEach(injectButton);
  }

  scanPage();

  const observer = new MutationObserver(() => scanPage());
  observer.observe(document.body, { childList: true, subtree: true });

  // ── Message handler ────────────────────────────────────────────────────────
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type === "GET_SELECTION") {
      try {
        const selection = window.getSelection();
        const text = selection ? selection.toString() : "";

        // Try to detect language from the element the selection sits in
        let language = null;
        if (selection && selection.rangeCount > 0) {
          let node = selection.getRangeAt(0).commonAncestorContainer;
          if (node.nodeType === Node.TEXT_NODE) node = node.parentElement;
          while (node && node !== document.body) {
            for (const cls of (node.className || "").split(/\s+/)) {
              const m = cls.match(/^(?:language|lang|highlight)-(\w+)$/i);
              if (m && m[1] !== "none") { language = m[1].toLowerCase(); break; }
            }
            if (language) break;
            node = node.parentElement;
          }
        }

        sendResponse({ text, language });
      } catch (e) {
        sendResponse({ text: "", language: null, error: e.message });
      }
      return true;
    }

    if (message.type === "GET_CODE_BLOCKS") {
      try {
        const blocks = findCodeBlocks();
        const result = blocks.map(b => {
          const text = (b.codeEl.innerText || b.codeEl.textContent || "").trim();
          return {
            id: b.id,
            code: text.slice(0, 200) + (text.length > 200 ? "…" : ""),
            language: detectLanguage(b.el, b.codeEl),
            fullCode: text
          };
        });
        sendResponse({ blocks: result });
      } catch (e) {
        sendResponse({ blocks: [], error: e.message });
      }
      return true;
    }
  });
})();
