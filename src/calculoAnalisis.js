// Estadísticas sobre los sorteos registrados. Ninguna predice el siguiente.
// Los sorteos llegan ordenados del más reciente al más antiguo.

export const JUEGOS = {
  euro: {
    nombre: "EuroMillones",
    letra: "C",
    sorteos: "sorteos",
    combos: "combinaciones",
    tipos: {
      numeros: { nombre: "Números", uno: "Número", min: 1, max: 50, porSorteo: 5, leer: (s) => s.numeros_ganadores },
      estrellas: { nombre: "Estrellas", uno: "Estrella", min: 1, max: 12, porSorteo: 2, leer: (s) => s.estrellas_ganadoras },
    },
  },
  primi: {
    nombre: "La Primitiva",
    letra: "P",
    sorteos: "primitiva_sorteos",
    combos: "primitiva_combinaciones",
    tipos: {
      numeros: { nombre: "Números", uno: "Número", min: 1, max: 49, porSorteo: 6, leer: (s) => s.numeros_ganadores },
      complementario: { nombre: "Complementario", uno: "Complementario", min: 1, max: 49, porSorteo: 1, leer: (s) => [s.complementario] },
      reintegro: { nombre: "Reintegro", uno: "Reintegro", min: 0, max: 9, porSorteo: 1, leer: (s) => [s.reintegro] },
    },
  },
};

// La Bonoloto se sortea igual que la Primitiva
JUEGOS.bono = {
  nombre: "Bonoloto",
  letra: "B",
  combos: "bonoloto_combinaciones",
  cargaResultados: true, // permite pegar muchos resultados de una vez
  sorteos: "bonoloto_sorteos",
  tipos: JUEGOS.primi.tipos,
};

const numerosDe = (sorteo, tipo) => (tipo.leer(sorteo) ?? []).map(Number);

// Cuántas veces ha salido cada número y cuántas "tocaban" por azar
export function frecuencias(sorteos, tipo) {
  const listas = sorteos.map((s) => numerosDe(s, tipo));
  const total = tipo.max - tipo.min + 1;
  const esperadas = (sorteos.length * tipo.porSorteo) / total;

  return Array.from({ length: total }, (_, i) => {
    const numero = tipo.min + i;
    const atraso = listas.findIndex((l) => l.includes(numero));
    return {
      numero,
      veces: listas.filter((l) => l.includes(numero)).length,
      esperadas,
      atraso: atraso === -1 ? sorteos.length : atraso,
      ultima: atraso === -1 ? undefined : sorteos[atraso].fecha_sorteo,
    };
  });
}

export function elegir(n, k) {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
}

function subconjuntos(lista, k, desde = 0) {
  if (k === 0) return [[]];
  const salida = [];
  for (let i = desde; i <= lista.length - k; i++) {
    for (const resto of subconjuntos(lista, k - 1, i + 1)) salida.push([lista[i], ...resto]);
  }
  return salida;
}

// Parejas (k = 2) o tríos (k = 3) que más han salido juntos
export function grupos(sorteos, tipo, k, cuantos = 8) {
  const cuenta = new Map();
  sorteos.forEach((s) => {
    const ordenados = numerosDe(s, tipo).sort((a, b) => a - b);
    subconjuntos(ordenados, k).forEach((g) => {
      const clave = g.join("-");
      cuenta.set(clave, (cuenta.get(clave) ?? 0) + 1);
    });
  });
  const total = tipo.max - tipo.min + 1;

  return {
    // Media de veces que sale un grupo cualquiera
    esperadas: (sorteos.length * elegir(tipo.porSorteo, k)) / elegir(total, k),
    lista: [...cuenta]
      .filter(([, veces]) => veces > 1)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], undefined, { numeric: true }))
      .slice(0, cuantos)
      .map(([clave, veces]) => ({ numeros: clave.split("-").map(Number), veces })),
  };
}

export const esPar = (n) => n % 2 === 0;
export const esBajo = (tipo) => (n) => n <= Math.floor(tipo.max / 2);

// En cuántos sorteos salieron 0, 1, 2... números que cumplen la condición,
// junto a lo que se espera por azar (distribución hipergeométrica)
export function reparto(sorteos, tipo, cumple) {
  const total = tipo.max - tipo.min + 1;
  const buenos = Array.from({ length: total }, (_, i) => tipo.min + i).filter(cumple).length;

  return Array.from({ length: tipo.porSorteo + 1 }, (_, k) => ({
    cantidad: k,
    veces: sorteos.filter((s) => numerosDe(s, tipo).filter(cumple).length === k).length,
    esperadas:
      (sorteos.length * elegir(buenos, k) * elegir(total - buenos, tipo.porSorteo - k)) /
      elegir(total, tipo.porSorteo),
  }));
}

export function sumas(sorteos, tipo) {
  if (!sorteos.length) return null;
  const lista = sorteos.map((s) => numerosDe(s, tipo).reduce((t, n) => t + n, 0));
  const ancho = 25;
  const tramos = new Map();
  lista.forEach((v) => {
    const inicio = Math.floor(v / ancho) * ancho;
    tramos.set(inicio, (tramos.get(inicio) ?? 0) + 1);
  });

  return {
    minima: Math.min(...lista),
    maxima: Math.max(...lista),
    media: lista.reduce((t, v) => t + v, 0) / lista.length,
    esperada: (tipo.porSorteo * (tipo.min + tipo.max)) / 2,
    tramos: [...tramos]
      .sort((a, b) => a[0] - b[0])
      .map(([desde, veces]) => ({ desde, hasta: desde + ancho - 1, veces })),
  };
}

export const ESTRATEGIAS = {
  mixta: ["Mixta", (d) => d.veces + d.atraso + 1],
  frecuencia: ["Números frecuentes", (d) => d.veces ** 2 + 1],
  atrasados: ["Números atrasados", (d) => d.atraso ** 2 + 1],
  equilibrada: ["Equilibrada", () => 1],
};

// Saca "cantidad" números distintos; los de más peso salen más a menudo
export function sortear(datos, peso, cantidad, azar = Math.random) {
  const bolsa = [...datos];
  const elegidos = [];
  while (elegidos.length < cantidad) {
    let punto = azar() * bolsa.reduce((t, d) => t + peso(d), 0);
    let i = 0;
    while (i < bolsa.length - 1 && (punto -= peso(bolsa[i])) > 0) i++;
    elegidos.push(bolsa.splice(i, 1)[0].numero);
  }
  return elegidos.sort((a, b) => a - b);
}

// Mitad pares y mitad impares, mitad bajos y mitad altos (o lo más cerca)
export function esEquilibrada(numeros, tipo) {
  const mitad = (cumple) => Math.abs(numeros.filter(cumple).length - numeros.length / 2) <= 0.5;
  return mitad(esPar) && mitad(esBajo(tipo));
}

/* Revisión de las combinaciones guardadas. Repartir los números no cambia la
   probabilidad de cada una: evita que acierten o fallen todas a la vez. */

const comunes = (a = [], b = []) => a.filter((n) => b.includes(n));

// Dos combinaciones se pisan si comparten 3 números, o 2 números y una estrella
function sePisan(a, b) {
  const numeros = comunes(a.numeros, b.numeros).length;
  return numeros >= 3 || (numeros === 2 && comunes(a.estrellas, b.estrellas).length > 0);
}

export function solapamientos(combos) {
  const salida = [];
  combos.forEach((a, i) => {
    combos.slice(i + 1).forEach((b) => {
      if (!sePisan(a, b)) return;
      salida.push({
        a: a.id,
        b: b.id,
        numeros: comunes(a.numeros, b.numeros),
        estrellas: comunes(a.estrellas, b.estrellas),
      });
    });
  });
  return salida;
}

function usos(combos, campo, tipo) {
  const cuenta = new Map();
  for (let n = tipo.min; n <= tipo.max; n++) cuenta.set(n, 0);
  combos.forEach((c) => c[campo]?.forEach((n) => cuenta.set(n, cuenta.get(n) + 1)));
  return cuenta;
}

export function sinJugar(combos, campo, tipo) {
  return [...usos(combos, campo, tipo)].filter(([, v]) => v === 0).map(([n]) => n);
}

export function normalizarCombos(combos) {
  const orden = (l) => l?.map(Number).sort((a, b) => a - b);
  return combos.map((c) => ({ id: c.id, numeros: orden(c.numeros), estrellas: orden(c.estrellas) }));
}

/* Cambios sugeridos. "preferencia" puntúa cada número y solo desempata entre
   los que menos se juegan. Devuelve solo las combinaciones que cambian. */
export function proponerCambios(originales, tipos, preferencia = () => 0, preferenciaEstrella = () => 0) {
  const combos = normalizarCombos(originales);
  const cambios = new Map();
  const anotar = (id, sale, entra, estrella) => {
    if (!cambios.has(id)) cambios.set(id, []);
    cambios.get(id).push({ sale, entra, estrella });
  };
  const ordenar = (cuenta, puntos) => (a, b) => cuenta.get(a) - cuenta.get(b) || puntos(b) - puntos(a) || a - b;

  // 1) Deshacer solapamientos, cambiando un número cada vez
  for (let vuelta = 0; vuelta < combos.length * 6; vuelta++) {
    const pares = solapamientos(combos);
    if (!pares.length) break;
    const conflictos = (c) => pares.filter((p) => p.a === c.id || p.b === c.id);
    // La que más choca; a igualdad, la más reciente en la lista
    const peor = combos.reduce((m, c) => (conflictos(c).length >= conflictos(m).length ? c : m));
    const cuenta = usos(combos, "numeros", tipos.numeros);
    const repetidos = conflictos(peor).flatMap((p) => p.numeros);
    const choques = (n) => repetidos.filter((x) => x === n).length;
    const sale = [...peor.numeros].sort((a, b) => choques(b) - choques(a) || cuenta.get(b) - cuenta.get(a) || b - a)[0];

    const entra = [...cuenta.keys()]
      .filter((n) => !peor.numeros.includes(n))
      .sort(ordenar(cuenta, preferencia))
      .find((n) => {
        const prueba = { ...peor, numeros: [...peor.numeros.filter((x) => x !== sale), n] };
        // No puede crear un choque nuevo con ninguna otra
        return combos.every((o) => o.id === peor.id || !sePisan(prueba, o) || (sePisan(peor, o) && comunes(prueba.numeros, o.numeros).length <= comunes(peor.numeros, o.numeros).length));
      });
    if (entra === undefined) break;

    peor.numeros = [...peor.numeros.filter((x) => x !== sale), entra].sort((a, b) => a - b);
    anotar(peor.id, sale, entra, false);
  }

  // 2) Meter las estrellas que no juega ninguna, en lugar de las más repetidas
  if (tipos.estrellas) {
    for (const nueva of sinJugar(combos, "estrellas", tipos.estrellas).sort((a, b) => preferenciaEstrella(b) - preferenciaEstrella(a))) {
      const cuenta = usos(combos, "estrellas", tipos.estrellas);
      const opciones = combos.flatMap((c) => c.estrellas.map((e) => ({ c, e })))
        .filter(({ e }) => cuenta.get(e) > 1)
        // primero las que ya cambian, para tocar las menos posibles
        .sort((x, y) => cambios.has(y.c.id) - cambios.has(x.c.id) || cuenta.get(y.e) - cuenta.get(x.e));
      const elegida = opciones.find(({ c, e }) => {
        const prueba = { ...c, estrellas: [...c.estrellas.filter((x) => x !== e), nueva] };
        return combos.every((o) => o.id === c.id || !sePisan(prueba, o));
      });
      if (!elegida) continue;
      const { c, e } = elegida;
      c.estrellas = [...c.estrellas.filter((x) => x !== e), nueva].sort((a, b) => a - b);
      anotar(c.id, e, nueva, true);
    }
  }

  return combos
    .filter((c) => cambios.has(c.id))
    .map((c) => ({ ...c, cambios: cambios.get(c.id) }));
}
