import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import "./Extras.css";

const JUEGOS = {
  euro: { nombre: "EuroMillones", combos: "combinaciones", sorteos: "sorteos", precio: 2.5, letra: "C" },
  primi: { nombre: "La Primitiva", combos: "primitiva_combinaciones", sorteos: "primitiva_sorteos", precio: 1, letra: "P" },
};
const EURO = ["5+2", "5+1", "5+0", "4+2", "4+1", "3+2", "4+0", "2+2", "3+1", "3+0", "1+2", "2+1", "2+0"];

const euros = (n) => n.toLocaleString("es-ES", { style: "currency", currency: "EUR", useGrouping: "always" });
const dia = (f) => f.split("-").reverse().join("/");
const aciertos = (a, b) => a.map(Number).filter((n) => b.map(Number).includes(n)).length;

function categorias(juego, jugada, sorteo) {
  const n = aciertos(jugada.numeros, sorteo.numeros_ganadores);
  if (juego === "euro") {
    const p = EURO.indexOf(`${n}+${aciertos(jugada.estrellas, sorteo.estrellas_ganadoras)}`);
    return p < 0 ? [] : [`${p + 1}ª categoría`];
  }
  const reintegro = jugada.reintegro != null && Number(jugada.reintegro) === sorteo.reintegro;
  const lista = [];
  if (n === 6) lista.push(reintegro ? "Categoría especial" : "1ª categoría");
  if (n === 5) lista.push(jugada.numeros.map(Number).includes(sorteo.complementario) ? "2ª categoría" : "3ª categoría");
  if (n === 4) lista.push("4ª categoría");
  if (n === 3) lista.push("5ª categoría");
  if (reintegro && n !== 6) lista.push("Reintegro");
  return lista;
}

// Devuelve el premio neto, o null si falta algún importe
function premioNeto(juego, claves, sorteo) {
  const importes = { ...(juego === "primi" ? { "5ª categoría": 8, Reintegro: 1 } : {}), ...sorteo.premios };
  if (claves.some((c) => importes[c] === undefined)) return null;
  const bruto = claves.reduce((t, c) => t + Number(importes[c]), 0);
  return bruto - Math.max(0, bruto - 40000) * 0.2;
}

async function leer(tabla, orden) {
  const { data, error } = await supabase.from(tabla).select("*").order(orden, { ascending: false });
  if (error) throw error;
  return data;
}

// Con los códigos C001 / P001 que usa la app
async function leerCombos(juego) {
  const lista = await leer(JUEGOS[juego].combos, "created_at");
  return lista.map((c, i) => ({ ...c, codigo: JUEGOS[juego].letra + String(lista.length - i).padStart(3, "0") }));
}

function Bolas({ numeros, estrellas, marcados = [], estrellasMarcadas = [] }) {
  const clase = (n, lista) => (lista.map(Number).includes(Number(n)) ? "hit-ball" : "");
  return (
    <div className="balls">
      {numeros.map((n) => <span key={n} className={`ball ${clase(n, marcados)}`}>{n}</span>)}
      {estrellas?.map((n) => <span key={`e${n}`} className={`ball star ${clase(n, estrellasMarcadas)}`}>{n}</span>)}
    </div>
  );
}

export function Menu({ apartado, onCambiar }) {
  const [avisos, setAvisos] = useState([]);
  const [fallo, setFallo] = useState("");

  useEffect(() => {
    async function comprobar() {
      const nuevos = [];
      for (const juego of Object.keys(JUEGOS)) {
        const [sorteo] = await leer(JUEGOS[juego].sorteos, "fecha_sorteo");
        if (!sorteo) continue;
        for (const c of await leerCombos(juego)) {
          const claves = categorias(juego, c, sorteo);
          if (claves.length) nuevos.push({ juego, c, sorteo, claves });
        }
      }
      setAvisos(nuevos);
    }
    comprobar().catch(() => setFallo("No se pudieron comprobar los premios."));
  }, [apartado]);

  return (
    <div className="extras-menu">
      <nav>
        {[["euromillones", "🎱 EuroMillones"], ["primitiva", "🍀 Primitiva"], ["analisis", "📊 Análisis"], ["balance", "💶 Balance"], ["importar", "⬆️ Importar"]].map(([id, texto]) => (
          <button key={id} type="button" aria-current={apartado === id ? "page" : undefined} onClick={() => onCambiar(id)}>
            {texto}
          </button>
        ))}
      </nav>
      {fallo && <p>{fallo}</p>}
      {avisos.length > 0 && (
        <details>
          <summary>🏆 {avisos.length} aviso(s) del último sorteo</summary>
          {avisos.map(({ juego, c, sorteo, claves }) => {
            const neto = premioNeto(juego, claves, sorteo);
            const n = aciertos(c.numeros, sorteo.numeros_ganadores);
            const detalle = juego === "euro"
              ? `${n} números y ${aciertos(c.estrellas, sorteo.estrellas_ganadoras)} estrellas`
              : `${n} números`;
            return (
              <article key={c.id} className="extras-aviso">
                <strong>{c.codigo} · {JUEGOS[juego].nombre} · {dia(sorteo.fecha_sorteo)}</strong>
                <p>{claves.join(" + ")}: aciertas {detalle}. {neto === null ? "Falta registrar el importe." : `Premio: ${euros(neto)}`}</p>
                <small>Tu combinación</small>
                <Bolas numeros={c.numeros} estrellas={c.estrellas} marcados={sorteo.numeros_ganadores} estrellasMarcadas={sorteo.estrellas_ganadoras} />
                <small>Resultado del sorteo</small>
                <Bolas numeros={sorteo.numeros_ganadores} estrellas={sorteo.estrellas_ganadoras} />
                {juego === "primi" && (
                  <small>Complementario: {sorteo.complementario} · Reintegro: {sorteo.reintegro} (el tuyo: {c.reintegro ?? "sin seleccionar"})</small>
                )}
              </article>
            );
          })}
        </details>
      )}
    </div>
  );
}

export function Balance() {
  const [juego, setJuego] = useState("primi");
  const [fecha, setFecha] = useState("");
  const [combo, setCombo] = useState("");
  const [coste, setCoste] = useState(JUEGOS.primi.precio);
  const [datos, setDatos] = useState({ boletos: [], euro: [], primi: [], combos: [] });
  const [aviso, setAviso] = useState("");

  async function cargar() {
    try {
      const [boletos, euro, primi, combos] = await Promise.all([
        leer("boletos", "fecha_sorteo"), leer("sorteos", "fecha_sorteo"),
        leer("primitiva_sorteos", "fecha_sorteo"), leerCombos(juego),
      ]);
      setDatos({ boletos, euro, primi, combos });
    } catch (e) {
      setAviso(e.message);
    }
  }
  useEffect(() => { cargar(); }, [juego]);

  async function registrar(e) {
    e.preventDefault();
    const c = datos.combos.find((x) => x.id === combo);
    if (!c) return setAviso("Elige una combinación.");
    const { error } = await supabase.from("boletos").insert({
      juego, fecha_sorteo: fecha, codigo: c.codigo, coste: Number(coste),
      numeros: c.numeros, estrellas: c.estrellas ?? null, reintegro: c.reintegro ?? null,
    });
    setAviso(error ? error.message : "Jugada registrada.");
    if (!error) cargar();
  }

  async function borrar(id) {
    const { error } = await supabase.from("boletos").delete().eq("id", id);
    if (error) setAviso(error.message);
    else cargar();
  }

  const filas = datos.boletos.map((b) => {
    const sorteo = datos[b.juego].find((s) => s.fecha_sorteo === b.fecha_sorteo);
    const premio = sorteo ? premioNeto(b.juego, categorias(b.juego, b, sorteo), sorteo) : null;
    return { ...b, premio, estado: !sorteo ? "Sorteo sin registrar" : premio === null ? "Falta el importe" : euros(premio) };
  });

  const resumen = {};
  filas.forEach((f) => {
    const clave = `${f.fecha_sorteo.slice(0, 7)} · ${JUEGOS[f.juego].nombre}`;
    resumen[clave] ??= { gasto: 0, premio: 0 };
    resumen[clave].gasto += Number(f.coste);
    resumen[clave].premio += f.premio ?? 0;
  });
  const gasto = filas.reduce((t, f) => t + Number(f.coste), 0);
  const ganado = filas.reduce((t, f) => t + (f.premio ?? 0), 0);

  return (
    <main className="dashboard">
      <h1>💶 Balance</h1>
      <section className="stats">
        <article className="stat-card"><span>Jugado</span><strong>{euros(gasto)}</strong></article>
        <article className="stat-card"><span>Ganado</span><strong>{euros(ganado)}</strong></article>
      </section>
      <p>Resultado: <strong>{euros(ganado - gasto)}</strong></p>

      <form className="panel" onSubmit={registrar}>
        <h2>Registrar jugada</h2>
        <label>Lotería</label>
        <select value={juego} onChange={(e) => { setJuego(e.target.value); setCombo(""); setCoste(JUEGOS[e.target.value].precio); }}>
          {Object.entries(JUEGOS).map(([k, j]) => <option key={k} value={k}>{j.nombre}</option>)}
        </select>
        <label>Fecha del sorteo</label>
        <input type="date" required value={fecha} onChange={(e) => setFecha(e.target.value)} />
        <label>Combinación</label>
        <select value={combo} onChange={(e) => setCombo(e.target.value)}>
          <option value="">Elegir</option>
          {datos.combos.map((c) => <option key={c.id} value={c.id}>{c.codigo}: {c.numeros.join(" ")}</option>)}
        </select>
        <label>Coste (€)</label>
        <input type="number" step="0.01" min="0" required value={coste} onChange={(e) => setCoste(e.target.value)} />
        <button type="submit">Guardar jugada</button>
        <p aria-live="polite">{aviso}</p>
      </form>

      <section className="panel">
        <h2>Por mes</h2>
        {Object.entries(resumen).map(([clave, r]) => (
          <p key={clave}>{clave}: jugado {euros(r.gasto)}, ganado {euros(r.premio)}, resultado {euros(r.premio - r.gasto)}</p>
        ))}
      </section>

      <section className="panel extras-lista">
        <h2>Jugadas</h2>
        {filas.map((f) => (
          <p key={f.id}>
            {dia(f.fecha_sorteo)} · {f.codigo} · {f.estado}
            <button type="button" className="danger-button" onClick={() => borrar(f.id)}>Borrar</button>
          </p>
        ))}
      </section>
    </main>
  );
}

function convertir(juego, linea) {
  const [f, nums, a, b] = linea.split(";").map((t) => t?.trim());
  const m = f?.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const lista = (t) => (t ?? "").split(/[\s,-]+/).filter(Boolean).map(Number);
  const valida = (l, n, max) => l.length === n && new Set(l).size === n && l.every((x) => Number.isInteger(x) && x >= 1 && x <= max);
  if (!m) return null;
  const fecha_sorteo = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  if (Number.isNaN(Date.parse(fecha_sorteo))) return null;
  const numeros_ganadores = lista(nums);
  if (juego === "euro") {
    const estrellas_ganadoras = lista(a);
    return valida(numeros_ganadores, 5, 50) && valida(estrellas_ganadoras, 2, 12)
      ? { fecha_sorteo, numeros_ganadores, estrellas_ganadoras } : null;
  }
  const complementario = Number(a);
  return valida(numeros_ganadores, 6, 49) && valida([complementario], 1, 49) && !numeros_ganadores.includes(complementario) && /^\d$/.test(b ?? "")
    ? { fecha_sorteo, numeros_ganadores, complementario, reintegro: Number(b) } : null;
}

export function Importar({ onImportado }) {
  const [juego, setJuego] = useState("primi");
  const [texto, setTexto] = useState("");
  const [aviso, setAviso] = useState("");

  async function importar() {
    const lineas = texto.split("\n").filter((l) => l.trim());
    const filas = lineas.map((l) => convertir(juego, l));
    const mala = filas.indexOf(null);
    if (!lineas.length || mala >= 0) return setAviso(lineas.length ? `Revisa esta línea: ${lineas[mala]}` : "Pega algún sorteo.");
    try {
      const tabla = JUEGOS[juego].sorteos;
      const vistas = new Set((await leer(tabla, "fecha_sorteo")).map((s) => s.fecha_sorteo));
      const nuevas = filas.filter((f) => !vistas.has(f.fecha_sorteo) && vistas.add(f.fecha_sorteo));
      const { data } = await supabase.auth.getUser();
      if (nuevas.length) {
        const { error } = await supabase.from(tabla).insert(nuevas.map((f) => ({ ...f, user_id: data.user.id })));
        if (error) throw error;
      }
      setAviso(`Importados: ${nuevas.length}. Omitidos por repetidos: ${filas.length - nuevas.length}.`);
      onImportado();
    } catch (e) {
      setAviso(e.message);
    }
  }

  return (
    <main className="dashboard">
      <h1>⬆️ Importar resultados</h1>
      <section className="panel">
        <label>Lotería</label>
        <select value={juego} onChange={(e) => setJuego(e.target.value)}>
          {Object.entries(JUEGOS).map(([k, j]) => <option key={k} value={k}>{j.nombre}</option>)}
        </select>
        <p>Un sorteo por línea. {juego === "euro" ? "Fecha; 5 números; 2 estrellas" : "Fecha; 6 números; complementario; reintegro"}</p>
        <textarea rows={10} value={texto} onChange={(e) => setTexto(e.target.value)}
          placeholder={juego === "euro" ? "25/12/2026; 3 12 25 31 44; 2 9" : "26/12/2026; 14 33 38 41 45 46; 32; 3"} />
        <button type="button" onClick={importar}>Importar</button>
        <p aria-live="polite">{aviso}</p>
      </section>
    </main>
  );
}