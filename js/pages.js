window.DiffPages = (function () {
  const historyKey = "diffForgeAuditsV1";

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function getHistory() {
    try {
      const parsed = JSON.parse(localStorage.getItem(historyKey) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function setHistory(list) {
    localStorage.setItem(historyKey, JSON.stringify(list.slice(0, 100)));
  }

  function saveAuditRecord(entry) {
    const list = getHistory();
    list.unshift({
      id: "AUD-" + Date.now().toString(36).toUpperCase(),
      createdAt: new Date().toLocaleString(),
      ...entry
    });
    setHistory(list);
  }

  function renderFindings(containerId, findings) {
    const el = document.getElementById(containerId);
    if (!el) return;
    if (!findings.length) {
      el.innerHTML = `<div class="findingRow"><span class="pillOk">Clean</span><div>No indentation, bracket, type, or logic risks detected.</div></div>`;
      return;
    }
    el.innerHTML = findings
      .map((f) => {
        const cls = f.level === "err" ? "pillErr" : "pillWarn";
        const tag = f.level === "err" ? "Error" : "Logic / Style";
        const codeTag = f.code ? ` [${escapeHtml(f.code)}]` : "";
        return `<div class="findingRow"><span class="${cls}">${tag}</span><div><strong>Line ${f.line}${codeTag}: ${escapeHtml(f.title)}</strong> — ${escapeHtml(f.detail)}</div></div>`;
      })
      .join("");
  }

  function renderDiff(containerId, statsId, rows) {
    const el = document.getElementById(containerId);
    const statEl = document.getElementById(statsId);
    if (!el) return;
    let added = 0;
    let removed = 0;
    el.innerHTML = rows
      .map((r) => {
        if (r.kind === "add") added++;
        if (r.kind === "del") removed++;
        const rowCls = r.kind === "add" ? "diffAdd" : r.kind === "del" ? "diffDel" : "";
        const mark = r.kind === "add" ? "+" : r.kind === "del" ? "-" : " ";
        return `<div class="diffRow ${rowCls}"><span class="diffNum">${r.leftNo}</span><span class="diffNum">${r.rightNo}</span><span>${mark}</span><span>${escapeHtml(r.text)}</span></div>`;
      })
      .join("");
    if (statEl) statEl.textContent = `+${added} added / -${removed} removed`;
  }

  function renderBulletCard(containerId, items) {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.innerHTML = `<ul class="pointList">${items.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ul>`;
  }

  function renderPatchPreview(patchResult) {
    const box = document.getElementById("patchPreviewBox");
    const status = document.getElementById("patchStatus");
    if (!box) return;

    if (!patchResult || !patchResult.hasChanges) {
      if (status) status.textContent = "0 suggested fixes";
      box.innerHTML = `<div class="findingRow"><span class="pillOk">Clean</span><div>No auto-fix changes needed for current rules.</div></div>`;
      return;
    }

    if (status) status.textContent = `${patchResult.changes.length} suggested fix(es)`;
    box.innerHTML = patchResult.changes
      .map(
        (c) => `
        <div class="patchItem">
          <div><span class="pillWarn">${escapeHtml(c.rule)}</span> <strong>Line ${c.line}:</strong> ${escapeHtml(c.label)}</div>
          <div class="patchBefore">- ${escapeHtml(c.before)}</div>
          <div class="patchAfter">+ ${escapeHtml(c.after)}</div>
        </div>`
      )
      .join("");
  }

  function initStudio() {
    const codeBox = document.getElementById("singleCode");
    const langSel = document.getElementById("langSelect");
    const suggestEl = document.getElementById("detectSuggestion");
    const levelBadge = document.getElementById("coderLevelBadge");
    const scoreNumEl = document.getElementById("scoreNumber");
    const chipsEl = document.getElementById("scoreChips");
    const formulaEl = document.getElementById("scoreFormula");
    let latestPatch = null;

    function runSingleAudit(persist) {
      const snippet = codeBox.value;
      const result = window.CodeAnalyzer.analyze(snippet, langSel.value);
      const det = result.detected || { label: "Unknown", confidence: 0 };
      const evalRes = window.CoderLevelEvaluator.evaluate(snippet, result);

      suggestEl.textContent = `Language: ${det.label} (${det.confidence}% confidence)`;

      if (levelBadge) {
        levelBadge.textContent = `${evalRes.level}`;
        levelBadge.className =
          evalRes.level === "Pro" ? "pillOk" : evalRes.level === "Beginner" ? "pillErr" : "pillWarn";
      }

      if (scoreNumEl) scoreNumEl.textContent = String(evalRes.score);
      if (chipsEl) {
        chipsEl.innerHTML = [
          `<span class="metricChip">Naming ${evalRes.naming.score}/100</span>`,
          `<span class="metricChip">Functions ${evalRes.functions.score}/100</span>`,
          `<span class="metricChip">${evalRes.errors} Errors</span>`,
          `<span class="metricChip">${evalRes.warnings} Warnings</span>`
        ].join("");
      }
      if (formulaEl) formulaEl.textContent = evalRes.breakdown;

      renderBulletCard("goodPointsBox", evalRes.goodPoints);
      renderBulletCard("limitationsBox", evalRes.limitations);
      renderFindings("studioFindings", result.findings || []);

      if (persist) {
        saveAuditRecord({
          page: "Studio",
          language: det.label,
          level: evalRes.level,
          languageLabel: `${det.label} (${evalRes.level})`,
          issuesCount: (result.findings || []).length,
          errorsCount: evalRes.errors,
          preview: snippet.slice(0, 140)
        });
      }
    }

    document.getElementById("runStudioBtn").addEventListener("click", () => runSingleAudit(true));

    document.getElementById("previewFixesBtn").addEventListener("click", () => {
      if (!window.CodePatcher) return;
      latestPatch = window.CodePatcher.buildPatch(codeBox.value, langSel.value);
      renderPatchPreview(latestPatch);
    });

    document.getElementById("applyFixesBtn").addEventListener("click", () => {
      if (!window.CodePatcher) return;
      latestPatch = latestPatch || window.CodePatcher.buildPatch(codeBox.value, langSel.value);
      if (!latestPatch.hasChanges) {
        renderPatchPreview(latestPatch);
        return;
      }
      codeBox.value = latestPatch.patchedCode;
      renderPatchPreview({ hasChanges: false, changes: [] });
      if (document.getElementById("patchStatus")) {
        document.getElementById("patchStatus").textContent = "Fixes applied. Click Run Audit to re-score.";
      }
      latestPatch = null;
    });

    document.getElementById("loadSampleBtn").addEventListener("click", () => {
      codeBox.value =
        "def collect_items(items, bucket=[]):  \n" +
        "    if items == None:\n" +
        "        return bucket\n" +
        "    return items\n";
      latestPatch = null;
      suggestEl.textContent = "Sample loaded. Click Preview Fixes or Run Audit.";
    });
  }

  function mergeImportedRecords(existing, incoming) {
    const map = new Map();
    for (const item of existing) {
      if (item && item.id) map.set(item.id, item);
    }
    for (const item of incoming) {
      if (!item || typeof item !== "object") continue;
      const normalized = {
        id: item.id || "IMP-" + Math.random().toString(36).slice(2, 8).toUpperCase(),
        createdAt: item.createdAt || new Date().toLocaleString(),
        page: item.page || "Imported",
        language: item.language || "Unknown",
        level: item.level || "",
        languageLabel: item.languageLabel || item.language || "Unknown",
        issuesCount: Number(item.issuesCount || 0),
        errorsCount: Number(item.errorsCount || 0),
        preview: String(item.preview || "")
      };
      map.set(normalized.id, normalized);
    }
    return Array.from(map.values());
  }

  function initHistory() {
    const box = document.getElementById("historyList");
    const countEl = document.getElementById("historyCount");
    const searchEl = document.getElementById("historySearch");
    const langEl = document.getElementById("languageFilter");
    const levelEl = document.getElementById("levelFilter");
    const fileInput = document.getElementById("importJsonInput");

    function renderFiltered() {
      const all = getHistory();
      const q = (searchEl ? searchEl.value : "").trim().toLowerCase();
      const langVal = langEl ? langEl.value : "all";
      const levelVal = levelEl ? levelEl.value : "all";

      const filtered = all.filter((item) => {
        const langText = String(item.language || item.languageLabel || "");
        const levelText = String(item.level || "");
        const hay = `${item.id || ""} ${langText} ${levelText} ${item.preview || ""}`.toLowerCase();

        if (q && !hay.includes(q)) return false;
        if (langVal !== "all" && !langText.toLowerCase().includes(langVal.toLowerCase())) return false;

        if (levelVal === "errorsOnly") {
          const errCount = Number(item.errorsCount ?? item.issuesCount ?? 0);
          if (errCount <= 0) return false;
        } else if (levelVal !== "all") {
          const matchesLevel =
            levelText.toLowerCase() === levelVal.toLowerCase() ||
            langText.toLowerCase().includes(`(${levelVal.toLowerCase()})`);
          if (!matchesLevel) return false;
        }
        return true;
      });

      if (countEl) countEl.textContent = `Showing ${filtered.length} of ${all.length} saved audits`;
      if (!box) return;

      if (!filtered.length) {
        box.innerHTML = `<div class="findingRow"><span class="pillWarn">No Match</span><div>No saved audits match the active filter.</div></div>`;
        return;
      }

      box.innerHTML = filtered
        .map((item) => {
          const badge = escapeHtml(item.languageLabel || item.language || "Audit");
          const errInfo = item.errorsCount ? ` · ${item.errorsCount} errors` : "";
          return `<div class="findingRow"><span class="pillOk">${badge}</span><div><strong>${escapeHtml(item.id)}</strong> · ${escapeHtml(item.createdAt)} · ${item.issuesCount} findings${errInfo}<br/><span class="heroSub">${escapeHtml(item.preview)}</span></div></div>`;
        })
        .join("");
    }

    document.getElementById("applyFilterBtn").addEventListener("click", renderFiltered);
    document.getElementById("resetFilterBtn").addEventListener("click", () => {
      if (searchEl) searchEl.value = "";
      if (langEl) langEl.value = "all";
      if (levelEl) levelEl.value = "all";
      renderFiltered();
    });

    document.getElementById("importJsonBtn").addEventListener("click", () => {
      if (fileInput) fileInput.click();
    });

    if (fileInput) {
      fileInput.addEventListener("change", () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result || "[]"));
            const incoming = Array.isArray(parsed) ? parsed : [];
            const merged = mergeImportedRecords(getHistory(), incoming);
            setHistory(merged);
            renderFiltered();
          } catch {
            if (box) {
              box.innerHTML = `<div class="findingRow"><span class="pillErr">Error</span><div>Invalid JSON file. Expected an array of audit records.</div></div>`;
            }
          }
          fileInput.value = "";
        };
        reader.readAsText(file);
      });
    }

    document.getElementById("clearHistoryBtn").addEventListener("click", () => {
      localStorage.removeItem(historyKey);
      renderFiltered();
    });

    document.getElementById("exportJsonBtn").addEventListener("click", () => {
      const list = getHistory();
      const blob = new Blob([JSON.stringify(list, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "diffforge-audits.json";
      a.click();
      URL.revokeObjectURL(url);
    });

    renderFiltered();
  }

  return { initStudio, initHistory, renderFindings, renderDiff, saveAuditRecord };
})();