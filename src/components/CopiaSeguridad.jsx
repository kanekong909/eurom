import { useState } from "react";
import { supabase } from "../supabase";

const TABLAS = [
  "combinaciones",
  "primitiva_combinaciones",
  "bonoloto_combinaciones",
  "sorteos",
  "primitiva_sorteos",
  "bonoloto_sorteos",
  "boletos",
];

// Supabase devuelve como mucho 1000 filas por consulta
async function leerTabla(tabla) {
  const filas = [];
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await supabase.from(tabla).select("*").order("id").range(desde, desde + 999);
    if (error) throw new Error(`${tabla}: ${error.message}`);
    filas.push(...data);
    if (data.length < 1000) return filas;
  }
}

// Descarga en un archivo todo lo que has guardado
function CopiaSeguridad() {
  const [aviso, setAviso] = useState("");
  const [creando, setCreando] = useState(false);

  async function descargar() {
    setCreando(true);
    setAviso("");
    try {
      // Si una tabla falla no se descarga nada: una copia a medias engaña
      const listas = await Promise.all(TABLAS.map(leerTabla));
      const fecha = new Date().toLocaleDateString("sv-SE"); // aaaa-mm-dd local
      const copia = { fecha, datos: Object.fromEntries(TABLAS.map((t, i) => [t, listas[i]])) };
      const url = URL.createObjectURL(new Blob([JSON.stringify(copia, null, 2)], { type: "application/json" }));
      const enlace = document.createElement("a");
      enlace.href = url;
      enlace.download = `mis-loterias-${fecha}.json`;
      enlace.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setAviso(`Copia creada con ${listas.reduce((n, l) => n + l.length, 0)} registros.`);
    } catch (e) {
      setAviso(`No se pudo crear la copia. ${e.message}`);
    }
    setCreando(false);
  }

  return (
    <section className="panel">
      <h2>Copia de seguridad</h2>
      <p>Descarga un archivo con tus combinaciones, resultados y jugadas. Guárdalo en un lugar seguro.</p>
      <button type="button" onClick={descargar} disabled={creando}>
        {creando ? "Preparando..." : "Descargar copia"}
      </button>
      <p aria-live="polite">{aviso}</p>
    </section>
  );
}

export default CopiaSeguridad;
