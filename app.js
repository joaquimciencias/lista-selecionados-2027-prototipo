const STORAGE_KEY = "listas-selecionados-2027-prototipo-v1";
let selectedShift = "Matutino";
let selectedPhotos = [];
let galleryPhotos = [];
let galleryIndex = 0;

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function fictionalListPhoto(school, page, format, lines) {
  const rows = lines
    .map((line, index) => `<text x="70" y="${285 + index * 58}" font-size="31" font-family="Arial" fill="#17211b">${escapeHtml(line)}</text>`)
    .join("");
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200">
      <rect width="900" height="1200" fill="#ffffff"/>
      <rect x="35" y="35" width="830" height="1130" fill="none" stroke="#176b45" stroke-width="5"/>
      <text x="450" y="105" text-anchor="middle" font-size="34" font-weight="700" font-family="Arial" fill="#0e4d30">LISTA FICTÍCIA — PROTÓTIPO</text>
      <text x="450" y="165" text-anchor="middle" font-size="38" font-weight="700" font-family="Arial" fill="#17211b">${escapeHtml(school)}</text>
      <text x="450" y="220" text-anchor="middle" font-size="29" font-family="Arial" fill="#5b6a61">${escapeHtml(format)} · Página ${page}</text>
      ${rows}
      <text x="450" y="1120" text-anchor="middle" font-size="25" font-family="Arial" fill="#a42318">Dados inventados para teste. Não é oficial.</text>
    </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function seedData() {
  const now = new Date().toISOString();
  return [
    {
      id: "demo-girassol",
      regional: "Planaltina",
      school: "Escola Fictícia Girassol",
      shift: "Matutino",
      senderName: "Pessoa fictícia",
      senderPhone: "",
      status: "approved",
      createdAt: now,
      reviewedAt: now,
      photos: [1, 2, 3].map((page) =>
        fictionalListPhoto("Escola Fictícia Girassol", page, "Iniciais + data de nascimento", [
          "J. F. L. – 10/05/2000",
          "M. A. S. – 22/08/1998",
          "R. C. P. – 03/01/2001",
          "A. B. N. – 17/11/1999",
          "P. H. M. – 29/06/2002",
        ])
      ),
    },
    {
      id: "demo-rio-claro",
      regional: "Sobradinho",
      school: "Escola Fictícia Rio Claro",
      shift: "Vespertino",
      senderName: "Pessoa fictícia",
      senderPhone: "",
      status: "approved",
      createdAt: now,
      reviewedAt: now,
      photos: [1, 2, 3, 4].map((page) =>
        fictionalListPhoto("Escola Fictícia Rio Claro", page, "Número + data + turno", [
          "2027000101 – 10/05/2000 – Vespertino",
          "2027000102 – 22/08/1998 – Vespertino",
          "2027000103 – 03/01/2001 – Vespertino",
          "2027000104 – 17/11/1999 – Vespertino",
        ])
      ),
    },
    {
      id: "demo-horizonte",
      regional: "Ceilândia",
      school: "Escola Fictícia Horizonte",
      shift: "Matutino e vespertino",
      senderName: "Pessoa fictícia",
      senderPhone: "",
      status: "approved",
      createdAt: now,
      reviewedAt: now,
      photos: [1, 2, 3].map((page) =>
        fictionalListPhoto("Escola Fictícia Horizonte", page, "Nome completo + data + turno", [
          "Maria Exemplo Santos – 10/05/2000 – Matutino",
          "João Exemplo Lima – 22/08/1998 – Vespertino",
          "Ana Exemplo Rocha – 03/01/2001 – Matutino",
          "Pedro Exemplo Alves – 17/11/1999 – Vespertino",
        ])
      ),
    },
    {
      id: "demo-aguardando",
      regional: "Planaltina",
      school: "Escola Fictícia Aguardando Conferência",
      shift: "Matutino",
      senderName: "Ajudante fictício",
      senderPhone: "",
      status: "pending",
      createdAt: now,
      reviewedAt: null,
      photos: [1, 2].map((page) =>
        fictionalListPhoto("Escola Fictícia Aguardando", page, "Lista para aprovar no teste", [
          "Nome Fictício Um – Matutino",
          "Nome Fictício Dois – Matutino",
          "Nome Fictício Três – Matutino",
        ])
      ),
    },
  ];
}

function loadSubmissions() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(saved) && saved.length) return saved;
  } catch (_) {
    // Se o navegador bloquear ou corromper o teste, volta aos dados fictícios.
  }
  const seeded = seedData();
  saveSubmissions(seeded);
  return seeded;
}

function saveSubmissions(submissions) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(submissions));
}

let submissions = loadSubmissions();

function normalize(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function formatDate(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function statusLabel(status) {
  return {
    pending: "Aguardando conferência",
    approved: "Aprovada",
    duplicate: "Duplicada",
    rejected: "Recusada / pedir foto melhor",
  }[status] || status;
}

function cardHtml(item, admin = false) {
  const thumbs = item.photos
    .map((photo, index) => `<img src="${photo}" alt="Foto ${index + 1} da lista de ${escapeHtml(item.school)}">`)
    .join("");
  const adminActions = admin && item.status === "pending"
    ? `<div class="card-actions">
        <button class="approve" data-action="approved" data-id="${item.id}">Aprovar e publicar</button>
        <button class="duplicate" data-action="duplicate" data-id="${item.id}">Marcar duplicada</button>
        <button class="reject" data-action="rejected" data-id="${item.id}">Recusar / pedir foto melhor</button>
      </div>`
    : "";
  const sender = admin && (item.senderName || item.senderPhone)
    ? `<p class="meta">Enviado por: ${escapeHtml(item.senderName || "Não informado")}${item.senderPhone ? ` · ${escapeHtml(item.senderPhone)}` : ""}</p>`
    : "";

  return `
    <article class="card">
      <span class="status">${statusLabel(item.status)}</span>
      <h3>${escapeHtml(item.school)}</h3>
      <p class="meta">${escapeHtml(item.regional)} · ${escapeHtml(item.shift)} · ${item.photos.length} foto(s)<br>
      Enviado em ${formatDate(item.createdAt)}${item.reviewedAt ? `<br>Conferido em ${formatDate(item.reviewedAt)}` : ""}</p>
      ${sender}
      <div class="thumb-row">${thumbs}</div>
      <div class="card-actions">
        <button class="secondary-button" data-gallery="${item.id}">Ver fotos da lista</button>
      </div>
      ${adminActions}
    </article>`;
}

function renderConsult() {
  const query = normalize(document.querySelector("#search").value);
  const regional = document.querySelector("#filter-regional").value;
  const shift = document.querySelector("#filter-shift").value;
  const visible = submissions.filter((item) =>
    item.status === "approved" &&
    (!query || normalize(item.school).includes(query)) &&
    (!regional || item.regional === regional) &&
    (!shift || item.shift === shift)
  );

  document.querySelector("#consult-list").innerHTML = visible.length
    ? visible.map((item) => cardHtml(item)).join("")
    : "<p>Nenhuma escola aprovada encontrada com esses filtros.</p>";
}

function renderAdmin() {
  const pending = submissions.filter((item) => item.status === "pending");
  const approved = submissions.filter((item) => item.status === "approved");
  const reviewed = submissions.filter((item) => item.status !== "pending");

  document.querySelector("#admin-stats").innerHTML = `
    <div class="stat"><strong>${pending.length}</strong>Aguardando</div>
    <div class="stat"><strong>${approved.length}</strong>Aprovadas</div>
    <div class="stat"><strong>${submissions.length}</strong>Envios no teste</div>`;

  document.querySelector("#pending-list").innerHTML = pending.length
    ? pending.map((item) => cardHtml(item, true)).join("")
    : "<p>Nada aguardando conferência.</p>";

  document.querySelector("#reviewed-list").innerHTML = reviewed.length
    ? reviewed.map((item) => cardHtml(item, true)).join("")
    : "<p>Nenhum envio conferido ainda.</p>";
}

function renderAll() {
  renderConsult();
  renderAdmin();
  updateDuplicateWarning();
}

function updateDuplicateWarning() {
  const school = normalize(document.querySelector("#school").value);
  const warning = document.querySelector("#duplicate-warning");
  if (!school) {
    warning.hidden = true;
    return;
  }
  const existing = submissions.find((item) =>
    normalize(item.school) === school &&
    item.shift === selectedShift &&
    ["pending", "approved"].includes(item.status)
  );
  warning.hidden = !existing;
  if (existing) {
    warning.textContent = `Atenção: já existe um envio ${existing.status === "approved" ? "aprovado" : "aguardando conferência"} para esta escola e turno. Envie de novo somente se as fotos estiverem melhores ou mais completas.`;
  }
}

function renderPhotoPreview() {
  const preview = document.querySelector("#photo-preview");
  preview.innerHTML = selectedPhotos.map((photo, index) => `
    <div class="preview-item">
      <img src="${photo}" alt="Prévia da foto ${index + 1}">
      <button type="button" data-remove-photo="${index}">Tirar esta foto</button>
    </div>`).join("");
}

function resizeImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const image = new Image();
      image.onerror = reject;
      image.onload = () => {
        const maxSide = 1600;
        const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.84));
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function openGallery(id) {
  const item = submissions.find((entry) => entry.id === id);
  if (!item) return;
  galleryPhotos = item.photos;
  galleryIndex = 0;
  document.querySelector("#gallery-title").textContent = item.school;
  document.querySelector("#gallery").hidden = false;
  updateGallery();
}

function updateGallery() {
  const image = document.querySelector("#gallery-image");
  image.src = galleryPhotos[galleryIndex];
  image.classList.remove("zoomed");
  document.querySelector("#gallery-counter").textContent =
    `Foto ${galleryIndex + 1} de ${galleryPhotos.length}`;
  document.querySelector("#gallery-zoom").textContent = "Ampliar";
}

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((item) => item.classList.toggle("active", item === tab));
    document.querySelectorAll(".view").forEach((view) => {
      view.classList.toggle("active", view.id === `view-${tab.dataset.view}`);
    });
  });
});

document.querySelectorAll(".shift").forEach((button) => {
  button.addEventListener("click", () => {
    selectedShift = button.dataset.shift;
    document.querySelectorAll(".shift").forEach((item) => item.classList.toggle("selected", item === button));
    updateDuplicateWarning();
  });
});

document.querySelector("#school").addEventListener("input", updateDuplicateWarning);

document.querySelector("#photos").addEventListener("change", async (event) => {
  const feedback = document.querySelector("#send-feedback");
  feedback.textContent = "Preparando as fotos...";
  try {
    const resized = await Promise.all([...event.target.files].map(resizeImage));
    selectedPhotos.push(...resized);
    renderPhotoPreview();
    feedback.textContent = selectedPhotos.length
      ? `${selectedPhotos.length} foto(s) pronta(s) para enviar.`
      : "";
  } catch (_) {
    feedback.textContent = "Não consegui ler uma das fotos. Tente escolher novamente.";
  }
  event.target.value = "";
});

document.querySelector("#photo-preview").addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove-photo]");
  if (!button) return;
  selectedPhotos.splice(Number(button.dataset.removePhoto), 1);
  renderPhotoPreview();
});

document.querySelector("#submission-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const feedback = document.querySelector("#send-feedback");
  if (!selectedPhotos.length) {
    feedback.textContent = "Escolha pelo menos uma foto da lista antes de enviar.";
    return;
  }

  submissions.unshift({
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    regional: document.querySelector("#regional").value,
    school: document.querySelector("#school").value.trim(),
    shift: selectedShift,
    senderName: document.querySelector("#sender-name").value.trim(),
    senderPhone: document.querySelector("#sender-phone").value.trim(),
    status: "pending",
    createdAt: new Date().toISOString(),
    reviewedAt: null,
    photos: [...selectedPhotos],
  });

  try {
    saveSubmissions(submissions);
  } catch (_) {
    submissions.shift();
    feedback.textContent = "As fotos ficaram grandes demais para este teste no navegador. Envie menos páginas por vez ou fotos menores.";
    return;
  }

  selectedPhotos = [];
  event.target.reset();
  renderPhotoPreview();
  renderAll();
  feedback.textContent = "Fotos enviadas para conferência. Elas só aparecem na consulta depois que o administrador aprovar.";
});

["#search", "#filter-regional", "#filter-shift"].forEach((selector) => {
  document.querySelector(selector).addEventListener("input", renderConsult);
  document.querySelector(selector).addEventListener("change", renderConsult);
});

document.addEventListener("click", (event) => {
  const galleryButton = event.target.closest("[data-gallery]");
  if (galleryButton) openGallery(galleryButton.dataset.gallery);

  const actionButton = event.target.closest("[data-action]");
  if (!actionButton) return;
  const item = submissions.find((entry) => entry.id === actionButton.dataset.id);
  if (!item) return;
  item.status = actionButton.dataset.action;
  item.reviewedAt = new Date().toISOString();
  saveSubmissions(submissions);
  renderAll();
});

document.querySelector("#gallery-close").addEventListener("click", () => {
  document.querySelector("#gallery").hidden = true;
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

document.querySelector("#reset-demo").addEventListener("click", () => {
  submissions = seedData();
  saveSubmissions(submissions);
  renderAll();
});

renderAll();
