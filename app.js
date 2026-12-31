if ("scrollRestoration" in history) history.scrollRestoration = "manual";
window.scrollTo(0, 0);
const API_URL = String(window.LISTAS_CONFIG?.API_URL || "").trim();
const startedAt = Date.now();
let selectedShift = "";
let selectedVersion = "";
let consultVersion = "Preliminar";
let selectedPhotos = [];
let approvedSubmissions = [];
let groupedGalleryItems = [];
let galleryPhotos = [];
let galleryIndex = 0;
let galleryHistoryPushed = false;
let attemptId = "";
let lastLoadAt = 0;
let submissionsPaused = false;
let galleryReturnFocus = null;
let loadInFlight = null;      // uma consulta por vez, nunca várias iguais
let hasLoadedOnce = false;
let consultFailures = 0;
let submitFailures = 0;
let overloadUntil = 0;        // auto-refresh pausa até este instante
let waitingTimer = null;
let waitingOnRetry = null;
let waitingOnDismiss = null;


// ===== Proteção contra sobrecarga (sala de espera virtual) =====
// A página é estática e o gargalo é o Apps Script. Não existe fila de
// servidor: quando ele demora, erra ou pede espera, a página mostra uma
// tela de espera clara, tenta de novo sozinha com espera crescente e
// variação (para não sincronizar todo mundo) e guarda a última consulta
// boa no aparelho para mostrar algo útil. Nada do formulário se perde.
class ApiError extends Error {
  constructor(message, info = {}) {
    super(message);
    this.code = info.code || "";
    this.status = info.status || 0;
    this.retryAfterSeconds = Number(info.retryAfterSeconds || 0);
    this.overload = Boolean(info.overload) ||
      ["OVERLOADED", "RATE_LIMITED"].includes(this.code) ||
      this.status === 429 || this.status >= 500;
  }
}
function isOverloadError(error) {
  return Boolean(error && (error.overload ||
    /failed to fetch|network|tempo esgotado|demorou demais/i.test(String(error.message || ""))));
}
async function fetchJson(url, options = {}, timeoutMs = 25000, onSlow = null) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const slowTimer = onSlow ? setTimeout(onSlow, 7000) : null;
  let response;
  try {
    response = await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (error && error.name === "AbortError") {
      throw new ApiError("O servidor demorou demais para responder.", { code: "OVERLOADED", overload: true });
    }
    if (!navigator.onLine) {
      throw new ApiError("Parece que você está sem internet agora.", { code: "OFFLINE", overload: true });
    }
    throw new ApiError("Não consegui falar com o servidor agora.", { code: "OVERLOADED", overload: true });
  } finally {
    clearTimeout(timer);
    if (slowTimer) clearTimeout(slowTimer);
  }
  let result = null;
  try { result = await response.json(); } catch (_) {}
  if (!result) {
    throw new ApiError("O servidor está ocupado agora.", {
      code: response.status === 429 ? "RATE_LIMITED" : "OVERLOADED",
      status: response.status, overload: response.status === 429 || response.status >= 500 || response.ok,
    });
  }
  if (!response.ok || !result.ok) {
    throw new ApiError(result.error || "O servidor não aceitou agora.", {
      code: result.code || "", status: response.status,
      retryAfterSeconds: result.retryAfterSeconds,
    });
  }
  return result;
}
function backoffSeconds(failures, retryAfterSeconds) {
  const base = [10, 20, 40, 80, 120][Math.min(Math.max(failures, 1) - 1, 4)];
  const withJitter = Math.round(base * (0.8 + Math.random() * 0.4));
  return Math.min(180, Math.max(withJitter, Math.min(Number(retryAfterSeconds || 0), 180)));
}
function hideWaiting() {
  clearInterval(waitingTimer); waitingTimer = null;
  waitingOnRetry = null; waitingOnDismiss = null;
  const el = document.querySelector("#waiting");
  if (el) el.hidden = true;
  document.body.classList.remove("splash-open");
}
// mode "retry": contagem regressiva honesta até a nova tentativa.
// mode "slow": pedido ainda em andamento, barra andando sem prometer hora.
function showWaiting({ title, text, note, mode = "retry", seconds = 0, onRetry, onDismiss, retryLabel = "Tentar agora", dismissLabel = "Voltar para a página" }) {
  const el = document.querySelector("#waiting");
  if (!el) return;
  clearInterval(waitingTimer);
  waitingOnRetry = onRetry || null;
  waitingOnDismiss = onDismiss || null;
  document.querySelector("#waiting-title").textContent = title;
  document.querySelector("#waiting-text").textContent = text;
  document.querySelector("#waiting-note").textContent = note || "";
  const countdown = document.querySelector("#waiting-countdown");
  const label = document.querySelector("#waiting-estimate-label");
  const bar = document.querySelector(".waiting-bar");
  const fill = document.querySelector("#waiting-bar-fill");
  const retryBtn = document.querySelector("#waiting-retry");
  const dismissBtn = document.querySelector("#waiting-dismiss");
  retryBtn.textContent = retryLabel;
  dismissBtn.textContent = dismissLabel;
  el.hidden = false;
  document.body.classList.add("splash-open");
  if (mode === "slow") {
    countdown.textContent = "Aguardando o servidor…";
    label.textContent = "muita gente acessando ao mesmo tempo";
    bar.classList.add("indeterminate");
    retryBtn.disabled = true;
    retryBtn.textContent = "Tentando…";
    dismissBtn.focus({ preventScroll: true });
    return;
  }
  bar.classList.remove("indeterminate");
  retryBtn.disabled = false;
  label.textContent = "tempo para a nova tentativa automática";
  retryBtn.focus({ preventScroll: true });
  const total = Math.max(1, seconds);
  const endsAt = Date.now() + total * 1000;
  const tick = () => {
    const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
    countdown.textContent = left > 1 ? left + " segundos" : left === 1 ? "1 segundo" : "Tentando de novo…";
    fill.style.width = Math.round(((total - left) / total) * 100) + "%";
    if (left <= 0) {
      const retry = waitingOnRetry;
      hideWaiting();
      if (retry) retry();
    }
  };
  tick();
  waitingTimer = setInterval(tick, 500);
}
document.querySelector("#waiting-retry").addEventListener("click", () => {
  const retry = waitingOnRetry;
  hideWaiting();
  if (retry) retry();
});
document.querySelector("#waiting-dismiss").addEventListener("click", () => {
  const dismiss = waitingOnDismiss;
  hideWaiting();
  if (dismiss) dismiss();
});
document.addEventListener("keydown", (event) => {
  const el = document.querySelector("#waiting");
  if (event.key === "Escape" && el && !el.hidden) document.querySelector("#waiting-dismiss").click();
});

// Última consulta boa guardada no aparelho: com o servidor lento, a
// pessoa vê as listas da última atualização, com o horário avisado.
const CONSULT_CACHE_KEY = "listas-consulta-cache-v1";
function saveConsultCache(result) {
  try {
    localStorage.setItem(CONSULT_CACHE_KEY, JSON.stringify({ savedAt: Date.now(), result }));
  } catch (_) {}
}
function readConsultCache() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CONSULT_CACHE_KEY) || "null");
    if (!parsed || !parsed.result || Date.now() - parsed.savedAt > 7 * 24 * 3600000) return null;
    return parsed;
  } catch (_) { return null; }
}
let consultWaitingTimer = null;
function showConsultWaiting(seconds, savedAt) {
  const box = document.querySelector("#consult-waiting");
  const text = document.querySelector("#consult-waiting-text");
  if (!box || !text) return;
  clearInterval(consultWaitingTimer);
  box.hidden = false;
  const hora = savedAt ? new Date(savedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";
  const endsAt = Date.now() + seconds * 1000;
  const tick = () => {
    const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
    text.textContent = (hora ? "Mostrando a última atualização, das " + hora + ". " : "") +
      (left > 0 ? "Nova tentativa automática em " + left + (left === 1 ? " segundo." : " segundos.") : "Tentando de novo…");
    if (left <= 0) clearInterval(consultWaitingTimer);
  };
  tick();
  consultWaitingTimer = setInterval(tick, 500);
}
function hideConsultWaiting() {
  clearInterval(consultWaitingTimer);
  const box = document.querySelector("#consult-waiting");
  if (box) box.hidden = true;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function normalize(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}


// Catálogo oficial de escolas (escolas.js): sugestões ao digitar.
// Texto livre continua valendo; escolher da lista só preenche nome e regional.
const ESCOLAS = Array.isArray(window.ESCOLAS_CATALOGO) ? window.ESCOLAS_CATALOGO : [];
const ABREVIACOES = { ec: "escola classe", cef: "centro de ensino fundamental", ced: "centro educacional", cem: "centro de ensino medio", cei: "centro de educacao infantil", ji: "jardim de infancia", cee: "centro de ensino especial", cil: "centro interescolar de linguas", epar: "escola parque", cep: "centro de educacao profissional" };
function expandirNome(nome) {
  return normalize(nome).split(/\s+/).map((t) => ABREVIACOES[t] || t).join(" ");
}
const catalogoBusca = ESCOLAS.map(([nome, regional, apelidos]) => ({ nome, regional, apelidos: apelidos || [], busca: expandirNome(nome) + " " + normalize(regional) + " " + normalize((apelidos || []).join(" ")) }));
const apelidosPorEscola = new Map(catalogoBusca.filter((e) => e.apelidos.length).map((e) => [normalize(e.nome) + "|" + e.regional, normalize(e.apelidos.join(" "))]));
function esconderSugestoes() {
  const box = document.querySelector("#school-suggestions");
  if (box) { box.hidden = true; box.innerHTML = ""; }
}
function mostrarSugestoesEscola() {
  const input = document.querySelector("#school");
  const box = document.querySelector("#school-suggestions");
  if (!input || !box || !catalogoBusca.length) return;
  const termo = expandirNome(input.value);
  if (termo.length < 2) { esconderSugestoes(); return; }
  const palavras = termo.split(/\s+/).filter(Boolean);
  const regionalAtual = document.querySelector("#regional").value;
  // Com regional escolhida, só escolas dela; "Outra" não tem catálogo.
  const achadas = catalogoBusca
    .filter((e) => (!regionalAtual || e.regional === regionalAtual) && palavras.every((w) => e.busca.includes(w)))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
    .slice(0, 8);
  if (!achadas.length) {
    box.innerHTML = '<p class="suggestion-none">' + (regionalAtual ? "Não achei essa escola em " + escapeHtml(regionalAtual) + ". Confira a regional ou escreva o nome do seu jeito e continue." : "Não achei essa escola na lista. Pode escrever o nome do seu jeito e continuar.") + "</p>";
    box.hidden = false;
    return;
  }
  box.innerHTML = achadas.map((e, i) =>
    `<button type="button" class="suggestion" data-suggestion="${i}"><strong>${escapeHtml(e.nome)}${e.apelidos.length ? " (" + escapeHtml(e.apelidos[0]) + ")" : ""}</strong><small>${escapeHtml(e.regional)}</small></button>`
  ).join("") + '<button type="button" class="suggestion suggestion-free" data-suggestion="free">Não achei minha escola — vou escrever o nome</button>';
  box.hidden = false;
  box.querySelectorAll("[data-suggestion]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.suggestion !== "free") {
        const escolhida = achadas[Number(btn.dataset.suggestion)];
        input.value = escolhida.nome;
        document.querySelector("#regional").value = escolhida.regional;
      }
      esconderSugestoes();
      updateDuplicateWarning();
      input.focus();
    });
  });
}

function fictionalListPhoto(school, page, format, lines) {
  const rows = lines
    .map((line, index) => `<text x="70" y="${285 + index * 58}" font-size="31" font-family="Arial" fill="#17211b">${escapeHtml(line)}</text>`)
    .join("");
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200">
      <rect width="900" height="1200" fill="#ffffff"/>
      <rect x="35" y="35" width="830" height="1130" fill="none" stroke="#176b45" stroke-width="5"/>
      <text x="450" y="105" text-anchor="middle" font-size="34" font-weight="700" font-family="Arial" fill="#0e4d30">LISTA FICTÍCIA — DEMONSTRAÇÃO</text>
      <text x="450" y="165" text-anchor="middle" font-size="38" font-weight="700" font-family="Arial" fill="#17211b">${escapeHtml(school)}</text>
      <text x="450" y="220" text-anchor="middle" font-size="29" font-family="Arial" fill="#5b6a61">${escapeHtml(format)} · Página ${page}</text>
      ${rows}
      <text x="450" y="1120" text-anchor="middle" font-size="25" font-family="Arial" fill="#a42318">Dados inventados para teste. Não é oficial.</text>
    </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function demoSubmissions() {
  return [
    {
      id: "demo-girassol",
      regional: "Planaltina",
      school: "Escola Fictícia Girassol",
      shift: "Matutino",
      createdAt: new Date().toISOString(),
      photos: [1, 2, 3].map((page) => ({
        url: fictionalListPhoto("Escola Fictícia Girassol", page, "Iniciais + data de nascimento", [
          "J. F. L. – 10/05/2000",
          "M. A. S. – 22/08/1998",
          "R. C. P. – 03/01/2001",
          "A. B. N. – 17/11/1999",
        ]),
      })),
    },
    {
      id: "demo-rio-claro",
      regional: "Sobradinho",
      school: "Escola Fictícia Rio Claro",
      shift: "Vespertino",
      createdAt: new Date().toISOString(),
      photos: [1, 2, 3, 4].map((page) => ({
        url: fictionalListPhoto("Escola Fictícia Rio Claro", page, "Número + data + turno", [
          "2027000101 – 10/05/2000 – Vespertino",
          "2027000102 – 22/08/1998 – Vespertino",
          "2027000103 – 03/01/2001 – Vespertino",
          "2027000104 – 17/11/1999 – Vespertino",
        ]),
      })),
    },
  ];
}


// Nome curto no cartão (forma do catálogo); nome inteiro fica na galeria.
function nomeCurtoEscola(nome, regional) {
  let curto = String(nome || "").trim()
    .replace(/^Centro de Ensino Fundamental\b/i, "CEF")
    .replace(/^Centro Educacional\b/i, "CED")
    .replace(/^Centro de Ensino M[ée]dio\b/i, "CEM")
    .replace(/^Centro de Educa[çc][ãa]o Infantil\b/i, "CEI")
    .replace(/^Centro de Ensino Especial\b/i, "CEE")
    .replace(/^Centro Interescolar de L[íi]nguas\b/i, "CIL")
    .replace(/^Centro de Educa[çc][ãa]o Profissional\b/i, "CEP")
    .replace(/^Escola Classe\b/i, "EC")
    .replace(/^Escola Parque\b/i, "EPAR")
    .replace(/^Jardim de Inf[âa]ncia\b/i, "JI")
    .replace(/\s*-\s*Ccmdf$/i, "")
    .replace(/^CEP\s*-\s*Esc\.?\s*T[ée]cnica\s+(?:do|da|de)\s+\S+\s+(?=\S)/i, "CEP ")
    .replace(/\s*\([^)]*\)\s*$/, "");
  // A regional já aparece na pílula; não precisa repetir no nome.
  if (regional) {
    const sufixo = new RegExp("\\s+(?:de|do|da)\\s+" + regional.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$", "i");
    curto = curto.replace(sufixo, "");
  }
  return curto || String(nome || "");
}
function fonteNomeEscola(curto) {
  const n = curto.length;
  return n > 30 ? "13px" : n > 24 ? "14px" : n > 19 ? "15px" : "15.5px";
}

function cardHtml(item) {
  const first = item.photos[0];
  const extra = item.photos.length - 1;
  const versao = item.version || "Preliminar";
  const turno = item.shift === "Matutino e vespertino" ? "Mat. e Vesp." : item.shift;
  const thumbs = first
    ? `<img src="${first.url}" alt="Primeira foto da lista de ${escapeHtml(item.school)}" title="Toque para ver todas as fotos grande" loading="lazy">` +
      `<span class="card-badge ${versao === "Definitiva" ? "badge-def" : "badge-prelim"}">${escapeHtml(versao)}</span>` +
      (extra > 0 ? `<span class="photo-more">+${extra}</span>` : "")
    : "";
  return `
    <article class="card consult-card" data-gallery="${escapeHtml(item.id)}" data-gallery-index="0" role="button" tabindex="0" aria-label="Ver foto da lista de ${escapeHtml(item.school)}">
      <div class="thumb-row">${thumbs}</div>
      <h3 class="school-name" title="${escapeHtml(item.school)}" style="font-size:${fonteNomeEscola(nomeCurtoEscola(item.school, item.regional))}">${escapeHtml(nomeCurtoEscola(item.school, item.regional))}</h3>
      <p class="card-strong">${escapeHtml(item.regional)} · ${escapeHtml(turno)}</p>
      ${item.publishedAt ? `<p class="published-at" title="Publicada ${escapeHtml(formatPublished(item.publishedAt))}">Publicada ${escapeHtml(formatPublished(item.publishedAt).split(" · ")[0])}${item.photos.length > 1 ? " · " + item.photos.length + " fotos" : ""}</p>` : ""}
    </article>`;
}

function formatPublished(value) {
  const d = new Date(value);
  return isNaN(d) ? "" : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + " · " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}
function shiftMatches(itemShift, filterShift) {
  // "Não sei" só aparece sem filtro de turno (decisão documentada no README).
  if (!filterShift) return true;
  if (filterShift === "Matutino") return itemShift === "Matutino" || itemShift === "Matutino e vespertino";
  if (filterShift === "Vespertino") return itemShift === "Vespertino" || itemShift === "Matutino e vespertino";
  return itemShift === filterShift;
}
function renderConsult() {
  const query = normalize(document.querySelector("#search").value);
  const regional = document.querySelector("#filter-regional").value;
  const shift = document.querySelector("#filter-shift").value;
  // Decisão de Joaquim (26/12/2026): quando a Definitiva de uma escola
  // sai, a Preliminar da mesma escola+regional sai da consulta pública
  // (na administração nada some). Totais refletem o que a pessoa vê.
  const escolasComDefinitiva = new Set(approvedSubmissions
    .filter((i) => (i.version || "Preliminar") === "Definitiva")
    .map((i) => normalize(i.school) + "|" + i.regional));
  const preliminarVisivel = (i) => (i.version || "Preliminar") !== "Preliminar" ||
    !escolasComDefinitiva.has(normalize(i.school) + "|" + i.regional);
  const visible = approvedSubmissions.filter((item) =>
    preliminarVisivel(item) &&
    (!query || (normalize([item.school, item.regional, item.shift, item.version || "Preliminar"].join(" ")) + " " + expandirNome(item.school) + " " + (apelidosPorEscola.get(normalize(item.school) + "|" + item.regional) || "")).includes(query)) &&
    (!regional || item.regional === regional) &&
    shiftMatches(item.shift, shift) &&
    (consultVersion === "all" || (item.version || "Preliminar") === consultVersion)
  );
  // Junta envios da mesma escola/regional/versão (ex.: matutino de uma
  // pessoa e vespertino de outra) num cartão só, com todas as fotos.
  const groupedMap = new Map();
  for (const item of visible) {
    const key = normalize(item.school) + "|" + item.regional + "|" + (item.version || "Preliminar");
    const tagged = item.photos.map((ph) => ({ ...ph, shift: item.shift, version: item.version || "Preliminar", publishedAt: item.publishedAt || item.createdAt }));
    if (!groupedMap.has(key)) groupedMap.set(key, { ...item, photos: tagged, shifts: [item.shift] });
    else { const g = groupedMap.get(key); g.photos.push(...tagged); if (!g.shifts.includes(item.shift)) g.shifts.push(item.shift);
      if (String(item.publishedAt || "") > String(g.publishedAt || "")) g.publishedAt = item.publishedAt; }
  }
  const grouped = [...groupedMap.values()].map((g) => ({
    ...g,
    shift: (g.shifts.includes("Matutino e vespertino") || (g.shifts.includes("Matutino") && g.shifts.includes("Vespertino")))
      ? "Matutino e vespertino" : g.shifts.join(" e "),
  }));
  groupedGalleryItems = grouped;
  const escolasUnicas = (versao) => new Set(approvedSubmissions.filter((i) => (i.version || "Preliminar") === versao && preliminarVisivel(i)).map((i) => normalize(i.school) + "|" + i.regional)).size;
  const prelimTotal = escolasUnicas("Preliminar");
  const defTotal = escolasUnicas("Definitiva");
  // Numerinhos da barra inferior (estilo mensagem nova): total de
  // escolas unificadas por versão, atualizado a cada consulta.
  const badgePrelim = document.querySelector("#nav-prelim-total");
  if (badgePrelim) badgePrelim.textContent = String(prelimTotal).padStart(2, "0");
  const badgeDef = document.querySelector("#nav-def-total");
  if (badgeDef) badgeDef.textContent = String(defTotal).padStart(2, "0");
  const navPrelim = document.querySelector('[data-nav="preliminar"]');
  if (navPrelim) navPrelim.setAttribute("aria-label", "Preliminares, " + prelimTotal + " escolas");
  const navDef = document.querySelector('[data-nav="definitiva"]');
  if (navDef) navDef.setAttribute("aria-label", "Definitivas, " + defTotal + " escolas");
  const onde = regional ? 'em <strong class="count-alert">' + escapeHtml(regional) + "</strong>" : 'em <strong class="count-alert">todas as regionais</strong>';
  const versaoTxt = "";
  document.querySelector("#consult-count").innerHTML = grouped.length === 0
    ? '<strong class="count-alert">Nenhuma</strong> escola ' + onde + "."
    : '<strong class="count-alert">' + String(grouped.length).padStart(2, "0") + "</strong>" + (grouped.length === 1 ? " escola " : " escolas ") + onde + ".";
  const section = (title, items) => items.length
    ? `<section class="version-section"><h3 class="version-title">${title} (${regional || "Todas as regionais"})</h3><div class="version-grid">${items.map(cardHtml).join("")}</div></section>`
    : "";
  document.querySelector("#consult-list").innerHTML = grouped.length
    ? section("Listas preliminares", grouped.filter((i) => (i.version || "Preliminar") === "Preliminar")) +
      section("Listas definitivas", grouped.filter((i) => i.version === "Definitiva"))
    : '<div class="consult-empty"><strong>Nenhuma escola encontrada.</strong><p>Confira o nome digitado ou toque em Limpar para ver todas as escolas aprovadas.</p></div>';
  updateDuplicateWarning();
}


// Garante nome do cartão em no máximo duas linhas, encolhendo a fonte
// só o necessário (piso de 12px apenas para nomes extremos).
function ajustarNomesCartoes() {
  document.querySelectorAll(".school-name").forEach((el) => {
    let size = parseFloat(getComputedStyle(el).fontSize);
    const maxHeight = () => parseFloat(getComputedStyle(el).lineHeight) * 2 + 1;
    let guard = 0;
    while (el.scrollHeight > maxHeight() && size > 12 && guard++ < 12) {
      size -= 0.5;
      el.style.fontSize = size + "px";
    }
  });
}
let resizeTimer = null;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(ajustarNomesCartoes, 150);
});

function shiftsOverlap(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  const cover = (x) => x === "Matutino e vespertino" ? ["Matutino", "Vespertino"] : [x];
  return cover(a).some((x) => cover(b).includes(x));
}
let duplicateCheckTimer = null;
function updateDuplicateWarning() {
  const school = normalize(document.querySelector("#school").value);
  const warning = document.querySelector("#duplicate-warning");
  const existing = school && approvedSubmissions.find((item) =>
    normalize(item.school) === school && shiftsOverlap(item.shift, selectedShift) && (item.version || "Preliminar") === selectedVersion
  );
  warning.hidden = !existing;
  if (existing) {
    warning.textContent = "Atenção: já existe uma lista aprovada para esta escola, turno e versão. Envie de novo somente se suas fotos estiverem melhores ou mais completas.";
    return;
  }
  // Também avisa se já há envio aguardando conferência (o servidor só
  // responde sim/não para a escola digitada, sem mostrar foto nem nome).
  clearTimeout(duplicateCheckTimer);
  const regional = document.querySelector("#regional").value;
  if (!API_URL || !school || !regional || !selectedShift || !selectedVersion) return;
  if (Date.now() < overloadUntil) return;
  duplicateCheckTimer = setTimeout(async () => {
    try {
      const q = new URLSearchParams({ action: "duplicate-check", regional, school: document.querySelector("#school").value.trim(), shift: selectedShift, version: selectedVersion });
      const result = await fetchJson(`${API_URL}?${q}`, { method: "GET" }, 8000);
      if (result.pendingDuplicate) {
        warning.hidden = false;
        warning.textContent = "Atenção: já há fotos desta escola, turno e versão aguardando conferência. Envie de novo somente se as suas estiverem melhores ou mais completas.";
      }
    } catch (_) {}
  }, 600);
}

function applyApprovedResult(result, savedAt) {
  approvedSubmissions = Array.isArray(result.submissions) ? result.submissions : [];
  submissionsPaused = Boolean(result.submissionsPaused);
  document.querySelector("#paused-notice").hidden = !submissionsPaused;
  const pending = Number(result.pendingCount || 0);
  const time = new Date(savedAt || Date.now()).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const status = document.querySelector("#consult-status");
  status.classList.toggle("consult-status-pending", pending > 0);
  status.innerHTML = pending > 0
    ? "<strong>✓ " + pending + (pending === 1 ? " escola aguardando conferência" : " escolas aguardando conferência") + "</strong>" +
      "<span>Novas listas aparecem aqui depois da aprovação do administrador.</span>" +
      "<small>Atualizado às " + time + "</small>"
    : "<span><strong>✓ Todas as listas enviadas já foram conferidas</strong></span><span>Se uma nova lista for enviada, ela aparece aqui depois da aprovação.</span>" +
      "<small>Atualizado às " + time + "</small>";
  renderConsult();
}

async function loadApproved(options = {}) {
  const banner = document.querySelector("#system-banner");
  if (!API_URL) {
    if (banner) banner.textContent = "Demonstração com dados fictícios — envio real ainda não conectado";
    approvedSubmissions = demoSubmissions();
    renderConsult();
    return;
  }
  if (banner) banner.textContent = "Não oficial · só listas aprovadas";
  // Nunca várias consultas iguais ao mesmo tempo: quem chega durante uma
  // consulta em andamento espera a mesma resposta.
  if (loadInFlight) return loadInFlight;
  if (!options.manual && Date.now() < overloadUntil) return;

  // Mostra a última consulta boa na hora, enquanto confere a nova.
  let cachedAt = 0;
  if (!hasLoadedOnce) {
    const cached = readConsultCache();
    if (cached) {
      cachedAt = cached.savedAt;
      applyApprovedResult(cached.result, cached.savedAt);
      document.querySelector("#consult-status").innerHTML =
        "<span><strong>Mostrando a última atualização, das " +
        new Date(cached.savedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) +
        "</strong></span><span>Conferindo se há listas novas…</span>";
    } else {
      document.querySelector("#consult-list").innerHTML = "<p>Carregando escolas aprovadas…</p>";
    }
  }

  loadInFlight = (async () => {
    try {
      const result = await fetchJson(`${API_URL}?action=approved`, { method: "GET" }, 25000, () => {
        // Demorou: sala de espera só se ainda não há nada para mostrar.
        if (!hasLoadedOnce && !cachedAt) {
          showWaiting({
            title: "Muita gente acessando agora",
            text: "A consulta está demorando porque muita gente entrou ao mesmo tempo. Aguarde um pouco: esta página continua tentando sozinha.",
            note: "Você não perdeu nada. Não precisa fechar nem atualizar a página.",
            mode: "slow",
            onDismiss: () => {},
            dismissLabel: "Ver a página enquanto aguardo",
          });
        }
      });
      consultFailures = 0;
      overloadUntil = 0;
      hasLoadedOnce = true;
      lastLoadAt = Date.now();
      hideWaiting();
      hideConsultWaiting();
      if (!result.stale) saveConsultCache(result);
      applyApprovedResult(result, result.stale ? (readConsultCache() || {}).savedAt : Date.now());
      if (result.stale) showConsultWaiting(60, (readConsultCache() || {}).savedAt);
    } catch (error) {
      const hasData = hasLoadedOnce || cachedAt || approvedSubmissions.length > 0;
      if (isOverloadError(error)) {
        consultFailures += 1;
        const seconds = backoffSeconds(consultFailures, error.retryAfterSeconds);
        overloadUntil = Date.now() + seconds * 1000;
        const retry = () => { overloadUntil = 0; loadApproved({ manual: true }); };
        if (hasData) {
          // Com listas na tela, nada de bloquear: aviso + nova tentativa.
          showConsultWaiting(seconds, cachedAt || lastLoadAt);
          setTimeout(() => { if (Date.now() >= overloadUntil) retry(); }, seconds * 1000 + 300);
        } else {
          showWaiting({
            title: error.code === "OFFLINE" ? "Sem internet agora" : "Muita gente acessando agora",
            text: "Aguarde um pouco. Esta página tenta de novo sozinha, você não precisa fechar nem começar de novo.",
            note: "Assim que o servidor responder, as listas aprovadas aparecem aqui.",
            seconds, onRetry: retry,
            onDismiss: () => {
              document.querySelector("#consult-list").innerHTML =
                '<div class="consult-empty"><strong>O servidor está ocupado agora.</strong><p>Toque em Atualizar daqui a pouco para tentar de novo.</p></div>';
            },
          });
        }
      } else if (!hasData) {
        document.querySelector("#consult-list").innerHTML =
          `<p>Não consegui carregar a consulta agora. ${escapeHtml(error.message)}</p>`;
      }
    } finally {
      loadInFlight = null;
    }
  })();
  return loadInFlight;
}

function renderPhotoPreview() {
  document.querySelector("#photo-preview").innerHTML = selectedPhotos.map((photo, index) => `
    <div class="preview-item">
      <img src="${photo}" alt="Prévia da foto ${index + 1}">
      <button type="button" data-rotate-photo="${index}">Girar foto</button>
      <button type="button" data-remove-photo="${index}">Tirar esta foto</button>
    </div>`).join("");
  document.querySelector("#send-feedback").textContent = selectedPhotos.length
    ? `${selectedPhotos.length} foto(s) pronta(s) para enviar.`
    : "";
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

function canvasLooksBlack(context, width, height) {
  // Amostra a imagem convertida. Alguns celulares (HEIC/HDR/foto muito
  // grande) fazem o navegador desenhar um retângulo preto no canvas sem
  // dar erro; sem esta conferência, a foto preta era enviada assim mesmo.
  try {
    const sampleWidth = Math.min(width, 90);
    const sampleHeight = Math.min(height, 90);
    const data = context.getImageData(0, 0, sampleWidth, sampleHeight).data;
    let dark = 0;
    let total = 0;
    for (let index = 0; index < data.length; index += 16) {
      total += 1;
      if (data[index] < 12 && data[index + 1] < 12 && data[index + 2] < 12) dark += 1;
    }
    return total > 0 && dark / total > 0.985;
  } catch (_) {
    return false;
  }
}

async function decodePhoto(file, originalDataUrl) {
  if (window.createImageBitmap) {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch (_) {
      try {
        return await createImageBitmap(file);
      } catch (_) {
        // Cai para o elemento de imagem abaixo.
      }
    }
  }
  const image = new Image();
  image.src = originalDataUrl;
  if (image.decode) {
    await image.decode();
  } else {
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
    });
  }
  return image;
}

async function resizeImage(file) {
  const originalDataUrl = await readAsDataUrl(file);
  const image = await decodePhoto(file, originalDataUrl);
  const sourceWidth = image.naturalWidth || image.width;
  const sourceHeight = image.naturalHeight || image.height;
  if (!sourceWidth || !sourceHeight) {
    throw new Error("Não consegui ler uma das fotos. Tente escolher novamente.");
  }

  // Tenta do maior para o menor: foto enorme pode estourar a memória do
  // canvas em celular simples e sair preta; menor costuma resolver.
  for (const maxSide of [1800, 1400, 1100]) {
    const scale = Math.min(1, maxSide / Math.max(sourceWidth, sourceHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(sourceWidth * scale));
    canvas.height = Math.max(1, Math.round(sourceHeight * scale));
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    if (!canvasLooksBlack(context, canvas.width, canvas.height)) {
      // Recriar a imagem também remove localização e outros dados escondidos.
      return canvas.toDataURL("image/jpeg", 0.82);
    }
  }

  // Último recurso: se o original já é JPG e cabe no limite do servidor,
  // manda o original em vez de uma foto preta.
  if (file.type === "image/jpeg" && file.size <= 1400000) {
    return originalDataUrl;
  }
  throw new Error(
    "Uma foto ficou preta na conversão deste aparelho e não foi adicionada. " +
    "Abra a foto, tire uma captura de tela dela e envie a captura, ou salve a foto como JPG e tente de novo."
  );
}

function deviceId() {
  const key = "listas-selecionados-device-id";
  let value = localStorage.getItem(key);
  if (!value) {
    value = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
    localStorage.setItem(key, value);
  }
  return value;
}

async function submitToBackend(payload, onProgress) {
  const body = JSON.stringify(payload);
  const started = Date.now();
  // O Apps Script não aceita bem o envio com progresso real do navegador.
  // Mantemos o método que já funcionava e mostramos uma estimativa pela
  // quantidade de dados e pelo tempo, segurando em 95% até a confirmação.
  const estimatedMs = Math.max(2500, Math.min(45000, body.length / 55));
  const timer = onProgress ? setInterval(() => {
    const elapsed = Date.now() - started;
    onProgress(Math.min(95, Math.max(3, Math.round((elapsed / estimatedMs) * 95))));
  }, 250) : null;

  try {
    if (onProgress) onProgress(3);
    const result = await fetchJson(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body,
    }, 90000, () => {
      // Envio demorando: avisa sem cancelar. Fechar ou enviar de novo é
      // o que cria confusão; a mesma tentativa nunca duplica no servidor.
      showWaiting({
        title: "Muita gente enviando agora",
        text: "Suas fotos ainda estão sendo enviadas. Aguarde um pouco nesta página: não feche e não envie de novo.",
        note: "Quando o servidor confirmar, aparece o protocolo do envio aqui.",
        mode: "slow",
        onDismiss: () => {},
        dismissLabel: "Voltar e aguardar",
      });
    });
    hideWaiting();
    if (onProgress) onProgress(100);
    return result;
  } finally {
    if (timer) clearInterval(timer);
  }
}

function openGallery(id, index) {
  const item = groupedGalleryItems.find((entry) => String(entry.id) === String(id)) || approvedSubmissions.find((entry) => String(entry.id) === String(id));
  if (!item) return;
  galleryPhotos = item.photos;
  galleryIndex = Math.min(Math.max(Number(index) || 0, 0), galleryPhotos.length - 1);
  document.querySelector("#gallery-title").textContent = item.school;
  galleryReturnFocus = document.activeElement;
  document.querySelector("#gallery").hidden = false;
  document.querySelector("#gallery-close").focus();
  updateGallery();
  // Registra a abertura no histórico: o botão voltar do celular/navegador
  // fecha a foto ampliada e volta para a consulta, sem sair da página.
  if (!galleryHistoryPushed) {
    history.pushState({ galleryOpen: true }, "", "#foto");
    galleryHistoryPushed = true;
  }
}

function closeGallery() {
  document.querySelector("#gallery").hidden = true;
  if (galleryReturnFocus && galleryReturnFocus.focus) galleryReturnFocus.focus();
}
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !document.querySelector("#gallery").hidden) {
    if (galleryHistoryPushed) history.back(); else closeGallery();
  }
});

function updateGallery() {
  const image = document.querySelector("#gallery-image");
  image.src = galleryPhotos[galleryIndex].fullUrl || galleryPhotos[galleryIndex].url;
  image.classList.remove("zoomed");
  const photo = galleryPhotos[galleryIndex];
  document.querySelector("#gallery-counter").textContent =
    `Foto ${galleryIndex + 1} de ${galleryPhotos.length}` +
    "  " + galleryPhotos.map((_, i) => i === galleryIndex ? "●" : "○").join(" ");
  document.querySelector("#gallery-meta").textContent =
    [photo.shift, photo.version, photo.publishedAt ? "publicada em " + formatPublished(photo.publishedAt) : ""].filter(Boolean).join(" · ");
  document.querySelector("#gallery-zoom").textContent = "Ampliar";
}

function syncNav() {
  const consultActive = document.querySelector("#view-consult").classList.contains("active");
  document.querySelectorAll(".tab").forEach((t) => {
    const on = consultActive ? t.dataset.view === "consult" : t.dataset.view === "send";
    t.classList.toggle("active", on);
    t.setAttribute("aria-selected", on ? "true" : "false");
  });
  document.querySelectorAll("[data-nav]").forEach((b) => {
    const on = consultActive && ((b.dataset.nav === "preliminar" && consultVersion === "Preliminar") ||
      (b.dataset.nav === "definitiva" && consultVersion === "Definitiva"));
    b.classList.toggle("active", on);
  });
}
function activateView(view, scroll = true) {
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${view}`));
  try { localStorage.setItem("listas-view", view); } catch (e) {}
  syncNav();
  if (!scroll) return;
  const target = view === "send" ? document.querySelector("#photo-tips") : document.querySelector("#consult-title");
  if (target) setTimeout(() => {
    const y = target.getBoundingClientRect().top + window.scrollY - 12;
    window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
  }, 60);
}
function goVersion(versao) {
  consultVersion = versao;
  activateView("consult");
  renderConsult();
}
function goReport() {
  document.querySelector("#report-section").scrollIntoView({ behavior: "smooth", block: "start" });
}
document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => activateView(tab.dataset.view));
});
document.querySelectorAll("[data-nav]").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (btn.dataset.nav === "preliminar") goVersion("Preliminar");
    else if (btn.dataset.nav === "definitiva") goVersion("Definitiva");
    else goReport();
  });
});
// Cartão tocável também pelo teclado
document.addEventListener("keydown", (event) => {
  const card = event.target.closest && event.target.closest(".consult-card[data-gallery]");
  if (card && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); openGallery(card.dataset.gallery, 0); }
});

document.querySelectorAll(".version").forEach((button) => {
  button.addEventListener("click", () => {
    selectedVersion = button.dataset.version;
    document.querySelectorAll(".version").forEach((item) => item.classList.toggle("selected", item === button));
    updateDuplicateWarning();
  });
});

document.querySelectorAll(".shift").forEach((button) => {
  button.addEventListener("click", () => {
    selectedShift = button.dataset.shift;
    document.querySelectorAll(".shift").forEach((item) => item.classList.toggle("selected", item === button));
    updateDuplicateWarning();
  });
});

document.querySelector("#school").addEventListener("input", () => { mostrarSugestoesEscola(); updateDuplicateWarning(); });
document.querySelector("#school").addEventListener("focus", mostrarSugestoesEscola);
document.querySelector("#regional").addEventListener("change", () => { mostrarSugestoesEscola(); updateDuplicateWarning(); });

// As fotos preparadas ficam em selectedPhotos; o campo nativo é limpo após
// a escolha para permitir selecionar mais arquivos, então ele não pode ser
// obrigatório na validação do navegador.
document.querySelector("#photos").required = false;

async function addPhotoFiles(fileList) {
  const feedback = document.querySelector("#send-feedback");
  const imageFiles = [...fileList].filter((file) => file.type.startsWith("image/"));
  if (!imageFiles.length) {
    feedback.textContent = "Escolha arquivos de foto, por favor.";
    return;
  }
  feedback.textContent = "Preparando as fotos…";
  try {
    const files = imageFiles.slice(0, 10 - selectedPhotos.length);
    // Uma por vez: converter várias fotos grandes ao mesmo tempo estoura a
    // memória de celulares simples e algumas saem pretas.
    for (const file of files) {
      selectedPhotos.push(await resizeImage(file));
      renderPhotoPreview();
    }
  } catch (error) {
    renderPhotoPreview();
    feedback.textContent = error.message || "Não consegui ler uma das fotos. Tente escolher novamente.";
  }
}

document.querySelector("#photos").addEventListener("change", async (event) => {
  await addPhotoFiles(event.target.files);
  event.target.value = "";
});

const dropZone = document.querySelector("#drop-zone");
["dragenter", "dragover"].forEach((name) => {
  dropZone.addEventListener(name, (event) => {
    event.preventDefault();
    dropZone.classList.add("dragging");
  });
});
["dragleave", "drop"].forEach((name) => {
  dropZone.addEventListener(name, (event) => {
    event.preventDefault();
    dropZone.classList.remove("dragging");
  });
});
dropZone.addEventListener("drop", (event) => {
  addPhotoFiles(event.dataTransfer.files);
});
dropZone.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    document.querySelector("#photos").click();
  }
});
window.addEventListener("dragover", (event) => event.preventDefault());
window.addEventListener("drop", (event) => event.preventDefault());

document.querySelector("#photo-preview").addEventListener("click", async (event) => {
  const rotate = event.target.closest("[data-rotate-photo]");
  if (rotate) {
    const i = Number(rotate.dataset.rotatePhoto);
    selectedPhotos[i] = await rotateDataUrl(selectedPhotos[i]);
    attemptId = "";
    renderPhotoPreview();
    return;
  }
  const button = event.target.closest("[data-remove-photo]");
  if (!button) return;
  selectedPhotos.splice(Number(button.dataset.removePhoto), 1);
  attemptId = "";
  renderPhotoPreview();
});

function rotateDataUrl(dataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalHeight; canvas.height = img.naturalWidth;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}



function smoothCenter(el) {
  const rect = el.getBoundingClientRect();
  const target = window.scrollY + rect.top - (window.innerHeight - rect.height) / 2;
  const start = window.scrollY, diff = target - start, t0 = performance.now(), dur = 700;
  function step(t) {
    const k = Math.min((t - t0) / dur, 1);
    const ease = k < .5 ? 2*k*k : 1 - Math.pow(-2*k + 2, 2) / 2;
    window.scrollTo(0, start + diff * ease);
    if (k < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function warnMissing(message, selector) {
  const feedback = document.querySelector("#send-feedback");
  feedback.textContent = "⚠ " + message;
  feedback.classList.add("feedback-error");
  document.querySelectorAll(".missing-field").forEach((el) => el.classList.remove("missing-field"));
  const field = document.querySelector(selector);
  if (field) {
    field.classList.add("missing-field");
    smoothCenter(field);
    if (field.focus) setTimeout(() => field.focus({ preventScroll: true }), 450);
  }
}

document.querySelector("#submission-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const feedback = document.querySelector("#send-feedback");
  const button = event.target.querySelector("button[type=submit]");

  if (!document.querySelector("#regional").value) {
    warnMissing("Escolha a regional da escola para continuar.", "#regional");
    return;
  }
  if (!document.querySelector("#school").value.trim()) {
    warnMissing("Escreva o nome da escola para continuar.", "#school");
    return;
  }
  if (!selectedShift) {
    warnMissing("Toque no turno da lista: Matutino, Vespertino, Os dois ou Não sei.", "#shift-options");
    return;
  }
  if (!selectedVersion) {
    warnMissing("Escolha a versão da lista: Preliminar ou Definitiva. Sem escolher, o envio não vai.", "#version-options");
    return;
  }
  if (!selectedPhotos.length) {
    warnMissing("Escolha pelo menos uma foto da lista antes de enviar.", "#drop-zone");
    return;
  }
  feedback.classList.remove("feedback-error");
  if (submissionsPaused) {
    warnMissing("Os envios estão pausados no momento. A consulta continua funcionando; tente mais tarde.", "#paused-notice");
    return;
  }
  if (!API_URL) {
    feedback.textContent = "O envio real ainda não foi conectado. Esta é só a tela de teste.";
    return;
  }

  const progressBox = document.querySelector("#upload-progress");
  const progressBar = document.querySelector("#upload-progress-bar");
  const progressPercent = document.querySelector("#upload-progress-percent");
  const updateProgress = (percent) => {
    progressBar.value = percent;
    progressPercent.textContent = `${percent}%`;
  };

  button.disabled = true;
  button.textContent = "Enviando…";
  progressBox.hidden = false;
  updateProgress(0);
  feedback.textContent = "Enviando fotos para conferência…";
  if (!attemptId) attemptId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
  const resumo = {
    regional: document.querySelector("#regional").value,
    school: document.querySelector("#school").value.trim(),
    shift: selectedShift, version: selectedVersion, count: selectedPhotos.length,
  };
  try {
    const result = await submitToBackend({
      attemptId,
      action: "submit",
      regional: document.querySelector("#regional").value,
      school: document.querySelector("#school").value.trim(),
      shift: selectedShift,
      version: selectedVersion,
      website: document.querySelector("#website").value,
      elapsedMs: Date.now() - startedAt,
      deviceId: deviceId(),
      photos: selectedPhotos.map((dataUrl) => ({ dataUrl })),
    }, updateProgress);
    selectedPhotos = [];
    selectedShift = "";
    selectedVersion = "";
    document.querySelectorAll(".version").forEach((item) => item.classList.remove("selected"));
    document.querySelectorAll(".shift").forEach((item) => item.classList.remove("selected"));
    event.target.reset();
    renderPhotoPreview();
    attemptId = "";
    submitFailures = 0;
    feedback.innerHTML = "✓ " + escapeHtml(result.message || "Fotos enviadas para conferência.") +
      "<br><strong>" + escapeHtml(resumo.school) + "</strong> · " + escapeHtml(resumo.regional) + " · " +
      escapeHtml(resumo.shift) + " · " + escapeHtml(resumo.version) + " · " + resumo.count + " foto(s)" +
      (result.protocol ? "<br>Protocolo: <strong>" + escapeHtml(result.protocol) + "</strong> — guarde este código. Não precisa enviar de novo." : "");
    feedback.classList.remove("feedback-error");
    feedback.classList.add("feedback-success");
    smoothCenter(feedback);
  } catch (error) {
    hideWaiting();
    feedback.classList.remove("feedback-success");
    if (error.code === "PAUSED") {
      // Pausa do administrador tem prioridade sobre a espera.
      submissionsPaused = true;
      document.querySelector("#paused-notice").hidden = false;
      feedback.textContent = "⚠ Os envios estão pausados no momento. Suas fotos continuam aqui; tente mais tarde.";
      feedback.classList.add("feedback-error");
      smoothCenter(document.querySelector("#paused-notice"));
    } else if (isOverloadError(error)) {
      // Nada se perde: formulário e fotos ficam, a mesma tentativa é
      // reenviada sozinha (o servidor reconhece e não duplica). Se a
      // foto já tiver chegado, volta o mesmo protocolo.
      submitFailures += 1;
      const seconds = backoffSeconds(submitFailures, error.retryAfterSeconds);
      feedback.textContent = "🕐 Muita gente enviando agora. Suas fotos estão guardadas aqui e o envio tenta de novo sozinho.";
      feedback.classList.remove("feedback-error");
      setTimeout(() => showWaiting({
        title: error.code === "OFFLINE" ? "Sem internet agora" : "Muita gente enviando agora",
        text: "Aguarde um pouco. Esta página tenta enviar de novo sozinha, sem você precisar fazer nada.",
        note: "Suas fotos e o que você preencheu continuam aqui. Se a foto já tiver chegado, o sistema reconhece e não duplica.",
        seconds,
        onRetry: () => document.querySelector("#submission-form").requestSubmit(),
        onDismiss: () => {
          feedback.textContent = "⚠ O envio ainda não foi confirmado. Suas fotos continuam aqui: toque em Enviar fotos para conferência quando quiser tentar de novo. Não duplica.";
          feedback.classList.add("feedback-error");
          smoothCenter(feedback);
        },
      }), 50);
    } else {
      feedback.textContent = "⚠ Não consegui enviar: " + error.message;
      feedback.classList.add("feedback-error");
    }
  } finally {
    button.disabled = false;
    button.textContent = "Enviar fotos para conferência";
    progressBox.hidden = true;
  }
});

document.querySelector("#consult-waiting-retry").addEventListener("click", () => {
  overloadUntil = 0;
  hideConsultWaiting();
  loadApproved({ manual: true });
});
document.querySelector("#refresh-consult").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  button.textContent = "Atualizando…";
  await loadApproved({ manual: true });
  button.disabled = false;
  button.textContent = "Atualizar";
});

document.querySelector("#clear-filters").addEventListener("click", () => {
  document.querySelector("#search").value = "";
  document.querySelector("#filter-regional").value = "";
  document.querySelector("#filter-shift").value = "";
  renderConsult();
  document.querySelector("#search").focus();
});

["#search", "#filter-regional", "#filter-shift"].forEach((selector) => {
  document.querySelector(selector).addEventListener("input", renderConsult);
  document.querySelector(selector).addEventListener("change", renderConsult);
});

document.addEventListener("click", (event) => {
  const galleryButton = event.target.closest("[data-gallery]");
  if (galleryButton) openGallery(galleryButton.dataset.gallery, galleryButton.dataset.galleryIndex);
});

document.querySelector("#gallery-close").addEventListener("click", () => {
  if (galleryHistoryPushed) history.back();
  else closeGallery();
});

window.addEventListener("popstate", () => {
  if (galleryHistoryPushed) {
    galleryHistoryPushed = false;
    closeGallery();
  }
});

// Tocar na foto ampliada alterna ampliar/reduzir.
document.querySelector("#gallery-image").addEventListener("click", () => {
  const image = document.querySelector("#gallery-image");
  image.classList.toggle("zoomed");
  document.querySelector("#gallery-zoom").textContent =
    image.classList.contains("zoomed") ? "Reduzir" : "Ampliar";
});
document.querySelector("#gallery-prev").addEventListener("click", () => {
  galleryIndex = (galleryIndex - 1 + galleryPhotos.length) % galleryPhotos.length;
  updateGallery();
});
document.querySelector("#gallery-next").addEventListener("click", () => {
  galleryIndex = (galleryIndex + 1) % galleryPhotos.length;
  updateGallery();
});
document.querySelector("#gallery-zoom").addEventListener("click", (event) => {
  const image = document.querySelector("#gallery-image");
  image.classList.toggle("zoomed");
  event.target.textContent = image.classList.contains("zoomed") ? "Reduzir" : "Ampliar";
});

try {
  const params = new URLSearchParams(location.search);
  const direct = params.has("consultar") || location.hash === "#consultar" ? "consult"
    : params.has("enviar") || location.hash === "#enviar" ? "send" : "";
  const savedView = direct || localStorage.getItem("listas-view");
  if (savedView === "consult" || savedView === "send") {
    document.querySelectorAll(".tab").forEach((t) => { t.classList.toggle("active", t.dataset.view === savedView); t.setAttribute("aria-selected", t.dataset.view === savedView ? "true" : "false"); });
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${savedView}`));
    syncNav();
  }
} catch (e) {}
// Seção "Viu algo errado? Avise aqui": aviso curto, sem nome nem
// WhatsApp. Só o administrador vê, na administração. Nunca é público.
const reportForm = document.querySelector("#report-form");
if (reportForm) reportForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const textEl = document.querySelector("#report-text");
  const feedback = document.querySelector("#report-feedback");
  const button = document.querySelector("#report-button");
  const text = textEl.value.trim();
  feedback.className = "feedback";
  if (text.length < 5) {
    feedback.textContent = "⚠ Escreva o aviso com pelo menos algumas palavras: qual escola e o que está errado.";
    feedback.classList.add("feedback-error");
    textEl.focus();
    return;
  }
  if (!API_URL) {
    feedback.textContent = "⚠ O aviso ainda não está conectado. Fale com o administrador no privado.";
    feedback.classList.add("feedback-error");
    return;
  }
  button.disabled = true;
  button.textContent = "Enviando aviso…";
  try {
    const result = await fetchJson(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "report", text, website: document.querySelector("#report-website").value, elapsedMs: Date.now() - startedAt, deviceId: deviceId() }),
    }, 30000);
    textEl.value = "";
    feedback.textContent = "✓ " + (result.message || "Aviso enviado. O administrador vai conferir. Obrigado!");
    feedback.classList.add("feedback-success");
  } catch (error) {
    feedback.textContent = isOverloadError(error)
      ? "🕐 Muita gente acessando agora. Seu aviso continua escrito aqui: aguarde um pouco e toque em Enviar aviso de novo."
      : "⚠ Não consegui enviar o aviso: " + error.message;
    feedback.classList.add("feedback-error");
  } finally {
    button.disabled = false;
    button.textContent = "Enviar aviso";
  }
});
// Página de apresentação: aparece em toda abertura normal, antes das
// escolhas; toque em qualquer lugar (ou Entrar/Enter/Esc) sai com
// transição suave. Link direto ?consultar/?enviar pula a apresentação.
(function splash() {
  const el = document.querySelector("#splash");
  if (!el) return;
  const params = new URLSearchParams(location.search);
  if (params.has("consultar") || params.has("enviar") || location.hash === "#consultar" || location.hash === "#enviar") {
    el.remove();
    return;
  }
  document.body.classList.add("splash-open");
  const enter = document.querySelector("#splash-enter");
  if (enter) enter.focus({ preventScroll: true });
  let gone = false;
  const dismiss = () => {
    if (gone) return;
    gone = true;
    el.classList.add("leaving");
    document.body.classList.remove("splash-open");
    setTimeout(() => el.remove(), 480);
  };
  el.addEventListener("click", dismiss);
  document.addEventListener("keydown", function onKey(event) {
    if (gone) { document.removeEventListener("keydown", onKey); return; }
    if (event.key === "Enter" || event.key === "Escape" || event.key === " ") {
      event.preventDefault();
      dismiss();
    }
  });
})();

loadApproved();
// Atualização automática espaçada (3 a 5 minutos, com variação para não
// sincronizar todo mundo) e só com a aba visível na consulta: com centenas
// de pessoas, atualizar a cada minuto sobrecarregaria a conta do Google.
(function scheduleRefresh() {
  setTimeout(() => {
    if (document.visibilityState === "visible" && Date.now() >= overloadUntil && !loadInFlight &&
        document.querySelector("#view-consult").classList.contains("active")) {
      loadApproved();
    }
    scheduleRefresh();
  }, 180000 + Math.random() * 120000);
})();
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && Date.now() - lastLoadAt > 180000 &&
      Date.now() >= overloadUntil && !loadInFlight &&
      document.querySelector("#view-consult").classList.contains("active")) loadApproved();
});
