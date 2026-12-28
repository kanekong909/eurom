import { useMemo, useState } from "react";
import "./AnalisisEuroMillones.css";

const TIPOS = {
  numeros: { campo: "numeros_ganadores", maximo: 50, porSorteo: 5, nombre: "Número" },
  estrellas: { campo: "estrellas_ganadoras", maximo: 12, porSorteo: 2, nombre: "Estrella" },
};

function formatearFecha(fecha) {
  if (!fecha) return "Sin apariciones";
  return fecha.split("-").reverse().join("/");
}

// Los sorteos llegan ordenados del más reciente al más antiguo
function calcular(sorteos, { campo, maximo }) {
  return Array.from({ length: maximo }, (_, i) => {
    const numero = i + 1;
    const apariciones = sorteos.filter((s) => s[campo]?.map(Number).includes(numero));
    const atraso = sorteos.findIndex((s) => s[campo]?.map(Number).includes(numero));
    return {
      numero,
      veces: apariciones.length,
      porcentaje: sorteos.length ? (apariciones.length / sorteos.length) * 100 : 0,
      atraso: atraso === -1 ? sorteos.length : atraso,
      ultima: apariciones[0]?.fecha_sorteo,
    };
  });
}

const ORDENES = {
  numero: (a, b) => a.numero - b.numero,
  mas: (a, b) => b.veces - a.veces || a.numero - b.numero,
  menos: (a, b) => a.veces - b.veces || a.numero - b.numero,
  atraso: (a, b) => b.atraso - a.atraso || a.numero - b.numero,
};

function AnalisisEuroMillones({ sorteos = [], onBack }) {
  const [tipo, setTipo] = useState("numeros");
  const [periodo, setPeriodo] = useState("todos");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [orden, setOrden] = useState("numero");
  const [elegido, setElegido] = useState(null);

  const ordenados = useMemo(
    () => [...sorteos].sort((a, b) => b.fecha_sorteo.localeCompare(a.fecha_sorteo)),
    [sorteos],
  );
  const anios = [...new Set(ordenados.map((s) => s.fecha_sorteo.slice(0, 4)))];

  const filtrados = useMemo(() => {
    if (periodo.startsWith("ultimos-"))
      return ordenados.slice(0, Number(periodo.split("-")[1]));
    if (periodo.startsWith("anio-"))
      return ordenados.filter((s) => s.fecha_sorteo.startsWith(periodo.slice(5)));
    if (periodo === "fechas")
      return ordenados.filter(
        (s) => (!desde || s.fecha_sorteo >= desde) && (!hasta || s.fecha_sorteo <= hasta),
      );
    return ordenados;
  }, [ordenados, periodo, desde, hasta]);

  const config = TIPOS[tipo];
  const datos = useMemo(() => calcular(filtrados, config), [filtrados, config]);
  const lista = [...datos].sort(ORDENES[orden]);
  const maximo = Math.max(1, ...datos.map((d) => d.veces));
  const esperado = (config.porSorteo / config.maximo) * 100;
  const detalle = datos.find((d) => d.numero === elegido);

  const rankings = [
    ["Más frecuentes", "mas", (d) => `${d.veces} veces`],
    ["Menos frecuentes", "menos", (d) => `${d.veces} veces`],
    ["Más atrasados", "atraso", (d) => `${d.atraso} sorteos`],
  ];

  return (
    <main className={`dashboard ana ana--${tipo}`}>
      <header className="topbar">
        <div>
          <h1>📊 Análisis de EuroMillones</h1>
          <p>
            {filtrados.length} de {sorteos.length} sorteos
            {filtrados.length > 0 &&
              `, del ${formatearFecha(filtrados.at(-1).fecha_sorteo)} al ${formatearFecha(filtrados[0].fecha_sorteo)}`}
          </p>
        </div>
        <button type="button" className="secondary-button" onClick={onBack}>
          ← Volver
        </button>
      </header>

      <section className="ana-filtros" aria-label="Filtros">
        <div className="ana-tipos">
          {Object.keys(TIPOS).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={tipo === t}
              onClick={() => {
                setTipo(t);
                setElegido(null);
              }}
            >
              {t === "numeros" ? "Números" : "Estrellas"}
            </button>
          ))}
        </div>

        <label>
          Periodo
          <select value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
            <option value="todos">Todos los sorteos</option>
            {[10, 25, 50, 100].map((n) => (
              <option key={n} value={`ultimos-${n}`}>Últimos {n}</option>
            ))}
            {anios.map((a) => (
              <option key={a} value={`anio-${a}`}>Año {a}</option>
            ))}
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

        <label>
          Ordenar por
          <select value={orden} onChange={(e) => setOrden(e.target.value)}>
            <option value="numero">Número</option>
            <option value="mas">Más frecuentes</option>
            <option value="menos">Menos frecuentes</option>
            <option value="atraso">Más atrasados</option>
          </select>
        </label>
      </section>

      {filtrados.length === 0 ? (
        <p className="empty">No hay sorteos con estos filtros. Cambia el periodo.</p>
      ) : (
        <>
          <section className="ana-rankings">
            {rankings.map(([titulo, clave, texto]) => (
              <article key={clave}>
                <h2>{titulo}</h2>
                <ul>
                  {[...datos].sort(ORDENES[clave]).slice(0, 5).map((d) => (
                    <li key={d.numero}>
                      <button type="button" className="ana-bola" onClick={() => setElegido(d.numero)}>
                        {d.numero}
                      </button>
                      <small>{texto(d)}</small>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </section>

          <p className="ana-detalle" aria-live="polite">
            {detalle
              ? `${config.nombre} ${detalle.numero}: ${detalle.veces} veces (${detalle.porcentaje.toFixed(1)} %). Última aparición: ${formatearFecha(detalle.ultima)}. Sorteos desde entonces: ${detalle.atraso}.`
              : "Toca una bola para ver su detalle."}
          </p>

          <section className="ana-grid">
            {lista.map((d) => (
              <button
                key={d.numero}
                type="button"
                className="ana-celda"
                aria-pressed={elegido === d.numero}
                aria-label={`${config.nombre} ${d.numero}, ${d.veces} veces`}
                onClick={() => setElegido(d.numero)}
              >
                <span className="ana-columna">
                  <span style={{ height: `${(d.veces / maximo) * 100}%` }} />
                </span>
                <span className="ana-bola">{d.numero}</span>
                <strong>{d.veces}</strong>
                <small>{d.porcentaje.toFixed(1)} %</small>
              </button>
            ))}
          </section>

          <p className="ana-nota">
            Lo esperado por azar es un {esperado.toFixed(1)} % de los sorteos para cada{" "}
            {config.nombre.toLowerCase()}. Las diferencias y los atrasos no predicen
            futuros sorteos.
          </p>
        </>
      )}
    </main>
  );
}

export default AnalisisEuroMillones;