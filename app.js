const STORAGE_KEY = "gamebook";
const THEME_KEY = "gamebook_theme";

let state = {
    mode: "edit",       // "edit" | "play"
    currentPage: 1,
    history: [],        // zásobník navštívených stránek v herním režimu
    search: "",
    book: {
        startPage: 1,
        pages: {
            1: {
                title: "Úvod",
                text: "",
                note: "",
                isEnd: false,
                links: []
            }
        }
    }
};

// ===== DOM ELEMENTY =====
const editor = document.getElementById("editor");
const player = document.getElementById("player");
const toggleModeBtn = document.getElementById("toggle-mode");
const saveStatus = document.getElementById("save-status");
const themeToggleBtn = document.getElementById("theme-toggle");

const pageList = document.getElementById("page-list");
const pageCount = document.getElementById("page-count");
const pageSearch = document.getElementById("page-search");

const pageNumber = document.getElementById("page-number");
const pageTitle = document.getElementById("page-title");
const pageText = document.getElementById("page-text");
const pageNote = document.getElementById("page-note");
const pageIsEnd = document.getElementById("page-is-end");
const linkList = document.getElementById("link-list");

const playPageNumber = document.getElementById("play-page-number");
const playTitle = document.getElementById("play-title");
const playText = document.getElementById("play-text");
const playLinks = document.getElementById("play-links");
const playBackBtn = document.getElementById("play-back");

const validatorModal = document.getElementById("validator-modal");
const validatorBody = document.getElementById("validator-body");

// ===== UKLÁDÁNÍ & NAČÍTÁNÍ =====
let saveTimer = null;

function autosave() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.book));
    const time = new Date().toLocaleTimeString("cs-CZ", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    saveStatus.textContent = `Uloženo (${time})`;
    saveStatus.classList.add("saved");

    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
        saveStatus.classList.remove("saved");
    }, 2500);
}

function normalizeBook(book) {
    if (!book || !book.pages) return state.book;
    Object.values(book.pages).forEach(p => {
        if (typeof p.title !== "string") p.title = "";
        if (typeof p.text !== "string") p.text = "";
        if (typeof p.note !== "string") p.note = "";
        if (typeof p.isEnd !== "boolean") p.isEnd = false;
        if (!Array.isArray(p.links)) p.links = [];
    });
    return book;
}

function loadFromLocalStorage() {
    const data = localStorage.getItem(STORAGE_KEY);
    if (!data) return;

    try {
        state.book = normalizeBook(JSON.parse(data));
        state.currentPage = state.book.pages[state.book.startPage]
            ? state.book.startPage
            : Number(Object.keys(state.book.pages)[0]) || 1;
    } catch (e) {
        console.error("Nepodařilo se načíst uložená data", e);
    }
}

function getSortedPageNumbers() {
    return Object.keys(state.book.pages).map(Number).sort((a, b) => a - b);
}

// ===== DARK MODE =====
function applyTheme(theme) {
    const isDark = theme === "dark";
    document.body.classList.toggle("dark", isDark);
    themeToggleBtn.textContent = isDark ? "☀️" : "🌙";
    localStorage.setItem(THEME_KEY, theme);
}

themeToggleBtn.onclick = () => {
    const next = document.body.classList.contains("dark") ? "light" : "dark";
    applyTheme(next);
};

// ===== VALIDÁTOR PŘÍBĚHU =====
function analyzeBook() {
    const pageNums = getSortedPageNumbers();
    const start = state.book.startPage;
    const incoming = new Set([start]);

    const brokenLinks = []; // { from, linkIndex, target, text }
    const deadEnds = [];    // [pageNum]
    const orphans = [];     // [pageNum]

    pageNums.forEach(n => {
        const page = state.book.pages[n];
        if (page.links.length === 0 && !page.isEnd) {
            deadEnds.push(n);
        }
        page.links.forEach((link, idx) => {
            if (!state.book.pages[link.target]) {
                brokenLinks.push({ from: n, idx, target: link.target, text: link.text || "(bez textu)" });
            } else {
                incoming.add(link.target);
            }
        });
    });

    pageNums.forEach(n => {
        if (!incoming.has(n)) {
            orphans.push(n);
        }
    });

    return { brokenLinks, deadEnds, orphans };
}

function openValidatorModal() {
    const { brokenLinks, deadEnds, orphans } = analyzeBook();
    validatorBody.innerHTML = "";

    if (brokenLinks.length === 0 && deadEnds.length === 0 && orphans.length === 0) {
        validatorBody.innerHTML = `<p style="color: var(--success); margin: 0;">✅ Skvělá práce! V celém příběhu nejsou žádné rozbité odkazy, slepé uličky ani osiřelé stránky.</p>`;
        validatorModal.hidden = false;
        return;
    }

    const goTo = (n) => {
        state.mode = "edit";
        state.currentPage = n;
        validatorModal.hidden = true;
        render();
    };

    if (brokenLinks.length > 0) {
        const div = document.createElement("div");
        div.className = "report-group";
        div.innerHTML = `<h4 style="color: var(--danger);">🔴 Rozbité odkazy (${brokenLinks.length})</h4>`;
        const ul = document.createElement("ul");
        ul.className = "report-list";
        brokenLinks.forEach(item => {
            const li = document.createElement("li");
            const btn = document.createElement("button");
            btn.className = "report-link";
            btn.textContent = `Strana ${item.from}`;
            btn.onclick = () => goTo(item.from);
            li.append(btn, ` – volba „${item.text}“ míří na neexistující stranu ${item.target}`);
            ul.appendChild(li);
        });
        div.appendChild(ul);
        validatorBody.appendChild(div);
    }

    if (deadEnds.length > 0) {
        const div = document.createElement("div");
        div.className = "report-group";
        div.innerHTML = `<h4 style="color: var(--warning);">🟠 Slepé uličky bez voleb (${deadEnds.length})</h4>`;
        const ul = document.createElement("ul");
        ul.className = "report-list";
        deadEnds.forEach(n => {
            const li = document.createElement("li");
            const btn = document.createElement("button");
            btn.className = "report-link";
            btn.textContent = `Strana ${n} – ${state.book.pages[n].title || "bez názvu"}`;
            btn.onclick = () => goTo(n);
            li.appendChild(btn);
            ul.appendChild(li);
        });
        div.appendChild(ul);
        validatorBody.appendChild(div);
    }

    if (orphans.length > 0) {
        const div = document.createElement("div");
        div.className = "report-group";
        div.innerHTML = `<h4 style="color: var(--info);">🔵 Osiřelé stránky (${orphans.length})</h4>`;
        const ul = document.createElement("ul");
        ul.className = "report-list";
        orphans.forEach(n => {
            const li = document.createElement("li");
            const btn = document.createElement("button");
            btn.className = "report-link";
            btn.textContent = `Strana ${n} – ${state.book.pages[n].title || "bez názvu"}`;
            btn.onclick = () => goTo(n);
            li.append(btn, " (nevede na ni žádný odkaz)");
            ul.appendChild(li);
        });
        div.appendChild(ul);
        validatorBody.appendChild(div);
    }

    validatorModal.hidden = false;
}

// ===== RENDEROVÁNÍ =====
function render() {
    renderMode();
    renderPageList();
    state.mode === "edit" ? renderEditor() : renderPlayer();
}

function renderMode() {
    const isPlay = state.mode === "play";
    editor.hidden = isPlay;
    player.hidden = !isPlay;
    document.body.classList.toggle("play-mode", isPlay);
    toggleModeBtn.textContent = isPlay ? "✏️ Zpět do editoru" : "▶ Hrát";
}

function renderPageList() {
    pageList.innerHTML = "";
    const allNums = getSortedPageNumbers();
    pageCount.textContent = allNums.length;

    const { brokenLinks, deadEnds, orphans } = analyzeBook();
    const brokenSet = new Set(brokenLinks.map(b => b.from));
    const deadSet = new Set(deadEnds);
    const orphanSet = new Set(orphans);

    const query = state.search.trim().toLowerCase();

    allNums
        .filter(n => {
            if (!query) return true;
            const title = (state.book.pages[n].title || "").toLowerCase();
            return String(n).includes(query) || title.includes(query);
        })
        .forEach(n => {
            const page = state.book.pages[n];
            const li = document.createElement("li");
            if (n === state.currentPage) li.classList.add("active");

            const label = document.createElement("span");
            label.textContent = `${n} – ${page.title || "—"}`;
            li.appendChild(label);

            const badges = document.createElement("span");
            badges.className = "page-badges";

            if (brokenSet.has(n)) {
                const d = document.createElement("span");
                d.className = "badge-dot dot-error";
                d.title = "Obsahuje rozbitý odkaz";
                badges.appendChild(d);
            }
            if (deadSet.has(n)) {
                const d = document.createElement("span");
                d.className = "badge-dot dot-warning";
                d.title = "Slepá ulička (žádné volby)";
                badges.appendChild(d);
            }
            if (orphanSet.has(n)) {
                const d = document.createElement("span");
                d.className = "badge-dot dot-info";
                d.title = "Osiřelá stránka (nic sem nevede)";
                badges.appendChild(d);
            }
            if (page.isEnd) {
                const d = document.createElement("span");
                d.className = "badge-dot dot-end";
                d.title = "Konec příběhu";
                badges.appendChild(d);
            }

            li.appendChild(badges);
            li.onclick = () => {
                state.currentPage = n;
                render();
            };

            pageList.appendChild(li);
        });
}

function renderEditor() {
    const page = state.book.pages[state.currentPage];
    if (!page) return;

    pageNumber.textContent = state.currentPage;
    pageTitle.value = page.title;
    pageText.value = page.text;
    pageNote.value = page.note || "";
    pageIsEnd.checked = Boolean(page.isEnd);

    renderLinks();
}

function renderLinks() {
    linkList.innerHTML = "";
    const links = state.book.pages[state.currentPage].links;
    const allNums = getSortedPageNumbers();

    links.forEach((link, index) => {
        const li = document.createElement("li");
        const exists = Boolean(state.book.pages[link.target]);
        if (!exists) li.classList.add("broken-link");

        const text = document.createElement("input");
        text.type = "text";
        text.value = link.text;
        text.placeholder = "Text volby…";
        text.oninput = () => {
            link.text = text.value;
            autosave();
        };

        const select = document.createElement("select");
        if (!exists) {
            const missingOpt = document.createElement("option");
            missingOpt.value = link.target;
            missingOpt.textContent = `⚠ ${link.target} (neexistuje)`;
            missingOpt.selected = true;
            select.appendChild(missingOpt);
        }

        allNums.forEach(n => {
            const opt = document.createElement("option");
            opt.value = n;
            const t = state.book.pages[n].title || "—";
            opt.textContent = `${n} – ${t}`;
            if (n === link.target) opt.selected = true;
            select.appendChild(opt);
        });

        select.onchange = () => {
            link.target = Number(select.value);
            autosave();
            renderPageList();
            renderLinks();
        };

        const go = document.createElement("button");
        go.textContent = "➡";
        go.title = "Přejít na cílovou stránku";
        go.onclick = () => {
            if (state.book.pages[link.target]) {
                state.currentPage = link.target;
                render();
            } else {
                alert("Cílová stránka neexistuje.");
            }
        };

        const remove = document.createElement("button");
        remove.textContent = "✖";
        remove.title = "Smazat volbu";
        remove.className = "btn-danger";
        remove.onclick = () => {
            links.splice(index, 1);
            autosave();
            renderPageList();
            renderLinks();
        };

        li.append(text, select, go, remove);
        linkList.appendChild(li);
    });
}

function renderPlayer() {
    const page = state.book.pages[state.currentPage];
    if (!page) return;

    playPageNumber.textContent = state.currentPage;
    playTitle.textContent = page.title || "";
    playText.textContent = page.text || "(Tato stránka zatím nemá žádný text.)";

    playBackBtn.hidden = state.history.length === 0;
    playLinks.innerHTML = "";

    if (page.links.length === 0) {
        const endMsg = document.createElement("p");
        endMsg.style.color = "var(--muted)";
        endMsg.style.fontStyle = "italic";
        endMsg.textContent = page.isEnd ? "— Konec příběhu —" : "(Zde zatím nevedou žádné další volby.)";
        playLinks.appendChild(endMsg);
        return;
    }

    page.links.forEach(link => {
        const btn = document.createElement("button");
        btn.textContent = `${link.text || "Pokračovat"} → (${link.target})`;
        btn.onclick = () => {
            if (state.book.pages[link.target]) {
                state.history.push(state.currentPage);
                state.currentPage = link.target;
                render();
                document.getElementById("player").scrollTop = 0;
            } else {
                alert(`Cílová stránka ${link.target} neexistuje.`);
            }
        };
        playLinks.appendChild(btn);
    });
}

// ===== AKCE A EXPORTY =====
function exportToJSON() {
    const data = JSON.stringify(state.book, null, 2);
    downloadFile(data, "gamebook-zaloha.json", "application/json");
}

function exportToPlayableHTML() {
    const bookJson = JSON.stringify(state.book).replace(/</g, "\\u003c");
    const isDark = document.body.classList.contains("dark");
    const html = `<!DOCTYPE html>
<html lang="cs">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${(state.book.pages[state.book.startPage]?.title || "Gamebook").replace(/</g, "&lt;")}</title>
<style>
  body { margin:0; font-family: Georgia, serif; background:${isDark ? "#141417" : "#f3efe9"}; color:${isDark ? "#e8e6e3" : "#2c2620"}; padding:2rem 1rem; }
  .paper { max-width:740px; margin:0 auto; background:${isDark ? "#222228" : "#fff"}; border:1px solid ${isDark ? "#32323c" : "#dfd8cc"}; border-radius:12px; padding:2rem; box-shadow:0 4px 20px rgba(0,0,0,0.08); }
  .meta { display:flex; justify-content:space-between; align-items:center; font-family:system-ui,sans-serif; font-size:0.85rem; color:${isDark ? "#9ca3af" : "#78716c"}; border-bottom:1px solid ${isDark ? "#32323c" : "#dfd8cc"}; padding-bottom:0.6rem; margin-bottom:1.2rem; }
  h1 { margin:0 0 1rem; font-size:1.75rem; }
  .text { white-space:pre-wrap; line-height:1.75; font-size:1.1rem; margin-bottom:1.8rem; }
  .links { display:flex; flex-direction:column; gap:0.55rem; border-top:1px solid ${isDark ? "#32323c" : "#dfd8cc"}; padding-top:1.2rem; }
  button { font-family:inherit; font-size:1rem; padding:0.75rem 1rem; border-radius:8px; border:1px solid ${isDark ? "#818cf8" : "#4f46e5"}; background:${isDark ? "rgba(129,140,248,0.14)" : "#eef2ff"}; color:inherit; cursor:pointer; text-align:left; }
  button:hover { background:${isDark ? "#6366f1" : "#4f46e5"}; color:#fff; }
  .ctrl button { font-family:system-ui,sans-serif; font-size:0.82rem; padding:0.35rem 0.65rem; margin-left:0.4rem; }
</style>
</head>
<body>
<div class="paper">
  <div class="meta">
    <span>Strana <strong id="num"></strong></span>
    <span class="ctrl">
      <button id="back" hidden>← Zpět</button>
      <button id="restart">↺ Od začátku</button>
    </span>
  </div>
  <h1 id="title"></h1>
  <div class="text" id="text"></div>
  <div class="links" id="links"></div>
</div>
<script>
  const book = ${bookJson};
  let current = book.startPage || 1;
  let history = [];
  function show() {
    const p = book.pages[current];
    document.getElementById("num").textContent = current;
    document.getElementById("title").textContent = p.title || "";
    document.getElementById("text").textContent = p.text || "";
    document.getElementById("back").hidden = history.length === 0;
    const linksEl = document.getElementById("links");
    linksEl.innerHTML = "";
    if (!p.links.length) {
      linksEl.innerHTML = "<em style='opacity:0.7'>— Konec příběhu —</em>";
      return;
    }
    p.links.forEach(l => {
      const b = document.createElement("button");
      b.textContent = (l.text || "Pokračovat") + " → (" + l.target + ")";
      b.onclick = () => { if (book.pages[l.target]) { history.push(current); current = l.target; show(); window.scrollTo(0,0); } };
      linksEl.appendChild(b);
    });
  }
  document.getElementById("back").onclick = () => { if (history.length) { current = history.pop(); show(); } };
  document.getElementById("restart").onclick = () => { history = []; current = book.startPage || 1; show(); };
  show();
<\/script>
</body>
</html>`;

    downloadFile(html, "gamebook-hra.html", "text/html");
}

function downloadFile(content, filename, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}

function createMultiplePages(count) {
    const nums = getSortedPageNumbers();
    let next = nums.length ? Math.max(...nums) + 1 : 1;
    for (let i = 0; i < count; i++) {
        state.book.pages[next++] = { title: "", text: "", note: "", isEnd: false, links: [] };
    }
    state.currentPage = next - 1;
    autosave();
    render();
}

function deleteMultiplePages(count) {
    if (count <= 0) return;
    const start = state.book.startPage;
    const pages = getSortedPageNumbers().filter(n => n !== start).reverse();

    if (pages.length === 0) {
        alert("Nejsou žádné stránky ke smazání.");
        return;
    }

    const toDelete = pages.slice(0, count);
    if (!confirm(`Smazat ${toDelete.length} stránek (${toDelete.join(", ")})?`)) return;

    toDelete.forEach(n => delete state.book.pages[n]);

    if (!state.book.pages[state.currentPage]) {
        state.currentPage = getSortedPageNumbers()[0] || start;
    }
    autosave();
    render();
}

function newBook() {
    if (!confirm("Opravdu vytvořit nový gamebook? Neuložená data bez zálohy budou přepsána.")) return;
    state.book = {
        startPage: 1,
        pages: { 1: { title: "Úvod", text: "", note: "", isEnd: false, links: [] } }
    };
    state.currentPage = 1;
    state.history = [];
    state.mode = "edit";
    autosave();
    render();
}

// ===== EVENT LISTENERY =====
toggleModeBtn.onclick = () => {
    state.mode = state.mode === "edit" ? "play" : "edit";
    if (state.mode === "play") state.history = [];
    render();
};

playBackBtn.onclick = () => {
    if (state.history.length > 0) {
        state.currentPage = state.history.pop();
        render();
    }
};

document.getElementById("play-restart").onclick = () => {
    state.history = [];
    state.currentPage = state.book.startPage || 1;
    render();
};

pageSearch.oninput = () => {
    state.search = pageSearch.value;
    renderPageList();
};

pageTitle.oninput = () => {
    state.book.pages[state.currentPage].title = pageTitle.value;
    autosave();
    renderPageList();
};

pageText.oninput = () => {
    state.book.pages[state.currentPage].text = pageText.value;
    autosave();
};

pageNote.oninput = () => {
    state.book.pages[state.currentPage].note = pageNote.value;
    autosave();
};

pageIsEnd.onchange = () => {
    state.book.pages[state.currentPage].isEnd = pageIsEnd.checked;
    autosave();
    renderPageList();
};

document.getElementById("add-link").onclick = () => {
    state.book.pages[state.currentPage].links.push({
        text: "",
        target: state.currentPage
    });
    autosave();
    renderPageList();
    renderLinks();
};

document.getElementById("add-page").onclick = () => {
    const nums = getSortedPageNumbers();
    const next = nums.length ? Math.max(...nums) + 1 : 1;
    state.book.pages[next] = { title: "", text: "", note: "", isEnd: false, links: [] };
    state.currentPage = next;
    autosave();
    render();
};

document.getElementById("delete-page").onclick = () => {
    const n = state.currentPage;
    if (n === state.book.startPage) {
        alert("Nelze smazat startovní stránku.");
        return;
    }
    if (!confirm(`Smazat stránku ${n}?`)) return;
    delete state.book.pages[n];
    state.currentPage = getSortedPageNumbers()[0] || 1;
    autosave();
    render();
};

document.getElementById("add-multiple").onclick = () => {
    const n = Number(prompt("Kolik stránek vytvořit?", 5));
    if (n > 0) createMultiplePages(n);
};

document.getElementById("delete-multiple").onclick = () => {
    const n = Number(prompt("Kolik stránek smazat?", 5));
    if (n > 0) deleteMultiplePages(n);
};

document.getElementById("save").onclick = exportToJSON;
document.getElementById("export-html").onclick = exportToPlayableHTML;
document.getElementById("new-book").onclick = newBook;

document.getElementById("import").onclick = () => document.getElementById("import-file").click();
document.getElementById("import-file").onchange = e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
        try {
            state.book = normalizeBook(JSON.parse(reader.result));
            state.currentPage = state.book.startPage || 1;
            state.history = [];
            autosave();
            render();
        } catch {
            alert("Neplatný JSON soubor.");
        }
    };
    reader.readAsText(file);
    e.target.value = "";
};

document.getElementById("validate-book").onclick = openValidatorModal;
document.getElementById("close-validator").onclick = () => validatorModal.hidden = true;
validatorModal.onclick = e => {
    if (e.target === validatorModal) validatorModal.hidden = true;
};

// ===== START =====
applyTheme(localStorage.getItem(THEME_KEY) || "light");
loadFromLocalStorage();
render();