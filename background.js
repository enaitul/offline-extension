// LogWatchAI Background Service Worker
// Powered by Groq (free tier) — llama-3.3-70b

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

  if (!cleanKey) {
    throw new Error("No API key found. Please enter your Groq API key in the extension settings.");
  }

  const systemPrompt = `You are an expert code reviewer. Analyze the provided code and identify ALL bugs, errors, logic issues, security vulnerabilities, and bad practices.

Respond ONLY with a valid JSON array. No markdown, no preamble, no explanation outside the JSON.

Each item in the array must follow this exact schema:
{
  "line": <number or null if whole-file issue>,
  "severity": <"critical" | "warning" | "info">,
  "category": <"bug" | "security" | "performance" | "style" | "logic">,
  "issue": <short title, max 8 words>,
  "detail": <1-2 sentence explanation>,
  "fix": <corrected code snippet or specific fix instruction>
}

If there are no issues, return an empty array: []

Be thorough. Check for: null/undefined errors, off-by-one errors, memory leaks, SQL injection, XSS, race conditions, type mismatches, unreachable code, inefficient algorithms, missing error handling, and more.`;

  const userMessage = `Analyze this ${language || "code"}:\n\n\`\`\`${language || ""}\n${code}\n\`\`\``;

  let response;
  try {
    response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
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
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage }
        ]
      })
    });
  } catch (networkErr) {
    throw new Error("Network error — check your internet connection: " + networkErr.message);
  }

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const msg = err.error?.message || `API error ${response.status}`;
    if (response.status === 401) {
      throw new Error("401: Invalid Groq API key. Go to Settings, remove the key, and re-enter it from console.groq.com/keys");
    }
    throw new Error(`${response.status}: ${msg}`);
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content || "[]";

  // Strip any accidental markdown fences
  const cleaned = text.replace(/```json\n?|```\n?/g, "").trim();

  try {
    const issues = JSON.parse(cleaned);
    return { issues };
  } catch {
    return { issues: [], parseError: "Could not parse response" };
  }
}
