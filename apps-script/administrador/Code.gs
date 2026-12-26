/**
 * Administração PRIVADA — Listas de Selecionados 2027
 *
 * Este projeto do Apps Script deve ser publicado assim:
 * - Executar como: Eu (o administrador)
 * - Quem pode acessar: Somente eu
 *
 * Nunca publique este projeto como "qualquer pessoa".
 * O backend público é outro projeto, sem funções de administração.
 */
const CONFIG = {
  ROOT_FOLDER_ID: '1jQ7fgHKJcn8BfVihX8Kkg7MvofMords2',
  RECEIVED_FOLDER_ID: '1alyAwymomByxMBu9yg7ypcoCEucNKQR3',
  APPROVED_FOLDER_ID: '1UI0wniITBrVuvHfQus5PSiG1TezFe_JM',
  REJECTED_FOLDER_ID: '1hHl23UYyWoh5RRWzjN2iosvDMg4h8tNk',
  SPREADSHEET_ID: '1eU25jjCLbaYhEjhd6alsLz-fhyAiIKyjrutO7Kjfu2g',
  SHEET_NAME: 'Envios',
};

const HEADERS = [
  'id', 'criado_em', 'regional', 'escola', 'turno',
  'remetente_nome', 'remetente_whatsapp', 'status',
  'pasta_id', 'arquivos_json', 'conferido_em', 'observacao', 'versao', 'tentativa_id',
];

function doGet() {
  return HtmlService
    .createHtmlOutputFromFile('Admin')
    .setTitle('Administração — Listas de Selecionados 2027')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * Rode esta função uma vez no editor do Apps Script.
 * Ela confere as pastas, cria a aba de controle se faltar
 * e garante que as pastas principais continuem privadas.
 */
function setup() {
  const root = DriveApp.getFolderById(CONFIG.ROOT_FOLDER_ID);
  const received = DriveApp.getFolderById(CONFIG.RECEIVED_FOLDER_ID);
  const approved = DriveApp.getFolderById(CONFIG.APPROVED_FOLDER_ID);
  const rejected = DriveApp.getFolderById(CONFIG.REJECTED_FOLDER_ID);
  const spreadsheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);

  [root, received, approved, rejected].forEach(makePrivate_);
  makePrivate_(DriveApp.getFileById(CONFIG.SPREADSHEET_ID));

  let sheet = spreadsheet.getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) sheet = spreadsheet.insertSheet(CONFIG.SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);
    sheet.autoResizeColumns(1, HEADERS.length);
  }

  return {
    ok: true,
    root: root.getName(),
    received: received.getName(),
    approved: approved.getName(),
    rejected: rejected.getName(),
    spreadsheet: spreadsheet.getName(),
    sheet: sheet.getName(),
  };
}

function listSubmissions() {
  // Lista leve: NÃO embute as fotos. Antes cada foto pendente ia em base64
  // na listagem, o que deixava a administração lenta e fazia atualizar,
  // aprovar e apagar parecerem travados. Foto só carrega ao abrir o envio.
  return readRows_()
    .filter(function (row) { return row.status !== 'deleted'; })
    .sort(function (a, b) {
      const order = { pending: 0, approved: 1, duplicate: 2, rejected: 3 };
      const byStatus = (order[a.status] ?? 9) - (order[b.status] ?? 9);
      if (byStatus !== 0) return byStatus;
      // Aguardando: mais antigo primeiro, para ninguém ficar enterrado.
      if (a.status === 'pending') return String(a.criado_em).localeCompare(String(b.criado_em));
      return String(b.criado_em).localeCompare(String(a.criado_em));
    })
    .map(function (row) {
      return {
        id: row.id,
        createdAt: row.criado_em,
        regional: row.regional,
        school: row.escola,
        shift: row.turno,
        version: row.versao || 'Preliminar',
        senderName: row.remetente_nome,
        senderPhone: row.remetente_whatsapp,
        status: row.status,
        reviewedAt: row.conferido_em,
        note: row.observacao,
        photoCount: parseFiles_(row.arquivos_json).length,
        // Miniaturas pequenas para ele ver as fotos já no cartão, sem
        // carregar a foto inteira de todos os envios de uma vez.
        photos: parseFiles_(row.arquivos_json).map(function (file) {
          return {
            id: file.id,
            name: file.name,
            thumb: row.status === 'approved'
              ? 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(file.id) + '&sz=w500'
              : privateThumbnailDataUrl_(file.id),
          };
        }),
      };
    });
}

function getSubmissionPhotos(id) {
  const found = findRow_(id);
  if (found.row.status === 'deleted') throw new Error('Este envio já foi apagado.');
  return parseFiles_(found.row.arquivos_json).map(function (file) {
    return {
      id: file.id,
      name: file.name,
      url: found.row.status === 'approved'
        ? 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(file.id) + '&sz=w1800'
        : privatePhotoDataUrl_(file.id),
      viewUrl: 'https://drive.google.com/file/d/' + encodeURIComponent(file.id) + '/view',
    };
  });
}

function reviewSubmission(id, decision, note) {
  const decisions = {
    approved: CONFIG.APPROVED_FOLDER_ID,
    duplicate: CONFIG.REJECTED_FOLDER_ID,
    rejected: CONFIG.REJECTED_FOLDER_ID,
    pending: CONFIG.RECEIVED_FOLDER_ID,
  };
  if (!decisions[decision]) throw new Error('Decisão inválida.');

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const found = findRow_(id);
    if (found.row.status === 'deleted') throw new Error('Este envio já foi apagado.');
    const warnings = [];
    let folder = null;
    try { folder = DriveApp.getFolderById(found.row.pasta_id); } catch (_) {
      warnings.push('A pasta das fotos não foi encontrada no Drive.');
    }
    if (folder) {
      try { folder.moveTo(DriveApp.getFolderById(decisions[decision])); } catch (_) {
        warnings.push('Não consegui mover a pasta no Drive, mas o status foi atualizado.');
      }
      const files = parseFiles_(found.row.arquivos_json);
      try {
        if (decision === 'approved') {
          folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
          files.forEach(function (file) {
            DriveApp.getFileById(file.id)
              .setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
          });
        } else {
          makePrivate_(folder);
          files.forEach(function (file) { makePrivate_(DriveApp.getFileById(file.id)); });
        }
      } catch (_) {
        if (decision === 'approved') {
          throw new Error('Não consegui liberar as fotos aprovadas no Drive. Nada foi publicado; confira a conta e tente de novo.');
        }
        warnings.push('Não consegui deixar as fotos privadas no Drive; confira manualmente.');
      }
    } else if (decision === 'approved') {
      throw new Error('A pasta das fotos não foi encontrada no Drive. Nada foi publicado.');
    }

    const sheet = getSheet_();
    sheet.getRange(found.rowNumber, 8).setValue(decision);
    sheet.getRange(found.rowNumber, 11).setValue(new Date().toISOString());
    sheet.getRange(found.rowNumber, 12).setValue(cleanText_(note, 300));
    touchVersion_();
    SpreadsheetApp.flush();
    return { ok: true, id: id, status: decision, warnings: warnings };
  } finally {
    lock.releaseLock();
  }
}

function updateSubmissionDetails(id, details) {
  const regionals = ['Brazlândia', 'Ceilândia', 'Gama', 'Guará', 'Núcleo Bandeirante', 'Paranoá', 'Planaltina', 'Plano Piloto', 'Recanto das Emas', 'Samambaia', 'Santa Maria', 'São Sebastião', 'Sobradinho', 'Taguatinga', 'Outra'];
  const shifts = ['Matutino', 'Vespertino', 'Matutino e vespertino', 'Não sei'];
  const versions = ['Preliminar', 'Definitiva'];
  const regional = cleanText_(details && details.regional, 60);
  const school = cleanText_(details && details.school, 140);
  const shift = cleanText_(details && details.shift, 40);
  const version = cleanText_(details && details.version, 20) || 'Preliminar';
  if (!school) throw new Error('Informe o nome correto da escola.');
  if (regionals.indexOf(regional) === -1) throw new Error('Regional inválida.');
  if (shifts.indexOf(shift) === -1) throw new Error('Turno inválido.');
  if (versions.indexOf(version) === -1) throw new Error('Versão inválida.');

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const found = findRow_(id);
    if (found.row.status === 'deleted') throw new Error('Este envio já foi apagado.');

    const sheet = getSheet_();
    sheet.getRange(found.rowNumber, 3, 1, 3).setValues([[regional, school, shift]]);
    // 'versao' é a coluna 13; a 14 é 'tentativa_id' (não sobrescrever).
    sheet.getRange(found.rowNumber, 13).setValue(version);

    // Mantém a pasta do Drive fácil de reconhecer, sem mudar as fotos.
    try {
      const folder = DriveApp.getFolderById(found.row.pasta_id);
      const parts = folder.getName().split(' — ');
      if (parts.length >= 3) {
        parts[1] = school;
        folder.setName(parts.join(' — '));
      } else {
        folder.setName(school + ' — ' + String(id).slice(0, 8));
      }
    } catch (_) {
      // A consulta usa a planilha; se renomear a pasta falhar, a correção
      // do nome já ficou salva e continua valendo para o público.
    }

    touchVersion_();
    SpreadsheetApp.flush();
    return { ok: true, id: id, regional: regional, school: school, shift: shift, version: version, status: found.row.status };
  } finally {
    lock.releaseLock();
  }
}

function deleteSubmission(id) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const found = findRow_(id);
    if (found.row.status === 'deleted') return { ok: true, id: id, status: 'deleted', already: true };

    // A planilha manda: marca apagado primeiro, para sair da administração
    // e da consulta pública mesmo se a pasta já estiver na lixeira ou
    // tiver sido apagada manualmente no Drive.
    const sheet = getSheet_();
    sheet.getRange(found.rowNumber, 6, 1, 3).setValues([['', '', 'deleted']]);
    sheet.getRange(found.rowNumber, 11).setValue(new Date().toISOString());
    sheet.getRange(found.rowNumber, 12).setValue('Apagado pelo administrador.');
    touchVersion_();
    SpreadsheetApp.flush();

    let trashed = false;
    try {
      const folder = DriveApp.getFolderById(found.row.pasta_id);
      if (!folder.isTrashed()) folder.setTrashed(true);
      trashed = true;
    } catch (_) {
      // Pasta ausente ou já na lixeira não impede apagar o envio.
    }
    return { ok: true, id: id, status: 'deleted', trashed: trashed };
  } finally {
    lock.releaseLock();
  }
}

// Avisos da página pública ("Viu algo errado? Avise aqui").
// Aba privada "Avisos": id, criado_em, texto, status (novo/resolvido).
function getReportsSheet_() {
  const spreadsheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  let sheet = spreadsheet.getSheetByName('Avisos');
  if (!sheet) {
    sheet = spreadsheet.insertSheet('Avisos');
    sheet.getRange(1, 1, 1, 4).setValues([['id', 'criado_em', 'texto', 'status']]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}
function listReports() {
  const sheet = getReportsSheet_();
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  return values.slice(1)
    .filter(function (row) { return row[0] && row[3] !== 'apagado'; })
    .map(function (row) { return { id: row[0], createdAt: row[1], text: row[2], status: row[3] || 'novo' }; })
    .sort(function (a, b) {
      if ((a.status === 'novo') !== (b.status === 'novo')) return a.status === 'novo' ? -1 : 1;
      return String(b.createdAt).localeCompare(String(a.createdAt));
    });
}
function updateReport(id, status) {
  if (['novo', 'resolvido', 'apagado'].indexOf(status) === -1) throw new Error('Status inválido.');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sheet = getReportsSheet_();
    const values = sheet.getDataRange().getValues();
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][0]) === String(id)) {
        sheet.getRange(i + 1, 4).setValue(status);
        SpreadsheetApp.flush();
        return { ok: true, id: id, status: status };
      }
    }
    throw new Error('Aviso não encontrado.');
  } finally {
    lock.releaseLock();
  }
}

function getSystemState() {
  let paused = false;
  try {
    const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName('Controle');
    paused = Boolean(sheet) && String(sheet.getRange('B1').getValue() || '') === 'pausado';
  } catch (_) {}
  return { submissionsPaused: paused };
}

function setSubmissionsPaused(paused) {
  const spreadsheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  let sheet = spreadsheet.getSheetByName('Controle');
  if (!sheet) sheet = spreadsheet.insertSheet('Controle');
  sheet.getRange('B1').setValue(paused ? 'pausado' : 'ativo');
  touchVersion_();
  SpreadsheetApp.flush();
  return { ok: true, submissionsPaused: Boolean(paused) };
}

function touchVersion_() {
  // Avisa a consulta pública que algo mudou: ela busca a lista nova
  // na próxima abertura, sem esperar cache nenhum.
  try {
    const spreadsheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    let sheet = spreadsheet.getSheetByName('Controle');
    if (!sheet) sheet = spreadsheet.insertSheet('Controle');
    sheet.getRange('A1').setValue(String(Date.now()));
  } catch (_) {
    // Se falhar, a consulta atualiza quando o cache vencer.
  }
}

function privateThumbnailDataUrl_(fileId) {
  try {
    const thumb = DriveApp.getFileById(fileId).getThumbnail();
    if (thumb) {
      return 'data:' + thumb.getContentType() + ';base64,' + Utilities.base64Encode(thumb.getBytes());
    }
  } catch (_) {
    // Sem miniatura, o cartão mostra o espaço e o botão Ver fotos continua.
  }
  return '';
}

function privatePhotoDataUrl_(fileId) {
  try {
    const blob = DriveApp.getFileById(fileId).getBlob();
    return 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
  } catch (_) {
    return '';
  }
}

function findRow_(id) {
  const sheet = getSheet_();
  const values = sheet.getDataRange().getValues();
  for (let index = 1; index < values.length; index++) {
    if (String(values[index][0]) === String(id)) {
      const row = {};
      HEADERS.forEach(function (header, column) { row[header] = values[index][column]; });
      return { row: row, rowNumber: index + 1 };
    }
  }
  throw new Error('Envio não encontrado.');
}

function readRows_() {
  const sheet = getSheet_();
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  return values.slice(1).filter(function (row) { return row[0]; }).map(function (row) {
    const object = {};
    HEADERS.forEach(function (header, index) { object[header] = row[index]; });
    return object;
  });
}

function getSheet_() {
  const spreadsheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  let sheet = spreadsheet.getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) sheet = spreadsheet.insertSheet(CONFIG.SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);
  }
  return sheet;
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
