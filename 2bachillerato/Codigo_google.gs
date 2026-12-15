/* =====================================================================
   BUZÓN DE RESULTADOS · Traducción algebraica
   Se pega en: Hoja de cálculo de Google → Extensiones → Apps Script
   ===================================================================== */

// Clave para ver el panel del profesor. CÁMBIALA por la tuya.
const CLAVE = 'cambia-esta-clave';

// El alumno envía sus respuestas al terminar
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);                       // por si terminan varios a la vez
  try {
    const d = JSON.parse(e.postData.contents);
    const sh = hoja();
    const ahora = new Date();
    const filas = (d.respuestas || []).map(r => [
      ahora, String(d.sesion || ''), String(d.nombre || '').slice(0, 60), Number(d.intento) || 1,
      String(r.cat), String(r.catNombre), String(r.enunciado), String(r.respuesta), String(r.correcta), r.ok ? 1 : 0
    ]);
    if (filas.length) sh.getRange(sh.getLastRow() + 1, 1, filas.length, filas[0].length).setValues(filas);
    return salida({ ok: true });
  } catch (err) {
    return salida({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// ?accion=media&sesion=...              → medias de la clase (para el alumno)
// ?accion=datos&sesion=...&clave=...    → todo (para el profesor)
function doGet(e) {
  const p = e.parameter || {};
  if (p.accion === 'media') return salida(resumen(p.sesion, false));
  if (p.accion === 'datos') {
    if (p.clave !== CLAVE) return salida({ error: 'Clave incorrecta' });
    return salida(resumen(p.sesion, true));
  }
  return salida({ ok: true, mensaje: 'El buzón funciona' });
}

function resumen(sesion, completo) {
  const filas = hoja().getDataRange().getValues().slice(1)
    .filter(f => String(f[1]) === String(sesion));
  const cats = {}, cuest = {};
  filas.forEach(f => {
    const c = f[4], ok = Number(f[9]);
    cats[c] = cats[c] || { nombre: f[5], ok: 0, total: 0 };
    cats[c].total++; cats[c].ok += ok;
    const k = f[2] + '|' + f[3];
    cuest[k] = cuest[k] || { nombre: f[2], intento: f[3], ok: 0, total: 0, fallos: [] };
    cuest[k].total++; cuest[k].ok += ok;
    if (!ok) cuest[k].fallos.push(f[5]);
  });
  const lista = Object.keys(cuest).map(k => cuest[k]);
  const media = lista.length ? lista.reduce((s, q) => s + q.ok, 0) / lista.length : 0;
  const alumnos = new Set(lista.map(q => q.nombre)).size;
  const r = { sesion: sesion, alumnos: alumnos, cuestionarios: lista.length, media: media, cats: cats };
  if (completo) {
    r.cuestionarios_detalle = lista;
    r.respuestas = filas.map(f => ({ nombre: f[2], intento: f[3], cat: f[4], enunciado: f[6],
                                     respuesta: f[7], correcta: f[8], ok: Number(f[9]) }));
  }
  return r;
}

function hoja() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Respuestas');
  if (!sh) {
    sh = ss.insertSheet('Respuestas');
    sh.appendRow(['Fecha', 'Sesión', 'Nombre', 'Intento', 'Tipo', 'Tipo (nombre)',
                  'Enunciado', 'Respuesta del alumno', 'Respuesta correcta', 'Acierto']);
    sh.setFrozenRows(1);
  }
  return sh;
}

function salida(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Ejecútala una vez desde el editor (botón ▶) para dar permisos y crear la pestaña
function probar() {
  hoja();
  Logger.log('Hoja preparada. Ahora: Implementar → Nueva implementación → Aplicación web.');
}
