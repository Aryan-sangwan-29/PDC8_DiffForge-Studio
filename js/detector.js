window.DiffDetector = (function () {
  const rules = [
    { lang: "python", weight: 2, re: /^\s*(def |class |import |from .+ import |elif |except |if __name__ ==)/m },
    { lang: "javascript", weight: 3, re: /\b(const |let |var |=>|console\.log|document\.|window\.|export default|async function|addEventListener|localStorage)\b/ },
    { lang: "typescript", weight: 3, re: /\b(interface |type \w+\s*=|:\s*(string|number|boolean|void)\b|as \w+)/ },
    { lang: "cpp", weight: 3, re: /(#include\s*<|std::|cout\s*<<|cin\s*>>|nullptr|vector<)/ },
    { lang: "java", weight: 3, re: /\b(public class |System\.out\.println|static void main|import java\.)/ },
    { lang: "sql", weight: 3, re: /\b(SELECT |INSERT INTO |UPDATE |DELETE FROM |CREATE TABLE |JOIN )\b/i },
    { lang: "html", weight: 3, re: /<!DOCTYPE html|<html\b|<head\b|<body\b|<div\b|<script\b/i },
    { lang: "json", weight: 3, re: /^\s*[\{\[]\s*"[\w-]+"?\s*:/ }
  ];

  function stripStrings(text) {
    return text
      .replace(/`[\s\S]*?`/g, '""')
      .replace(/"(?:\\.|[^"\\])*"/g, '""')
      .replace(/'(?:\\.|[^'\\])*'/g, "''");
  }

  function detectLanguage(code) {
    const text = (code || "").trim();
    if (!text) return { lang: "unknown", label: "Empty", confidence: 0 };

    if (text.startsWith("{") || text.startsWith("[")) {
      try {
        JSON.parse(text);
        return { lang: "json", label: "JSON", confidence: 99 };
      } catch {}
    }

    const stripped = stripStrings(text);
    const scores = {};

    for (const r of rules) {
      const target = r.lang === "html" ? stripped : text;
      if (r.re.test(target)) {
        scores[r.lang] = (scores[r.lang] || 0) + r.weight;
      }
    }

    if (scores.javascript && /document\.getElementById|window\.\w+|=>/.test(text)) {
      scores.javascript += 3;
    }

    const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
    if (!sorted.length) {
      return { lang: "text", label: "Plain Text / Generic", confidence: 45 };
    }

    const [topLang, topScore] = sorted[0];
    const conf = Math.min(97, 55 + topScore * 12);
    const labels = {
      python: "Python",
      javascript: "JavaScript",
      typescript: "TypeScript",
      cpp: "C / C++",
      java: "Java",
      sql: "SQL",
      html: "HTML",
      json: "JSON"
    };

    return { lang: topLang, label: labels[topLang] || topLang, confidence: conf };
  }

  return { detectLanguage };
})();