const pageTitleEl = document.getElementById("pageTitle");
const currentTimeEl = document.getElementById("currentTime");
const noteInputEl = document.getElementById("noteInput");
const saveBtn = document.getElementById("saveBtn");
const refreshBtn = document.getElementById("refreshBtn");
const clearBtn = document.getElementById("clearBtn");
const notesListEl = document.getElementById("notesList");
const statusEl = document.getElementById("status");

let currentTab = null;
let currentVideoInfo = null;

function formatSeconds(seconds) {
  const s = Math.floor(seconds % 60);
  const m = Math.floor((seconds / 60) % 60);
  const h = Math.floor(seconds / 3600);

  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}

function setStatus(message) {
  statusEl.textContent = message;
}

async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0] || null;
}

async function requestVideoInfo(tabId) {
  try {
    const response = await chrome.tabs.sendMessage(tabId, { type: "GET_VIDEO_INFO" });
    return response;
  } catch (error) {
    return {
      found: false,
      currentTime: 0,
      formattedTime: "0:00",
      duration: 0
    };
  }
}

async function loadCurrentContext() {
  currentTab = await getActiveTab();

  if (!currentTab) {
    pageTitleEl.textContent = "Нет активной вкладки";
    currentTimeEl.textContent = "—";
    return;
  }

  pageTitleEl.textContent = currentTab.title || currentTab.url || "Без названия";

  currentVideoInfo = await requestVideoInfo(currentTab.id);

  if (!currentVideoInfo?.found) {
    currentTimeEl.textContent = "Видео не найдено";
    setStatus("Не удалось получить видео со страницы. Обнови вкладку и нажми кнопку еще раз");
    return;
  }

  currentTimeEl.textContent = currentVideoInfo.formattedTime;
  setStatus("");
}

async function getStoredNotes() {
  const result = await chrome.storage.local.get(["notes"]);
  return result.notes || [];
}

async function saveStoredNotes(notes) {
  await chrome.storage.local.set({ notes });
}

function buildMomentUrl(url, seconds) {
  const u = new URL(url);
  u.searchParams.set("vbnote", String(seconds));
  return u.toString();
}

async function saveNote() {
  if (!currentTab) {
    setStatus("Нет активной вкладки.");
    return;
  }

  if (!currentVideoInfo?.found) {
    setStatus("Видео пока не найдено. Обнови вкладку и нажми кнопку обновления");
    return;
  }

  const text = noteInputEl.value.trim();
  if (!text) {
    setStatus("Напиши заметку перед сохранением.");
    return;
  }

  const notes = await getStoredNotes();

  const note = {
    id: crypto.randomUUID(),
    pageTitle: currentTab.title || "Без названия",
    pageUrl: currentTab.url,
    timeSeconds: currentVideoInfo.currentTime,
    timeFormatted: currentVideoInfo.formattedTime,
    text,
    createdAt: new Date().toISOString()
  };

  notes.unshift(note);
  await saveStoredNotes(notes);

  noteInputEl.value = "";
  setStatus("Заметка сохранена.");
  await renderNotes();
}

async function deleteNote(noteId) {
  const notes = await getStoredNotes();
  const filtered = notes.filter((n) => n.id !== noteId);
  await saveStoredNotes(filtered);
  await renderNotes();
}

async function clearAllNotes() {
  await saveStoredNotes([]);
  await renderNotes();
  setStatus("Все заметки удалены.");
}

async function openMoment(note) {
  const momentUrl = buildMomentUrl(note.pageUrl, note.timeSeconds);
  await chrome.tabs.create({ url: momentUrl });
}

function createNoteElement(note) {
  const wrapper = document.createElement("div");
  wrapper.className = "note-item";

  const title = document.createElement("div");
  title.className = "note-title";
  title.textContent = note.pageTitle;

  const meta = document.createElement("div");
  meta.className = "note-meta";
  meta.textContent = `${note.timeFormatted} • ${new Date(note.createdAt).toLocaleString()}`;

  const text = document.createElement("div");
  text.className = "note-text";
  text.textContent = note.text;

  const actions = document.createElement("div");
  actions.className = "note-actions";

  const openBtn = document.createElement("button");
  openBtn.className = "small-btn";
  openBtn.textContent = "Открыть момент";
  openBtn.addEventListener("click", () => openMoment(note));

  const copyBtn = document.createElement("button");
  copyBtn.className = "small-btn";
  copyBtn.textContent = "Копировать ссылку";
  copyBtn.addEventListener("click", async () => {
    const url = buildMomentUrl(note.pageUrl, note.timeSeconds);
    await navigator.clipboard.writeText(url);
    setStatus("Ссылка скопирована.");
  });

  const delBtn = document.createElement("button");
  delBtn.className = "small-btn";
  delBtn.textContent = "Удалить";
  delBtn.addEventListener("click", () => deleteNote(note.id));

  actions.append(openBtn, copyBtn, delBtn);
  wrapper.append(title, meta, text, actions);

  return wrapper;
}

async function renderNotes() {
  const notes = await getStoredNotes();
  notesListEl.innerHTML = "";

  if (!notes.length) {
    const empty = document.createElement("div");
    empty.className = "note-item";
    empty.textContent = "Пока пусто. Сохрани первую заметку.";
    notesListEl.appendChild(empty);
    return;
  }

  for (const note of notes) {
    notesListEl.appendChild(createNoteElement(note));
  }
}

saveBtn.addEventListener("click", saveNote);
refreshBtn.addEventListener("click", loadCurrentContext);
clearBtn.addEventListener("click", clearAllNotes);

loadCurrentContext();
renderNotes();