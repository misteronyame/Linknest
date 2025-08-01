// ——— Initialization ———
const linkForm   = document.getElementById("linkForm");
const titleInput = document.getElementById("titleInput");
const urlInput   = document.getElementById("urlInput");
const tagInput   = document.getElementById("tagInput");
const linkList   = document.getElementById("linkList");

let savedLinks = JSON.parse(localStorage.getItem("linknestLinks")) || [];
renderLinks(savedLinks);

// ——— Form Submission ———
linkForm.addEventListener("submit", e => {
  e.preventDefault();
  const newLink = {
    id: Date.now(),
    title: titleInput.value.trim(),
    url: urlInput.value.trim(),
    tag: tagInput.value.trim(),
    status: "checking"
  };
  savedLinks.push(newLink);
  localStorage.setItem("linknestLinks", JSON.stringify(savedLinks));
  titleInput.value = urlInput.value = tagInput.value = "";
  renderLinks(savedLinks);
  checkLinkHealth(newLink);
});

// ——— Render, Filter, Sort ———
function renderLinks(links) {
  const searchValue = document.getElementById("searchInput").value.toLowerCase();
  const tagValue    = document.getElementById("tagFilter").value;
  const sortValue   = document.getElementById("sortSelect").value;

  // Filter
  let filtered = links.filter(link => {
    const matchesSearch =
      link.title.toLowerCase().includes(searchValue) ||
      link.url.toLowerCase().includes(searchValue) ||
      link.tag.toLowerCase().includes(searchValue);
    const matchesTag = !tagValue || link.tag === tagValue;
    return matchesSearch && matchesTag;
  });

  // Sort
  if (sortValue === "title") {
    filtered.sort((a, b) => a.title.localeCompare(b.title));
  } else if (sortValue === "status") {
    const order = { working: 0, checking: 1, unknown: 2, broken: 3 };
    filtered.sort((a, b) => (order[a.status]||4) - (order[b.status]||4));
  } else {
    filtered.sort((a, b) => b.id - a.id);
  }

  // Render
  linkList.innerHTML = "";
  filtered.forEach(link => {
    const card = document.createElement("div");
    card.className = "bg-white p-4 rounded shadow flex justify-between items-start";

    // Left: info
    const left = document.createElement("div");
    left.innerHTML = `
      <p class="font-semibold">${link.title}</p>
      <p class="text-sm text-gray-600 truncate max-w-md">${link.url}</p>
      <p class="text-xs text-gray-500">Tag: ${link.tag||"-"}</p>
    `;

    // Right: actions
    const right = document.createElement("div");
    right.className = "space-x-2 text-right";

    // Status
    const status = document.createElement("span");
    status.id = `status-${link.id}`;
    status.textContent = getStatusIcon(link.status);
    status.className = "text-sm";

    // Copy
    const copyBtn = document.createElement("button");
    copyBtn.textContent = "📋";
    copyBtn.onclick = () => {
      navigator.clipboard.writeText(link.url).then(() => {
        copyBtn.textContent = "✅";
        setTimeout(() => copyBtn.textContent = "📋", 1000);
      });
    };

    // Delete
    const delBtn = document.createElement("button");
    delBtn.textContent = "🗑️";
    delBtn.onclick = () => {
      savedLinks = savedLinks.filter(l => l.id !== link.id);
      localStorage.setItem("linknestLinks", JSON.stringify(savedLinks));
      renderLinks(savedLinks);
      updateTagDropdown(savedLinks);
    };

    right.append(status, copyBtn, delBtn);
    card.append(left, right);
    linkList.appendChild(card);

    // Health check if needed
    if (link.status === "checking" || link.status === "unknown") {
      checkLinkHealth(link);
    }
  });

  updateTagDropdown(links);
}

// ——— Health Check ———
function checkLinkHealth(link) {
  const proxy = "https://api.allorigins.win/raw?url=" + encodeURIComponent(link.url);
  fetch(proxy)
    .then(res => updateLinkStatus(link.id, res.ok ? "working" : "broken"))
    .catch(() => updateLinkStatus(link.id, "unknown"));
}

function updateLinkStatus(id, status) {
  const idx = savedLinks.findIndex(l => l.id === id);
  if (idx > -1) {
    savedLinks[idx].status = status;
    localStorage.setItem("linknestLinks", JSON.stringify(savedLinks));
    const span = document.getElementById(`status-${id}`);
    if (span) span.textContent = getStatusIcon(status);
  }
}

function getStatusIcon(status) {
  if (status === "working")  return "✅";
  if (status === "broken")   return "❌";
  if (status === "checking") return "⏳";
  return "⚠️";
}

// ——— Tag Dropdown ———
function updateTagDropdown(links) {
  const filter = document.getElementById("tagFilter");
  if (!filter) return;
  const tags = [...new Set(links.map(l => l.tag).filter(Boolean))];
  filter.innerHTML = `<option value="">All Tags</option>`;
  tags.forEach(tag => {
    const opt = document.createElement("option");
    opt.value = tag;
    opt.textContent = tag;
    filter.appendChild(opt);
  });
}

// ——— Export ———
function exportLinks(format) {
  const links = JSON.parse(localStorage.getItem("linknestLinks")||"[]");
  if (!links.length) return alert("No links to export.");
  let data, ext;

  if (format === "json") {
    data = JSON.stringify(links, null,2); ext = ".json";
  } else if (format === "txt") {
    data = links.map(l =>
      `Title: ${l.title}\nURL: ${l.url}\nTag: ${l.tag}\nStatus: ${l.status}\n`
    ).join("\n"); ext = ".txt";
  } else {
    const hdr = "Title,URL,Tag,Status\n";
    const rows = links.map(l =>
      [`"${l.title}"`,`"${l.url}"`,`"${l.tag}"`,`"${l.status}"`].join(",")
    ).join("\n");
    data = hdr+rows; ext = ".csv";
  }

  const blob = new Blob([data], { type: "text/plain" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "linknest_export"+ext;
  a.click();
}

// ——— Import ———
function handleImport(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const imported = JSON.parse(reader.result);
      if (!Array.isArray(imported)) throw Error("Not an array");
      imported.forEach(l => {
        if (!l.url || !l.title) throw Error("Missing fields");
      });
      const merged = [...savedLinks, ...imported];
      savedLinks = Array.from(new Map(merged.map(l=>[l.url,l])).values());
      localStorage.setItem("linknestLinks", JSON.stringify(savedLinks));
      renderLinks(savedLinks);
      alert("✅ Import successful!");
    } catch(err) {
      alert("❌ Import failed: "+err.message);
    }
  };
  reader.readAsText(file);
}

// ——— Live Filters & Sort ———
document.getElementById("searchInput")
  .addEventListener("input", () => renderLinks(savedLinks));
document.getElementById("tagFilter")
  .addEventListener("change", () => renderLinks(savedLinks));
document.getElementById("sortSelect")
  .addEventListener("change", () => renderLinks(savedLinks));
