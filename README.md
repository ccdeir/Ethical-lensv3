# Ethical Lens Extension

This repository contains the source code for the **Ethical Lens** browser extension, which gives users insight into the ethical scores of companies while they shop online. 

Below is a breakdown of what happens in each file of the project:

## `manifest.json`
This is the core configuration file for the Chrome extension. It defines the extension's metadata (name, version, description), sets up necessary permissions (`activeTab`, `storage`), and specifies which scripts to run and when (e.g., `background.js` as the service worker, `content.js` to run on all URLs, and `popup.html` for the extension action).

## `background.js`
This is the extension's background service worker. It runs independently of any webpage and is currently used to listen for the installation event and log a simple message to the console. It can be expanded to handle long-running background tasks if needed.

## `content.js`
This file is a content script injected into every webpage the user visits. Its primary job is to try and automatically detect the brand or company of the current page. It does this by scanning specific HTML selectors, `meta` tags, and the URL hostname. It then listens for messages from the popup and responds with the detected company and domain.

## `companies.js`
This file acts as a bundled database for the extension, removing the need for an external API key. It contains a large JavaScript object named `COMPANIES` that holds data on over 20 well-known brands. Each entry details the company's overall ethical score, individual breakdown metrics (labor conditions, environmental impact, tax avoidance, etc.), a text summary, and sources citing previous incidents or practices.

## `popup.html`
This is the HTML file that structures the UI you see when you click the Ethical Lens icon in your browser toolbar. It outlines the main screen for the company score, and the "Read More" expanded panel that lists breakdown tabs with details on metrics, related articles, and alternative ethical brands. 

## `popup.css`
This file provides all the styling for the `popup.html` interface. It defines a clean, modern design system using CSS variables, typography, and specific visual indicators (like dynamic red/amber/green coloring depending on the severity of a company's ethical score). It also includes interactive states for clickable brand alternatives.

## `popup.js`
This is the active logic script for the popup interface. When the popup opens, it:
1. Requests the current domain and brand name from `content.js`.
2. Looks up the detected brand within the `companies.js` database.
3. Dynamically injects the corresponding scores, text, metrics, articles, and alternative brand suggestions into `popup.html`.
4. Handles user interactions, such as clicking the "Read more" button or navigating through the different tabs (Breakdown, Articles, Alternatives).
5. Renders valid alternative suggestions as clickable links that open the alternative company's website in a new tab.
