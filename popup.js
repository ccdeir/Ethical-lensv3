// Ethical Lens — popup.js (merged: bestui UI + ragai functionality)

const METRIC_LABELS = {
  laborConditions: { label: "Labor Conditions", icon: "👷" },
  environment:     { label: "Environment",      icon: "🌱" },
  corruption:      { label: "Corruption",       icon: "⚖️" }
};

function scoreColor(pct) {
  if (pct >= 90) return "critical";
  if (pct >= 65) return "red";
  if (pct >= 40) return "amber";
  return "green";
}
function colorHex(c) {
  if (c === "critical") return "#8B0000";
  if (c === "red")      return "#D85A30";
  if (c === "amber")    return "#BA7517";
  return "#3B6D11";
}
function arcOffset(pct) { return 427.26 - (pct / 100) * 427.26; }

function tagClass(tag) {
  if (!tag) return "tag-general";
  const t = tag.toLowerCase();
  if (t.includes("labor") || t.includes("worker") || t.includes("condition")) return "tag-labor";
  if (t.includes("environ")) return "tag-environment";
  if (t.includes("corrupt") || t.includes("tax") || t.includes("fraud")) return "tag-corruption";
  return "tag-general";
}

function renderScore(company) {
  const pct = company.overall;
  const color = scoreColor(pct);
  const hex = colorHex(color);

  document.getElementById("companyIcon").textContent = company.icon || "🛒";
  document.getElementById("scoreNum").textContent = pct + "%";
  document.getElementById("scoreNum").style.fill = hex;
  document.getElementById("scoreVerdict").textContent = company.verdict || "";
  document.getElementById("scoreVerdict").style.fill = hex;

  const arc = document.getElementById("scoreArc");
  arc.setAttribute("stroke", hex);
  setTimeout(() => {
    arc.style.transition = "stroke-dashoffset 1.2s ease";
    arc.setAttribute("stroke-dashoffset", arcOffset(pct));
  }, 50);

  const summary = document.getElementById("scoreSummary");
  if (summary && company.summary) {
    summary.textContent = company.summary;
    // Show toggle button only if text is taller than the collapsed cap
    requestAnimationFrame(() => {
      const btn = document.getElementById("summaryToggleBtn");
      if (summary.scrollHeight > summary.clientHeight + 2) {
        btn.style.display = "inline";
        btn.onclick = () => {
          const isCollapsed = summary.classList.toggle("el-summary-collapsed");
          btn.textContent = isCollapsed ? " [Read more]" : " [Read less]";
        };
      }
    });
  }
}

function renderMetrics(metrics) {
  const container = document.getElementById("metricsList");
  container.innerHTML = "";
  for (const [key, info] of Object.entries(METRIC_LABELS)) {
    const val = metrics ? metrics[key] : null;
    const div = document.createElement("div");
    div.className = "el-metric";
    if (val === null || val === undefined) {
      // No article evidence for this metric
      div.innerHTML = `
        <span class="el-metric-icon">${info.icon}</span>
        <span class="el-metric-name">${info.label}</span>
        <span class="el-metric-nodata">No data from articles</span>
      `;
    } else {
      const color = scoreColor(val);
      div.innerHTML = `
        <span class="el-metric-icon">${info.icon}</span>
        <span class="el-metric-name">${info.label}</span>
        <div class="el-metric-bar-wrap">
          <div class="el-metric-bar bar-${color}" style="width:${val}%"></div>
        </div>
        <span class="el-metric-score score-${color}">${val}%</span>
      `;
    }
    container.appendChild(div);
  }
}

function renderArticles(sources) {
  const container = document.getElementById("articlesList");
  container.innerHTML = "";
  if (!sources || sources.length === 0) {
    container.innerHTML = `<p style="font-size:12px;color:#999;padding:8px 0;">No sources retrieved — scores reflect insufficient data.</p>`;
    return;
  }
  sources.forEach(a => {
    const el = document.createElement("a");
    el.className = "el-article";
    el.href = a.url || "#";
    el.target = "_blank";
    el.rel = "noopener noreferrer";
    const excerptHtml = a.excerpt
      ? `<div class="el-article-excerpt">${a.excerpt}</div>`
      : "";
    el.innerHTML = `
      <div class="el-article-source">${a.source || ""} · ${a.year || ""}</div>
      <div class="el-article-title">${a.title}</div>
      ${excerptHtml}
      <span class="el-article-tag ${tagClass(a.tag)}">${a.tag || "General"}</span>
    `;
    container.appendChild(el);
  });
}

function renderAlternatives(alts) {
  const container = document.getElementById("alternativesList");
  container.innerHTML = "";
  if (!alts || alts.length === 0) {
    container.innerHTML = `<p style="font-size:12px;color:#999;padding:8px 0;">No alternatives found.</p>`;
    return;
  }
  alts.forEach(alt => {
    const div = document.createElement(alt.url ? "a" : "div");
    div.className = "el-alt-card";
    if (alt.url) {
      div.href = alt.url;
      div.target = "_blank";
      div.rel = "noopener noreferrer";
    }
    div.innerHTML = `
      <div class="el-alt-top">
        <div class="el-alt-logo" style="background:${alt.color}">${alt.icon}</div>
        <div>
          <div class="el-alt-name">${alt.name}</div>
          <div class="el-alt-cat">${alt.category}</div>
        </div>
        <span class="el-alt-badge ${alt.score <= 25 ? "badge-great" : "badge-ok"}">${alt.score}% unethical</span>
      </div>
      <div class="el-alt-why">${alt.why}</div>
      <div class="el-alt-tags">${alt.tags.map(t => `<span class="el-alt-tag">${t}</span>`).join("")}</div>
    `;
    container.appendChild(div);
  });
}

document.addEventListener("DOMContentLoaded", async () => {

  // Footer date
  const fd = document.getElementById("footerDate");
  if (fd) fd.textContent = new Date().toLocaleString("default", { month: "short", year: "numeric" });

  // Get domain from active tab
  let domain = "";
  let companyNameFallback = "";
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    domain = new URL(tab.url).hostname.replace("www.", "");
    companyNameFallback = domain.split(".")[0].replace(/-/g," ").replace(/\b\w/g,c=>c.toUpperCase());
  } catch (e) {
    console.error("Failed to get tab url", e);
  }

  document.getElementById("companyName").textContent = companyNameFallback;
  document.getElementById("companySub").textContent = domain || "Unknown site";

  if (!domain) {
    document.getElementById("notFoundState").style.display = "block";
    return;
  }

  // Show loading state
  document.getElementById("loadingState").style.display = "block";


  // Send message to background script — full RAG pipeline runs there
  const getPageAndEvaluate = async () => {
    let productName = null;
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab.id) {
        const pageInfo = await new Promise((resolve) => {
          chrome.tabs.sendMessage(tab.id, { type: "GET_PAGE_INFO" }, (res) => {
            if (chrome.runtime.lastError) resolve(null);
            else resolve(res);
          });
        });
        if (pageInfo) {
          productName = pageInfo.productName;
          if (pageInfo.company) companyNameFallback = pageInfo.company;
        }
      }
    } catch (e) {
      console.warn("Could not get product info from content script", e);
    }

    if (!productName) {
      document.getElementById("loadingState").style.display = "none";
      document.getElementById("productNotFoundState").style.display = "block";
      document.getElementById("companyName").textContent = companyNameFallback;
      return;
    }

    chrome.runtime.sendMessage({ type: "EVALUATE_COMPANY", domain, productName }, (response) => {
      document.getElementById("loadingState").style.display = "none";

      if (response?.error === "Missing API Key") {
        document.getElementById("apiKeyState").style.display = "block";
        return;
      }

      if (response?.error || !response?.success || !response?.data) {
        document.getElementById("notFoundState").style.display = "block";
        const errSub = document.getElementById("errorSub");
        if (errSub && response?.error) errSub.textContent = response.error;
        return;
      }

      const company = response.data;
      document.getElementById("companyName").textContent = company.name || companyNameFallback;

      // No articles could be retrieved — show the insufficient data state
      if (company.insufficient) {
        document.getElementById("companySub").textContent = domain;
        const sub = document.getElementById("insufficientSub");
        if (sub && company.summary) sub.textContent = company.summary;
        document.getElementById("insufficientState").style.display = "block";
        return;
      }

      // Show product name if available
      const displaySub = productName ? `${productName}` : `${domain} \u00b7 Product page`;
      document.getElementById("companySub").textContent = displaySub;
      document.getElementById("scoreSection").style.display = "flex";

      // Show how many real articles were read by the RAG pipeline
      const footerSource = document.getElementById("footerSource");
      if (footerSource) {
        const n = company.ragArticlesUsed ?? (company.sources?.length ?? "?");
        footerSource.textContent = `RAG \u00b7 ${n} articles`;
      }

      renderScore(company);
      renderMetrics(company.metrics || {});
      renderArticles(company.sources || []);
      renderAlternatives(company.alternatives || []);
    });
  };

  getPageAndEvaluate();

  document.getElementById("openOptionsBtn")?.addEventListener("click", () => {
    if (chrome.runtime.openOptionsPage) {
      chrome.runtime.openOptionsPage();
    } else {
      window.open(chrome.runtime.getURL('options.html'));
    }
  });

  // Read more / Read less
  const readMoreBtn = document.getElementById("readMoreBtn");
  const readLessBtn = document.getElementById("readLessBtn");
  const mainPanel   = document.getElementById("mainPanel");

  readMoreBtn?.addEventListener("click", () => {
    readMoreBtn.style.display = "none";
    mainPanel.classList.add("open");
  });

  readLessBtn?.addEventListener("click", () => {
    mainPanel.classList.remove("open");
    readMoreBtn.style.display = "block";
  });

  // Tabs
  document.querySelectorAll(".el-tab").forEach(tab => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".el-tab").forEach(t => t.classList.remove("active"));
      document.querySelectorAll(".el-tab-panel").forEach(p => p.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById(tab.dataset.tab).classList.add("active");
    });
  });
});
