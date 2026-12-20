window.CodeAnalyzer = (function () {
  function pushFinding(list, seen, level, line, code, title, detail) {
    const key = `${level}|${line}|${code}|${title}`;
    if (seen.has(key)) return;
    seen.add(key);
    list.push({ level, line, code, title, detail });
  }

  function stripStringsAndComments(line) {
    return line
      .replace(/\/\/.*$/, "")
      .replace(/#.*$/, "")
      .replace(/("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)/g, "\"__STR__\"");
  }

  function inferType(name, rhs, varTypes) {
    const val = rhs.trim();
    if (/^(".*"|'.*'|`.*`)$/.test(val)) varTypes.set(name, "str");
    else if (/^-?\d+(\.\d+)?$/.test(val)) varTypes.set(name, "num");
    else if (/^(?:True|False|true|false)$/.test(val)) varTypes.set(name, "bool");
    else if (/^(?:None|null|undefined)$/.test(val)) varTypes.set(name, "nullish");
    else if (/^\[.*\]$/.test(val)) varTypes.set(name, "list");
    else if (/^\{.*\}$/.test(val)) varTypes.set(name, "obj");
    else varTypes.delete(name);
  }

  function analyze(code, selectedLang) {
    const findings = [];
    const seen = new Set();
    const raw = (code || "").replace(/\r\n/g, "\n");

    if (!raw.trim()) {
      return {
        detected: { lang: "unknown", label: "Empty", confidence: 0 },
        summary: { errors: 0, warnings: 0, total: 0 },
        findings
      };
    }

    const detector = window.DiffDetector || {
      detectLanguage: () => ({ lang: "text", label: "Plain Text", confidence: 50 })
    };
    const detected = detector.detectLanguage(raw);
    const effectiveLang = selectedLang === "auto" ? detected.lang : selectedLang;

    if (
      selectedLang !== "auto" &&
      detected.lang !== "unknown" &&
      detected.lang !== selectedLang &&
      detected.confidence >= 70
    ) {
      pushFinding(
        findings,
        seen,
        "warn",
        1,
        "LANG001",
        "Language mismatch suggestion",
        `Selected "${selectedLang}", but pattern matches ${detected.label} (${detected.confidence}% confidence).`
      );
    }

    if (effectiveLang === "json") {
      try {
        JSON.parse(raw);
      } catch (err) {
        pushFinding(findings, seen, "err", 1, "SYN001", "SyntaxError: invalid JSON", err.message);
      }
    }

    if (effectiveLang === "javascript") {
      try {
        new Function(raw);
      } catch (err) {
        pushFinding(findings, seen, "err", 1, "SYN_JS", err.name || "SyntaxError", err.message);
      }
    }

    const lines = raw.split("\n");
    const stack = [];
    const closeMap = { ")": "(", "]": "[", "}": "{" };
    const varTypes = new Map();
    const seenDictKeys = new Map();

    let sawSpaces = false;
    let sawTabs = false;
    let inBlockComment = false;
    let inTripleQuote = null;

    lines.forEach((line, idx) => {
      const ln = idx + 1;
      const leading = (line.match(/^([ \t]+)/) || ["", ""])[1];
      const trimmed = line.trim();

      let work = line;
      if (inBlockComment) {
        const endIdx = work.indexOf("*/");
        if (endIdx === -1) return;
        work = work.slice(endIdx + 2);
        inBlockComment = false;
      }
      while (work.includes("/*")) {
        const startIdx = work.indexOf("/*");
        const endIdx = work.indexOf("*/", startIdx + 2);
        if (endIdx === -1) {
          work = work.slice(0, startIdx);
          inBlockComment = true;
          break;
        }
        work = work.slice(0, startIdx) + " " + work.slice(endIdx + 2);
      }

      if (effectiveLang === "python") {
        const tripleMatches = work.match(/("""|''')/g);
        if (tripleMatches) {
          for (const q of tripleMatches) {
            if (!inTripleQuote) inTripleQuote = q;
            else if (inTripleQuote === q) inTripleQuote = null;
          }
          if (inTripleQuote) return;
        } else if (inTripleQuote) {
          return;
        }
      }

      if (!trimmed) return;

      if (leading.includes(" ")) sawSpaces = true;
      if (leading.includes("\t")) sawTabs = true;

      if (effectiveLang === "python" && leading.includes(" ") && leading.length % 4 !== 0) {
        pushFinding(findings, seen, "warn", ln, "IND001", "IndentationError risk", `Found ${leading.length} leading spaces; Python blocks normally use multiples of 4.`);
      }

      const codeOnly = stripStringsAndComments(work);

      const declMatch = codeOnly.match(/^\s*(?:const|let|var)\s+([a-zA-Z_$][\w$]*)\s*(?::[^=]+)?=\s*(.+?);?\s*$/);
      const pyAssignMatch = effectiveLang === "python" ? codeOnly.match(/^\s*([a-zA-Z_]\w*)\s*=\s*(.+)$/) : null;

      if (declMatch) {
        inferType(declMatch[1], declMatch[2], varTypes);
      } else if (pyAssignMatch && !codeOnly.includes("==")) {
        inferType(pyAssignMatch[1], pyAssignMatch[2], varTypes);
      }

      const keyMatch = trimmed.match(/^["']([a-zA-Z0-9_-]+)["']\s*:/);
      if (keyMatch) {
        const depth = stack.length;
        const bucket = seenDictKeys.get(depth) || new Set();
        if (bucket.has(keyMatch[1])) {
          pushFinding(findings, seen, "warn", ln, "LOG001", "Duplicate key", `Key "${keyMatch[1]}" appears more than once in the same scope.`);
        }
        bucket.add(keyMatch[1]);
        seenDictKeys.set(depth, bucket);
      }

      if (/("[^"]*"|'[^']*')\s*\+\s*\d+|\d+\s*\+\s*("[^"]*"|'[^']*')/.test(codeOnly)) {
        pushFinding(findings, seen, "err", ln, "TYP001", "TypeError risk: string + number", "Mixing string and number with '+' can fail or coerce unexpectedly.");
      }

      for (const [name, typ] of varTypes.entries()) {
        const addNum = new RegExp(`\\b${name}\\b\\s*\\+\\s*\\d+|\\d+\\s*\\+\\s*\\b${name}\\b`);
        if (typ === "str" && addNum.test(codeOnly)) {
          pushFinding(findings, seen, "err", ln, "TYP002", "TypeError risk: str with number", `'${name}' looks like a string and is added with a number.`);
        }
        if (typ === "nullish" && new RegExp(`\\b${name}\\s*(?:\\.|\\[|\\()`).test(codeOnly)) {
          pushFinding(findings, seen, "err", ln, "TYP003", "TypeError risk: null/None dereference", `'${name}' is None/null/undefined before member or call access.`);
        }
        if (typ === "num" && new RegExp(`\\b(?:len|push|pop|map|filter|split)\\s*\\(\\s*${name}\\s*\\)|\\b${name}\\s*\\.\\s*(?:map|filter|push|split|trim)\\b`).test(codeOnly)) {
          pushFinding(findings, seen, "err", ln, "TYP004", "TypeError risk: wrong type for operation", `'${name}' looks like a number, used as sequence/string/object.`);
        }
        if (typ === "bool" && new RegExp(`\\b${name}\\s*\\(`).test(codeOnly)) {
          pushFinding(findings, seen, "err", ln, "TYP005", "TypeError: boolean is not callable", `'${name}' is a boolean and cannot be called.`);
        }
      }

      if (/\b(?:None|null|undefined)\s*(?:\(|\[|\.\w+)/.test(codeOnly)) {
        pushFinding(findings, seen, "err", ln, "TYP006", "TypeError: nullish access/call", "Calling or reading properties on None/null/undefined.");
      }
      if (/\b\d+\s*\(/.test(codeOnly)) {
        pushFinding(findings, seen, "err", ln, "TYP007", "TypeError: literal is not callable", "Numeric literal followed by '('.");
      }

      if (/\/\s*0(?:\D|$)|%\s*0(?:\D|$)/.test(codeOnly)) {
        pushFinding(findings, seen, "err", ln, "RUN001", "ZeroDivisionError risk", "Division or modulo by zero.");
      }
      if (/\bappend\s*\(/.test(codeOnly) && effectiveLang === "javascript") {
        pushFinding(findings, seen, "err", ln, "RUN002", "AttributeError/TypeError hint", "JavaScript arrays use .push(), not .append().");
      }
      if (/\bconsole\.log\b/.test(codeOnly) && effectiveLang === "python") {
        pushFinding(findings, seen, "err", ln, "NAM001", "NameError hint", "console.log is JavaScript; Python uses print().");
      }
      if (effectiveLang === "python" && /^(?:def|class|if|elif|else|for|while|try|except|finally|with)\b.*[^:]$/.test(trimmed) && !trimmed.startsWith("#")) {
        pushFinding(findings, seen, "err", ln, "SYN002", "SyntaxError: missing colon", "Python block header is missing ':' at the end.");
      }
      if (/\bdef\s+\w+\([^)]*=\s*(?:\[\]|\{\})/.test(codeOnly)) {
        pushFinding(findings, seen, "warn", ln, "LOG002", "Logic bug: mutable default", "Python default [] or {} persists across calls.");
      }
      if (/\b(?:if|while)\s*\([^)]*[^=!<>]=[^=][^)]*\)/.test(codeOnly)) {
        pushFinding(findings, seen, "warn", ln, "LOG003", "Logic bug: assignment in condition", "Single '=' inside condition instead of comparison.");
      }
      if ((effectiveLang === "javascript" || effectiveLang === "typescript") && /[^=!]==[^=]/.test(codeOnly)) {
        pushFinding(findings, seen, "warn", ln, "LOG004", "Coercion risk: loose equality", "Prefer '===' over '=='.");
      }
      if (/<=[^;]*\.length|\brange\s*\(\s*len\s*\([^)]+\)\s*\+\s*1\s*\)/.test(codeOnly)) {
        pushFinding(findings, seen, "warn", ln, "LOG005", "IndexError / off-by-one risk", "Boundary exceeds length by 1.");
      }
      if (/\bwhile\s*\(\s*(?:true|True|1)\s*\)/.test(codeOnly) && !/\bbreak\b/.test(raw)) {
        pushFinding(findings, seen, "warn", ln, "LOG006", "Logic risk: potential infinite loop", "Infinite loop condition with no visible break.");
      }
      if (/^\s*(?:return|throw)\b/.test(trimmed) && lines[idx + 1]) {
        const nextTrim = lines[idx + 1].trim();
        if (nextTrim && !/^(?:except|finally|elif|else|catch|case|default|\}|\]|\))/.test(nextTrim)) {
          pushFinding(findings, seen, "warn", ln + 1, "LOG007", "Unreachable code", "Statements immediately after return/throw will not run.");
        }
      }
      if (/\b(?:fetch|axios)\s*\(/.test(codeOnly) && !/await\b/.test(codeOnly) && !/\.then\s*\(/.test(codeOnly)) {
        pushFinding(findings, seen, "warn", ln, "ASY001", "Async logic warning", "Async call without await or .then().");
      }

      for (const ch of codeOnly) {
        if (ch === "(" || ch === "[" || ch === "{") {
          stack.push({ ch, ln });
        } else if (closeMap[ch]) {
          const top = stack.pop();
          if (!top || top.ch !== closeMap[ch]) {
            pushFinding(findings, seen, "err", ln, "SYN004", "SyntaxError: unmatched bracket", `Unexpected '${ch}' on line ${ln}.`);
          }
        }
      }
    });

    if (sawSpaces && sawTabs) {
      pushFinding(findings, seen, "err", 1, "TAB001", "TabError: mixed indentation", "Spaces and tabs are mixed in the file.");
    }
    if (inTripleQuote) {
      pushFinding(findings, seen, "err", lines.length, "SYN005", "SyntaxError: unclosed docstring", `Unclosed ${inTripleQuote}.`);
    }
    stack.forEach((item) => {
      pushFinding(findings, seen, "err", item.ln, "SYN006", "SyntaxError: unclosed bracket", `'${item.ch}' opened on line ${item.ln} was never closed.`);
    });

    const errors = findings.filter((f) => f.level === "err").length;
    const warnings = findings.filter((f) => f.level === "warn").length;

    return {
      detected,
      summary: { errors, warnings, total: findings.length },
      findings
    };
  }

  return { analyze };
})();