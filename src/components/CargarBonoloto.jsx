import { useState } from "react";
import { supabase } from "../supabase";
import { leerBonoloto } from "../leerResultados";

// Alta de resultados: uno o muchos a la vez, pegados como texto
function CargarBonoloto({ onGuardado }) {
  const [texto, setTexto] = useState("");
  const [aviso, setAviso] = useState("");
  const [guardando, setGuardando] = useState(false);
  const { sorteos, errores } = leerBonoloto(texto);

  async function guardar() {
    setGuardando(true);
    setAviso("");
    const { data } = await supabase.auth.getUser();
    // Una fecha que ya existe se sustituye, así se corrige un error
    const { error } = await supabase
      .from("bonoloto_sorteos")
      .upsert(sorteos.map((s) => ({ ...s, user_id: data.user?.id })), { onConflict: "user_id,fecha_sorteo" });
    setGuardando(false);
    if (error) return setAviso(error.message);
    setTexto("");
    setAviso(`${sorteos.length} ${sorteos.length === 1 ? "sorteo guardado" : "sorteos guardados"}.`);
    onGuardado();
  }

  return (
    <section className="panel">
      <h2>Añadir resultados</h2>
      <p>Una línea por sorteo: fecha, los 6 números, el complementario y el reintegro.</p>
      <textarea
        rows={8}
        aria-label="Resultados de Bonoloto"
        placeholder="29/12/2026  3 11 19 27 35 44  8  5"
        value={texto}
        onChange={(e) => { setTexto(e.target.value); setAviso(""); }}
      />
      {errores.slice(0, 5).map((e) => <p className="error" key={e}>{e}</p>)}
      {errores.length > 5 && <p className="error">Y {errores.length - 5} líneas más con errores.</p>}
      <button type="button" onClick={guardar} disabled={guardando || !sorteos.length || errores.length > 0}>
        {guardando ? "Guardando..." : `Guardar ${sorteos.length || ""} ${sorteos.length === 1 ? "sorteo" : "sorteos"}`}
      </button>
      <p aria-live="polite">{aviso}</p>
      <p className="ana-nota">Si la fecha ya estaba guardada, se sustituye por la nueva.</p>
    </section>
  );
}

export default CargarBonoloto;
