const form = document.querySelector("#card-form");
const input = document.querySelector("#username");
const image = document.querySelector("#card-image");
const frame = document.querySelector("#card-frame");
const emptyState = document.querySelector("#empty-state");
const emptyTitle = document.querySelector("#empty-title");
const emptyHint = document.querySelector("#empty-hint");
const statusLine = document.querySelector("#status");
const rawLink = document.querySelector("#raw-link");
const embedCode = document.querySelector("#embed-code code");
const copyButton = document.querySelector("#copy-button");
const copyStatus = document.querySelector("#copy-status");

let hasCard = false;
let requestId = 0;
let lastSuccess = null;

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const username = input.value.trim();

  if (!username) {
    setStatus("Enter a username to load a card.", "error");
    input.focus();
    return;
  }

  loadCard(username);
});

copyButton.addEventListener("click", async () => {
  const text = embedCode.textContent ?? "";
  if (!text || copyButton.disabled) {
    return;
  }

  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      fallbackCopy(text);
    }
    copyStatus.textContent = "Embed copied to the clipboard.";
  } catch {
    copyStatus.textContent = "Copy failed. Select the code and copy it manually.";
    embedCode.parentElement.focus();
  }
});

function loadCard(username) {
  const id = requestId + 1;
  requestId = id;
  const url = `/api/card?user=${encodeURIComponent(username)}`;

  setStatus(`Rendering @${username}...`, "loading");
  frame.classList.add("is-loading");
  rawLink.hidden = true;
  copyButton.disabled = true;
  copyStatus.textContent = "";

  if (!hasCard) {
    emptyState.hidden = false;
    emptyTitle.textContent = "Rendering card";
    emptyHint.textContent = "Fetching live data from GitHub.";
  }

  image.onload = () => {
    if (id !== requestId) {
      return;
    }
    hasCard = true;
    lastSuccess = { url, username };
    frame.classList.remove("is-loading");
    emptyState.hidden = true;
    image.hidden = false;
    image.alt = `GitHub stats for @${username}`;
    rawLink.href = url;
    rawLink.hidden = false;
    writeEmbed(url, username);
    copyButton.disabled = false;
    setStatus(`Loaded @${username}.`, "success");
    updateLocation(username);
  };

  image.onerror = () => {
    if (id !== requestId) {
      return;
    }
    frame.classList.remove("is-loading");
    setStatus("The card request failed. Check your connection and try again.", "error");
    if (lastSuccess) {
      rawLink.href = lastSuccess.url;
      rawLink.hidden = false;
      writeEmbed(lastSuccess.url, lastSuccess.username);
      copyButton.disabled = false;
    } else {
      emptyState.hidden = false;
      emptyTitle.textContent = "Card unavailable";
      emptyHint.textContent = "The request did not complete. Try again.";
    }
  };

  image.src = url;
}

function writeEmbed(url, username) {
  const absolute = new URL(url, window.location.origin).href;
  embedCode.textContent =
    `<img src="${absolute}" width="840" height="384" alt="GitHub stats for ${username}">`;
}

function updateLocation(username) {
  const params = new URLSearchParams(window.location.search);
  params.set("user", username);
  const query = params.toString();
  window.history.replaceState(null, "", `${window.location.pathname}?${query}`);
}

function setStatus(message, state) {
  statusLine.textContent = message;
  statusLine.dataset.state = state;
}

function fallbackCopy(text) {
  const helper = document.createElement("textarea");
  helper.value = text;
  helper.setAttribute("readonly", "");
  helper.style.position = "fixed";
  helper.style.opacity = "0";
  document.body.appendChild(helper);
  helper.select();
  document.execCommand("copy");
  document.body.removeChild(helper);
}

const initialUser = new URLSearchParams(window.location.search).get("user");
if (initialUser) {
  input.value = initialUser;
  loadCard(initialUser);
}
