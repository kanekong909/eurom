/* Convierte texto pegado en sorteos de Bonoloto. Una línea por sorteo:
   fecha, 6 números, complementario y reintegro. */

function fechaIso(texto) {
  const m = texto.match(/(\d{4})-(\d{1,2})-(\d{1,2})|(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (!m) return null;
  const [anio, mes, dia] = m[1] ? [m[1], m[2], m[3]] : [m[6], m[5], m[4]];
  const iso = `${anio}-${mes.padStart(2, "0")}-${dia.padStart(2, "0")}`;
  // descarta fechas como 31/02
  const real = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(real.getTime()) || real.toISOString().slice(0, 10) !== iso) return null;
  return { iso, encontrado: m[0] };
}

export function leerBonoloto(texto) {
  const porFecha = new Map();
  const errores = [];

  texto.split(/\r?\n/).forEach((linea, i) => {
    if (!linea.trim()) return;
    const fallo = (motivo) => errores.push(`Línea ${i + 1}: ${motivo}.`);
    const fecha = fechaIso(linea);
    if (!fecha) return fallo("falta una fecha válida, como 29/12/2026");

    const cifras = (linea.replace(fecha.encontrado, " ").match(/\d+/g) ?? []).map(Number);
    if (cifras.length !== 8) return fallo(`hay ${cifras.length} cifras después de la fecha y deben ser 8`);
    const numeros = cifras.slice(0, 6).sort((a, b) => a - b);
    const [complementario, reintegro] = cifras.slice(6);
    if ([...numeros, complementario].some((n) => n < 1 || n > 49)) return fallo("los números van del 1 al 49");
    if (new Set([...numeros, complementario]).size !== 7) return fallo("hay números repetidos");
    if (reintegro > 9) return fallo("el reintegro va del 0 al 9");

    porFecha.set(fecha.iso, { fecha_sorteo: fecha.iso, numeros_ganadores: numeros, complementario, reintegro });
  });

  return { sorteos: [...porFecha.values()], errores };
}
