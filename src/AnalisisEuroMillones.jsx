import { useMemo } from "react";

function formatearFecha(fecha) {
  if (!fecha) return "No disponible";

  const partes = fecha.split("-");
  return partes.length === 3
    ? `${partes[2]}/${partes[1]}/${partes[0]}`
    : new Date(fecha).toLocaleDateString("es-ES");
}

function calcularFrecuencias(sorteos, campo, maximo) {
  const frecuencias = Array.from({ length: maximo }, (_, i) => ({
    numero: i + 1,
    frecuencia: 0,
  }));

  sorteos.forEach((sorteo) => {
    const valores = sorteo[campo];

    if (!Array.isArray(valores)) return;

    [...new Set(valores.map(Number))].forEach((valor) => {
      if (Number.isInteger(valor) && valor >= 1 && valor <= maximo) {
        frecuencias[valor - 1].frecuencia++;
      }
    });
  });

  return frecuencias;
}

function obtenerExtremos(frecuencias) {
  if (!frecuencias.length) {
    return { mayores: [], menores: [] };
  }

  const mayor = Math.max(...frecuencias.map((item) => item.frecuencia));
  const menor = Math.min(...frecuencias.map((item) => item.frecuencia));

  return {
    mayores: frecuencias.filter((item) => item.frecuencia === mayor),
    menores: frecuencias.filter((item) => item.frecuencia === menor),
  };
}

function FrequencyChart({ titulo, frecuencias, totalSorteos, tipo }) {
  const maximo = Math.max(1, ...frecuencias.map((item) => item.frecuencia));

  return (
    <section className={`analysis-panel compact-chart ${tipo}`}>
      <div className="analysis-panel__heading">
        <h3>{titulo}</h3>
        <span>{frecuencias.length} elementos</span>
      </div>

      <div className="compact-frequency-grid">
        {frecuencias.map((item) => {
          const porcentaje =
            totalSorteos > 0 ? (item.frecuencia / totalSorteos) * 100 : 0;

          return (
            <div className="compact-frequency-item" key={item.numero}>
              <div className="compact-frequency-top">
                <strong className="frequency-number">{item.numero}</strong>

                <span className="frequency-count">{item.frecuencia} veces</span>
              </div>

              <div className="compact-frequency-track">
                <div
                  className="compact-frequency-bar"
                  style={{
                    width: `${(item.frecuencia / maximo) * 100}%`,
                  }}
                />
              </div>

              <div className="compact-frequency-footer">
                <span>Del total de sorteos</span>
                <strong>{porcentaje.toFixed(1)}%</strong>
              </div>

              <div className="compact-frequency-track">
                <div
                  className="compact-frequency-bar"
                  style={{
                    width: `${(item.frecuencia / maximo) * 100}%`,
                  }}
                />
              </div>

              <small>{porcentaje.toFixed(1)}%</small>
            </div>
          );
        })}
      </div>

      <p className="analysis-note">
        Número de sorteos en los que apareció cada elemento.
      </p>
    </section>
  );
}

function FrequencyHighlights({ titulo, extremos }) {
  const mostrar = (lista) => lista.map((item) => item.numero).join(", ");

  return (
    <section className="analysis-panel compact-highlights">
      <h3>{titulo}</h3>

      <div className="compact-highlight-row">
        <div>
          <span>Más frecuentes</span>
          <strong>
            {extremos.mayores.length ? mostrar(extremos.mayores) : "—"}
          </strong>
          <small>{extremos.mayores[0]?.frecuencia ?? 0} apariciones</small>
        </div>

        <div>
          <span>Menos frecuentes</span>
          <strong>
            {extremos.menores.length ? mostrar(extremos.menores) : "—"}
          </strong>
          <small>{extremos.menores[0]?.frecuencia ?? 0} apariciones</small>
        </div>
      </div>
    </section>
  );
}

function AnalisisEuroMillones({ sorteos = [], onBack }) {
  const analisis = useMemo(() => {
    const sorteosOrdenados = [...sorteos].sort(
      (a, b) =>
        new Date(a.fecha_sorteo).getTime() - new Date(b.fecha_sorteo).getTime(),
    );

    const numeros = calcularFrecuencias(
      sorteosOrdenados,
      "numeros_ganadores",
      50,
    );

    const estrellas = calcularFrecuencias(
      sorteosOrdenados,
      "estrellas_ganadoras",
      12,
    );

    return {
      numeros,
      estrellas,
      extremosNumeros: obtenerExtremos(numeros),
      extremosEstrellas: obtenerExtremos(estrellas),
      ultimoSorteo: sorteosOrdenados[sorteosOrdenados.length - 1],
    };
  }, [sorteos]);

  return (
    <main className="dashboard analysis-dashboard">
      <header className="topbar analysis-topbar">
        <div>
          <h1>📊 Análisis de EuroMillones</h1>
          <p>Estadísticas históricas de números y estrellas</p>
        </div>

        <button type="button" className="secondary-button" onClick={onBack}>
          ← Volver
        </button>
      </header>

      {sorteos.length === 0 ? (
        <section className="panel">
          <p className="empty">Todavía no hay sorteos registrados.</p>
        </section>
      ) : (
        <>
          <section className="analysis-summary">
            <article>
              <span>Sorteos analizados</span>
              <strong>{sorteos.length}</strong>
            </article>

            <article>
              <span>Número más frecuente</span>
              <strong>
                {analisis.extremosNumeros.mayores
                  .map((item) => item.numero)
                  .join(", ")}
              </strong>
            </article>

            <article>
              <span>Estrella más frecuente</span>
              <strong>
                {analisis.extremosEstrellas.mayores
                  .map((item) => item.numero)
                  .join(", ")}
              </strong>
            </article>

            <article>
              <span>Último sorteo</span>
              <strong className="analysis-date">
                {formatearFecha(analisis.ultimoSorteo?.fecha_sorteo)}
              </strong>
            </article>
          </section>

          <div className="analysis-highlights-grid">
            <FrequencyHighlights
              titulo="Resumen de números"
              extremos={analisis.extremosNumeros}
            />

            <FrequencyHighlights
              titulo="Resumen de estrellas"
              extremos={analisis.extremosEstrellas}
            />
          </div>

          <div className="analysis-charts-grid">
            <FrequencyChart
              titulo="Frecuencia de números (1–50)"
              frecuencias={analisis.numeros}
              totalSorteos={sorteos.length}
              tipo="numero"
            />

            <FrequencyChart
              titulo="Frecuencia de estrellas (1–12)"
              frecuencias={analisis.estrellas}
              totalSorteos={sorteos.length}
              tipo="estrella"
            />
          </div>

          <p className="analysis-disclaimer">
            Las frecuencias describen resultados pasados y no predicen ni
            garantizan futuros sorteos.
          </p>
        </>
      )}
    </main>
  );
}

export default AnalisisEuroMillones;
