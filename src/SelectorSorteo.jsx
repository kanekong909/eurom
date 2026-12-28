import "./SelectorSorteo.css";

const fecha = (s) => new Date(`${s.fecha_sorteo}T12:00:00`);
const texto = (s, opciones) => fecha(s).toLocaleDateString("es-ES", opciones);

// "sorteos" llega ordenado del más reciente al más antiguo
function SelectorSorteo({ sorteos, seleccionado, onChange }) {
  const indice = sorteos.findIndex((s) => s.id === seleccionado);
  const actual = sorteos[indice] ?? sorteos[0];
  if (!actual) return null;

  const anio = actual.fecha_sorteo.slice(0, 4);
  const mes = actual.fecha_sorteo.slice(0, 7);
  const anios = [...new Set(sorteos.map((s) => s.fecha_sorteo.slice(0, 4)))];
  const meses = [
    ...new Set(sorteos.map((s) => s.fecha_sorteo.slice(0, 7))),
  ].filter((m) => m.startsWith(anio));
  const primeroDe = (prefijo) =>
    sorteos.find((s) => s.fecha_sorteo.startsWith(prefijo));

  return (
    <div className="selector-sorteo">
      <div className="selector-sorteo__barra">
        <button
          type="button"
          className="secondary-button"
          aria-label="Sorteo anterior"
          disabled={indice >= sorteos.length - 1}
          onClick={() => onChange(sorteos[indice + 1].id)}
        >
          ‹
        </button>
        <strong>
          {texto(actual, { weekday: "long", day: "numeric", month: "long" })}
        </strong>
        <button
          type="button"
          className="secondary-button"
          aria-label="Sorteo siguiente"
          disabled={indice <= 0}
          onClick={() => onChange(sorteos[indice - 1].id)}
        >
          ›
        </button>
      </div>

      <div className="selector-sorteo__filtros">
        <select
          aria-label="Año"
          value={anio}
          onChange={(e) => onChange(primeroDe(e.target.value).id)}
        >
          {anios.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
        <select
          aria-label="Mes"
          value={mes}
          onChange={(e) => onChange(primeroDe(e.target.value).id)}
        >
          {meses.map((m) => (
            <option key={m} value={m}>
              {texto(primeroDe(m), { month: "long" })}
            </option>
          ))}
        </select>
      </div>

      {indice > 0 && (
        <button
          type="button"
          className="secondary-button"
          onClick={() => onChange(sorteos[0].id)}
        >
          Ver el último sorteo
        </button>
      )}

      <div className="selector-sorteo__dias">
        {sorteos
          .filter((s) => s.fecha_sorteo.startsWith(mes))
          .reverse()
          .map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={s.id === actual.id}
              onClick={() => onChange(s.id)}
            >
              <small>{texto(s, { weekday: "short" })}</small>
              {fecha(s).getDate()}
            </button>
          ))}
      </div>
    </div>
  );
}

export default SelectorSorteo;
