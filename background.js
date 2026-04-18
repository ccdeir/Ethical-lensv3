// Ethical Lens — background.js
// TRUE RAG pipeline (no backend server needed):
//   1. Search  → Serper finds real article URLs about the company
//   2. Retrieve → Fetch & extract actual article body text
//   3. Augment  → Build a grounded context document
//   4. Generate → Claude scores ONLY from retrieved content

chrome.runtime.onInstalled.addListener(() => {
  console.log("Ethical Lens (RAG edition) installed.");
});

// Handle icon click to toggle floating window
chrome.action.onClicked.addListener((tab) => {
  if (tab.id && tab.url && !tab.url.startsWith("chrome://")) {
    chrome.tabs.sendMessage(tab.id, { type: "TOGGLE_FLOATING_WINDOW" });
  }
});

// ── Message handler ───────────────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === "EVALUATE_COMPANY") {
    chrome.storage.sync.get(["anthropicApiKey", "serperApiKey"], async (keys) => {
      if (!keys.anthropicApiKey) {
        sendResponse({ error: "Missing API Key" });
        return;
      }
      try {
        const data = await ragPipeline(request.domain, request.productName, keys.anthropicApiKey, keys.serperApiKey || null);
        sendResponse({ success: true, data });
      } catch (err) {
        sendResponse({ error: err.message });
      }
    });
    return true; // async response
  }
});

// ── STEP 1: Search for real articles via Serper ───────────────────────────────
async function searchArticles(domain, serperKey) {
  if (!serperKey) return [];

  const company = domain.split(".")[0].replace(/-/g, " ");
  const queries = [
    { type: 'labor', q: `"${company}" child labor workers conditions death unsafe` },
    { type: 'labor', q: `"${company}" worker cooperative fair conditions union rights` },
    { type: 'environment', q: `"${company}" environmental pollution scandal climate harm` },
    { type: 'environment', q: `"${company}" environmental sustainability green initiative` },
    { type: 'corruption', q: `"${company}" corruption fraud tax evasion bribery management` }
  ];

  const seen = new Set();
  const articles = [];

  await Promise.all(queries.map(async (queryObj) => {
    try {
      const res = await fetch("https://google.serper.dev/news", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-API-KEY": serperKey },
        body: JSON.stringify({ q: queryObj.q, num: 6 })
      });
      if (!res.ok) return;
      const data = await res.json();
      for (const item of (data.news || [])) {
        if (item.link && !seen.has(item.link)) {
          seen.add(item.link);
          articles.push({
            title: item.title || "",
            url: item.link || "",
            source: item.source || "",
            date: item.date || "",
            snippet: item.snippet || "",
            category: queryObj.type // Tag the article
          });
        }
      }
    } catch (_) { }
  }));

  return articles.slice(0, 25);
}

// ── STEP 2: Fetch article body text ──────────────────────────────────────────
async function fetchArticleText(article, serperKey) {
  // Strategy A: Serper scrape endpoint
  if (serperKey) {
    try {
      const res = await fetch("https://scrape.serper.dev", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-API-KEY": serperKey },
        body: JSON.stringify({ url: article.url }),
        signal: AbortSignal.timeout(7000)
      });
      if (res.ok) {
        const data = await res.json();
        const text = data.text || data.markdown || "";
        if (text.length > 200) return cleanText(text, 1500);
      }
    } catch (_) { }
  }

  // Strategy B: direct fetch + HTML strip
  try {
    const res = await fetch(article.url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; EthicalLensBot/1.0)" },
      signal: AbortSignal.timeout(6000)
    });
    if (res.ok) {
      const html = await res.text();
      const text = stripHTML(html);
      if (text.length > 200) return cleanText(text, 1500);
    }
  } catch (_) { }

  // Strategy C: snippet fallback
  return article.snippet || "";
}

function stripHTML(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
    .replace(/<header[\s\S]*?<\/header>/gi, " ")
    .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function cleanText(text, max) {
  return text.replace(/\s{2,}/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);
}

// ── STEP 3: Build RAG context from retrieved articles ─────────────────────────
async function buildRagContext(domain, articles, serperKey) {
  const company = domain.split(".")[0].replace(/-/g, " ").toLowerCase();

  // Group candidates by category to ensure we get a diverse set
  const byCategory = { labor: [], environment: [], corruption: [] };
  articles.forEach(a => {
    if (byCategory[a.category]) byCategory[a.category].push(a);
  });

  const retrieved = [];
  const BATCH = 4;

  // We want to pick up to 4 best articles for each of the 3 categories
  for (const cat of ['labor', 'environment', 'corruption']) {
    const candidates = byCategory[cat].slice(0, 8); // Look at top 8 candidates per cat
    if (candidates.length === 0) continue;

    const results = await Promise.all(
      candidates.map(async (a) => {
        const body = await fetchArticleText(a, serperKey);
        if (body.toLowerCase().includes(company)) return { ...a, body };
        return null;
      })
    );

    // Add up to 4 valid articles per category
    const valid = results.filter(r => r && r.body && r.body.length > 100);
    retrieved.push(...valid.slice(0, 4));
  }

  // Final limit of 12 articles, ensuring diversity
  return retrieved.slice(0, 12);
}

// ── STEP 4: Score with Claude, grounded in real retrieved content ─────────────
async function scoreWithClaude(domain, productName, retrievedArticles, anthropicKey) {
  const company = domain.split(".")[0].replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase());

  // No articles retrieved — signal insufficient data; never fabricate scores
  if (retrievedArticles.length === 0) {
    return {
      name: company,
      icon: "🏢",
      insufficient: true,
      summary: `No web articles could be retrieved for "${company}". Without real sources we cannot ethically assign scores.`,
      sources: [],
      alternatives: []
    };
  }

  // Build the corpus — numbered so Claude references by ID, not by writing its own URLs
  const corpus = retrievedArticles.map((a, i) =>
    [
      `=== ARTICLE [${i + 1}] ===`,
      `Title: ${a.title}`,
      `Source: ${a.source}  |  Date: ${a.date}`,
      `URL: ${a.url}`,
      `--- RETRIEVED TEXT ---`,
      a.body,
      `--- END ARTICLE [${i + 1}] ---`
    ].join("\n")
  ).join("\n\n");

  const prompt = `You are a strict ethics analyst performing Retrieval-Augmented Generation (RAG).

You have been given ${retrievedArticles.length} real articles retrieved from the web about the company at domain "${domain}" (company name: "${company}").
${productName ? `The user is currently viewing a specific product: "${productName}".` : ""}
Your scores MUST be derived exclusively from what these articles say. Do NOT use memorised training data to assign scores.

RETRIEVED CORPUS:
${corpus}

---
INSTRUCTIONS:
1. Read every article carefully.
2. Score "${company}" on each of the 3 metrics below (0 = perfectly ethical, 100 = severely unethical).
   Base scores ONLY on what the articles report — never on your training knowledge.

METRIC DEFINITIONS & SCORING RULES (Non-Exhaustive Framework):
The criteria below are NOT exhaustive. Use them as a framework to base your own grading of other problematic or positive behaviours. If you encounter information not explicitly listed, interpret its impact based on the gravity assigned to similar actions in this prompt.

A) laborConditions (0–100)
   Start at 50 and adjust based on findings (using the examples below as a benchmark for gravity):
   PUSH SCORE UP (worse):
     - Confirmed child labour: +25 to +35 depending on scale
     - Worker deaths or serious injuries caused by negligence: +20 to +30
     - Documented unsanitary or unsafe working conditions: +10 to +20
     - Union-busting, forced overtime, wage theft: +5 to +15
   PUSH SCORE DOWN (better):
     - Worker cooperatives or employee ownership: −20 to −30
     - Independently verified excellent working conditions / top employer awards: −10 to −20
     - Above-market wages, generous benefits, strong safety record: −5 to −15
   Clamp final value to [0, 100].

B) environment (0–100)
   Start at 50 and adjust based on net harm vs. benefit (using the examples below as a benchmark for gravity):
   PUSH SCORE UP (worse):
     - Major pollution incidents, illegal dumping: +15 to +25
     - Significant carbon emissions with no mitigation: +10 to +25
     - Destruction of ecosystems or biodiversity loss: +10 to +20
   PUSH SCORE DOWN (better):
     - Verified carbon-neutral or net-zero commitments with evidence: −10 to −20
     - Major investment in renewables or circular economy: −5 to −15
     - Third-party environmental certifications: −5 to −10
   Clamp final value to [0, 100].

C) corruption (0–100)
   Start at 50 and adjust (using the examples below as a benchmark for gravity):
   PUSH SCORE UP (worse):
     - Criminal convictions or regulatory fines for fraud/bribery: +20 to +30
     - Documented tax evasion or aggressive offshore tax avoidance: +15 to +25
     - Corrupt or self-dealing management practices: +10 to +20
   PUSH SCORE DOWN (better):
     - Management publicly recognised for transparency and fair governance: −10 to −20
     - Verified anonymous whistleblower channels and internal ethics monitoring: −5 to −15
     - Robust independent monitoring of third-party partners and supply chains: −5 to −10
     - Strong independent board and comprehensive ethics programmes: −5 to −10
   Clamp final value to [0, 100].

3. If no article provides any evidence for a metric, set it to null.
4. In "citedArticles", list ONLY article numbers [1], [2], etc. you actually used.
   For each provide: "id" (integer), "tag" (Labor Conditions | Environment | Corruption), "excerpt" (1-2 sentence quote/paraphrase).
 5. The "summary" should be a natural, conversational description of the company's ethical standing. Avoid clinical or "scientific" language; instead, explain the situation like a helpful advisor, while still citing findings from the articles.
 6. "overall" = average of only the non-null metric scores. If ALL are null, set overall to null.
 7. For "alternatives", suggest 2-3 genuinely more ethical competitors that sell SIMILAR products.
    CRITICAL:
    - The user is specifically viewing "${productName}". Your alternatives MUST be brands that offer the same category of goods (e.g., if it is a sneaker, suggest ethical sneakers).
    - For each alternative, you MUST estimate their score using the EXACT SAME scoring criteria (Labor, Environment, Corruption) defined above.
    - ONLY include companies where you have high confidence in their ethical performance based on these criteria. If you don't have enough specific knowledge about a competitor's ethics to apply the rules, do not suggest them.
 
 Return ONLY valid JSON (no markdown fences, no commentary):
 
 {
   "name": "${company}",
   "icon": "<relevant emoji>",
   "overall": <integer 0-100 or null>,
   "verdict": "<Low concern | Moderate concern | High concern | Critical>",
   "summary": "<Natural, non-scientific summary of 3-4 sentences citing findings>",
  "metrics": {
    "laborConditions": <integer 0-100 or null>,
    "environment": <integer 0-100 or null>,
    "corruption": <integer 0-100 or null>
  },
  "citedArticles": [
    {
      "id": <article number as integer>,
      "tag": "<Labor Conditions | Environment | Corruption>",
      "excerpt": "<direct quote or close paraphrase from that article>"
    }
  ],
  "alternatives": [
    {
      "name": "<brand name>",
      "category": "<product category>",
      "score": <estimated ethics score 0-100>,
      "icon": "<emoji>",
      "color": "<light hex color>",
      "why": "<1 sentence why it is more ethical>",
      "tags": ["<tag1>", "<tag2>"],
      "url": "<brand homepage URL>"
    }
  ]
}`;

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": anthropicKey,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true"
    },
    body: JSON.stringify({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 2000,
      temperature: 0.1,
      messages: [{ role: "user", content: prompt }]
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error("Anthropic API error: " + response.status + " " + errText);
  }

  const data = await response.json();
  let text = data.content[0].text.trim();
  text = text.replace(/^```json/, "").replace(/^```/, "").replace(/```$/, "").trim();
  const llmResult = JSON.parse(text);

  // ── Assemble sources from REAL retrieved data — LLM only provides IDs ────────
  const sources = (llmResult.citedArticles || [])
    .filter(c => Number.isInteger(c.id) && c.id >= 1 && c.id <= retrievedArticles.length)
    .map(c => {
      const article = retrievedArticles[c.id - 1];
      const yearMatch = article.date?.match(/\d{4}/);
      return {
        title: article.title,       // real title from Serper
        url: article.url,           // real URL from Serper
        source: article.source,     // real publication from Serper
        year: yearMatch ? parseInt(yearMatch[0]) : null,
        tag: c.tag,                 // category from Claude
        excerpt: c.excerpt          // quote from Claude
      };
    })
    .filter((s, i, arr) => arr.findIndex(x => x.url === s.url) === i); // dedupe

  return {
    name: llmResult.name || company,
    icon: llmResult.icon || "🏢",
    overall: llmResult.overall,
    verdict: llmResult.verdict,
    summary: llmResult.summary,
    metrics: llmResult.metrics,
    sources,                        // guaranteed-real URLs
    alternatives: llmResult.alternatives || [],
    ragArticlesUsed: retrievedArticles.length
  };
}

// ── Full RAG pipeline ─────────────────────────────────────────────────────────
async function ragPipeline(domain, productName, anthropicKey, serperKey) {
  console.log(`[RAG] Starting pipeline for domain: ${domain}${productName ? ` (Product: ${productName})` : ""}`);

  const articles = await searchArticles(domain, serperKey);
  console.log(`[RAG] Found ${articles.length} article candidates`);

  const retrieved = await buildRagContext(domain, articles, serperKey);
  console.log(`[RAG] Retrieved ${retrieved.length} articles with body text`);

  const result = await scoreWithClaude(domain, productName, retrieved, anthropicKey);
  console.log(`[RAG] Scoring complete. Overall: ${result.overall}`);

  return result;
}
