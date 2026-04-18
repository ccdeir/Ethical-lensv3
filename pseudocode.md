# Ethical Lens - Project Overview & Pseudocode

Ethical Lens is a browser extension that uses **Retrieval-Augmented Generation (RAG)** to provide real-time ethical insights into companies while you shop. It ensures that statements about a company's ethics are grounded in actual recent news and reports, not just static AI training data.

---

## 🏗️ Architecture Overview

The project consists of three main parts:
1.  **Content Script (`content.js`)**: The "Eyes & UI". It watches the web page, identifies products/brands, and handles the floating user interface.
2.  **Background Service Worker (`background.js`)**: The "Brain & Pipeline". It coordinates the search, data retrieval, and AI scoring.
3.  **Options Page (`options.html/js`)**: Configuration for API keys (Anthropic and Serper).

---

## 🧠 Core Logic Pseudocode

### 1. Content Script (Detection & UI)

```python
# Runs on every page load
WHEN page_loads:
    IF is_product_page():
        brand = extract_brand_from_meta_or_selectors()
        product = extract_product_name()
        
        IF user_toggles_window OR window_was_already_open:
            show_floating_ui()
            send_request_to_background("EVALUATE_COMPANY", brand, product)

WHEN response_received_from_background:
    IF success:
        render_score_gauge(data.overall_score)
        render_metrics(data.breakdown)
        render_cited_sources(data.sources)
        render_ethical_alternatives(data.alternatives)
    ELSE:
        show_error_or_insufficient_data()
```

### 2. Background Pipeline (The RAG Flow)

```python
# The heavy lifting triggered by the content script
FUNCTION rag_pipeline(domain, product_name):
    # STEP 1: Discovery
    query_list = [
        f"{company} labor conditions workers",
        f"{company} environmental pollution climate",
        f"{company} corruption fraud management"
    ]
    article_links = call_serper_api_search(query_list)
    
    # STEP 2: Retrieval
    corpus_text = ""
    FOR each link IN article_links:
        full_text = fetch_and_clean_article_body(link)
        IF company_name IN full_text:
            corpus_text += format_as_numbered_article(full_text)
            
    # STEP 3: Verification & Scoring (LLM)
    prompt = f"""
        Analyze these articles: {corpus_text}
        Score the company '{company_name}' on:
        - Labor (0-100)
        - Environment (0-100)
        - Corruption (0-100)
        
        RULES: 
        1. Use ONLY the provided articles. 
        2. Citation is mandatory.
        3. Suggest ethical alternatives for '{product_name}'.
    """
    
    analysis_json = call_claude_api(prompt)
    
    # STEP 4: Assembly
    final_result = map_article_ids_to_real_urls(analysis_json)
    RETURN final_result
```

---

## 🛠️ Key Technologies

-   **Chrome Extension API (V3)**: For browser integration and message passing.
-   **Serper API**: High-speed Google Search/News results to find relevant articles.
-   **Anthropic Claude API**: For sophisticated reasoning and grounded scoring.
-   **Shadow DOM**: Used in `content.js` to ensure the extension's UI isn't broken by the website's own CSS.

---

## 📋 Data Flow Diagram

1. **User** visits Amazon/Nike/etc.
2. **Content Script** → "Hey Background, I see 'Brand X' selling 'Sneakers'."
3. **Background** → "Serper, find me news on 'Brand X' ethics."
4. **Serper** → *returns 20 news links*
5. **Background** → *fetches text from those 20 links*
6. **Background** → "Claude, here are 20 articles. Score 'Brand X' and find me better sneakers."
7. **Claude** → *analyzes content and returns structured JSON scores*
8. **Background** → "Content Script, here is the data."
9. **Content Script** → Displays the score window to the **User**.
