// LogWatchAI — Offline Rule-Based Analyzer
// Runs 100% locally, no network required.

const RULES = [

  // ── JavaScript / TypeScript ──────────────────────────────────────────────

  {
    id: "js-eval",
    langs: ["javascript","typescript","js","ts"],
    pattern: /\beval\s*\(/g,
    severity: "critical", category: "security",
    issue: "eval() is a security risk",
    detail: "eval() executes arbitrary strings as code, enabling code injection attacks.",
    fix: "Replace eval() with safer alternatives like JSON.parse() or Function constructors."
  },
  {
    id: "js-innerhtml",
    langs: ["javascript","typescript","js","ts","html"],
    pattern: /\.innerHTML\s*=/g,
    severity: "critical", category: "security",
    issue: "innerHTML assignment risks XSS",
    detail: "Assigning to innerHTML with unsanitized data allows cross-site scripting attacks.",
    fix: "Use textContent for plain text, or sanitize input with DOMPurify before assigning innerHTML."
  },
  {
    id: "js-document-write",
    langs: ["javascript","typescript","js","ts","html"],
    pattern: /document\.write\s*\(/g,
    severity: "warning", category: "security",
    issue: "document.write() is unsafe",
    detail: "document.write() can overwrite the entire page and is vulnerable to XSS.",
    fix: "Use DOM manipulation methods like createElement() and appendChild() instead."
  },
  {
    id: "js-console-log",
    langs: ["javascript","typescript","js","ts"],
    pattern: /\bconsole\.log\s*\(/g,
    severity: "info", category: "style",
    issue: "console.log left in production code",
    detail: "Debug console.log statements should be removed before shipping to production.",
    fix: "Remove console.log() calls or replace with a proper logging library."
  },
  {
    id: "js-console-error",
    langs: ["javascript","typescript","js","ts"],
    pattern: /\bconsole\.error\s*\(/g,
    severity: "info", category: "style",
    issue: "console.error left in code",
    detail: "console.error statements are often left from debugging and should be removed.",
    fix: "Remove or replace with a structured logging solution."
  },
  {
    id: "js-debugger",
    langs: ["javascript","typescript","js","ts"],
    pattern: /\bdebugger\b/g,
    severity: "critical", category: "bug",
    issue: "debugger statement left in code",
    detail: "A debugger statement will pause execution in browsers with DevTools open.",
    fix: "Remove all debugger statements before committing or deploying."
  },
  {
    id: "js-todo",
    langs: null, // all languages
    pattern: /\/\/\s*(TODO|FIXME|HACK|XXX)\b/gi,
    severity: "info", category: "style",
    issue: "Unresolved TODO/FIXME comment",
    detail: "TODO or FIXME comments indicate unfinished work that may affect functionality.",
    fix: "Address the TODO/FIXME or create a tracked issue."
  },
  {
    id: "js-var",
    langs: ["javascript","typescript","js","ts"],
    pattern: /\bvar\s+/g,
    severity: "info", category: "style",
    issue: "var used instead of let/const",
    detail: "var has function scope and hoisting behavior that leads to subtle bugs.",
    fix: "Replace var with const (preferred) or let for block-scoped variables."
  },
  {
    id: "js-triple-eq",
    langs: ["javascript","typescript","js","ts"],
    pattern: /[^=!<>]==[^=]/g,
    severity: "warning", category: "bug",
    issue: "Loose equality (==) used",
    detail: "== performs type coercion which causes unexpected comparisons (e.g. 0 == false is true).",
    fix: "Use === (strict equality) instead of == to avoid type coercion bugs."
  },
  {
    id: "js-undefined-check",
    langs: ["javascript","typescript","js","ts"],
    pattern: /typeof\s+\w+\s*==\s*['"]undefined['"]/g,
    severity: "info", category: "style",
    issue: "Verbose undefined check",
    detail: "Using typeof x == 'undefined' is more verbose than necessary.",
    fix: "Use x === undefined or optional chaining x?.prop instead."
  },
  {
    id: "js-empty-catch",
    langs: ["javascript","typescript","js","ts"],
    pattern: /catch\s*\(\s*\w*\s*\)\s*\{\s*\}/g,
    severity: "critical", category: "bug",
    issue: "Empty catch block swallows errors",
    detail: "An empty catch block silently ignores exceptions, hiding bugs and failures.",
    fix: "Log or handle the error inside the catch block."
  },
  {
    id: "js-no-await-in-loop",
    langs: ["javascript","typescript","js","ts"],
    pattern: /for\s*\(.*\)\s*\{[^}]*await\b/gs,
    severity: "warning", category: "performance",
    issue: "await inside a loop (sequential fetches)",
    detail: "Using await inside a for loop runs async operations one by one instead of in parallel.",
    fix: "Use Promise.all() with .map() to run async operations concurrently."
  },
  {
    id: "js-new-array",
    langs: ["javascript","typescript","js","ts"],
    pattern: /new Array\(\d+\)/g,
    severity: "info", category: "style",
    issue: "new Array(n) can be misleading",
    detail: "new Array(n) creates a sparse array of length n, not [n]. This is a common mistake.",
    fix: "Use Array.from({length: n}) or [] literal syntax to be explicit."
  },
  {
    id: "js-prototype-assign",
    langs: ["javascript","typescript","js","ts"],
    pattern: /Object\.prototype\.\w+\s*=/g,
    severity: "critical", category: "bug",
    issue: "Mutating Object.prototype",
    detail: "Adding properties to Object.prototype affects all objects and can break third-party code.",
    fix: "Never modify built-in prototypes. Use utility functions or classes instead."
  },
  {
    id: "js-settimeout-string",
    langs: ["javascript","typescript","js","ts"],
    pattern: /setTimeout\s*\(\s*['"]/g,
    severity: "warning", category: "security",
    issue: "setTimeout with string argument",
    detail: "Passing a string to setTimeout is equivalent to eval() and is a security risk.",
    fix: "Pass a function reference or arrow function instead of a string."
  },
  {
    id: "js-alert",
    langs: ["javascript","typescript","js","ts","html"],
    pattern: /\balert\s*\(/g,
    severity: "info", category: "style",
    issue: "alert() left in code",
    detail: "alert() blocks the browser UI and is typically leftover debug code.",
    fix: "Remove alert() calls. Use a proper notification/modal UI instead."
  },
  {
    id: "js-with",
    langs: ["javascript","typescript","js","ts"],
    pattern: /\bwith\s*\(/g,
    severity: "critical", category: "bug",
    issue: "with statement used",
    detail: "The with statement creates ambiguous scope lookups and is banned in strict mode.",
    fix: "Remove with and reference object properties explicitly."
  },
  {
    id: "js-delete-var",
    langs: ["javascript","typescript","js","ts"],
    pattern: /\bdelete\s+\w+\s*;/g,
    severity: "warning", category: "bug",
    issue: "delete on a variable (no-op)",
    detail: "delete only works on object properties. Using it on variables is a silent no-op.",
    fix: "Use delete obj.prop syntax for object properties."
  },

  // ── SQL Injection ────────────────────────────────────────────────────────

  {
    id: "sql-injection",
    langs: ["javascript","typescript","python","php","java","js","ts","rb","ruby"],
    pattern: /["'`]\s*\+\s*\w+\s*\+\s*["'`].*?(SELECT|INSERT|UPDATE|DELETE|DROP)/gi,
    severity: "critical", category: "security",
    issue: "Potential SQL injection vulnerability",
    detail: "Concatenating user input directly into SQL queries allows attackers to manipulate the query.",
    fix: "Use parameterized queries or prepared statements instead of string concatenation."
  },
  {
    id: "sql-string-format",
    langs: ["python","py"],
    pattern: /(%s|%d|\.format\(|f["'].*SELECT|f["'].*INSERT|f["'].*UPDATE|f["'].*DELETE)/gi,
    severity: "critical", category: "security",
    issue: "SQL query built with string formatting",
    detail: "Using % formatting or f-strings to build SQL queries is vulnerable to injection.",
    fix: "Use parameterized queries: cursor.execute('SELECT * FROM t WHERE id = %s', (id,))"
  },

  // ── Python ───────────────────────────────────────────────────────────────

  {
    id: "py-bare-except",
    langs: ["python","py"],
    pattern: /except\s*:/g,
    severity: "warning", category: "bug",
    issue: "Bare except catches all exceptions",
    detail: "except: catches SystemExit and KeyboardInterrupt, which should usually propagate.",
    fix: "Catch specific exceptions: except ValueError: or at minimum except Exception:"
  },
  {
    id: "py-mutable-default",
    langs: ["python","py"],
    pattern: /def\s+\w+\s*\(.*=\s*(\[\]|\{\}|\(\))/g,
    severity: "critical", category: "bug",
    issue: "Mutable default argument in function",
    detail: "Mutable defaults ([], {}) are shared across all calls — a classic Python gotcha.",
    fix: "Use None as default and initialize inside the function: if arg is None: arg = []"
  },
  {
    id: "py-print",
    langs: ["python","py"],
    pattern: /\bprint\s*\(/g,
    severity: "info", category: "style",
    issue: "print() statement in code",
    detail: "print() calls are usually debug leftovers and shouldn't appear in production code.",
    fix: "Remove print() or replace with logging.debug() / logging.info()."
  },
  {
    id: "py-assert-production",
    langs: ["python","py"],
    pattern: /\bassert\b/g,
    severity: "warning", category: "bug",
    issue: "assert used for runtime checks",
    detail: "assert statements are stripped when Python runs with -O flag, skipping the check entirely.",
    fix: "Use explicit if/raise instead of assert for production validation."
  },
  {
    id: "py-wildcard-import",
    langs: ["python","py"],
    pattern: /from\s+\w+\s+import\s+\*/g,
    severity: "warning", category: "style",
    issue: "Wildcard import pollutes namespace",
    detail: "from module import * imports everything, making it unclear where names come from.",
    fix: "Import only what you need: from module import SpecificClass, specific_func"
  },
  {
    id: "py-pass-in-except",
    langs: ["python","py"],
    pattern: /except[\w\s,()]*:\s*\n\s*pass/g,
    severity: "critical", category: "bug",
    issue: "Exception silently ignored with pass",
    detail: "Using pass in an except block swallows errors without any handling or logging.",
    fix: "At minimum log the exception: logging.exception('Unexpected error')"
  },

  // ── PHP ──────────────────────────────────────────────────────────────────

  {
    id: "php-echo-get",
    langs: ["php"],
    pattern: /echo\s+\$_GET|echo\s+\$_POST|echo\s+\$_REQUEST/g,
    severity: "critical", category: "security",
    issue: "Echoing raw user input (XSS)",
    detail: "Directly echoing $_GET or $_POST without sanitization allows XSS attacks.",
    fix: "Use htmlspecialchars($_GET['key'], ENT_QUOTES, 'UTF-8') before echoing."
  },
  {
    id: "php-mysql-real",
    langs: ["php"],
    pattern: /mysql_query\s*\(/g,
    severity: "critical", category: "security",
    issue: "Deprecated mysql_query() used",
    detail: "mysql_* functions are removed in PHP 7+. They were also vulnerable to SQL injection.",
    fix: "Use PDO or MySQLi with prepared statements instead."
  },

  // ── General / All languages ───────────────────────────────────────────────

  {
    id: "hardcoded-password",
    langs: null,
    pattern: /(password|passwd|pwd|secret|api_key|apikey|token)\s*=\s*['"][^'"]{4,}['"]/gi,
    severity: "critical", category: "security",
    issue: "Hardcoded credential or secret",
    detail: "Hardcoding passwords, API keys, or tokens in source code exposes them to anyone with code access.",
    fix: "Move secrets to environment variables or a secrets manager. Never commit credentials."
  },
  {
    id: "hardcoded-ip",
    langs: null,
    pattern: /['"](\d{1,3}\.){3}\d{1,3}['"]/g,
    severity: "info", category: "style",
    issue: "Hardcoded IP address",
    detail: "Hardcoded IP addresses make deployments fragile and hard to configure.",
    fix: "Move IP addresses to configuration files or environment variables."
  },
  {
    id: "http-not-https",
    langs: null,
    pattern: /['"]http:\/\/(?!localhost|127\.0\.0\.1)/g,
    severity: "warning", category: "security",
    issue: "HTTP used instead of HTTPS",
    detail: "Using HTTP sends data in plaintext, vulnerable to man-in-the-middle attacks.",
    fix: "Use HTTPS for all external URLs."
  },
  {
    id: "long-line",
    langs: null,
    pattern: /.{200,}/g,
    severity: "info", category: "style",
    issue: "Line exceeds 200 characters",
    detail: "Very long lines are hard to read and review. Most style guides cap at 80–120 chars.",
    fix: "Break the line into multiple lines for readability."
  },

  // ── CSS ──────────────────────────────────────────────────────────────────

  {
    id: "css-important",
    langs: ["css","scss","sass","less"],
    pattern: /!important/g,
    severity: "warning", category: "style",
    issue: "!important overrides cascade",
    detail: "Overusing !important makes stylesheets hard to maintain and debug.",
    fix: "Increase specificity of your selector instead of using !important."
  },

  // ── HTML ──────────────────────────────────────────────────────────────────

  {
    id: "html-inline-style",
    langs: ["html"],
    pattern: /style\s*=\s*"/g,
    severity: "info", category: "style",
    issue: "Inline styles used",
    detail: "Inline styles mix presentation with structure and are hard to maintain.",
    fix: "Move styles to a CSS class."
  },
  {
    id: "html-target-blank",
    langs: ["html","javascript","typescript","js","ts"],
    pattern: /target\s*=\s*["']_blank["']/g,
    severity: "warning", category: "security",
    issue: "target=_blank without rel=noopener",
    detail: "Links with target=_blank allow the opened page to access window.opener, a security risk.",
    fix: "Add rel=\"noopener noreferrer\" to all target=_blank links."
  },
];

/**
 * Analyze code with bundled rules. Returns array of issue objects.
 * @param {string} code
 * @param {string|null} language
 * @returns {Array}
 */
function analyzeOffline(code, language) {
  const lang = (language || "").toLowerCase();
  const lines = code.split("\n");
  const issues = [];
  const seen = new Set(); // deduplicate same rule firing multiple times

  for (const rule of RULES) {
    // Language filter
    if (rule.langs !== null && lang && !rule.langs.includes(lang)) continue;

    const regex = new RegExp(rule.pattern.source, rule.pattern.flags.replace("g","g"));
    let match;

    while ((match = regex.exec(code)) !== null) {
      // Find which line this match is on
      const upToMatch = code.slice(0, match.index);
      const lineNum = upToMatch.split("\n").length;

      const dedupeKey = `${rule.id}:${lineNum}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      issues.push({
        line: lineNum,
        severity: rule.severity,
        category: rule.category,
        issue: rule.issue,
        detail: rule.detail,
        fix: rule.fix
      });

      // Don't report same rule more than 3 times (avoid noise on repeated patterns)
      const ruleCount = [...seen].filter(k => k.startsWith(rule.id + ":")).length;
      if (ruleCount >= 3) break;
    }
  }

  // Sort: critical first, then warning, then info
  const order = { critical: 0, warning: 1, info: 2 };
  issues.sort((a, b) => (order[a.severity] ?? 3) - (order[b.severity] ?? 3));

  return issues;
}
