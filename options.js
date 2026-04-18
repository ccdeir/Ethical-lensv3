const apiKeyInput   = document.getElementById("apiKey");
const serperKeyInput = document.getElementById("serperKey");
const saveBtn        = document.getElementById("saveBtn");
const statusText     = document.getElementById("status");

// Load saved keys
chrome.storage.sync.get(["anthropicApiKey", "serperApiKey"], (result) => {
  if (result.anthropicApiKey) apiKeyInput.value = result.anthropicApiKey;
  if (result.serperApiKey)    serperKeyInput.value = result.serperApiKey;
});

// Save keys
saveBtn.addEventListener("click", () => {
  const anthropicKey = apiKeyInput.value.trim();
  const serperKey    = serperKeyInput.value.trim();

  if (!anthropicKey.startsWith("sk-ant-")) {
    statusText.textContent = "Invalid Anthropic key format. Should start with sk-ant-";
    statusText.className = "error";
    return;
  }

  const toSave = { anthropicApiKey: anthropicKey };
  if (serperKey) toSave.serperApiKey = serperKey;

  chrome.storage.sync.set(toSave, () => {
    statusText.textContent = "Settings saved!";
    statusText.className = "";
    setTimeout(() => { statusText.textContent = ""; }, 3000);
  });
});
