// Casillas para elegir números o estrellas
function SelectorBolas({
  titulo,
  total,
  maximo,
  seleccionados,
  onChange,
  tipo = "numero",
}) {
  const valores = Array.from({ length: maximo }, (_, i) => i + 1);
  const esEstrella = tipo === "estrella";

  function alternar(valor) {
    if (seleccionados.includes(valor)) {
      onChange(seleccionados.filter((n) => n !== valor));
      return;
    }
    if (seleccionados.length >= total) return;
    onChange([...seleccionados, valor].sort((a, b) => a - b));
  }

  return (
    <div className="ball-selector">
      <div className="ball-selector__header">
        <label className="ball-selector__title">{titulo}</label>
        <span
          className={`ball-selector__count ${seleccionados.length === total ? "is-complete" : ""}`}
          aria-live="polite"
        >
          {seleccionados.length} / {total} seleccionados
        </span>
      </div>

      <div className="ball-selector__grid" role="group" aria-label={titulo}>
        {valores.map((valor) => {
          const activo = seleccionados.includes(valor);
          const bloqueado = !activo && seleccionados.length >= total;
          return (
            <button
              key={valor}
              type="button"
              className={`ball-pick ${activo ? "is-active" : ""} ${esEstrella ? "is-star" : ""}`}
              aria-pressed={activo}
              aria-label={`${esEstrella ? "Estrella" : "Número"} ${valor}${activo ? ", seleccionado" : ""}`}
              onClick={() => alternar(valor)}
              disabled={bloqueado}
            >
              {valor}
            </button>
          );
        })}
      </div>

      <div className="ball-selector__footer">
        <span className="ball-selector__picked">
          {seleccionados.length
            ? `Elegidos: ${seleccionados.join(", ")}`
            : "Toca las bolas para elegir"}
        </span>
        <button
          type="button"
          className="secondary-button ball-selector__clear"
          onClick={() => onChange([])}
          disabled={seleccionados.length === 0}
        >
          Limpiar
        </button>
      </div>
    </div>
  );
}

export default SelectorBolas;
