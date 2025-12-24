let state = {
    mode: "edit",       // "edit" | "play"
    currentPage: 1,
    book: {
        startPage: 1,
        pages: {
            1: {
                title: "Úvod",
                text: "",
                links: []
            }
        }
    }
};
const STORAGE_KEY = "gamebook";

const editor = document.getElementById("editor");
const player = document.getElementById("player");

const pageList = document.getElementById("page-list");
const pageNumber = document.getElementById("page-number");
const pageTitle = document.getElementById("page-title");
const pageText = document.getElementById("page-text");
const linkList = document.getElementById("link-list");

const playPageNumber = document.getElementById("play-page-number");
const playTitle = document.getElementById("play-title");
const playText = document.getElementById("play-text");
const playLinks = document.getElementById("play-links");
function saveToLocalStorage() {
    localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(state.book)
    );
}
function loadFromLocalStorage() {
    const data = localStorage.getItem(STORAGE_KEY);
    if (!data) return;

    try {
    state.book = JSON.parse(data);
    state.currentPage = state.book.startPage || 1;
    } catch (e) {
    console.error("Nepodařilo se načíst uložená data", e);
    }
}
function exportToJSON() {
    const data = JSON.stringify(state.book, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = "gamebook.json";
    a.click();

    URL.revokeObjectURL(url);
}


function render() {
    renderMode();
    renderPageList();
    state.mode === "edit" ? renderEditor() : renderPlayer();
}
function renderMode() {
    editor.hidden = state.mode !== "edit";
    player.hidden = state.mode !== "play";
}
function renderPageList() {
    pageList.innerHTML = "";

    Object.keys(state.book.pages)
        .map(Number)
        .sort((a, b) => a - b)
        .forEach(n => {
            const li = document.createElement("li");
            const title = state.book.pages[n].title || "—";
            li.textContent = `${n} – ${title}`;

            if (n === state.currentPage) {
                li.style.fontWeight = "bold";
            }

            li.onclick = () => {
                state.currentPage = n;
                render();
            };

            pageList.appendChild(li);
        });
}

function renderEditor() {
    const page = state.book.pages[state.currentPage];

    pageNumber.textContent = state.currentPage;
    pageTitle.value = page.title;
    pageText.value = page.text;

    renderLinks();
}
pageTitle.oninput = () => {
    state.book.pages[state.currentPage].title = pageTitle.value;
    renderPageList();
};

pageText.oninput = () => {
    state.book.pages[state.currentPage].text = pageText.value;
};

function renderLinks() {
    linkList.innerHTML = "";
    const links = state.book.pages[state.currentPage].links;

    links.forEach((link, index) => {
        const li = document.createElement("li");

        const text = document.createElement("input");
        text.value = link.text;
        text.placeholder = "Text volby";
        text.oninput = () => link.text = text.value;

        const target = document.createElement("input");
        target.type = "number";
        target.value = link.target;
        target.placeholder = "Strana";
        target.oninput = () => link.target = Number(target.value);

        const go = document.createElement("button");
        go.textContent = "➡";
        go.title = "Přejít na stránku";
        go.onclick = () => {
            if (state.book.pages[link.target]) {
                state.currentPage = link.target;
                render();
            } else {
                alert("Cílová stránka neexistuje");
            }
        };

        const remove = document.createElement("button");
        remove.textContent = "✖";
        remove.onclick = () => {
            links.splice(index, 1);
            render();
        };

        li.append(text, target, go, remove);
        linkList.appendChild(li);
    });
}


document.getElementById("add-link").onclick = () => {
    state.book.pages[state.currentPage].links.push({
        text: "",
        target: state.currentPage
    });
    render();
};

document.getElementById("add-page").onclick = () => {
    const nums = Object.keys(state.book.pages).map(Number);
    const next = nums.length ? Math.max(...nums) + 1 : 1;

    state.book.pages[next] = {
        title: "",
        text: "",
        links: []
    };

    state.currentPage = next;
    render();
};

function renderPlayer() {
    const page = state.book.pages[state.currentPage];

    playPageNumber.textContent = state.currentPage;
    playTitle.textContent = page.title;
    playText.textContent = page.text;

    playLinks.innerHTML = "";

    page.links.forEach(link => {
        const btn = document.createElement("button");
        btn.textContent = `${link.text} → ${link.target}`;
        btn.onclick = () => {
            if (state.book.pages[link.target]) {
                state.currentPage = link.target;
                render();
            }
        };
        playLinks.appendChild(btn);
    });
}
function autosave() {
    saveToLocalStorage();
}
function createMultiplePages(count) {
    const nums = Object.keys(state.book.pages).map(Number);
    let next = nums.length ? Math.max(...nums) + 1 : 1;

    for (let i = 0; i < count; i++) {
        state.book.pages[next++] = {
            title: "",
            text: "",
            links: []
        };
    }

    state.currentPage = next - 1;
    render();
}
function deleteMultiplePages(count) {
    if (count <= 0) return;

    const start = state.book.startPage;

    // všechny stránky kromě startovní
    const pages = Object.keys(state.book.pages)
        .map(Number)
        .filter(n => n !== start)
        .sort((a, b) => b - a); // od nejvyšší

    if (pages.length === 0) {
        alert("Nejsou žádné stránky ke smazání.");
        return;
    }

    const toDelete = pages.slice(0, count);

    if (!confirm(`Smazat ${toDelete.length} stránek (${toDelete.join(", ")})?`)) {
        return;
    }

    toDelete.forEach(n => {
        delete state.book.pages[n];
    });

    // pokud aktuální stránka zmizela, přepneme
    if (!state.book.pages[state.currentPage]) {
        const remaining = Object.keys(state.book.pages)
            .map(Number)
            .sort((a, b) => a - b);

        state.currentPage = remaining[0] || start;
    }

    saveToLocalStorage();
    render();
}
function newBook() {
    if (!confirm("Opravdu vytvořit nový gamebook?")) return;

    state.book = {
        startPage: 1,
        pages: {
            1: { title: "", text: "", links: [] }
        }
    };
    state.currentPage = 1;
    saveToLocalStorage();
    render();
}


pageTitle.oninput = () => {
    state.book.pages[state.currentPage].title = pageTitle.value;
    renderPageList();
    autosave();
};

pageText.oninput = () => {
    state.book.pages[state.currentPage].text = pageText.value;
    autosave();
};

document.getElementById("save").onclick = exportToJSON;

document.getElementById("import").onclick = () => {
    document.getElementById("import-file").click();
};

document.getElementById("import-file").onchange = e => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
        try {
            state.book = JSON.parse(reader.result);
            state.currentPage = state.book.startPage || 1;
            saveToLocalStorage();

            render();
        } catch {
            alert("Neplatný JSON soubor");
        }
    };
    reader.readAsText(file);
};

document.getElementById("delete-page").onclick = () => {
    const n = state.currentPage;

    if (n === state.book.startPage) {
        alert("Nelze smazat startovní stránku");
        return;
    }

    if (!confirm(`Smazat stránku ${n}?`)) return;

    delete state.book.pages[n];

    const pages = Object.keys(state.book.pages).map(Number).sort((a,b)=>a-b);
    state.currentPage = pages[0] || 1;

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
document.getElementById("new-book").onclick = newBook;

loadFromLocalStorage();
render();
