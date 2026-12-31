// Único sitio donde se decide qué premio tiene una jugada y cuánto se cobra.
// "juego" es "euro", "primi" o "bono".

export const CATEGORIAS_EURO = Array.from(
  { length: 13 },
  (_, i) => `${i + 1}ª categoría`,
);

export const CATEGORIAS_PRIMITIVA = [
  "Categoría especial",
  "1ª categoría",
  "2ª categoría",
  "3ª categoría",
  "4ª categoría",
  "5ª categoría",
  "Reintegro",
];

export const CATEGORIAS_BONOLOTO = [
  "1ª categoría",
  "2ª categoría",
  "3ª categoría",
  "4ª categoría",
  "5ª categoría",
  "Reintegro",
];

// Aciertos (números + estrellas) de cada categoría de EuroMillones, en orden
const TABLA_EURO = ["5+2", "5+1", "5+0", "4+2", "4+1", "3+2", "4+0", "2+2", "3+1", "3+0", "1+2", "2+1", "2+0"];

// Importes que no cambian de un sorteo a otro
const FIJOS = {
  euro: {},
  primi: { "5ª categoría": 8, Reintegro: 1 },
  bono: { "5ª categoría": 4, Reintegro: 0.5 },
};

const EXENTO = 40000; // por apuesta premiada
const TIPO = 0.2; // sobre lo que supere el mínimo exento

// Números de "jugados" que están en "ganadores", de menor a mayor
export function coincidencias(jugados, ganadores) {
  const premiados = new Set((ganadores ?? []).map(Number));
  return (jugados ?? [])
    .map(Number)
    .filter((n) => premiados.has(n))
    .sort((a, b) => a - b);
}

function evaluarEuro(jugada, sorteo) {
  const numeros = coincidencias(jugada.numeros, sorteo.numeros_ganadores);
  const estrellas = coincidencias(jugada.estrellas, sorteo.estrellas_ganadoras);
  const posicion = TABLA_EURO.indexOf(`${numeros.length}+${estrellas.length}`);

  return {
    numeros,
    estrellas,
    claves: posicion < 0 ? [] : [CATEGORIAS_EURO[posicion]],
  };
}

function evaluarPrimitiva(jugada, sorteo) {
  const numeros = coincidencias(jugada.numeros, sorteo.numeros_ganadores);
  const tieneComplementario =
    coincidencias(jugada.numeros, [sorteo.complementario]).length > 0;
  const tieneReintegro =
    jugada.reintegro != null &&
    Number(jugada.reintegro) === Number(sorteo.reintegro);

  const claves = [];
  if (numeros.length === 6) claves.push(tieneReintegro ? "Categoría especial" : "1ª categoría");
  if (numeros.length === 5) claves.push(tieneComplementario ? "2ª categoría" : "3ª categoría");
  if (numeros.length === 4) claves.push("4ª categoría");
  if (numeros.length === 3) claves.push("5ª categoría");
  if (tieneReintegro && numeros.length !== 6) claves.push("Reintegro");

  return { numeros, tieneComplementario, tieneReintegro, claves };
}

// Aciertos de una jugada en un sorteo y categorías premiadas ("claves")
export function evaluar(juego, jugada, sorteo) {
  if (juego === "euro") return evaluarEuro(jugada, sorteo);
  const resultado = evaluarPrimitiva(jugada, sorteo);
  // La Bonoloto no tiene categoría especial: 6 aciertos es la 1ª
  if (juego === "bono") {
    resultado.claves = resultado.claves.map((c) => (c === "Categoría especial" ? "1ª categoría" : c));
  }
  return resultado;
}

export function importesDe(juego, sorteo) {
  return { ...FIJOS[juego], ...sorteo.premios };
}

// Dinero de unas categorías. Si falta algún importe, "faltan" dice cuáles.
export function liquidar(juego, claves, sorteo) {
  const importes = importesDe(juego, sorteo);
  const faltan = claves.filter((c) => importes[c] === undefined);
  if (faltan.length) return { faltan, bruto: null, impuesto: null, neto: null };

  const bruto = claves.reduce((total, c) => total + Number(importes[c]), 0);
  const impuesto = Math.max(0, bruto - EXENTO) * TIPO;
  return { faltan, bruto, impuesto, neto: bruto - impuesto };
}
