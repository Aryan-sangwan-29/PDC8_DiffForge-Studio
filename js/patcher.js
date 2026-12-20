window.CodePatcher = (function () {
  function buildPatch(code, lang) {
    const raw = (code || "").replace(/\r\n/g, "\n");
    const lines = raw.split("\n");
    const changes = [];

    const patchedLines = lines.map((line, idx) => {
      const ln = idx + 1;
      let next = line;

      // 1. Trim trailing spaces / tabs
      const trimmedEnd = next.replace(/[ \t]+$/g, "");
      if (trimmedEnd !== next) {
        changes.push({
          line: ln,
          rule: "TRIM",
          label: "Trim trailing whitespace",
          before: next,
          after: trimmedEnd
        });
        next = trimmedEnd;
      }

      // 2. JS/TS loose equality (== -> ===), skipping ===, !==, !=
      if (lang === "javascript" || lang === "typescript" || lang === "auto") {
        const eqFixed = next.replace(/(^|[^=!<>])={2}(?!=)/g, "$1===");
        if (eqFixed !== next) {
          changes.push({
            line: ln,
            rule: "EQ3",
            label: "Strict equality (== to ===)",
            before: next,
            after: eqFixed
          });
          next = eqFixed;
        }
      }

      // 3. Python mutable default argument ([] / {} -> None)
      if (lang === "python" || lang === "auto") {
        const pyFixed = next.replace(
          /(\bdef\s+\w+\([^)]*\b\w+\s*=\s*)(\[\]|\{\})/g,
          "$1None"
        );
        if (pyFixed !== next) {
          changes.push({
            line: ln,
            rule: "PYDEF",
            label: "Replace mutable default with None",
            before: next,
            after: pyFixed
          });
          next = pyFixed;
        }
      }

      return next;
    });

    return {
      patchedCode: patchedLines.join("\n"),
      changes,
      hasChanges: changes.length > 0
    };
  }

  return { buildPatch };
})();