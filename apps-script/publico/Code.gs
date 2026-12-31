/**
 * Backend PÚBLICO — Listas de Selecionados 2027
 *
 * Este projeto do Apps Script deve ser publicado assim:
 * - Executar como: Eu (o administrador)
 * - Quem pode acessar: Qualquer pessoa, mesmo sem login
 *
 * Ele propositalmente NÃO contém nenhuma função de administração.
 * Aprovar, recusar, apagar e ver telefones só existe no projeto separado
 * "administrador", publicado apenas para o dono da conta.
 *
 * Os IDs abaixo não são senhas. Eles só apontam para a pasta e a planilha.
 * O acesso continua controlado pelas permissões do Google Drive.
 */
const CONFIG = {
  RECEIVED_FOLDER_ID: '1alyAwymomByxMBu9yg7ypcoCEucNKQR3',
  SPREADSHEET_ID: '1eU25jjCLbaYhEjhd6alsLz-fhyAiIKyjrutO7Kjfu2g',
  SHEET_NAME: 'Envios',
  MAX_PHOTOS: 10,
  MAX_PHOTO_BYTES: 1500000,
  MAX_TOTAL_BYTES: 10000000,
};

// Coordenações Regionais de Ensino do DF + Outra. Joaquim: confirmar a lista.
const REGIONALS = ['Brazlândia', 'Ceilândia', 'Gama', 'Guará', 'Núcleo Bandeirante', 'Paranoá', 'Planaltina', 'Plano Piloto', 'Recanto das Emas', 'Samambaia', 'Santa Maria', 'São Sebastião', 'Sobradinho', 'Taguatinga', 'Outra'];
const SHIFTS = ['Matutino', 'Vespertino', 'Matutino e vespertino', 'Não sei'];
const VERSIONS = ['Preliminar', 'Definitiva'];
const HEADERS = [
  'id', 'criado_em', 'regional', 'escola', 'turno',
  'remetente_nome', 'remetente_whatsapp', 'status',
  'pasta_id', 'arquivos_json', 'conferido_em', 'observacao', 'versao', 'tentativa_id',
];

function doGet(e) {
  try {
    const action = String((e && e.parameter && e.parameter.action) || 'approved');
    if (action === 'health') return json_({ ok: true, service: 'listas-selecionados-publico' });
    if (action === 'approved') {
      const data = listApproved_();
      return json_({ ok: true, submissions: data.submissions, pendingCount: data.pendingCount, submissionsPaused: data.submissionsPaused, stale: Boolean(data.stale) });
    }
    if (action === 'duplicate-check') return json_({ ok: true, pendingDuplicate: hasPendingDuplicate_(e.parameter || {}) });
    return json_({ ok: false, error: 'Ação não reconhecida.' });
  } catch (error) {
    return json_(errorJson_(error));
  }
}

function doPost(e) {
  let createdFolder = null;
  try {
    const payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (payload.action === 'report') return json_(saveReport_(payload));
    if (payload.action !== 'submit') throw new Error('Ação não reconhecida.');

    if (readPaused_()) throw apiError_('PAUSED', 'Os envios estão pausados no momento. A consulta continua funcionando; tente mais tarde.');
    const submission = validateSubmission_(payload);
    enforceRateLimits_(payload.deviceId);
    const attemptId = cleanText_(payload.attemptId, 80);

    const lock = LockService.getScriptLock();
    if (!lock.tryLock(15000)) {
      throw apiError_('OVERLOADED', 'Muita gente enviando agora. Aguarde um pouco.', 30);
    }
    try {
      // Idempotência: reenvio da mesma tentativa (internet caiu depois de
      // salvar) devolve o protocolo existente, sem criar duplicada.
      if (attemptId) {
        const existing = readRows_().find(function (row) { return String(row.tentativa_id || '') === attemptId && row.status !== 'deleted'; });
        if (existing) return json_({ ok: true, id: existing.id, protocol: protocolOf_(existing.id), status: existing.status, duplicate: true, message: 'Este envio já tinha sido recebido e está aguardando conferência.' });
      }
      const id = Utilities.getUuid();
      const receivedFolder = DriveApp.getFolderById(CONFIG.RECEIVED_FOLDER_ID);
      createdFolder = receivedFolder.createFolder(
        Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd HH-mm') +
        ' — ' + submission.school + ' — ' + id.slice(0, 8)
      );
      makePrivate_(createdFolder);

      const files = submission.photos.map(function (photo, index) {
        const name = 'pagina-' + String(index + 1).padStart(2, '0') + '.jpg';
        const blob = Utilities.newBlob(photo.bytes, 'image/jpeg', name);
        const file = createdFolder.createFile(blob);
        makePrivate_(file);
        return { id: file.getId(), name: name };
      });

      const sheet = getSheet_();
      sheet.appendRow([
        id,
        new Date().toISOString(),
        submission.regional,
        submission.school,
        submission.shift,
        submission.senderName,
        submission.senderPhone,
        'pending',
        createdFolder.getId(),
        JSON.stringify(files),
        '',
        '',
        submission.version,
        attemptId,
      ]);

      touchVersion_();
      return json_({
        ok: true,
        id: id,
        protocol: protocolOf_(id),
        status: 'pending',
        message: 'Fotos recebidas e aguardando conferência do administrador.',
      });
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    if (createdFolder) {
      try { createdFolder.setTrashed(true); } catch (_) {}
    }
    return json_(errorJson_(error));
  }
}

// Aviso de erro/sugestão da página pública. Sem nome nem WhatsApp.
// Fica na aba privada "Avisos" da planilha; só a administração lê.
// Nunca aparece na consulta pública.
const REPORT_HEADERS = ['id', 'criado_em', 'texto', 'status'];
function saveReport_(payload) {
  if (String(payload.website || '').trim()) throw new Error('Envio recusado.');
  if (Number(payload.elapsedMs || 0) < 2500) throw new Error('Aguarde alguns segundos e tente de novo.');
  const text = cleanText_(payload.text, 500);
  if (text.length < 5) throw new Error('Escreva o aviso com pelo menos algumas palavras.');
  enforceReportRateLimits_(payload.deviceId);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) throw apiError_('OVERLOADED', 'Muita gente acessando agora. Aguarde um pouco.', 20);
  try {
    const spreadsheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    let sheet = spreadsheet.getSheetByName('Avisos');
    if (!sheet) {
      sheet = spreadsheet.insertSheet('Avisos');
      sheet.getRange(1, 1, 1, REPORT_HEADERS.length).setValues([REPORT_HEADERS]);
      sheet.setFrozenRows(1);
    }
    sheet.appendRow([Utilities.getUuid(), new Date().toISOString(), text, 'novo']);
    return { ok: true, message: 'Aviso enviado. O administrador vai conferir. Obrigado!' };
  } finally {
    lock.releaseLock();
  }
}
function enforceReportRateLimits_(deviceId) {
  const cache = CacheService.getScriptCache();
  const cleanDevice = String(deviceId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (cleanDevice) {
    const key = 'report-device:' + cleanDevice;
    const count = Number(cache.get(key) || 0);
    if (count >= 5) throw apiError_('RATE_LIMITED', 'Muitos avisos deste aparelho em pouco tempo. Aguarde um pouco.', 300);
    cache.put(key, String(count + 1), 3600);
  }
  const globalKey = 'report-global:' + Math.floor(Date.now() / 600000);
  const globalCount = Number(cache.get(globalKey) || 0);
  if (globalCount >= 60) throw apiError_('RATE_LIMITED', 'Muitos avisos agora. Aguarde alguns minutos.', retryAfterWindow_());
  cache.put(globalKey, String(globalCount + 1), 660);
}

function listApproved_() {
  // Cache de 2 minutos: com 600 pessoas consultando ao mesmo tempo, a
  // planilha é lida uma vez e o resultado é reaproveitado, em vez de
  // 600 leituras seguidas travarem o Apps Script.
  const cache = CacheService.getScriptCache();
  const cacheKey = 'approved-' + readVersion_();
  const cached = cache.get(cacheKey);
  if (cached) {
    try { return JSON.parse(cached); } catch (_) {}
  }
  let rows;
  try {
    rows = readRows_();
  } catch (error) {
    // Servidor/planilha falhou sob carga: devolve a última lista boa
    // guardada (marcada stale) em vez de erro para todo mundo.
    const lastGood = cache.get('approved-last-good');
    if (lastGood) {
      try { const parsed = JSON.parse(lastGood); parsed.stale = true; return parsed; } catch (_) {}
    }
    throw apiError_('OVERLOADED', 'Muita gente acessando agora. Aguarde um pouco.', 30);
  }
  const submissions = rows
    .filter(function (row) { return row.status === 'approved'; })
    .sort(function (a, b) { return String(b.criado_em).localeCompare(String(a.criado_em)); })
    .map(function (row) {
      return {
        id: row.id,
        regional: row.regional,
        school: row.escola,
        shift: row.turno,
        version: row.versao || 'Preliminar',
        createdAt: row.criado_em,
        publishedAt: row.conferido_em || row.criado_em,
        photos: parseFiles_(row.arquivos_json).map(function (file) {
          return {
            id: file.id,
            name: file.name,
            url: 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(file.id) + '&sz=w900',
            fullUrl: 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(file.id) + '&sz=w1800',
            viewUrl: 'https://drive.google.com/file/d/' + encodeURIComponent(file.id) + '/view',
          };
        }),
      };
    });
  const result = {
    submissions: submissions,
    // Só a quantidade, sem nome nem foto: a consulta avisa que ainda
    // há escolas aguardando conferência do administrador.
    pendingCount: rows.filter(function (row) { return row.status === 'pending'; }).length,
    submissionsPaused: readPaused_(),
  };
  try { cache.put(cacheKey, JSON.stringify(result), 600); } catch (_) {}
  try { cache.put('approved-last-good', JSON.stringify(result), 21600); } catch (_) {}
  return result;
}

function protocolOf_(id) { return 'LST-' + String(id).replace(/-/g, '').slice(0, 8).toUpperCase(); }

function normalize_(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}
function shiftsOverlap_(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  const cover = function (x) { return x === 'Matutino e vespertino' ? ['Matutino', 'Vespertino'] : [x]; };
  return cover(a).some(function (x) { return cover(b).indexOf(x) !== -1; });
}
function hasPendingDuplicate_(params) {
  const school = normalize_(params.school);
  if (!school || VERSIONS.indexOf(params.version) === -1) return false;
  // Assinaturas dos pendentes em cache curto: conferir duplicada não
  // pode ler a planilha inteira a cada digitação de cada pessoa.
  const cache = CacheService.getScriptCache();
  let signatures = null;
  try { signatures = JSON.parse(cache.get('pending-signatures') || 'null'); } catch (_) {}
  if (!Array.isArray(signatures)) {
    signatures = readRows_()
      .filter(function (row) { return row.status === 'pending'; })
      .map(function (row) {
        return { school: normalize_(row.escola), regional: row.regional, shift: row.turno, version: row.versao || 'Preliminar' };
      });
    try { cache.put('pending-signatures', JSON.stringify(signatures), 60); } catch (_) {}
  }
  return signatures.some(function (sig) {
    return sig.school === school && sig.regional === params.regional &&
      shiftsOverlap_(sig.shift, params.shift) && sig.version === params.version;
  });
}
function readPaused_() {
  try {
    const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('Controle');
    return Boolean(sheet) && String(sheet.getRange('B1').getValue() || '') === 'pausado';
  } catch (_) { return false; }
}
function touchVersion_() {
  try {
    const spreadsheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    let sheet = spreadsheet.getSheetByName('Controle');
    if (!sheet) sheet = spreadsheet.insertSheet('Controle');
    sheet.getRange('A1').setValue(String(Date.now()));
  } catch (_) {}
}

function readVersion_() {
  // Carimbo que a administração muda ao aprovar, editar ou apagar.
  // Ler só esta célula é leve; quando o carimbo muda, a consulta busca
  // a lista nova na hora, sem esperar o cache vencer.
  try {
    const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('Controle');
    if (!sheet) return '0';
    return String(sheet.getRange('A1').getValue() || '0');
  } catch (_) {
    return '0';
  }
}

function validateSubmission_(payload) {
  // Campo invisível: pessoas não preenchem; robôs costumam preencher.
  if (String(payload.website || '').trim()) throw new Error('Envio recusado.');
  if (Number(payload.elapsedMs || 0) < 2500) {
    throw new Error('Aguarde alguns segundos e tente enviar novamente.');
  }

  const regional = cleanText_(payload.regional, 40);
  const school = cleanText_(payload.school, 140);
  const shift = cleanText_(payload.shift, 40);
  const version = cleanText_(payload.version, 20);
  const senderName = cleanText_(payload.senderName, 100);
  const senderPhone = cleanText_(payload.senderPhone, 30).replace(/[^\d+()\- ]/g, '');

  if (REGIONALS.indexOf(regional) === -1) throw new Error('Escolha uma regional válida.');
  if (school.length < 3) throw new Error('Escreva o nome da escola.');
  if (SHIFTS.indexOf(shift) === -1) throw new Error('Escolha o turno da lista.');
  if (VERSIONS.indexOf(version) === -1) throw new Error('Escolha se a lista é preliminar ou definitiva.');
  if (!Array.isArray(payload.photos) || payload.photos.length < 1) {
    throw new Error('Envie pelo menos uma foto da lista.');
  }
  if (payload.photos.length > CONFIG.MAX_PHOTOS) {
    throw new Error('Envie no máximo ' + CONFIG.MAX_PHOTOS + ' fotos por vez.');
  }

  let total = 0;
  const photos = payload.photos.map(function (photo) {
    const dataUrl = String((photo && photo.dataUrl) || '');
    const match = dataUrl.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/);
    if (!match) throw new Error('Uma das fotos não está em formato válido.');
    const bytes = Utilities.base64Decode(match[1]);
    if (bytes.length < 1000 || bytes.length > CONFIG.MAX_PHOTO_BYTES) {
      throw new Error('Uma das fotos ficou grande demais. Tente novamente.');
    }
    // Assinatura JPEG: FF D8 FF. Em bytes com sinal do Apps Script: -1, -40, -1.
    if (bytes[0] !== -1 || bytes[1] !== -40 || bytes[2] !== -1) {
      throw new Error('Um dos arquivos enviados não é uma foto válida.');
    }
    total += bytes.length;
    return { bytes: bytes };
  });

  if (total > CONFIG.MAX_TOTAL_BYTES) {
    throw new Error('As fotos juntas ficaram grandes demais. Envie menos páginas por vez.');
  }

  return {
    regional: regional,
    school: school,
    shift: shift,
    version: version,
    senderName: senderName,
    senderPhone: senderPhone,
    photos: photos,
  };
}

function enforceRateLimits_(deviceId) {
  const cache = CacheService.getScriptCache();
  const cleanDevice = String(deviceId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);

  if (cleanDevice) {
    const deviceKey = 'device:' + cleanDevice;
    const deviceCount = Number(cache.get(deviceKey) || 0);
    if (deviceCount >= 8) {
      throw apiError_('RATE_LIMITED', 'Muitos envios deste aparelho em pouco tempo. Aguarde um pouco e tente de novo.', 300);
    }
    cache.put(deviceKey, String(deviceCount + 1), 3600);
  }

  const globalKey = 'global:' + Math.floor(Date.now() / 600000);
  const globalCount = Number(cache.get(globalKey) || 0);
  if (globalCount >= 120) {
    throw apiError_('RATE_LIMITED', 'O sistema está recebendo muitos envios agora. Aguarde alguns minutos.', retryAfterWindow_());
  }
  cache.put(globalKey, String(globalCount + 1), 660);
}

function getSheet_() {
  const spreadsheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  let sheet = spreadsheet.getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) sheet = spreadsheet.insertSheet(CONFIG.SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);
  } else {
    HEADERS.forEach(function (header, index) {
      if (String(sheet.getRange(1, index + 1).getValue() || '') !== header) sheet.getRange(1, index + 1).setValue(header);
    });
  }
  return sheet;
}

function readRows_() {
  const sheet = getSheet_();
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0].map(String);
  return values.slice(1).filter(function (row) { return row[0]; }).map(function (row) {
    const object = {};
    headers.forEach(function (header, index) { object[header] = row[index]; });
    return object;
  });
}

function parseFiles_(value) {
  try {
    const parsed = JSON.parse(String(value || '[]'));
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function makePrivate_(item) {
  item.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
}

function cleanText_(value, maxLength) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function safeError_(error) {
  const message = String((error && error.message) || error || 'Erro inesperado.');
  return message.slice(0, 300);
}

// Erro estruturado: a página reconhece sobrecarga/pausa pelo código e
// mostra a sala de espera com o tempo certo, sem ler texto de erro.
function apiError_(code, message, retryAfterSeconds) {
  const error = new Error(message);
  error.code = code;
  error.retryAfterSeconds = Number(retryAfterSeconds || 0);
  return error;
}
function retryAfterWindow_() {
  return Math.max(15, 600 - Math.floor(Date.now() / 1000) % 600);
}
function errorJson_(error) {
  const message = safeError_(error);
  let code = String((error && error.code) || '');
  if (!code && /timed out waiting for lock|service invoked too many times|quota|bandwidth|too many/i.test(message)) {
    code = 'OVERLOADED';
  }
  return {
    ok: false,
    error: code === 'OVERLOADED' ? 'Muita gente acessando agora. Aguarde um pouco.' : message,
    code: code || 'ERROR',
    retryAfterSeconds: Number((error && error.retryAfterSeconds) || (code === 'OVERLOADED' ? 30 : 0)),
  };
}

function json_(object) {
  return ContentService
    .createTextOutput(JSON.stringify(object))
    .setMimeType(ContentService.MimeType.JSON);
}
