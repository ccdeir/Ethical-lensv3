# Ethical Lens Extension

This repository contains the source code for the **Ethical Lens** browser extension, which gives users insight into the ethical scores of companies while they shop online. 

Below is a breakdown of what happens in each file of the project:

## `manifest.json`
This is the core configuration file for the Chrome extension. It defines the extension's metadata (name, version, description), sets up necessary permissions (`activeTab`, `storage`), and specifies which scripts to run and when (e.g., `background.js` as the service worker, `content.js` to run on all URLs, and `popup.html` for the extension action).

## `background.js`
This is the core of the extension's **RAG (Retrieval-Augmented Generation) pipeline**. It handles searching for recent news via the Serper API, scraping article content, and communicating with the Anthropic Claude API to generate ethical scores grounded in real-world evidence.

## `content.js`
This file is a content script injected into every webpage the user visits. Its primary job is to detect the brand or product on the current page using `meta` tags and HTML selectors. It also manages the "floating window" UI that displays the ethical insights directly on the site.

## `popup.html`
This is the HTML file that structures the UI you see when you click the Ethical Lens icon in your browser toolbar. It outlines the main screen for the company score, and the "Read More" expanded panel that lists breakdown tabs with details on metrics, related articles, and alternative ethical brands. 

## `popup.css`
This file provides all the styling for the `popup.html` interface. It defines a clean, modern design system using CSS variables, typography, and specific visual indicators (like dynamic red/amber/green coloring depending on the severity of a company's ethical score).

## `popup.js`
This is the active logic script for the popup interface. When the popup opens, it:
1. Requests page information from `content.js`.
2. Triggers the RAG evaluation in the background script.
3. Dynamically injects the resulting scores, summary, metrics, and articles into the UI.
4. Handles tab navigation and user interactions (Read More/Less).

## `options.html`
The user interface for the extension's settings page. It allows users to securely enter their Anthropic and Serper API keys, which are required for the AI scoring and article search logic.

## `options.js`
Handles the logic for the settings page, including saving and retrieving API keys from `chrome.storage.sync` and validating the Anthropic key format.

