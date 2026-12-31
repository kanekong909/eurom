import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "./supabase";
import { calcularCodigos } from "./codigos";
import { evaluar, liquidar } from "./calculoPremios";
import CargarBonoloto from "./components/CargarBonoloto";
import {
  ESTRATEGIAS,
  JUEGOS,
  esBajo,
  esEquilibrada,
  esPar,
  frecuencias,
  grupos,
  normalizarCombos,
  proponerCambios,
  reparto,
  sinJugar,
  solapamientos,
  sortear,
  sumas,
} from "./calculoAnalisis";
import "./Analisis.css";

const VISTAS = [
  ["numeros", "Frecuencias"],
  ["grupos", "Parejas y tríos"],
  ["forma", "Forma"],
  ["generar", "Generar"],
  ["mia", "Mi combinación"],
  ["revisar", "Revisar"],
];

const decimal = (n) => n.toLocaleString("es-ES", { maximumFractionDigits: 1 });
const euros = (n) => n.toLocaleString("es-ES", { style: "currency", currency: "EUR" });
const fecha = (f) => (f ? f.split("-").reverse().join("/") : "Sin apariciones");

const ORDENES = {
  numero: (a, b) => a.numero - b.numero,
  mas: (a, b) => b.veces - a.veces || a.numero - b.numero,
  menos: (a, b) => a.veces - b.veces || a.numero - b.numero,
  atraso: (a, b) => b.atraso - a.atraso || a.numero - b.numero,
};

function Selector({ opciones, valor, onChange, etiqueta }) {
  return (
    <div className="ana-tipos" role="group" aria-label={etiqueta}>
      {opciones.map(([id, texto]) => (
        <button key={id} type="button" aria-pressed={valor === id} onClick={() => onChange(id)}>
          {texto}
        </button>
      ))}
    </div>
  );
}

function Bolas({ numeros, estrellas }) {
  return (
    <div className="ana-bolas">
      {numeros.map((n) => <span className="ana-bola" key={n}>{n}</span>)}
      {estrellas?.map((n) => <span className="ana-bola ana-bola--estrella" key={`e${n}`}>{n}</span>)}
    </div>
  );
}

/* Barras horizontales: lo que ha salido frente a lo esperado por azar */
function Barras({ filas }) {
  const maximo = Math.max(1, ...filas.map((f) => Math.max(f.veces, f.esperadas ?? 0)));
  return (
    <ul className="ana-barras">
      {filas.map((f) => (
        <li key={f.etiqueta}>
          <span>{f.etiqueta}</span>
          <span className="ana-barra" aria-hidden="true">
            <span style={{ width: `${(f.veces / maximo) * 100}%` }} />
            {f.esperadas !== undefined && <i style={{ left: `${(f.esperadas / maximo) * 100}%` }} />}
          </span>
          <strong>{f.veces}</strong>
          <small>{f.esperadas !== undefined && `esperadas ${decimal(f.esperadas)}`}</small>
        </li>
      ))}
    </ul>
  );
}

/* Detalle de un número, en una ventana pegada a la bola que se ha tocado */
function Detalle({ dato, tipo, lugar, onCerrar }) {
  const caja = useRef(null);

  useEffect(() => {
    const boton = caja.current.querySelector("button");
    boton.focus({ preventScroll: true });
    const fuera = (e) => {
      // Tocar otra bola no cierra: esa bola abre su propio detalle
      if (!caja.current.contains(e.target) && !e.target.closest("[data-bola]")) onCerrar();
    };
    const tecla = (e) => e.key === "Escape" && onCerrar(true);
    // Solo si cambia el ancho: en móvil la altura cambia al desplazarse
    const anchoInicial = window.innerWidth;
    const cambioTamano = () => window.innerWidth !== anchoInicial && onCerrar();
    document.addEventListener("pointerdown", fuera);
    document.addEventListener("keydown", tecla);
    window.addEventListener("resize", cambioTamano);
    return () => {
      document.removeEventListener("pointerdown", fuera);
      document.removeEventListener("keydown", tecla);
      window.removeEventListener("resize", cambioTamano);
    };
  }, [onCerrar]);

  return (
    <div
      ref={caja}
      className={`ana-pop ${lugar.arriba ? "ana-pop--arriba" : ""}`}
      role="dialog"
      aria-label={`${tipo.uno} ${dato.numero}`}
      style={{ top: lugar.top, left: lugar.left, width: lugar.ancho, transformOrigin: `${lugar.pico}px ${lugar.arriba ? "100%" : "0"}` }}
    >
      <div className="ana-pop__cabecera">
        <span className="ana-bola">{dato.numero}</span>
        <strong>{tipo.uno} {dato.numero}</strong>
        <button type="button" className="ana-pop__cerrar" aria-label="Cerrar" onClick={() => onCerrar(true)}>×</button>
      </div>
      <dl>
        <div><dt>Ha salido</dt><dd>{dato.veces} {dato.veces === 1 ? "vez" : "veces"}</dd></div>
        <div><dt>Lo esperado</dt><dd>{decimal(dato.esperadas)}</dd></div>
        <div><dt>Última vez</dt><dd>{fecha(dato.ultima)}</dd></div>
        <div><dt>Sorteos desde entonces</dt><dd>{dato.atraso}</dd></div>
      </dl>
    </div>
  );
}

function Frecuencias({ sorteos, tipo }) {
  const [orden, setOrden] = useState("numero");
  const [abierto, setAbierto] = useState(null);
  const zona = useRef(null);
  const origen = useRef(null);
  const datos = frecuencias(sorteos, tipo);
  const maximo = Math.max(1, ...datos.map((d) => d.veces));
  const detalle = datos.find((d) => d.numero === abierto?.numero);

  function abrir(numero, e) {
    origen.current = e.currentTarget;
    const bola = e.currentTarget.getBoundingClientRect();
    const base = zona.current.getBoundingClientRect();
    const ancho = Math.min(260, base.width);
    const centro = bola.left + bola.width / 2 - base.left;
    const left = Math.max(0, Math.min(centro - ancho / 2, base.width - ancho));
    // Si abajo no cabe, se abre hacia arriba
    const arriba = window.innerHeight - bola.bottom < 240 && bola.top > 240;
    const top = (arriba ? bola.top - 8 : bola.bottom + 8) - base.top;
    setAbierto({ numero, top, left, ancho, arriba, pico: centro - left });
  }

  const cerrar = useCallback((volver) => {
    setAbierto(null);
    if (volver === true) origen.current?.focus();
  }, []);
  const rankings = [
    ["Más frecuentes", "mas", (d) => `${d.veces} veces`],
    ["Menos frecuentes", "menos", (d) => `${d.veces} veces`],
    ["Más atrasados", "atraso", (d) => `${d.atraso} sorteos`],
  ];

  return (
    <div className="ana-frecuencias" ref={zona}>
      <section className="ana-rankings">
        {rankings.map(([titulo, clave, texto]) => (
          <article key={clave}>
            <h2>{titulo}</h2>
            <ul>
              {[...datos].sort(ORDENES[clave]).slice(0, 5).map((d) => (
                <li key={d.numero}>
                  <button type="button" className="ana-bola" data-bola onClick={(e) => abrir(d.numero, e)}>
                    {d.numero}
                  </button>
                  <small>{texto(d)}</small>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      <p className="ana-nota">Toca una bola para ver su detalle.</p>

      <label className="ana-orden">
        Ordenar por
        <select value={orden} onChange={(e) => { setOrden(e.target.value); setAbierto(null); }}>
          <option value="numero">Número</option>
          <option value="mas">Más frecuentes</option>
          <option value="menos">Menos frecuentes</option>
          <option value="atraso">Más atrasados</option>
        </select>
      </label>

      <section className="ana-grid">
        {[...datos].sort(ORDENES[orden]).map((d) => (
          <button
            key={d.numero}
            type="button"
            className="ana-celda"
            aria-pressed={abierto?.numero === d.numero}
            aria-label={`${tipo.uno} ${d.numero}, ${d.veces} veces`}
            data-bola
            onClick={(e) => abrir(d.numero, e)}
          >
            <span className="ana-columna">
              <span style={{ height: `${(d.veces / maximo) * 100}%` }} />
            </span>
            <span className="ana-bola">{d.numero}</span>
            <strong>{d.veces}</strong>
            <small className={d.veces > d.esperadas ? "ana-sobre" : undefined}>
              {d.veces >= d.esperadas ? "+" : "−"}
              {decimal(Math.abs(d.veces - d.esperadas))}
            </small>
          </button>
        ))}
      </section>
      <p className="ana-nota">
        Lo esperado por azar son {decimal(datos[0].esperadas)} veces para cada uno. Debajo de cada
        bola ves cuánto se desvía.
      </p>

      {detalle && <Detalle key={detalle.numero} dato={detalle} tipo={tipo} lugar={abierto} onCerrar={cerrar} />}
    </div>
  );
}

function Grupos({ sorteos, tipo }) {
  return (
    <>
      {[[2, "Parejas que más se repiten"], [3, "Tríos que más se repiten"]].map(([k, titulo]) => {
        const { lista, esperadas } = grupos(sorteos, tipo, k);
        return (
          <section className="panel" key={k}>
            <h2>{titulo}</h2>
            {lista.length === 0 ? (
              <p className="empty">Ninguno se ha repetido en este periodo.</p>
            ) : (
              <ul className="ana-grupos">
                {lista.map((g) => (
                  <li key={g.numeros.join()}>
                    <Bolas numeros={g.numeros} />
                    <span>{g.veces} veces</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="ana-nota">
              De media, cada {k === 2 ? "pareja" : "trío"} sale {decimal(esperadas)} veces en estos
              sorteos. Con tantas posibilidades, algunas repiten mucho más solo por casualidad.
            </p>
          </section>
        );
      })}
    </>
  );
}

function Forma({ sorteos, tipo }) {
  const suma = sumas(sorteos, tipo);
  const filas = (cumple, si, no) =>
    reparto(sorteos, tipo, cumple).map((r) => ({
      etiqueta: `${r.cantidad} ${si} y ${tipo.porSorteo - r.cantidad} ${no}`,
      veces: r.veces,
      esperadas: r.esperadas,
    }));

  return (
    <>
      <section className="panel">
        <h2>Pares e impares</h2>
        <Barras filas={filas(esPar, "pares", "impares")} />
      </section>
      <section className="panel">
        <h2>Bajos y altos</h2>
        <p>Bajos son del 1 al {Math.floor(tipo.max / 2)}.</p>
        <Barras filas={filas(esBajo(tipo), "bajos", "altos")} />
      </section>
      <section className="panel">
        <h2>Suma de los números</h2>
        <p>
          Media {decimal(suma.media)} (por azar, {decimal(suma.esperada)}). La menor fue{" "}
          {suma.minima} y la mayor {suma.maxima}.
        </p>
        <Barras filas={suma.tramos.map((t) => ({ etiqueta: `${t.desde} a ${t.hasta}`, veces: t.veces }))} />
      </section>
    </>
  );
}

function Generar({ juego, sorteos, combinaciones, onGuardar }) {
  const [estrategia, setEstrategia] = useState("mixta");
  const [cantidad, setCantidad] = useState(3);
  const [propuestas, setPropuestas] = useState([]);
  const [aviso, setAviso] = useState("");
  const [guardando, setGuardando] = useState(false);
  const { tipos } = JUEGOS[juego];

  const clave = (c) =>
    [c.numeros, c.estrellas ?? []].map((l) => l.map(Number).sort((a, b) => a - b).join()).join("|");

  function generar() {
    const peso = ESTRATEGIAS[estrategia][1];
    const numeros = frecuencias(sorteos, tipos.numeros);
    const estrellas = tipos.estrellas && frecuencias(sorteos, tipos.estrellas);
    const usadas = new Set(combinaciones.map(clave));
    const nuevas = [];

    for (let i = 0; i < 5000 && nuevas.length < cantidad; i++) {
      const c = { numeros: sortear(numeros, peso, tipos.numeros.porSorteo), categoria: estrategia };
      if (estrellas) c.estrellas = sortear(estrellas, peso, tipos.estrellas.porSorteo);
      if (estrategia === "equilibrada" && !esEquilibrada(c.numeros, tipos.numeros)) continue;
      if (usadas.has(clave(c))) continue;
      usadas.add(clave(c));
      nuevas.push(c);
    }
    setPropuestas(nuevas);
    setAviso("");
  }

  async function guardar() {
    setGuardando(true);
    const error = await onGuardar(propuestas);
    setGuardando(false);
    if (error) return setAviso(error);
    setPropuestas([]);
    setAviso("Combinaciones guardadas.");
  }

  return (
    <section className="panel">
      <h2>Sacar combinaciones</h2>
      <p>Usa los sorteos del periodo elegido.</p>
      <div className="ana-filtros">
        <label>
          Estrategia
          <select value={estrategia} onChange={(e) => setEstrategia(e.target.value)}>
            {Object.entries(ESTRATEGIAS).map(([k, [nombre]]) => <option key={k} value={k}>{nombre}</option>)}
          </select>
        </label>
        <label>
          Cuántas
          <select value={cantidad} onChange={(e) => setCantidad(Number(e.target.value))}>
            {[1, 3, 5, 10].map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        <button type="button" onClick={generar}>Generar</button>
      </div>
      {propuestas.map((p) => <Bolas key={clave(p)} numeros={p.numeros} estrellas={p.estrellas} />)}
      {propuestas.length > 0 && (
        <button type="button" onClick={guardar} disabled={guardando}>
          {guardando ? "Guardando..." : "Guardar en mis combinaciones"}
        </button>
      )}
      <p aria-live="polite">{aviso}</p>
      <p className="ana-nota">
        Todas las combinaciones tienen la misma probabilidad de salir. La estrategia solo cambia cómo
        se eligen los números.
      </p>
    </section>
  );
}

function MiCombinacion({ juego, sorteos, combinaciones }) {
  const [id, setId] = useState("");
  const codigos = calcularCodigos(combinaciones, JUEGOS[juego].letra);
  const combo = combinaciones.find((c) => c.id === id) ?? combinaciones[0];
  const { tipos } = JUEGOS[juego];

  if (!combo) return <p className="empty">Guarda una combinación para analizarla.</p>;

  // Qué habría pasado jugándola en cada sorteo del periodo
  let premiados = 0;
  let dinero = 0;
  let sinImporte = 0;
  let mejor = 0;
  const porCategoria = {};
  sorteos.forEach((s) => {
    const r = evaluar(juego, combo, s);
    mejor = Math.max(mejor, r.numeros.length);
    if (!r.claves.length) return;
    premiados++;
    const nombre = r.claves.join(" + ");
    porCategoria[nombre] = (porCategoria[nombre] ?? 0) + 1;
    const { neto } = liquidar(juego, r.claves, s);
    if (neto === null) sinImporte++;
    else dinero += neto;
  });

  const desglose = ["numeros", "estrellas"]
    .filter((t) => tipos[t])
    .map((t) => {
      const datos = frecuencias(sorteos, tipos[t]);
      const propios = combo[t].map(Number).sort((a, b) => a - b);
      return {
        t,
        filas: propios.map((n) => {
          const d = datos.find((x) => x.numero === n);
          return { etiqueta: `${tipos[t].uno} ${n}`, veces: d.veces, esperadas: d.esperadas };
        }),
      };
    });

  return (
    <>
      <section className="panel">
        <label>
          Combinación
          <select value={combo.id} onChange={(e) => setId(e.target.value)}>
            {combinaciones.map((c) => (
              <option key={c.id} value={c.id}>{codigos[c.id]}: {c.numeros.join(" ")}</option>
            ))}
          </select>
        </label>
        <Bolas numeros={combo.numeros.map(Number)} estrellas={combo.estrellas?.map(Number)} />
        <dl className="ana-cifras">
          <div><dt>Habría tenido premio</dt><dd>{premiados} de {sorteos.length} veces</dd></div>
          <div><dt>Máximo en un sorteo</dt><dd>{mejor} de {tipos.numeros.porSorteo} números</dd></div>
          <div><dt>Habrías cobrado</dt><dd>{euros(dinero)}</dd></div>
        </dl>
        {sinImporte > 0 && (
          <p className="ana-nota">
            No se suman {sinImporte} premios porque falta el importe de esos sorteos.
          </p>
        )}
        {Object.entries(porCategoria).map(([nombre, veces]) => (
          <p key={nombre}>{nombre}: {veces} {veces === 1 ? "vez" : "veces"}</p>
        ))}
      </section>
      {desglose.map(({ t, filas }) => (
        <section className="panel" key={t}>
          <h2>Cuánto han salido tus {tipos[t].nombre.toLowerCase()}</h2>
          <Barras filas={filas} />
        </section>
      ))}
    </>
  );
}

const PREFERENCIAS = {
  libres: ["Los que menos juegas", () => 0],
  frecuentes: ["Frecuentes", (d) => d.veces],
  atrasados: ["Atrasados", (d) => d.atraso],
};

function Revisar({ juego, sorteos, combinaciones, onAplicar }) {
  const [preferencia, setPreferencia] = useState("libres");
  const [confirmando, setConfirmando] = useState(null);
  const [aplicando, setAplicando] = useState(false);
  const [aviso, setAviso] = useState("");
  const { tipos, letra } = JUEGOS[juego];
  const codigos = calcularCodigos(combinaciones, letra);
  // Por código, para que la propuesta sea siempre la misma
  const ordenadas = [...combinaciones].sort((a, b) =>
    codigos[a.id].localeCompare(codigos[b.id], "es", { numeric: true }),
  );
  const combos = normalizarCombos(ordenadas);

  if (combos.length < 2) return <p className="empty">Guarda al menos dos combinaciones para compararlas.</p>;

  const puntos = (tipo) => {
    if (!tipo) return undefined;
    const datos = frecuencias(sorteos, tipo);
    return (n) => PREFERENCIAS[preferencia][1](datos.find((d) => d.numero === n));
  };
  const choques = solapamientos(combos);
  const propuestas = proponerCambios(combos, tipos, puntos(tipos.numeros), puntos(tipos.estrellas));
  const libres = sinJugar(combos, "numeros", tipos.numeros);
  const estrellasLibres = tipos.estrellas ? sinJugar(combos, "estrellas", tipos.estrellas) : [];

  async function aplicar(p) {
    setAplicando(true);
    const error = await onAplicar(p);
    setAplicando(false);
    setConfirmando(null);
    setAviso(error ?? `${codigos[p.id]} actualizada.`);
  }

  return (
    <>
      <section className="panel">
        <h2>Cómo están repartidas</h2>
        {choques.length === 0 ? (
          <p>Ninguna se pisa con otra.</p>
        ) : (
          <ul className="ana-lista">
            {choques.map((c) => (
              <li key={`${c.a}-${c.b}`}>
                <strong>{codigos[c.a]} y {codigos[c.b]}</strong> comparten {c.numeros.join(", ")}
                {c.estrellas?.length > 0 && ` y la estrella ${c.estrellas.join(", ")}`}
              </li>
            ))}
          </ul>
        )}
        <p>
          {libres.length === 0
            ? "Juegas todos los números."
            : `Números que no juegas (${libres.length}): ${libres.join(", ")}.`}
        </p>
        {tipos.estrellas && (
          <p>
            {estrellasLibres.length === 0
              ? "Juegas todas las estrellas."
              : `Estrellas que no juegas: ${estrellasLibres.join(", ")}.`}
          </p>
        )}
      </section>

      <section className="panel">
        <h2>Cambios propuestos</h2>
        <label>
          Qué números meter primero
          <select value={preferencia} onChange={(e) => { setPreferencia(e.target.value); setConfirmando(null); }}>
            {Object.entries(PREFERENCIAS).map(([k, [nombre]]) => <option key={k} value={k}>{nombre}</option>)}
          </select>
        </label>
        {preferencia !== "libres" && (
          <p className="ana-nota">
            Es solo una preferencia, calculada con los {sorteos.length} sorteos del periodo. No sube la
            probabilidad de ganar.
          </p>
        )}
        <p aria-live="polite">{aviso}</p>
        {propuestas.length === 0 && <p className="empty">No hace falta cambiar nada.</p>}
        {propuestas.map((p) => (
          <article className="ana-cambio" key={p.id}>
            <h3>{codigos[p.id]}</h3>
            <p>
              {p.cambios
                .map((c) => `${c.estrella ? "Estrella " : ""}${c.sale} por ${c.entra}`)
                .join(" · ")}
            </p>
            <Bolas numeros={p.numeros} estrellas={p.estrellas} />
            {confirmando === p.id ? (
              <div className="combination-actions">
                <button type="button" onClick={() => aplicar(p)} disabled={aplicando}>
                  {aplicando ? "Guardando..." : `Sí, cambiar ${codigos[p.id]}`}
                </button>
                <button type="button" className="secondary-button" onClick={() => setConfirmando(null)} disabled={aplicando}>
                  Cancelar
                </button>
              </div>
            ) : (
              <button type="button" className="secondary-button" onClick={() => { setConfirmando(p.id); setAviso(""); }}>
                Aplicar
              </button>
            )}
          </article>
        ))}
        <p className="ana-nota">
          Repartir los números evita que tus combinaciones acierten o fallen a la vez. Cada una sigue
          teniendo la misma probabilidad.
        </p>
      </section>
    </>
  );
}

// Supabase devuelve como mucho 1000 filas por consulta
async function leerTodo(tabla) {
  const filas = [];
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await supabase
      .from(tabla)
      .select("*")
      .order("fecha_sorteo", { ascending: false })
      .range(desde, desde + 999);
    if (error) return { error };
    filas.push(...data);
    if (data.length < 1000) return { data: filas };
  }
}

// Con "soloJuego" es la sección propia de esa lotería, sin selector
function Analisis({ juegoInicial = "euro", soloJuego, onBack, onGuardado }) {
  const [juego, setJuego] = useState(soloJuego ?? juegoInicial);
  const [vista, setVista] = useState("numeros");
  const [tipoElegido, setTipo] = useState("numeros");
  const [periodo, setPeriodo] = useState("todos");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [recarga, setRecarga] = useState(0);
  const [datos, setDatos] = useState({ juego: "", sorteos: [], combinaciones: [] });
  const [error, setError] = useState("");

  const config = JUEGOS[juego];

  useEffect(() => {
    let vigente = true;
    const { sorteos, combos } = JUEGOS[juego];
    Promise.all([
      leerTodo(sorteos),
      combos ? supabase.from(combos).select("*").order("created_at", { ascending: false }) : { data: [] },
    ]).then(([s, c]) => {
      if (!vigente) return;
      setError(s.error?.message ?? c.error?.message ?? "");
      setDatos({ juego, sorteos: s.data ?? [], combinaciones: c.data ?? [] });
    });
    return () => {
      vigente = false;
    };
  }, [juego, recarga]);

  const cargando = datos.juego !== juego;
  const anios = [...new Set(datos.sorteos.map((s) => s.fecha_sorteo.slice(0, 4)))];

  const sorteos = useMemo(() => {
    const todos = datos.sorteos;
    if (periodo.startsWith("ultimos-")) return todos.slice(0, Number(periodo.split("-")[1]));
    if (periodo.startsWith("anio-")) return todos.filter((s) => s.fecha_sorteo.startsWith(periodo.slice(5)));
    if (periodo === "fechas")
      return todos.filter((s) => (!desde || s.fecha_sorteo >= desde) && (!hasta || s.fecha_sorteo <= hasta));
    return todos;
  }, [datos.sorteos, periodo, desde, hasta]);

  const tipo = config.tipos[tipoElegido] ?? config.tipos.numeros;

  const vistas = config.cargaResultados ? [...VISTAS, ["cargar", "Añadir resultados"]] : VISTAS;

  // Devuelve el mensaje de error, o nada si se guardó
  async function guardar(propuestas) {
    const { data } = await supabase.auth.getUser();
    const { error: fallo } = await supabase
      .from(config.combos)
      .insert(propuestas.map((p) => ({ ...p, user_id: data.user?.id })));
    if (fallo) return fallo.message;
    setRecarga((r) => r + 1);
    await onGuardado?.();
    window.dispatchEvent(new Event("datos-cambiados"));
  }

  async function aplicar(p) {
    const cambio = { numeros: p.numeros };
    if (p.estrellas) cambio.estrellas = p.estrellas;
    if (juego === "primi") cambio.updated_at = new Date().toISOString();
    const { error: fallo } = await supabase.from(config.combos).update(cambio).eq("id", p.id);
    if (fallo) return fallo.message;
    setRecarga((r) => r + 1);
    await onGuardado?.();
    window.dispatchEvent(new Event("datos-cambiados"));
  }

  return (
    <main className={`dashboard ana ana--${juego} ana--${tipoElegido}`}>
      <header className="topbar">
        <div>
          <h1>{soloJuego ? config.nombre : "Análisis"}</h1>
          <p>
            {sorteos.length} de {datos.sorteos.length} sorteos
            {sorteos.length > 0 && `, del ${fecha(sorteos.at(-1).fecha_sorteo)} al ${fecha(sorteos[0].fecha_sorteo)}`}
          </p>
        </div>
        <button type="button" className="secondary-button" onClick={onBack}>← Volver</button>
      </header>

      {!soloJuego && (
        <Selector
          etiqueta="Lotería"
          opciones={Object.entries(JUEGOS).map(([k, j]) => [k, j.nombre])}
          valor={juego}
          onChange={(j) => { setJuego(j); setVista("numeros"); setTipo("numeros"); setPeriodo("todos"); }}
        />
      )}

      <section className="ana-filtros" aria-label="Filtros">
        <label>
          Periodo
          <select value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
            <option value="todos">Todos los sorteos</option>
            {[10, 25, 50, 100].map((n) => <option key={n} value={`ultimos-${n}`}>Últimos {n}</option>)}
            {anios.map((a) => <option key={a} value={`anio-${a}`}>Año {a}</option>)}
            <option value="fechas">Entre dos fechas</option>
          </select>
        </label>
        {periodo === "fechas" && (
          <>
            <label>
              Desde
              <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
            </label>
            <label>
              Hasta
              <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
            </label>
          </>
        )}
      </section>

      <Selector etiqueta="Vista" opciones={vistas} valor={vista} onChange={setVista} />

      {vista === "numeros" && datos.sorteos.length > 0 && (
        <Selector
          etiqueta="Qué contar"
          opciones={Object.entries(config.tipos).map(([k, t]) => [k, t.nombre])}
          valor={tipoElegido}
          onChange={setTipo}
        />
      )}

      {error && <p className="error">{error}</p>}

      {cargando ? (
        <p className="empty">Cargando...</p>
      ) : config.cargaResultados && (vista === "cargar" || datos.sorteos.length === 0) ? (
        <CargarBonoloto onGuardado={() => setRecarga((r) => r + 1)} />
      ) : vista === "revisar" ? (
        <Revisar key={juego} juego={juego} sorteos={sorteos} combinaciones={datos.combinaciones} onAplicar={aplicar} />
      ) : sorteos.length === 0 ? (
        <p className="empty">No hay sorteos en este periodo. Cambia el periodo o registra resultados.</p>
      ) : vista === "numeros" ? (
        <Frecuencias key={`${juego}-${tipoElegido}`} sorteos={sorteos} tipo={tipo} />
      ) : vista === "grupos" ? (
        <Grupos sorteos={sorteos} tipo={config.tipos.numeros} />
      ) : vista === "forma" ? (
        <Forma sorteos={sorteos} tipo={config.tipos.numeros} />
      ) : vista === "generar" ? (
        <Generar key={`${juego}-${periodo}`} juego={juego} sorteos={sorteos} combinaciones={datos.combinaciones} onGuardar={guardar} />
      ) : (
        <MiCombinacion key={juego} juego={juego} sorteos={sorteos} combinaciones={datos.combinaciones} />
      )}
    </main>
  );
}

export default Analisis;
