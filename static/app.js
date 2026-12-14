const tabs = document.querySelectorAll(".tab");
const panels = document.querySelectorAll(".tab-panel");

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    tabs.forEach((item) => item.classList.remove("active"));
    panels.forEach((panel) => panel.classList.remove("active"));
    tab.classList.add("active");
    document.getElementById(tab.dataset.tab).classList.add("active");
  });
});

function setStatus(id, message, isError = false) {
  const status = document.getElementById(id);
  status.textContent = message;
  status.classList.toggle("error", isError);
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) {
    const details = data.details ? ` — ${data.details}` : "";
    throw new Error(`${data.error || `Request failed (${response.status})`}${details}`);
  }
  return data;
}

async function loadModels(mode) {
  const select = document.getElementById(`${mode}-model`);
  const statusId = `${mode}-status`;
  select.innerHTML = '<option value="">Loading models...</option>';

  try {
    const data = await fetchJson(`/api/${mode}/models`);
    select.innerHTML = "";
    if (!data.models.length) {
      select.innerHTML = '<option value="">No models available</option>';
      setStatus(statusId, "No models were returned by the API.", true);
      return;
    }

    data.models.forEach((model) => {
      const option = document.createElement("option");
      option.value = model;
      option.textContent = model;
      select.appendChild(option);
    });
    setStatus(statusId, `${data.models.length} model(s) available.`);
  } catch (error) {
    select.innerHTML = '<option value="">Unavailable</option>';
    setStatus(statusId, error.message, true);
  }
}

function appendMessage(mode, role, content) {
  const log = document.getElementById(`${mode}-chat-log`);
  const message = document.createElement("div");
  message.className = `message ${role}`;
  if (role === "assistant") {
    message.appendChild(renderMarkdown(content));
  } else {
    message.textContent = content;
  }
  log.appendChild(message);
  log.scrollTop = log.scrollHeight;
}

function appendInline(container, text) {
  const pattern = /(`[^`\n]+`|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|_[^_\n]+_|~~[^~\n]+~~|\[([^\]]+)\]\(([^)]+)\))/g;
  let cursor = 0;
  let match;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > cursor) {
      container.appendChild(document.createTextNode(text.slice(cursor, match.index)));
    }

    const token = match[0];
    let element;
    if (token.startsWith("`")) {
      element = document.createElement("code");
      element.textContent = token.slice(1, -1);
    } else if (token.startsWith("**") || token.startsWith("__")) {
      element = document.createElement("strong");
      element.textContent = token.slice(2, -2);
    } else if (token.startsWith("~~")) {
      element = document.createElement("del");
      element.textContent = token.slice(2, -2);
    } else if (token.startsWith("[") && match[2] && match[3]) {
      element = document.createElement("a");
      const url = match[3].trim();
      if (/^(https?:\/\/|mailto:)/i.test(url)) {
        element.href = url;
        element.target = "_blank";
        element.rel = "noopener noreferrer";
      } else {
        element.href = "#";
      }
      element.textContent = match[2];
    } else {
      element = document.createElement("em");
      element.textContent = token.slice(1, -1);
    }

    container.appendChild(element);
    cursor = pattern.lastIndex;
  }

  if (cursor < text.length) {
    container.appendChild(document.createTextNode(text.slice(cursor)));
  }
}

function createParagraph(lines) {
  const paragraph = document.createElement("p");
  appendInline(paragraph, lines.join(" ").trim());
  return paragraph;
}

function createTable(headerLine, separatorLine, bodyLines) {
  const table = document.createElement("table");
  const thead = document.createElement("thead");
  const tbody = document.createElement("tbody");
  const headerRow = document.createElement("tr");
  const headers = headerLine.split("|").map((value) => value.trim()).filter(Boolean);

  headers.forEach((header) => {
    const cell = document.createElement("th");
    appendInline(cell, header);
    headerRow.appendChild(cell);
  });
  thead.appendChild(headerRow);

  bodyLines.forEach((line) => {
    const row = document.createElement("tr");
    line.split("|").map((value) => value.trim()).filter(Boolean).forEach((value) => {
      const cell = document.createElement("td");
      appendInline(cell, value);
      row.appendChild(cell);
    });
    tbody.appendChild(row);
  });

  table.append(thead, tbody);
  return table;
}

function renderMarkdown(markdown) {
  const fragment = document.createDocumentFragment();
  const lines = String(markdown || "").replace(/\r\n?/g, "\n").split("\n");
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) {
      index += 1;
      continue;
    }

    const fence = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (fence) {
      const codeLines = [];
      index += 1;
      while (index < lines.length && !lines[index].startsWith(fence[1][0])) {
        codeLines.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;

      const pre = document.createElement("pre");
      const code = document.createElement("code");
      if (fence[2].trim()) code.className = `language-${fence[2].trim().split(/\s+/)[0]}`;
      code.textContent = codeLines.join("\n");
      pre.appendChild(code);
      fragment.appendChild(pre);
      continue;
    }

    const heading = line.match(/^ {0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (heading) {
      const element = document.createElement(`h${heading[1].length}`);
      appendInline(element, heading[2]);
      fragment.appendChild(element);
      index += 1;
      continue;
    }

    if (/^ {0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      fragment.appendChild(document.createElement("hr"));
      index += 1;
      continue;
    }

    if (/^ {0,3}>\s?/.test(line)) {
      const quoteLines = [];
      while (index < lines.length && /^ {0,3}>\s?/.test(lines[index])) {
        quoteLines.push(lines[index].replace(/^ {0,3}>\s?/, ""));
        index += 1;
      }
      const quote = document.createElement("blockquote");
      quote.appendChild(createParagraph(quoteLines));
      fragment.appendChild(quote);
      continue;
    }

    const listMatch = line.match(/^ {0,3}([-+*]|\d+\.)\s+(.+)$/);
    if (listMatch) {
      const ordered = /\d+\./.test(listMatch[1]);
      const list = document.createElement(ordered ? "ol" : "ul");
      if (ordered) list.start = Number.parseInt(listMatch[1], 10);
      while (index < lines.length) {
        const itemMatch = lines[index].match(/^ {0,3}([-+*]|\d+\.)\s+(.+)$/);
        if (!itemMatch || /\d+\./.test(itemMatch[1]) !== ordered) break;
        const item = document.createElement("li");
        appendInline(item, itemMatch[2]);
        list.appendChild(item);
        index += 1;
      }
      fragment.appendChild(list);
      continue;
    }

    if (
      index + 1 < lines.length &&
      line.includes("|") &&
      /^ {0,3}\|? *:?-{3,}:? *(?:\| *:?-{3,}:? *)+\|? *$/.test(lines[index + 1])
    ) {
      const bodyLines = [];
      index += 2;
      while (index < lines.length && lines[index].includes("|") && lines[index].trim()) {
        bodyLines.push(lines[index]);
        index += 1;
      }
      fragment.appendChild(createTable(line, lines[index - bodyLines.length - 1], bodyLines));
      continue;
    }

    const paragraphLines = [line];
    index += 1;
    while (
      index < lines.length &&
      lines[index].trim() &&
      !/^ {0,3}(#{1,6})\s/.test(lines[index]) &&
      !/^ {0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/.test(lines[index]) &&
      !/^ {0,3}>\s?/.test(lines[index]) &&
      !/^ {0,3}([-+*]|\d+\.)\s/.test(lines[index]) &&
      !/^ {0,3}(`{3,}|~{3,})/.test(lines[index])
    ) {
      paragraphLines.push(lines[index]);
      index += 1;
    }
    fragment.appendChild(createParagraph(paragraphLines));
  }

  return fragment;
}

async function sendPrompt(mode, event) {
  event.preventDefault();
  const model = document.getElementById(`${mode}-model`).value;
  const promptInput = document.getElementById(`${mode}-prompt`);
  const prompt = promptInput.value.trim();
  const statusId = `${mode}-status`;

  if (!model || !prompt) {
    setStatus(statusId, "Select a model and enter a prompt.", true);
    return;
  }

  appendMessage(mode, "user", prompt);
  promptInput.value = "";
  setStatus(statusId, "Waiting for a response...");
  const startTime = performance.now();

  try {
    const data = await fetchJson(`/api/${mode}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, prompt }),
    });
    const elapsedSeconds = (performance.now() - startTime) / 1000;
    appendMessage(mode, "assistant", data.response);
    setStatus(statusId, `Response received. Time Taken ${elapsedSeconds.toFixed(2)} Secs`);
  } catch (error) {
    setStatus(statusId, error.message, true);
  }
}

function metricCard(title, value, detail) {
  return `
    <article class="metric-card">
      <span>${title}</span>
      <strong>${value}</strong>
      <small>${detail}</small>
    </article>
  `;
}

async function updateMetrics(mode) {
  const grid = document.getElementById(`${mode}-metrics-grid`);
  try {
    const metrics = await fetchJson(`/api/${mode}/metrics`);
    grid.innerHTML =
      metricCard("CPU", `${metrics.cpu.percent}%`, `${metrics.cpu.count} logical CPU(s)`) +
      metricCard(
        "Memory",
        `${metrics.memory.percent}%`,
        `${metrics.memory.used_gb} / ${metrics.memory.total_gb} GB`,
      ) +
      metricCard(
        "Disk",
        `${metrics.disk.percent}%`,
        `${metrics.disk.used_gb} / ${metrics.disk.total_gb} GB`,
      );
  } catch (error) {
    grid.innerHTML = metricCard("Metrics unavailable", "—", error.message);
  }
}

document.getElementById("offline-refresh").addEventListener("click", () => loadModels("offline"));
document.getElementById("online-refresh").addEventListener("click", () => loadModels("online"));
document.getElementById("offline-form").addEventListener("submit", (event) => sendPrompt("offline", event));
document.getElementById("online-form").addEventListener("submit", (event) => sendPrompt("online", event));

loadModels("offline");
loadModels("online");
updateMetrics("offline");
updateMetrics("online");
setInterval(() => updateMetrics("offline"), 3000);
setInterval(() => updateMetrics("online"), 3000);
