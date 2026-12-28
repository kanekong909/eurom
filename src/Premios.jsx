import { useState } from "react";
import { supabase } from "./supabase";

const EXENTO = 40000; // por apuesta premiada
const TIPO = 0.2; // sobre lo que supere el mínimo exento

export const CATEGORIAS_PRIMITIVA = [
  "Categoría especial",
  "1ª categoría",
  "2ª categoría",
  "3ª categoría",
  "4ª categoría",
  "5ª categoría",
  "Reintegro",
];
export const CATEGORIAS_EURO = Array.from(
  { length: 13 },
  (_, i) => `${i + 1}ª categoría`,
);

// Importes que no cambian de un sorteo a otro
const FIJOS_PRIMITIVA = { "5ª categoría": 8, Reintegro: 1 };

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
const fijos = (tabla) => (tabla === "primitiva_sorteos" ? FIJOS_PRIMITIVA : {});

export function Premio({ tabla, sorteo, claves }) {
  if (!claves.length) return null;

  const importes = { ...fijos(tabla), ...sorteo.premios };
  const faltan = claves.filter((c) => importes[c] === undefined);
  if (faltan.length)
    return <strong>Falta el importe de: {faltan.join(", ")}</strong>;

  const bruto = claves.reduce((total, c) => total + Number(importes[c]), 0);
  const impuesto = Math.max(0, bruto - EXENTO) * TIPO;

  return (
    <strong>
      Premio: {euros(bruto)}
      {impuesto > 0
        ? ` · Hacienda: −${euros(impuesto)} · Cobras: ${euros(bruto - impuesto)}`
        : " (sin retención)"}
    </strong>
  );
}

export function ImportesPremios({ tabla, sorteo, categorias, onGuardado }) {
  const [valores, setValores] = useState({
    ...fijos(tabla),
    ...sorteo.premios,
  });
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
