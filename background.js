// LogWatchAI Background Service Worker
// Online: Groq AI (llama-3.3-70b) | Offline: built-in rule engine

importScripts("analyzer.js");

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "ANALYZE_CODE") {
    analyzeCode(message.payload).then(sendResponse).catch(err => {
      sendResponse({ error: err.message });
    });
    return true;
  }
});

async function analyzeCode({ code, language }) {
  const { apiKey } = await chrome.storage.local.get("apiKey");
  const cleanKey = (apiKey || "").trim();

  // ── Try Groq online first ──────────────────────────────────────────────
  if (cleanKey) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000); // 10s timeout

      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        signal: controller.signal,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${cleanKey}`
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          max_tokens: 2000,
          temperature: 0,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: buildUserMessage(code, language) }
          ]
        })
      });

      clearTimeout(timeout);

      if (response.ok) {
        const data = await response.json();
        const text = data.choices?.[0]?.message?.content || "[]";
        const cleaned = text.replace(/```json\n?|```\n?/g, "").trim();
        try {
          const issues = JSON.parse(cleaned);
          return { issues, source: "ai" };
        } catch {
          // AI returned bad JSON — fall through to offline
        }
      } else if (response.status === 401) {
        // Bad key — skip offline fallback, surface the error clearly
        const err = await response.json().catch(() => ({}));
        throw new Error("401: Invalid Groq API key. Go to Settings and re-enter your key from console.groq.com/keys");
      }
      // Any other HTTP error → fall through to offline
    } catch (err) {
      // AbortError = timeout, TypeError = no network → fall through to offline
      if (err.message.startsWith("401:")) throw err;
      // Otherwise fall through silently to offline mode
    }
  }

  // ── Offline fallback ───────────────────────────────────────────────────
  const issues = analyzeOffline(code, language);
  return { issues, source: "offline" };
}

function buildUserMessage(code, language) {
  return `Analyze this ${language || "code"}:\n\n\`\`\`${language || ""}\n${code}\n\`\`\``;
}

const SYSTEM_PROMPT = `You are an expert code reviewer. Analyze the provided code and identify ALL bugs, errors, logic issues, security vulnerabilities, and bad practices.

Respond ONLY with a valid JSON array. No markdown, no preamble, no explanation outside the JSON.

Each item must follow this schema:
{
  "line": <number or null>,
  "severity": <"critical" | "warning" | "info">,
  "category": <"bug" | "security" | "performance" | "style" | "logic">,
  "issue": <short title, max 8 words>,
  "detail": <1-2 sentence explanation>,
  "fix": <corrected code or fix instruction>
}

If no issues, return: []`;
