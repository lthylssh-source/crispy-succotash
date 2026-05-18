const STORAGE_KEY = "chatgpt55-clone-state";

const appShell = document.querySelector(".app-shell");
const sidebar = document.getElementById("sidebar");
const conversationList = document.getElementById("conversationList");
const conversationEl = document.getElementById("conversation");
const suggestionsEl = document.getElementById("suggestions");
const promptInput = document.getElementById("promptInput");
const chatForm = document.getElementById("chatForm");
const sendButton = document.getElementById("sendButton");
const modelSelect = document.getElementById("modelSelect");
const API_ENDPOINT = "/api/chat";

const seedSuggestions = [
  "Build a launch plan",
  "Explain a hard idea",
  "Rewrite this clearly",
  "Draft working code"
];

const starterState = {
  theme: "dark",
  activeId: "welcome",
  conversations: [
    {
      id: "welcome",
      title: "Fresh conversation",
      createdAt: Date.now(),
      messages: []
    }
  ]
};

let state = loadState();
let isGenerating = false;

function cloneStarterState() {
  return JSON.parse(JSON.stringify(starterState));
}

function createId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `chat-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || !Array.isArray(saved.conversations)) return cloneStarterState();
    return {
      theme: saved.theme || "dark",
      activeId: saved.activeId || saved.conversations[0]?.id || "welcome",
      conversations: saved.conversations.length ? saved.conversations : cloneStarterState().conversations
    };
  } catch {
    return cloneStarterState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getActiveConversation() {
  let active = state.conversations.find((conversation) => conversation.id === state.activeId);
  if (!active) {
    active = state.conversations[0];
    state.activeId = active.id;
  }
  return active;
}

function formatTime(timestamp) {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit"
  }).format(timestamp);
}

function formatShortDate(timestamp) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric"
  }).format(timestamp);
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function render() {
  appShell.dataset.theme = state.theme;
  renderConversationList();
  renderConversation();
  renderSuggestions();
  updateSendState();
}

function renderConversationList() {
  conversationList.innerHTML = state.conversations
    .map((conversation) => {
      const activeClass = conversation.id === state.activeId ? " active" : "";
      return `
        <button class="conversation-item${activeClass}" data-id="${conversation.id}">
          <span>
            <span class="conversation-name">${escapeHtml(conversation.title)}</span>
            <span class="conversation-date">${formatShortDate(conversation.createdAt)}</span>
          </span>
          <span aria-hidden="true">&gt;</span>
        </button>
      `;
    })
    .join("");
}

function renderConversation() {
  const active = getActiveConversation();

  if (!active.messages.length) {
    conversationEl.innerHTML = `
      <div class="welcome">
        <h1>What are we building?</h1>
        <p>Ask for code, writing, planning, research structure, or a second pair of eyes.</p>
      </div>
    `;
    return;
  }

  conversationEl.innerHTML = active.messages.map(renderMessage).join("");
  conversationEl.scrollTop = conversationEl.scrollHeight;
}

function getSelectedModelConfig() {
  const selected = modelSelect.selectedOptions[0];
  return {
    label: selected.textContent,
    model: selected.value,
    reasoningEffort: selected.dataset.reasoning || "medium"
  };
}

function renderMessage(message) {
  const label = message.role === "user" ? "You" : message.modelLabel || getSelectedModelConfig().label;
  const avatar = message.role === "user" ? "YOU" : "5.5";
  const thinking = message.pending
    ? '<div class="thinking" aria-label="Thinking"><span></span><span></span><span></span></div>'
    : escapeHtml(message.content);

  return `
    <article class="message ${message.role}">
      <div class="avatar" aria-hidden="true">${avatar}</div>
      <div class="bubble">
        <div class="message-meta">
          <span>${escapeHtml(label)}</span>
          <span>${formatTime(message.createdAt)}</span>
        </div>
        <div class="message-text">${thinking}</div>
      </div>
    </article>
  `;
}

function renderSuggestions() {
  const active = getActiveConversation();
  suggestionsEl.innerHTML = active.messages.length
    ? ""
    : seedSuggestions
        .map((suggestion) => `<button class="suggestion" type="button">${escapeHtml(suggestion)}</button>`)
        .join("");
}

function updateSendState() {
  sendButton.disabled = !promptInput.value.trim() || isGenerating;
}

function newConversation() {
  const id = createId();
  state.conversations.unshift({
    id,
    title: "Fresh conversation",
    createdAt: Date.now(),
    messages: []
  });
  state.activeId = id;
  saveState();
  render();
  promptInput.focus();
}

function setActiveConversation(id) {
  state.activeId = id;
  appShell.classList.remove("sidebar-open");
  saveState();
  render();
  promptInput.focus();
}

function createTitle(prompt) {
  const clean = prompt.replace(/\s+/g, " ").trim();
  if (clean.length <= 34) return clean;
  return `${clean.slice(0, 31)}...`;
}

async function requestRealReply(messages, modelConfig) {
  const response = await fetch(API_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: modelConfig.model,
      modelLabel: modelConfig.label,
      reasoningEffort: modelConfig.reasoningEffort,
      messages: messages
        .filter((message) => !message.pending && !message.failed)
        .map((message) => ({
          role: message.role,
          content: message.content
        }))
    })
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed with ${response.status}`);
  }

  if (!data.content) {
    throw new Error("The API returned an empty answer.");
  }

  return data.content;
}

async function submitPrompt(event) {
  event.preventDefault();
  const prompt = promptInput.value.trim();
  if (!prompt || isGenerating) return;

  const active = getActiveConversation();
  const isFirstMessage = active.messages.length === 0;
  const now = Date.now();
  const modelConfig = getSelectedModelConfig();

  active.messages.push({
    role: "user",
    content: prompt,
    createdAt: now
  });

  if (isFirstMessage) {
    active.title = createTitle(prompt);
  }

  promptInput.value = "";
  autoSizeInput();
  isGenerating = true;

  const pendingMessage = {
    role: "assistant",
    content: "",
    createdAt: Date.now(),
    modelLabel: modelConfig.label,
    pending: true
  };

  active.messages.push(pendingMessage);
  saveState();
  render();

  try {
    pendingMessage.content = await requestRealReply(active.messages, modelConfig);
    pendingMessage.pending = false;
    pendingMessage.modelLabel = modelConfig.label;
    isGenerating = false;
    saveState();
    render();
  } catch (error) {
    pendingMessage.content = `I could not reach the real OpenAI API yet.\n\n${error.message}\n\nMake sure you start the local server with OPENAI_API_KEY set, then open the app through http://localhost:5173.`;
    pendingMessage.pending = false;
    pendingMessage.failed = true;
    pendingMessage.modelLabel = "System";
    isGenerating = false;
    saveState();
    render();
  }
}

function autoSizeInput() {
  promptInput.style.height = "auto";
  promptInput.style.height = `${Math.min(promptInput.scrollHeight, 170)}px`;
}

function copyLastAnswer() {
  const messages = getActiveConversation().messages;
  const lastAnswer = [...messages].reverse().find((message) => message.role === "assistant" && !message.pending);
  if (!lastAnswer) {
    showToast("No answer to copy");
    return;
  }

  writeClipboard(lastAnswer.content);
}

function writeClipboard(text) {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(
      () => showToast("Copied"),
      () => fallbackCopy(text)
    );
    return;
  }

  fallbackCopy(text);
}

function fallbackCopy(text) {
  const copyTarget = document.createElement("textarea");
  copyTarget.value = text;
  copyTarget.setAttribute("readonly", "");
  copyTarget.style.position = "fixed";
  copyTarget.style.opacity = "0";
  document.body.append(copyTarget);
  copyTarget.select();

  try {
    document.execCommand("copy");
    showToast("Copied");
  } catch {
    showToast("Copy failed");
  } finally {
    copyTarget.remove();
  }
}

function exportChat() {
  const active = getActiveConversation();
  const transcript = active.messages
    .filter((message) => !message.pending)
    .map((message) => `${message.role.toUpperCase()}: ${message.content}`)
    .join("\n\n");

  if (!transcript) {
    showToast("Nothing to export");
    return;
  }

  const blob = new Blob([transcript], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${active.title.replace(/[^\w-]+/g, "-").toLowerCase()}-chat.txt`;
  link.click();
  URL.revokeObjectURL(url);
}

function showToast(message) {
  const existing = document.querySelector(".toast");
  existing?.remove();

  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  document.body.append(toast);
  window.setTimeout(() => toast.remove(), 1900);
}

conversationList.addEventListener("click", (event) => {
  const button = event.target.closest(".conversation-item");
  if (button) setActiveConversation(button.dataset.id);
});

suggestionsEl.addEventListener("click", (event) => {
  const suggestion = event.target.closest(".suggestion");
  if (!suggestion) return;
  promptInput.value = suggestion.textContent;
  autoSizeInput();
  updateSendState();
  promptInput.focus();
});

chatForm.addEventListener("submit", submitPrompt);

promptInput.addEventListener("input", () => {
  autoSizeInput();
  updateSendState();
});

promptInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    chatForm.requestSubmit();
  }
});

document.getElementById("newChat").addEventListener("click", newConversation);

document.getElementById("themeToggle").addEventListener("click", () => {
  state.theme = state.theme === "dark" ? "light" : "dark";
  saveState();
  render();
});

document.getElementById("clearChats").addEventListener("click", () => {
  state = cloneStarterState();
  saveState();
  render();
});

document.getElementById("openSidebar").addEventListener("click", () => {
  appShell.classList.add("sidebar-open");
});

document.getElementById("closeSidebar").addEventListener("click", () => {
  appShell.classList.remove("sidebar-open");
});

document.getElementById("copyLast").addEventListener("click", copyLastAnswer);
document.getElementById("exportChat").addEventListener("click", exportChat);

document.getElementById("attachButton").addEventListener("click", () => {
  showToast("Attachment ready for a backend");
});

render();
