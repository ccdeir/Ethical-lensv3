// Ethical Lens — content.js (Floating Window - Precise UI Edition)

let windowInstance = null;

function isProductPage() {
  const buyButtonKeywords = ["add to cart", "add to bag", "buy now", "checkout", "panier", "ajouter au panier", "select size", "choisir une taille"];
  const buttons = Array.from(document.querySelectorAll("button, input[type='button'], input[type='submit'], a.button"));
  const hasBuyButton = buttons.some(b => {
    const text = (b.textContent || b.value || "").toLowerCase();
    return buyButtonKeywords.some(k => text.includes(k));
  });
  const priceSelectors = ["[class*='price']", "[id*='price']", "[itemprop='price']", ".a-price", ".pdp-price", ".current-price"];
  const hasPrice = document.querySelector(priceSelectors.join(","));
  const productMeta = document.querySelector('meta[property="og:type"][content="product"], meta[name="twitter:card"][content="product"], [itemtype*="Product"]');
  return hasBuyButton || hasPrice || !!productMeta;
}

function getPageInfo() {
  const hostname = window.location.hostname.replace("www.", "");
  let brand = null;
  let product = null;

  const brandSelectors = [
    { selector: "#bylineInfo", attr: null },
    { selector: ".po-brand .a-span9 span", attr: null },
    { selector: '[itemprop="brand"] [itemprop="name"]', attr: "content" },
    { selector: '[itemprop="brand"]', attr: "content" },
    { selector: 'meta[property="og:site_name"]', attr: "content" },
  ];
  for (const s of brandSelectors) {
    const el = document.querySelector(s.selector);
    if (el) {
      brand = s.attr ? el.getAttribute(s.attr) : el.textContent.trim();
      if (brand) break;
    }
  }
  if (!brand) {
    brand = hostname.split(".")[0].replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  }
  brand = brand.replace(/^Visit the\s+/i, "").replace(/\s+Store$/i, "").trim();

  if (isProductPage()) {
    const productSelectors = [
      { selector: "#productTitle", attr: null },
      { selector: "#pdp_product_title", attr: null },
      { selector: 'h1[data-qa="product-title"]', attr: null },
      { selector: ".product-detail-info__header-name", attr: null },
      { selector: "h1", attr: null },
      { selector: 'meta[property="og:title"]', attr: "content" },
      { selector: 'meta[name="twitter:title"]', attr: "content" },
    ];
    for (const s of productSelectors) {
      const el = document.querySelector(s.selector);
      if (el) {
        let name = s.attr ? el.getAttribute(s.attr) : el.textContent.trim();
        if (name) {
          const cleanName = name.toLowerCase();
          if (cleanName === brand.toLowerCase() || cleanName === hostname.toLowerCase()) continue;
          product = name;
          break;
        }
      }
    }
  }

  if (product) {
    product = product.split(" - ")[0].split(" | ")[0].split(" : ")[0].trim();
  }

  return { company: brand, domain: hostname, productName: product };
}

// ── Floating Window Creation ──────────────────────────────────────────────────

function createFloatingWindow() {
  if (windowInstance) {
    windowInstance.toggle();
    return;
  }

  const container = document.createElement("div");
  container.id = "ethical-lens-floating-root";
  document.body.appendChild(container);

  const shadow = container.attachShadow({ mode: "open" });

  const style = document.createElement("style");
  style.textContent = `
    @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=DM+Mono:wght@400;500&display=swap');
    
    :host {
      --bg: #ffffff;
      --bg-secondary: #f5f4f1;
      --text-primary: #1a1a1a;
      --text-secondary: #666;
      --text-tertiary: #999;
      --border: rgba(0,0,0,0.1);
      --red: #D85A30;
      --amber: #BA7517;
      --green: #3B6D11;
      --critical: #8B0000;
    }

    #floating-wrapper {
      position: fixed;
      bottom: 25px;
      right: 25px;
      width: 280px;
      max-height: 580px;
      background: var(--bg);
      color: var(--text-primary);
      box-shadow: 0 16px 48px rgba(0,0,0,0.2);
      border: 3px solid #000;
      border-radius: 12px;
      z-index: 2147483647;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      font-family: 'DM Sans', sans-serif;
      transition: opacity 0.2s, transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);
    }
    #floating-wrapper.hidden {
      opacity: 0;
      transform: translateY(20px) scale(0.95);
      pointer-events: none;
    }
    
    .el-close-btn {
      position: absolute;
      top: 10px;
      left: 10px;
      width: 24px;
      height: 24px;
      background: #000;
      color: #fff;
      border: none;
      border-radius: 50%;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 16px;
      z-index: 10;
      font-weight: bold;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }
    
    .el-spinner {
      width: 36px; height: 36px;
      border: 3px solid var(--bg-secondary);
      border-top-color: var(--text-primary);
      border-radius: 50%;
      animation: el-spin 0.75s linear infinite;
      margin: 0 auto;
    }
    @keyframes el-spin { to { transform: rotate(360deg); } }
    
    .el-body { padding: 18px 16px 16px; display: flex; flex-direction: column; align-items: center; gap: 14px; overflow-y: auto; flex: 1; }
    .el-company-row { display: flex; align-items: center; gap: 9px; width: 100%; }
    .el-company-icon { width: 30px; height: 30px; background: #f0f0f0; border-radius: 7px; display: flex; align-items: center; justify-content: center; font-size: 15px; flex-shrink: 0; }
    .el-company-name { font-size: 14px; font-weight: 600; color: var(--text-primary); }
    .el-company-sub { font-size: 11px; color: var(--text-secondary); margin-top: 1px; }
    
    .state-title { font-size: 13px; font-weight: 500; color: var(--text-primary); margin-bottom: 6px; }
    .state-sub { font-size: 12px; color: var(--text-secondary); line-height: 1.5; }
    
    .score-num { font-size: 32px; font-weight: 600; fill: var(--red); font-family: 'DM Sans', sans-serif; }
    .score-pct { font-size: 13px; fill: #888; font-family: 'DM Sans', sans-serif; }
    .score-verdict { font-size: 12px; fill: var(--red); font-weight: 500; font-family: 'DM Sans', sans-serif; }
    
    .el-summary { font-size: 12px; color: var(--text-secondary); text-align: center; line-height: 1.5; padding: 0 4px; display: inline; }
    .el-summary-wrap { text-align: center; width: 100%; }
    .el-summary-collapsed {
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .el-summary-toggle {
      font-size: 11px;
      color: #000;
      font-weight: 600;
      cursor: pointer;
      text-decoration: underline;
      white-space: nowrap;
    }
    .el-summary-toggle:hover { opacity: 0.7; }
    
    .el-btn { width: 100%; padding: 10px 0; border-radius: 8px; background: #1a1a1a; color: #fff; font-size: 13px; font-weight: 500; font-family: 'DM Sans', sans-serif; border: none; cursor: pointer; transition: opacity 0.15s; }
    .el-btn:hover { opacity: 0.85; }
    
    .el-panel { display: none; width: 100%; }
    .el-panel.open { display: block; }
    
    .el-tabs { display: flex; border-bottom: 0.5px solid var(--border); margin: 0 -16px 14px; padding: 0 16px; }
    .el-tab { font-size: 12px; font-weight: 500; padding: 7px 10px 8px; cursor: pointer; color: var(--text-secondary); border-bottom: 2px solid transparent; margin-bottom: -0.5px; font-family: 'DM Sans', sans-serif; background: transparent; border-top: none; border-left: none; border-right: none; }
    .el-tab.active { color: var(--text-primary); border-bottom-color: var(--text-primary); }
    
    .el-tab-panel { display: none; }
    .el-tab-panel.active { display: block; }
    
    .el-metric { display: flex; align-items: center; gap: 9px; padding: 7px 0; border-bottom: 0.5px solid var(--border); }
    .el-metric:last-child { border-bottom: none; }
    .el-metric-icon { font-size: 13px; width: 18px; text-align: center; }
    .el-metric-name { font-size: 12px; color: var(--text-secondary); flex: 1; }
    .el-metric-bar-wrap { width: 50px; height: 5px; background: var(--bg-secondary); border-radius: 4px; overflow: hidden; }
    .el-metric-bar { height: 100%; border-radius: 4px; }
    .el-metric-score { font-size: 12px; font-weight: 600; font-family: 'DM Mono', monospace; min-width: 28px; text-align: right; }
    .el-metric-nodata { font-size: 10px; color: var(--text-tertiary); font-family: 'DM Mono', monospace; font-style: italic; margin-left: auto; }
    .bar-red { background: var(--red); } .bar-amber { background: var(--amber); } .bar-green { background: var(--green); } .bar-critical { background: var(--critical); }
    .score-red { color: var(--red); } .score-amber { color: var(--amber); } .score-green { color: var(--green); } .score-critical { color: var(--critical); }
    
    .el-article { padding: 9px 10px; border: 0.5px solid var(--border); border-radius: 8px; margin-bottom: 7px; cursor: pointer; transition: background 0.12s; text-decoration: none; display: block; }
    .el-article:hover { background: var(--bg-secondary); }
    .el-article-source { font-size: 10px; font-family: 'DM Mono', monospace; color: var(--text-tertiary); margin-bottom: 3px; text-transform: uppercase; }
    .el-article-title { font-size: 12px; font-weight: 500; color: var(--text-primary); line-height: 1.4; }
    .el-article-excerpt { font-size: 11px; color: var(--text-secondary); line-height: 1.45; margin-top: 4px; font-style: italic; border-left: 2px solid var(--border); padding-left: 6px; }
    .el-article-tag { display: inline-block; margin-top: 5px; font-size: 10px; padding: 2px 7px; border-radius: 4px; font-weight: 600; }
    .tag-labor { background: #FAECE7; color: #993C1D; }
    .tag-environment { background: #EAF3DE; color: #3B6D11; }
    .tag-corruption { background: #EEEDFE; color: #3C3489; }
    .tag-general { background: #f0f0f0; color: #555; }
    
    .el-alt-intro { font-size: 12px; color: var(--text-secondary); margin-bottom: 10px; line-height: 1.5; }
    .el-alt-card { border: 0.5px solid var(--border); border-radius: 10px; padding: 10px 12px; margin-bottom: 8px; display: block; text-decoration: none; color: inherit; cursor: pointer; transition: background 0.12s; }
    .el-alt-card:hover { background: var(--bg-secondary); }
    .el-alt-top { display: flex; align-items: center; gap: 9px; margin-bottom: 7px; }
    .el-alt-logo { width: 26px; height: 26px; border-radius: 6px; display: flex; align-items: center; justify-content: center; font-size: 13px; flex-shrink: 0; }
    .el-alt-name { font-size: 13px; font-weight: 600; color: var(--text-primary); }
    .el-alt-badge { margin-left: auto; font-size: 11px; font-weight: 600; font-family: 'DM Mono', monospace; padding: 3px 7px; border-radius: 5px; white-space: nowrap; }
    .badge-great { background: #EAF3DE; color: #3B6D11; } .badge-ok { background: #FAEEDA; color: #854F0B; }
    .el-alt-why { font-size: 11px; color: var(--text-secondary); line-height: 1.5; margin-bottom: 7px; }
    
    .el-footer { border-top: 0.5px solid var(--border); padding: 9px 16px; display: flex; align-items: center; justify-content: space-between; gap: 4px; }
    .el-footer-note { font-size: 10px; color: var(--text-tertiary); font-family: 'DM Mono', monospace; }
  `;
  shadow.appendChild(style);

  const wrapper = document.createElement("div");
  wrapper.id = "floating-wrapper";
  wrapper.className = "hidden";
  wrapper.innerHTML = `
    <button class="el-close-btn" id="closeBtn">×</button>
    <div class="el-body">
      <div class="el-company-row">
        <div class="el-company-icon" id="companyIcon">&#128722;</div>
        <div>
          <div class="el-company-name" id="companyName">Detecting...</div>
          <div class="el-company-sub" id="companySub">Scanning page</div>
        </div>
      </div>

      <div id="loadingState" style="display:none; text-align:center; padding:16px 0 8px; width:100%;">
        <div class="el-spinner"></div>
        <div class="state-title" style="margin-top:14px;">Searching...</div>
        <div class="state-sub">Scanning news and ethics databases.</div>
      </div>

      <div id="productNotFoundState" style="display:none; text-align:center; padding:16px 0 8px; width:100%;">
        <div style="font-size:32px; margin-bottom:10px;">🔍</div>
        <div class="state-title">No Product Detected</div>
        <div class="state-sub">Navigate to a specific product page.</div>
      </div>

      <div id="insufficientState" style="display:none; text-align:center; padding:16px 0 8px; width:100%;">
        <div style="font-size:32px; margin-bottom:10px;">📊</div>
        <div class="state-title">Insufficient Data</div>
        <div class="state-sub" id="insufficientSub">We couldn't find enough reliable evidence to make an ethical estimation for this brand.</div>
      </div>

      <div id="scoreSection" style="display:none; flex-direction:column; align-items:center; gap:14px; width:100%;">
        <div id="scoreHeader" style="display:flex; flex-direction:column; align-items:center; width:100%; gap:14px;">
          <svg width="150" height="150" viewBox="0 0 170 170">
            <circle cx="85" cy="85" r="68" fill="none" stroke="#f0ede8" stroke-width="12"/>
            <circle id="scoreArc" cx="85" cy="85" r="68" fill="none" stroke="#D85A30"
              stroke-width="12" stroke-dasharray="427.26" stroke-dashoffset="427.26"
              stroke-linecap="round" transform="rotate(-90 85 85)"/>
            <text id="scoreNum" x="85" y="76" text-anchor="middle" class="score-num">-</text>
            <text x="85" y="94" text-anchor="middle" class="score-pct">unethical</text>
            <text id="scoreVerdict" x="85" y="112" text-anchor="middle" class="score-verdict"> </text>
          </svg>
          <div class="el-summary-wrap">
            <div class="el-summary el-summary-collapsed" id="scoreSummary"></div>
            <span class="el-summary-toggle" id="summaryToggleBtn" style="display:none;"> [Read more]</span>
          </div>
        </div>
        <button class="el-btn" id="readMoreBtn">Detailed Report ↓</button>

        <div class="el-panel" id="mainPanel" style="margin-top:5px;">
          <div class="el-tabs">
            <button class="el-tab active" data-tab="breakdown-tab">Breakdown</button>
            <button class="el-tab" data-tab="articles-tab">Sources</button>
            <button class="el-tab" data-tab="alternatives-tab">Alternatives</button>
          </div>
          <div class="el-tab-panel active" id="breakdown-tab"><div id="metricsList"></div></div>
          <div class="el-tab-panel" id="articles-tab"><div id="articlesList"></div></div>
          <div class="el-tab-panel" id="alternatives-tab"><div id="alternativesList"></div></div>
          <button class="el-btn" id="readLessBtn" style="margin-top: 14px; background: var(--bg-secondary); color: var(--text-primary);">Collapse Report ↑</button>
        </div>
      </div>
    </div>
    <div class="el-footer">
      <span class="el-footer-note">Ethical Lens</span>
      <span class="el-footer-note" id="footerSource"></span>
    </div>
  `;
  shadow.appendChild(wrapper);

  // ── Logic ──────────────────────────────────────────────────────────────────

  const find = (id) => shadow.getElementById(id);

  windowInstance = {
    toggle: () => {
      const isHidden = wrapper.classList.toggle("hidden");
      sessionStorage.setItem("ethicalLensWindowOpen", isHidden ? "false" : "true");
      if (!isHidden) startEvaluation();
    },
    close: () => {
      wrapper.classList.add("hidden");
      sessionStorage.setItem("ethicalLensWindowOpen", "false");
    }
  };

  find("closeBtn").onclick = () => windowInstance.close();

  find("summaryToggleBtn").onclick = () => {
    const sum = find("scoreSummary");
    const isCollapsed = sum.classList.toggle("el-summary-collapsed");
    find("summaryToggleBtn").textContent = isCollapsed ? " [Read more]" : " [Read less]";
  };

  find("readMoreBtn").onclick = () => {
    find("readMoreBtn").style.display = "none";
    find("mainPanel").classList.add("open");
  };

  find("readLessBtn").onclick = () => {
    find("mainPanel").classList.remove("open");
    find("readMoreBtn").style.display = "block";
  };

  shadow.querySelectorAll(".el-tab").forEach(tab => {
    tab.onclick = () => {
      shadow.querySelectorAll(".el-tab").forEach(t => t.classList.remove("active"));
      shadow.querySelectorAll(".el-tab-panel").forEach(p => p.classList.remove("active"));
      tab.classList.add("active");
      find(tab.dataset.tab).classList.add("active");
    };
  });

  async function startEvaluation() {
    const info = getPageInfo();
    find("companyName").textContent = info.company;
    find("companySub").textContent = info.domain;

    find("loadingState").style.display = "block";
    find("scoreSection").style.display = "none";
    find("productNotFoundState").style.display = "none";
    find("insufficientState").style.display = "none";
    find("mainPanel").classList.remove("open");
    find("readMoreBtn").style.display = "block";

    if (!info.productName) {
      find("loadingState").style.display = "none";
      find("productNotFoundState").style.display = "block";
      return;
    }

    find("companySub").textContent = info.productName;

    chrome.runtime.sendMessage({
      type: "EVALUATE_COMPANY",
      domain: info.domain,
      productName: info.productName
    }, (response) => {
      find("loadingState").style.display = "none";
      if (!response?.success) return;

      const data = response.data;

      if (data.insufficient || data.overall === null) {
        find("insufficientState").style.display = "block";
        if (data.summary) find("insufficientSub").textContent = data.summary;
        return;
      }

      find("scoreSection").style.display = "flex";
      find("footerSource").textContent = `RAG · ${data.ragArticlesUsed} articles`;

      renderScore(data);
      renderMetrics(data.metrics);
      renderArticles(data.sources);
      renderAlternatives(data.alternatives);
    });
  }

  function renderScore(company) {
    const pct = company.overall || 0;
    const color = pct >= 90 ? "#8B0000" : pct >= 65 ? "#D85A30" : pct >= 40 ? "#BA7517" : "#3B6D11";
    find("scoreNum").textContent = pct + "%";
    find("scoreNum").style.fill = color;
    find("scoreVerdict").textContent = company.verdict || "";
    find("scoreVerdict").style.fill = color;
    find("scoreArc").setAttribute("stroke", color);
    find("scoreArc").setAttribute("stroke-dashoffset", 427.26 - (pct / 100) * 427.26);
    find("scoreSummary").textContent = company.summary || "";
    requestAnimationFrame(() => {
      if (find("scoreSummary").scrollHeight > find("scoreSummary").clientHeight + 2) {
        find("summaryToggleBtn").style.display = "inline";
      }
    });
  }

  function renderMetrics(metrics) {
    const container = find("metricsList");
    container.innerHTML = "";
    const labels = {
      laborConditions: { label: "Labor Conditions", icon: "👷" },
      environment: { label: "Environment", icon: "🌱" },
      corruption: { label: "Corruption", icon: "⚖️" }
    };
    for (const [key, info] of Object.entries(labels)) {
      const val = metrics?.[key];
      const div = document.createElement("div");
      div.className = "el-metric";
      if (val === null || val === undefined) {
        div.innerHTML = `<span class="el-metric-icon">${info.icon}</span><span class="el-metric-name">${info.label}</span><span class="el-metric-nodata">No data found</span>`;
      } else {
        const color = val >= 90 ? "critical" : val >= 65 ? "red" : val >= 40 ? "amber" : "green";
        div.innerHTML = `
          <span class="el-metric-icon">${info.icon}</span>
          <span class="el-metric-name">${info.label}</span>
          <div class="el-metric-bar-wrap"><div class="el-metric-bar bar-${color}" style="width:${val}%"></div></div>
          <span class="el-metric-score score-${color}">${val}%</span>
        `;
      }
      container.appendChild(div);
    }
  }

  function renderArticles(sources) {
    const container = find("articlesList");
    container.innerHTML = "";
    (sources || []).forEach(a => {
      const el = document.createElement("a");
      el.className = "el-article"; el.href = a.url; el.target = "_blank";
      const tagClass = a.tag ? `tag-${a.tag.toLowerCase().split(" ")[0]}` : "tag-general";
      el.innerHTML = `
        <div class="el-article-source">${a.source} · ${a.year || ""}</div>
        <div class="el-article-title">${a.title}</div>
        ${a.tag ? `<div class="el-article-tag ${tagClass}">${a.tag}</div>` : ""}
        ${a.excerpt ? `<div class="el-article-excerpt">${a.excerpt}</div>` : ""}
      `;
      container.appendChild(el);
    });
  }

  function renderAlternatives(alts) {
    const container = find("alternativesList");
    container.innerHTML = "";
    (alts || []).forEach(alt => {
      const el = document.createElement("a");
      el.className = "el-alt-card"; el.href = alt.url; el.target = "_blank";
      el.innerHTML = `
        <div class="el-alt-top">
          <div class="el-alt-logo" style="background:${alt.color || '#eee'}">${alt.icon || '🛍️'}</div>
          <div><div class="el-alt-name">${alt.name}</div><div style="font-size:11px;color:#666;">${alt.category}</div></div>
          <span class="el-alt-badge ${alt.score <= 25 ? 'badge-great' : 'badge-ok'}">${alt.score}%</span>
        </div>
        <div class="el-alt-why">${alt.why}</div>
      `;
      container.appendChild(el);
    });
  }

  // Initial show
  wrapper.classList.remove("hidden");
  startEvaluation();
}

// ── Entry Point ─────────────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === "TOGGLE_FLOATING_WINDOW") {
    createFloatingWindow();
  }
});

// Check if it should be open on load (persistence)
if (sessionStorage.getItem("ethicalLensWindowOpen") === "true") {
  createFloatingWindow();
}
