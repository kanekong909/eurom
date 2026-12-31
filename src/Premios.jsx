import { useState } from "react";
import { supabase } from "./supabase";
import { importesDe, liquidar } from "./calculoPremios";

const conMiles = (v) =>
  v === undefined || v === ""
    ? ""
    : Number(v).toLocaleString("es-ES", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
        useGrouping: "always",
      });

const euros = (n) =>
  n.toLocaleString("es-ES", { style: "currency", currency: "EUR", useGrouping: "always" });
const juegoDe = (tabla) =>
  ({ primitiva_sorteos: "primi", bonoloto_sorteos: "bono" })[tabla] ?? "euro";

export function Premio({ tabla, sorteo, claves }) {
  if (!claves.length) return null;

  const { faltan, bruto, impuesto, neto } = liquidar(juegoDe(tabla), claves, sorteo);
  if (faltan.length)
    return <strong>Falta el importe de: {faltan.join(", ")}</strong>;

  return (
    <strong>
      Premio: {euros(bruto)}
      {impuesto > 0
        ? ` · Hacienda: −${euros(impuesto)} · Cobras: ${euros(neto)}`
        : " (sin retención)"}
    </strong>
  );
}

export function ImportesPremios({ tabla, sorteo, categorias, onGuardado }) {
  const [valores, setValores] = useState(() => importesDe(juegoDe(tabla), sorteo));
  const [estado, setEstado] = useState("");

  async function guardar() {
    setEstado("Guardando...");
    const premios = Object.fromEntries(
      Object.entries(valores)
        .filter(([, v]) => v !== "")
        .map(([k, v]) => [k, Number(v)]),
    );
    const { error } = await supabase
      .from(tabla)
      .update({ premios })
      .eq("id", sorteo.id);
    if (error) {
      setEstado(error.message);
      return;
    }
    await onGuardado();
    setEstado("Importes guardados.");
  }

  return (
    <details>
      <summary>Importes de los premios de este sorteo</summary>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
          gap: ".6rem",
          margin: ".8rem 0",
        }}
      >
        {categorias.map((c) => (
          <label key={c}>
            {c} (€)
            <input
              type="text"
              inputMode="numeric"
              placeholder="0,00"
              value={conMiles(valores[c])}
              onChange={(e) => {
                const centimos = Number(e.target.value.replace(/\D/g, ""));
                setValores({ ...valores, [c]: centimos ? centimos / 100 : "" });
              }}
            />
          </label>
        ))}
      </div>
      <button type="button" onClick={guardar}>
        Guardar importes
      </button>
      <p aria-live="polite">{estado}</p>
    </details>
  );
}
