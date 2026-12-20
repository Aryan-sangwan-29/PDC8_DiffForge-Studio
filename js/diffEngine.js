window.DiffEngine = (function () {
  function prepareLines(text, opts) {
    let lines = (text || "").replace(/\r\n/g, "\n").split("\n");
    if (opts.trimEnd) lines = lines.map((l) => l.replace(/[ \t]+$/g, ""));
    if (opts.skipBlank) lines = lines.filter((l) => l.trim().length > 0);
    return lines;
  }

  function diffLines(leftText, rightText, opts = {}) {
    const a = prepareLines(leftText, opts);
    const b = prepareLines(rightText, opts);
    const m = a.length, n = b.length;
    const dp = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));

    for (let i = m - 1; i >= 0; i--) {
      for (let j = n - 1; j >= 0; j--) {
        dp[i][j] = a[i] === b[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }

    const rows = [];
    let i = 0, j = 0, leftNo = 1, rightNo = 1;
    while (i < m && j < n) {
      if (a[i] === b[j]) { rows.push({ kind: "eq", leftNo: leftNo++, rightNo: rightNo++, text: a[i] }); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { rows.push({ kind: "del", leftNo: leftNo++, rightNo: "", text: a[i] }); i++; }
      else { rows.push({ kind: "add", leftNo: "", rightNo: rightNo++, text: b[j] }); j++; }
    }
    while (i < m) rows.push({ kind: "del", leftNo: leftNo++, rightNo: "", text: a[i++] });
    while (j < n) rows.push({ kind: "add", leftNo: "", rightNo: rightNo++, text: b[j++] });
    return rows;
  }

  return { diffLines };
})();