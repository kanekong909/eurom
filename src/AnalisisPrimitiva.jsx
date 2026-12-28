import { useState } from "react";
import { supabase } from "./supabase";
import "./AnalisisEuroMillones.css";

const ESTRATEGIAS = {
  mixta: ["Mixta", (d) => d.veces + d.atraso + 1],
  frecuencia: ["Números frecuentes", (d) => d.veces ** 2 + 1],
  atrasados: ["Números atrasados", (d) => d.atraso ** 2 + 1],
  equilibrada: ["Equilibrada", () => 1],
};

function sortear(datos, peso) {
  const bolsa = [...datos];
  const elegidos = [];
  while (elegidos.length < 6) {
    let punto = Math.random() * bolsa.reduce((t, d) => t + peso(d), 0);
    let i = 0;
    while (i < bolsa.length - 1 && (punto -= peso(bolsa[i])) > 0) i++;
    elegidos.push(bolsa.splice(i, 1)[0].numero);
  }
  return elegidos.sort((a, b) => a - b);
}

// 3 pares y 3 impares, 3 bajos (1-24) y 3 altos (25-49)
const esEquilibrada = (c) =>
  c.filter((n) => n % 2 === 0).length === 3 && c.filter((n) => n <= 24).length === 3;

function AnalisisPrimitiva({ sorteos, combinaciones, onBack, onGuardado }) {
  const [ultimos, setUltimos] = useState(0);
  const [estrategia, setEstrategia] = useState("mixta");
  const [cantidad, setCantidad] = useState(3);
  const [propuestas, setPropuestas] = useState([]);
  const [aviso, setAviso] = useState("");
  const [guardando, setGuardando] = useState(false);

  const lista = ultimos ? sorteos.slice(0, ultimos) : sorteos;
  const datos = Array.from({ length: 49 }, (_, i) => {
    const sale = (s) => s.numeros_ganadores.map(Number).includes(i + 1);
    const atraso = lista.findIndex(sale);
    return {
      numero: i + 1,
      veces: lista.filter(sale).length,
      atraso: atraso === -1 ? lista.length : atraso,
    };
  });
  const maximo = Math.max(1, ...datos.map((d) => d.veces));

  function generar() {
    const usadas = new Set(combinaciones.map((c) => c.numeros.map(Number).sort((a, b) => a - b).join()));
    const nuevas = [];
    for (let i = 0; i < 5000 && nuevas.length < cantidad; i++) {
      const c = sortear(datos, ESTRATEGIAS[estrategia][1]);
      if (estrategia === "equilibrada" && !esEquilibrada(c)) continue;
      if (usadas.has(c.join())) continue;
      usadas.add(c.join());
      nuevas.push({ numeros: c, categoria: estrategia });
    }
    setPropuestas(nuevas);
    setAviso("");
  }

  async function guardar() {
    setGuardando(true);
    const { data } = await supabase.auth.getUser();
    const { error } = await supabase
      .from("primitiva_combinaciones")
      .insert(propuestas.map((p) => ({ ...p, user_id: data.user?.id })));
    setGuardando(false);
    if (error) return setAviso(error.message);
    setPropuestas([]);
    setAviso("Combinaciones guardadas.");
    await onGuardado();
  }

  const rankings = [
    ["Más frecuentes", "veces", "veces"],
    ["Más atrasados", "atraso", "sorteos sin salir"],
  ];

  return (
    <main className="dashboard ana">
      <header className="topbar">
        <div>
          <h1>📊 Análisis de La Primitiva</h1>
          <p>{lista.length} de {sorteos.length} sorteos</p>
        </div>
        <button type="button" className="secondary-button" onClick={onBack}>← Volver</button>
      </header>

      <section className="ana-filtros">
        <label>
          Periodo
          <select value={ultimos} onChange={(e) => { setUltimos(Number(e.target.value)); setPropuestas([]); }}>
            <option value={0}>Todos los sorteos</option>
            {[10, 25, 50, 100].map((n) => <option key={n} value={n}>Últimos {n}</option>)}
          </select>
        </label>
      </section>

      {lista.length === 0 ? (
        <p className="empty">Registra algún sorteo para ver el análisis.</p>
      ) : (
        <>
          <section className="panel">
            <h2>Sacar combinaciones</h2>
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
            {propuestas.map((p) => (
              <div className="balls" key={p.numeros.join()}>
                {p.numeros.map((n) => <span className="ball" key={n}>{n}</span>)}
              </div>
            ))}
            {propuestas.length > 0 && (
              <button type="button" onClick={guardar} disabled={guardando}>
                {guardando ? "Guardando..." : "Guardar en mis combinaciones"}
              </button>
            )}
            <p aria-live="polite">{aviso}</p>
            <p className="ana-nota">
              Todas las combinaciones tienen la misma probabilidad de salir. La estrategia
              solo cambia cómo se eligen los números.
            </p>
          </section>

          <section className="ana-rankings">
            {rankings.map(([titulo, clave, unidad]) => (
              <article key={clave}>
                <h2>{titulo}</h2>
                <ul>
                  {[...datos].sort((a, b) => b[clave] - a[clave]).slice(0, 5).map((d) => (
                    <li key={d.numero}>
                      <span className="ana-bola">{d.numero}</span>
                      <small>{d[clave]}</small>
                    </li>
                  ))}
                </ul>
                <small>{unidad}</small>
              </article>
            ))}
          </section>

          <section className="ana-grid">
            {datos.map((d) => (
              <div className="ana-celda" key={d.numero} style={{ display: "grid", justifyItems: "center", gap: ".3rem" }}>
                <span className="ana-columna">
                  <span style={{ height: `${(d.veces / maximo) * 100}%` }} />
                </span>
                <span className="ana-bola">{d.numero}</span>
                <small>{d.veces} veces</small>
              </div>
            ))}
          </section>
        </>
      )}
    </main>
  );
}

export default AnalisisPrimitiva;