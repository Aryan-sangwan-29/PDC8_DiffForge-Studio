window.CoderLevelEvaluator = (function () {
  function extractNames(code) {
    const cleaned = (code || "")
      .replace(/\/\/.*$/gm, "")
      .replace(/#.*$/gm, "")
      .replace(/("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)/g, " ");

    const vars = [];
    const funcs = [];

    for (const m of cleaned.matchAll(/\b(?:const|let|var)\s+([a-zA-Z_$][\w$]*)/g)) {
      vars.push(m[1]);
    }
    for (const m of cleaned.matchAll(/^\s*([a-zA-Z_]\w*)\s*=(?!=)/gm)) {
      vars.push(m[1]);
    }
    for (const m of cleaned.matchAll(/\b(?:async\s+)?function\s+([a-zA-Z_$][\w$]*)|\bdef\s+([a-zA-Z_]\w*)/g)) {
      funcs.push(m[1] || m[2]);
    }

    return { vars, funcs };
  }

  function scoreNaming(vars, funcs) {
    const all = [...vars, ...funcs];
    if (!all.length) {
      return { score: 50, note: "No explicit variable or function names found." };
    }

    let badCount = 0;
    let goodCount = 0;

    for (const name of all) {
      const isLoopVar = ["i", "j", "k", "n"].includes(name);
      const isCryptic = /^(?:tmp|temp|foo|bar|baz|data1|val|x|y|z|a|b|c|asd|qwe)$/i.test(name);
      const isMeaningful =
        /^[a-z][a-zA-Z0-9]{3,}$|^[a-z]+(?:_[a-z0-9]+)+$|^[A-Z][a-zA-Z0-9]{2,}$/.test(name);

      if (isCryptic && !isLoopVar) badCount++;
      else if (isMeaningful) goodCount++;
    }

    const ratio = (goodCount - badCount * 1.4) / Math.max(1, all.length);
    const score = Math.max(10, Math.min(100, Math.round(62 + ratio * 38)));

    let note = "Balanced naming conventions.";
    if (score >= 80) note = "Clear, domain-aware identifiers and consistent casing.";
    else if (score < 50) note = "Heavy use of short, generic, or placeholder names.";

    return { score, note };
  }

  function scoreFunctions(code, funcs) {
    const text = code || "";
    let score = 50;
    const signals = [];
    const goodPoints = [];
    const risks = [];

    const fnCount =
      funcs.length +
      (text.match(/=>/g) || []).length +
      (text.match(/\bdef\s+/g) || []).length;

    if (fnCount >= 1) {
      score += 10;
      signals.push("Modular functions (+10)");
      goodPoints.push("Uses modular functions or arrow/def blocks instead of dumping everything inline.");
    } else {
      score -= 15;
      signals.push("No functions (-15)");
      risks.push("Flat snippet without reusable functions.");
    }

    if (/\b(?:try\s*\{|except\b|catch\s*\()/.test(text)) {
      score += 14;
      signals.push("Error handling (+14)");
      goodPoints.push("Includes explicit error handling blocks.");
    }
    if (/\b(?:async\s+function|async\s+def|await\s+|Promise\.all)/.test(text)) {
      score += 12;
      signals.push("Async flow (+12)");
      goodPoints.push("Uses async/await for asynchronous control flow.");
    }
    if (/\b(?:map|filter|reduce|enumerate|zip|dataclass|interface\s+|type\s+|typing)\b/.test(text)) {
      score += 10;
      signals.push("Typed/HOF patterns (+10)");
      goodPoints.push("Uses higher-order or typed/structured patterns.");
    }
    if (/\breturn\b/.test(text) && !/\b(?:global\s+|window\.[a-zA-Z_]+\s*=)/.test(text)) {
      score += 6;
      signals.push("Explicit return (+6)");
      goodPoints.push("Returns values explicitly instead of mutating globals.");
    }

    if (/\b(?:eval\s*\(|new\s+Function\s*\(|exec\s*\()/.test(text)) {
      score -= 20;
      signals.push("Dynamic exec (-20)");
      risks.push("Uses dynamic code execution (eval / Function / exec).");
    }
    if (/\bdef\s+\w+\([^)]*=\s*(?:\[\]|\{\})/.test(text)) {
      score -= 18;
      signals.push("Mutable default (-18)");
      risks.push("Has mutable default arguments in Python.");
    }
    if (/\bglobal\s+[a-zA-Z_]/.test(text)) {
      score -= 12;
      signals.push("Global mutation (-12)");
      risks.push("Mutates global state directly.");
    }

    score = Math.max(5, Math.min(100, score));
    return { score, signals, goodPoints, risks };
  }

  function evaluate(code, analyzerResult) {
    const raw = (code || "").trim();
    if (!raw) {
      return {
        level: "Unknown",
        score: 0,
        naming: { score: 0, note: "Paste a snippet first." },
        functions: { score: 0, signals: [], goodPoints: [], risks: [] },
        errors: 0,
        warnings: 0,
        penalty: 0,
        breakdown: "No snippet evaluated yet.",
        goodPoints: ["Run Audit to inspect positive code signals."],
        limitations: [
          "Static browser analyzer only; does not execute code in a sandbox.",
          "Cannot verify runtime API responses or cross-file types."
        ]
      };
    }

    const { vars, funcs } = extractNames(raw);
    const naming = scoreNaming(vars, funcs);
    const functions = scoreFunctions(raw, funcs);

    const summary = (analyzerResult && analyzerResult.summary) || { errors: 0, warnings: 0 };
    const namingPart = Number((naming.score * 0.35).toFixed(1));
    const funcPart = Number((functions.score * 0.45).toFixed(1));
    const penalty = summary.errors * 14 + summary.warnings * 5;

    const totalScore = Math.max(
      5,
      Math.min(100, Math.round(namingPart + funcPart + 20 - penalty))
    );

    let level = "Intermediate";
    if (totalScore >= 78 && summary.errors === 0) level = "Pro";
    else if (totalScore < 48 || summary.errors >= 2) level = "Beginner";

    const goodPoints = [...functions.goodPoints];
    if (naming.score >= 80) goodPoints.push(naming.note);
    if (summary.errors === 0) goodPoints.push("Zero hard syntax/bracket/type errors detected.");
    if (!goodPoints.length) goodPoints.push("Parsable snippet with baseline structure.");

    const limitations = [
      "Heuristic & regex-based: no full AST or cross-file type inference.",
      "Does not measure Big-O time/space complexity or real system design.",
      "Partial snippets (missing imports/declarations) can trigger false warnings like unreachable code.",
      ...functions.risks
    ];

    return {
      level,
      score: totalScore,
      naming,
      functions,
      errors: summary.errors,
      warnings: summary.warnings,
      penalty,
      breakdown: `(${naming.score} × 0.35 = ${namingPart}) + (${functions.score} × 0.45 = ${funcPart}) + 20 - ${penalty} = ${totalScore} / 100`,
      goodPoints,
      limitations
    };
  }

  return { evaluate };
})();