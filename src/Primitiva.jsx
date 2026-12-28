import { useEffect, useMemo, useState } from "react";
import { supabase } from "./supabase";
import { Pencil, Trash2 } from "lucide-react";
import { Premio, ImportesPremios, CATEGORIAS_PRIMITIVA } from "./Premios";
import Modal from "./Modal";
import AnalisisPrimitiva from "./AnalisisPrimitiva";
import SelectorSorteo from "./SelectorSorteo";

/* =========================================
   FUNCIONES AUXILIARES
========================================= */

function normalizarLista(lista) {
  if (!Array.isArray(lista)) return [];
  return lista.map(Number);
}

function validarNumeros(numeros) {
  if (
    numeros.length !== 6 ||
    numeros.some((n) => !Number.isInteger(n) || n < 1 || n > 49) ||
    new Set(numeros).size !== 6
  ) {
    return "Selecciona exactamente 6 números diferentes del 1 al 49.";
  }
  return "";
}

function validarResultado(numeros, complementario, reintegro) {
  const error = validarNumeros(numeros);
  if (error) return error;

  if (
    !Number.isInteger(Number(complementario)) ||
    Number(complementario) < 1 ||
    Number(complementario) > 49 ||
    numeros.includes(Number(complementario))
  ) {
    return "El complementario debe ser diferente de los 6 números ganadores.";
  }

  if (
    !Number.isInteger(Number(reintegro)) ||
    Number(reintegro) < 0 ||
    Number(reintegro) > 9
  ) {
    return "El reintegro debe estar entre 0 y 9.";
  }

  return "";
}

function formatearFecha(fecha) {
  if (!fecha) return "";
  return new Date(`${fecha}T12:00:00`).toLocaleDateString("es-ES");
}

function calcularAciertos(combinacion, sorteo) {
  const numeros = normalizarLista(combinacion.numeros);
  const ganadores = normalizarLista(sorteo.numeros_ganadores);

  const acertados = numeros.filter((n) => ganadores.includes(n));
  const tieneComplementario = numeros.includes(Number(sorteo.complementario));

  const tieneReintegro =
    combinacion.reintegro !== null &&
    combinacion.reintegro !== undefined &&
    Number(combinacion.reintegro) === Number(sorteo.reintegro);

  const premios = [];

  if (acertados.length === 6) {
    premios.push(tieneReintegro ? "Categoría especial" : "1ª categoría");
  } else if (acertados.length === 5) {
    premios.push(tieneComplementario ? "2ª categoría" : "3ª categoría");
  } else if (acertados.length === 4) {
    premios.push("4ª categoría");
  } else if (acertados.length === 3) {
    premios.push("5ª categoría");
  }

  if (tieneReintegro && acertados.length !== 6) premios.push("Reintegro");

  const categoria = premios.join(" + ") || "Sin premio";

  return {
    acertados,
    total: acertados.length,
    tieneComplementario,
    tieneReintegro,
    categoria,
  };
}

function SelectorPrimitiva({
  titulo,
  seleccionados,
  onChange,
  total = 6,
  maximo = 49,
}) {
  const valores = Array.from({ length: maximo }, (_, i) => i + 1);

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
          className={`ball-selector__count ${
            seleccionados.length === total ? "is-complete" : ""
          }`}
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
              className={`ball-pick ${activo ? "is-active" : ""}`}
              aria-pressed={activo}
              disabled={bloqueado}
              onClick={() => alternar(valor)}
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

/* =========================================
   COMPONENTE PRINCIPAL
========================================= */

function Primitiva({ onBack }) {
  const [user, setUser] = useState(null);
  const [cargando, setCargando] = useState(true);

  const [combinaciones, setCombinaciones] = useState([]);
  const [sorteos, setSorteos] = useState([]);

  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  // Formulario de combinaciones
  const [numeros, setNumeros] = useState([]);
  const [reintegro, setReintegro] = useState("");
  const [categoria, setCategoria] = useState("mixta");
  const [guardando, setGuardando] = useState(false);

  // Edición de combinaciones
  const [editando, setEditando] = useState(null);
  const [numerosEdicion, setNumerosEdicion] = useState([]);
  const [reintegroEdicion, setReintegroEdicion] = useState("");
  const [categoriaEdicion, setCategoriaEdicion] = useState("mixta");
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);

  // Eliminación
  const [eliminarCombinacion, setEliminarCombinacion] = useState(null);
  const [eliminarTodasAbierto, setEliminarTodasAbierto] = useState(false);
  const [eliminando, setEliminando] = useState(false);

  // Formulario de sorteos
  const [fechaSorteo, setFechaSorteo] = useState("");
  const [numerosGanadores, setNumerosGanadores] = useState([]);
  const [complementario, setComplementario] = useState("");
  const [reintegroSorteo, setReintegroSorteo] = useState("");
  const [guardandoSorteo, setGuardandoSorteo] = useState(false);

  // Edición de sorteos
  const [sorteoEditando, setSorteoEditando] = useState(null);

  // Historial
  const [sorteoSeleccionado, setSorteoSeleccionado] = useState("");
  const [sorteoEliminar, setSorteoEliminar] = useState(null);
  const [eliminandoSorteo, setEliminandoSorteo] = useState(false);

  // Ciclos y rotación
  const [cicloActual, setCicloActual] = useState(null);
  const [cicloCombinaciones, setCicloCombinaciones] = useState([]);
  const [cargandoCiclo, setCargandoCiclo] = useState(false);
  const [procesandoCiclo, setProcesandoCiclo] = useState(false);

  const [modal, setModal] = useState("");

  /* =========================================
     CARGA INICIAL
  ========================================= */

  useEffect(() => {
    async function iniciar() {
      const { data, error: errorUsuario } = await supabase.auth.getUser();

      if (errorUsuario || !data?.user) {
        setError("No se pudo identificar al usuario.");
        setCargando(false);
        return;
      }

      setUser(data.user);

      await Promise.all([
        cargarCombinaciones(),
        cargarSorteos(),
        cargarCiclo(),
      ]);

      setCargando(false);
    }

    iniciar();
  }, []);

  useEffect(() => {
    if (!error && !mensaje) return;

    const temporizador = window.setTimeout(() => {
      setError("");
      setMensaje("");
    }, 5000);

    return () => window.clearTimeout(temporizador);
  }, [error, mensaje]);

  async function cargarCombinaciones() {
    const { data, error } = await supabase
      .from("primitiva_combinaciones")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setError(error.message);
      return;
    }

    setCombinaciones(data || []);
  }

  async function cargarSorteos() {
    console.log("Cargando sorteos de La Primitiva...");

    const { data, error } = await supabase
      .from("primitiva_sorteos")
      .select("*")
      .order("fecha_sorteo", { ascending: false });

    if (error) {
      console.error("ERROR AL CARGAR SORTEOS:", error);
      console.error("Código:", error.code);
      console.error("Mensaje:", error.message);
      console.error("Detalles:", error.details);
      console.error("Hint:", error.hint);

      setError(`${error.message} | Código: ${error.code || "Sin código"}`);
      return;
    }

    console.log("Sorteos cargados:", data);

    setSorteos(data || []);

    setSorteoSeleccionado((actual) => {
      if (data?.some((s) => s.id === actual)) return actual;
      return data?.[0]?.id || "";
    });
  }

  async function cargarCiclo() {
    setCargandoCiclo(true);

    try {
      const { data: ciclo, error: errorCiclo } = await supabase
        .from("primitiva_ciclos")
        .select("*")
        .order("numero_ciclo", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (errorCiclo) throw errorCiclo;

      if (!ciclo) {
        setCicloActual(null);
        setCicloCombinaciones([]);
        return;
      }

      const { data: relaciones, error: errorRelaciones } = await supabase
        .from("primitiva_ciclo_combinaciones")
        .select("*")
        .eq("ciclo_id", ciclo.id)
        .order("posicion", { ascending: true });

      if (errorRelaciones) throw errorRelaciones;

      setCicloActual(ciclo);
      setCicloCombinaciones(relaciones || []);
    } catch (err) {
      console.error("Error cargando ciclo:", err);
      setError(err.message || "No se pudo cargar el ciclo.");
    } finally {
      setCargandoCiclo(false);
    }
  }

  async function crearCiclo() {
    if (procesandoCiclo) return;

    setProcesandoCiclo(true);
    setError("");
    setMensaje("");

    try {
      const { data, error } = await supabase.rpc("crear_ciclo_primitiva");

      if (error) throw error;

      await cargarCiclo();

      setMensaje("Nuevo ciclo creado correctamente.");
    } catch (err) {
      setError(err.message || "No se pudo crear el ciclo.");
    } finally {
      setProcesandoCiclo(false);
    }
  }

  async function marcarComoJugada(id) {
    if (procesandoCiclo) return;

    setProcesandoCiclo(true);
    setError("");
    setMensaje("");

    try {
      const { error } = await supabase.rpc(
        "marcar_combinacion_primitiva_jugada",
        {
          p_ciclo_combinacion_id: id,
        },
      );

      if (error) throw error;

      await cargarCiclo();

      setMensaje("Combinación marcada como jugada.");
    } catch (err) {
      setError(err.message || "No se pudo actualizar la combinación.");
    } finally {
      setProcesandoCiclo(false);
    }
  }

  /* =========================================
     COMBINACIONES
  ========================================= */

  async function guardarCombinacion(e) {
    e.preventDefault();
    setError("");
    setMensaje("");

    const validacion = validarNumeros(numeros);

    if (validacion) {
      setError(validacion);
      return;
    }

    if (
      reintegro !== "" &&
      (!Number.isInteger(Number(reintegro)) ||
        Number(reintegro) < 0 ||
        Number(reintegro) > 9)
    ) {
      setError("El reintegro debe estar entre 0 y 9.");
      return;
    }

    setGuardando(true);

    try {
      const { error } = await supabase.from("primitiva_combinaciones").insert({
        user_id: user.id,
        numeros,
        reintegro: reintegro === "" ? null : Number(reintegro),
        categoria,
      });

      if (error) throw error;

      setNumeros([]);
      setReintegro("");
      setCategoria("mixta");

      await cargarCombinaciones();
      setMensaje("Combinación guardada correctamente.");
    } catch (err) {
      setError(err.message || "No se pudo guardar la combinación.");
    } finally {
      setGuardando(false);
    }
  }

  function iniciarEdicion(item) {
    setEditando(item.id);
    setNumerosEdicion(normalizarLista(item.numeros));
    setReintegroEdicion(item.reintegro ?? "");
    setCategoriaEdicion(item.categoria || "mixta");
    setError("");
    setMensaje("");
  }

  function cancelarEdicion() {
    setEditando(null);
    setNumerosEdicion([]);
    setReintegroEdicion("");
    setCategoriaEdicion("mixta");
  }

  async function guardarEdicion(e) {
    e.preventDefault();

    if (!editando || guardandoEdicion) return;

    const validacion = validarNumeros(numerosEdicion);

    if (validacion) {
      setError(validacion);
      return;
    }

    if (
      reintegroEdicion !== "" &&
      (!Number.isInteger(Number(reintegroEdicion)) ||
        Number(reintegroEdicion) < 0 ||
        Number(reintegroEdicion) > 9)
    ) {
      setError("El reintegro debe estar entre 0 y 9.");
      return;
    }

    setGuardandoEdicion(true);
    setError("");
    setMensaje("");

    try {
      const { error } = await supabase
        .from("primitiva_combinaciones")
        .update({
          numeros: numerosEdicion,
          reintegro: reintegroEdicion === "" ? null : Number(reintegroEdicion),
          categoria: categoriaEdicion,
          updated_at: new Date().toISOString(),
        })
        .eq("id", editando)
        .eq("user_id", user.id);

      if (error) throw error;

      cancelarEdicion();
      await cargarCombinaciones();
      setMensaje("Combinación actualizada correctamente.");
    } catch (err) {
      setError(err.message || "No se pudo actualizar la combinación.");
    } finally {
      setGuardandoEdicion(false);
    }
  }

  async function confirmarEliminarCombinacion() {
    if (!eliminarCombinacion || eliminando) return;

    setEliminando(true);
    setError("");
    setMensaje("");

    try {
      const { error } = await supabase.rpc(
        "eliminar_mi_combinacion_primitiva",
        {
          p_combinacion_id: eliminarCombinacion.id,
        },
      );

      if (error) throw error;

      setEliminarCombinacion(null);
      await Promise.all([cargarCombinaciones(), cargarCiclo()]);
      setMensaje("Combinación eliminada correctamente.");
    } catch (err) {
      setError(err.message || "No se pudo eliminar la combinación.");
    } finally {
      setEliminando(false);
    }
  }

  async function confirmarEliminarTodas() {
    if (eliminando) return;

    setEliminando(true);
    setError("");
    setMensaje("");

    try {
      const { error } = await supabase.rpc(
        "eliminar_mis_combinaciones_primitiva",
      );

      if (error) throw error;

      setEliminarTodasAbierto(false);
      setEditando(null);

      await Promise.all([cargarCombinaciones(), cargarCiclo()]);
      setMensaje("Se eliminaron todas las combinaciones y sus ciclos.");
    } catch (err) {
      setError(err.message || "No se pudieron eliminar las combinaciones.");
    } finally {
      setEliminando(false);
    }
  }

  /* =========================================
     SORTEOS OFICIALES
  ========================================= */

  function limpiarFormularioSorteo() {
    setFechaSorteo("");
    setNumerosGanadores([]);
    setComplementario("");
    setReintegroSorteo("");
    setSorteoEditando(null);
  }

  async function guardarSorteo(e) {
    e.preventDefault();
    setError("");
    setMensaje("");

    if (!fechaSorteo) {
      setError("Selecciona la fecha del sorteo.");
      return;
    }

    const validacion = validarResultado(
      numerosGanadores,
      complementario,
      reintegroSorteo,
    );

    if (validacion) {
      setError(validacion);
      return;
    }

    setGuardandoSorteo(true);

    try {
      const datos = {
        fecha_sorteo: fechaSorteo,
        numeros_ganadores: numerosGanadores,
        complementario: Number(complementario),
        reintegro: Number(reintegroSorteo),
      };

      let resultado;

      if (sorteoEditando) {
        resultado = await supabase
          .from("primitiva_sorteos")
          .update(datos)
          .eq("id", sorteoEditando)
          .eq("user_id", user.id);
      } else {
        resultado = await supabase.from("primitiva_sorteos").insert({
          ...datos,
          user_id: user.id,
        });
      }

      if (resultado.error) throw resultado.error;

      limpiarFormularioSorteo();
      await cargarSorteos();

      setMensaje(
        sorteoEditando
          ? "Sorteo actualizado correctamente."
          : "Resultado oficial guardado correctamente.",
      );
    } catch (err) {
      setError(
        err.code === "23505"
          ? "Ya existe un sorteo registrado para esa fecha."
          : err.message || "No se pudo guardar el resultado.",
      );
    } finally {
      setGuardandoSorteo(false);
    }
  }

  function iniciarEdicionSorteo(sorteo) {
    setSorteoEditando(sorteo.id);
    setFechaSorteo(sorteo.fecha_sorteo);
    setNumerosGanadores(normalizarLista(sorteo.numeros_ganadores));
    setComplementario(String(sorteo.complementario));
    setReintegroSorteo(String(sorteo.reintegro));
    setError("");
    setMensaje("");
  }

  async function confirmarEliminarSorteo() {
    if (!sorteoEliminar || eliminandoSorteo) return;

    setEliminandoSorteo(true);
    setError("");
    setMensaje("");

    try {
      const { error } = await supabase.rpc("eliminar_mi_sorteo_primitiva", {
        p_sorteo_id: sorteoEliminar.id,
      });

      if (error) throw error;

      setSorteoEliminar(null);
      await cargarSorteos();
      setMensaje("Sorteo eliminado correctamente.");
    } catch (err) {
      setError(err.message || "No se pudo eliminar el sorteo.");
    } finally {
      setEliminandoSorteo(false);
    }
  }

  /* =========================================
     DATOS DERIVADOS
  ========================================= */

  const sorteoActual = sorteos.find((s) => s.id === sorteoSeleccionado);

  const codigos = useMemo(() => {
    const ordenadas = [...combinaciones].sort(
      (a, b) => new Date(a.created_at || 0) - new Date(b.created_at || 0),
    );

    const resultado = {};

    ordenadas.forEach((item, index) => {
      resultado[item.id] = `P${String(index + 1).padStart(3, "0")}`;
    });

    return resultado;
  }, [combinaciones]);

  const comparaciones = useMemo(() => {
    if (!sorteoActual) return [];

    return combinaciones
      .map((item) => ({
        ...item,
        aciertos: calcularAciertos(item, sorteoActual),
      }))
      .sort(
        (a, b) =>
          b.aciertos.total - a.aciertos.total ||
          Number(b.aciertos.tieneComplementario) -
            Number(a.aciertos.tieneComplementario),
      );
  }, [combinaciones, sorteoActual]);

  const ranking = useMemo(() => {
    return combinaciones
      .map((item) => {
        let totalAciertos = 0;
        let mejorResultado = 0;
        let premios = 0;

        sorteos.forEach((sorteo) => {
          const resultado = calcularAciertos(item, sorteo);
          totalAciertos += resultado.total;
          mejorResultado = Math.max(mejorResultado, resultado.total);

          if (resultado.categoria !== "Sin premio") premios++;
        });

        return {
          ...item,
          totalAciertos,
          mejorResultado,
          premios,
          sorteosAnalizados: sorteos.length,
        };
      })
      .sort(
        (a, b) => b.totalAciertos - a.totalAciertos || b.premios - a.premios,
      );
  }, [combinaciones, sorteos]);

  /* =========================================
     CARGA
  ========================================= */

  if (cargando) {
    return <main className="loading">Cargando La Primitiva...</main>;
  }

  if (!user) {
    return <main className="loading">No se pudo cargar el usuario.</main>;
  }

  if (modal === "analisis") {
    return (
      <AnalisisPrimitiva
        sorteos={sorteos}
        combinaciones={combinaciones}
        onBack={() => setModal("")}
        onGuardado={cargarCombinaciones}
      />
    );
  }

  /* =========================================
     INTERFAZ
  ========================================= */

  return (
    <main className="dashboard primitiva">
      {(error || mensaje) && (
        <div
          className="toast"
          role="status"
          aria-live="polite"
          data-variant={error ? "error" : "success"}
        >
          <strong className="toast__icon">{error ? "!" : "✓"}</strong>
          <span className="toast__message">{error || mensaje}</span>
          <button
            type="button"
            className="toast__close"
            onClick={() => {
              setError("");
              setMensaje("");
            }}
          >
            ×
          </button>
        </div>
      )}

      <header className="topbar">
        <div>
          <h1>🍀 La Primitiva</h1>
          <p>Control de combinaciones y resultados</p>
        </div>

        <button type="button" className="secondary-button" onClick={onBack}>
          ← Volver a EuroMillones
        </button>
      </header>

      <div className="combination-actions">
        <button type="button" onClick={() => setModal("sorteo")}>
          + Resultado oficial
        </button>
        <button type="button" onClick={() => setModal("combinacion")}>
          + Combinación
        </button>
        <button
          type="button"
          className="secondary-button"
          onClick={() => setModal("analisis")}
        >
          📊 Análisis
        </button>
      </div>

      <section className="stats">
        <article className="stat-card">
          <span>Combinaciones guardadas</span>
          <strong className="stat-value">{combinaciones.length}</strong>
        </article>

        <article className="stat-card">
          <span>Sorteos registrados</span>
          <strong className="stat-value">{sorteos.length}</strong>
        </article>
      </section>

      {/* CICLOS Y ROTACIÓN */}

      <section className="panel">
        <div className="section-heading">
          <h2>🔄 Ciclos de combinaciones</h2>

          {(!cicloActual || cicloActual.estado === "completado") && (
            <button
              type="button"
              onClick={crearCiclo}
              disabled={
                procesandoCiclo || cargandoCiclo || combinaciones.length === 0
              }
            >
              {procesandoCiclo ? "Creando..." : "Crear nuevo ciclo"}
            </button>
          )}
        </div>

        {cargandoCiclo ? (
          <p className="empty">Cargando ciclo...</p>
        ) : !cicloActual ? (
          <div className="empty">
            <p>Todavía no has creado ningún ciclo.</p>
            <p>Registra tus combinaciones y crea el primero.</p>
          </div>
        ) : (
          <>
            <div className="cycle-summary">
              <h3>Ciclo #{cicloActual.numero_ciclo}</h3>

              <p>
                Estado:{" "}
                <strong>
                  {cicloActual.estado === "activo" ? "En curso" : "Completado"}
                </strong>
              </p>

              <p>Combinaciones: {cicloCombinaciones.length}</p>

              <p>
                Jugadas:{" "}
                {
                  cicloCombinaciones.filter((item) => item.estado === "jugada")
                    .length
                }
              </p>

              <p>
                Pendientes:{" "}
                {
                  cicloCombinaciones.filter(
                    (item) => item.estado === "pendiente",
                  ).length
                }
              </p>
            </div>

            <div className="cycle-list">
              {cicloCombinaciones.map((item) => {
                const combinacion = combinaciones.find(
                  (c) => c.id === item.combinacion_id,
                );

                const siguiente =
                  cicloCombinaciones.find((c) => c.estado === "pendiente")
                    ?.id === item.id;

                return (
                  <article className="cycle-item" key={item.id}>
                    <div className="cycle-item__info">
                      <strong>Posición {item.posicion}</strong>

                      {siguiente && (
                        <span className="cycle-next">SIGUIENTE</span>
                      )}

                      {item.estado === "jugada" && (
                        <span className="cycle-done">JUGADA ✓</span>
                      )}

                      <div className="balls">
                        {combinacion ? (
                          normalizarLista(combinacion.numeros).map((n) => (
                            <span className="ball" key={n}>
                              {n}
                            </span>
                          ))
                        ) : (
                          <span>Combinación no disponible</span>
                        )}
                      </div>

                      {combinacion && (
                        <small>
                          Reintegro:{" "}
                          {combinacion.reintegro ?? "Sin seleccionar"}
                        </small>
                      )}

                      {item.fecha_jugada && (
                        <small>
                          Jugada:{" "}
                          {new Date(item.fecha_jugada).toLocaleDateString(
                            "es-ES",
                          )}
                        </small>
                      )}
                    </div>

                    {item.estado === "pendiente" && (
                      <button
                        type="button"
                        onClick={() => marcarComoJugada(item.id)}
                        disabled={procesandoCiclo}
                      >
                        Marcar como jugada
                      </button>
                    )}
                  </article>
                );
              })}
            </div>

            {cicloActual.estado === "completado" && (
              <p className="empty">
                ¡Has completado todas las combinaciones de este ciclo! Puedes
                crear uno nuevo.
              </p>
            )}
          </>
        )}
      </section>

      {/* MIS COMBINACIONES */}
      <section className="panel">
        <div className="section-heading">
          <h2>Mis combinaciones</h2>

          <div className="combination-actions">
            <span>{combinaciones.length} registradas</span>

            <button
              type="button"
              className="danger-button"
              onClick={() => setEliminarTodasAbierto(true)}
              disabled={combinaciones.length === 0}
            >
              Eliminar todas
            </button>
          </div>
        </div>

        {combinaciones.length === 0 ? (
          <p className="empty">Todavía no tienes combinaciones guardadas.</p>
        ) : (
          <div className="combinations">
            {combinaciones.map((item) => (
              <article className="combination" key={item.id}>
                <div className="combination-heading">
                  <strong>{codigos[item.id]}</strong>
                  <span>{item.categoria || "Mixta"}</span>
                </div>

                {editando === item.id ? (
                  <form className="combination-form" onSubmit={guardarEdicion}>
                    <SelectorPrimitiva
                      titulo="Editar números"
                      seleccionados={numerosEdicion}
                      onChange={setNumerosEdicion}
                    />

                    <div className="combination-form__field">
                      <label>Reintegro</label>
                      <select
                        value={reintegroEdicion}
                        onChange={(e) => setReintegroEdicion(e.target.value)}
                      >
                        <option value="">Sin seleccionar</option>
                        {Array.from({ length: 10 }, (_, i) => (
                          <option key={i} value={i}>
                            {i}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="combination-form__field">
                      <label>Categoría</label>
                      <select
                        value={categoriaEdicion}
                        onChange={(e) => setCategoriaEdicion(e.target.value)}
                      >
                        <option value="mixta">Mixta</option>
                        <option value="frecuencia">Frecuencia</option>
                        <option value="atrasados">Números atrasados</option>
                        <option value="parejas">Parejas y tríos</option>
                        <option value="equilibrada">Equilibrada</option>
                      </select>
                    </div>

                    <div className="combination-actions">
                      <button type="submit" disabled={guardandoEdicion}>
                        {guardandoEdicion ? "Guardando..." : "Guardar cambios"}
                      </button>

                      <button
                        type="button"
                        className="secondary-button"
                        onClick={cancelarEdicion}
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="balls">
                      {normalizarLista(item.numeros).map((n) => (
                        <span className="ball" key={n}>
                          {n}
                        </span>
                      ))}
                      {item.reintegro !== null && (
                        <span className="ball star">R: {item.reintegro}</span>
                      )}
                    </div>

                    <small>
                      Guardada:{" "}
                      {item.created_at
                        ? new Date(item.created_at).toLocaleDateString("es-ES")
                        : "Fecha no disponible"}
                    </small>

                    <div className="combination-actions">
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => iniciarEdicion(item)}
                      >
                        <Pencil size={18} /> Editar
                      </button>

                      <button
                        type="button"
                        className="danger-button"
                        onClick={() => setEliminarCombinacion(item)}
                      >
                        <Trash2 size={18} /> Eliminar
                      </button>
                    </div>
                  </>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* REGISTRAR RESULTADO OFICIAL */}

      <section className="panel results-panel">
        <div className="section-heading">
          <h2>🏆 Resultados oficiales</h2>
          <span>{sorteos.length} sorteos registrados</span>
        </div>

        {/* HISTORIAL */}
        <div className="draw-history">
          <h3>Historial de sorteos</h3>

          {sorteos.length === 0 ? (
            <p className="empty">Todavía no has registrado resultados.</p>
          ) : (
            <>
              <SelectorSorteo
                sorteos={sorteos}
                seleccionado={sorteoSeleccionado}
                onChange={setSorteoSeleccionado}
              />

              {sorteoActual && (
                <>
                  <div className="winning-result">
                    <span className="next-label">NÚMEROS GANADORES</span>

                    <div className="next-balls">
                      {normalizarLista(sorteoActual.numeros_ganadores).map(
                        (n) => (
                          <span className="ball" key={n}>
                            {n}
                          </span>
                        ),
                      )}
                    </div>

                    <p>
                      Complementario:{" "}
                      <strong>{sorteoActual.complementario}</strong>
                    </p>
                    <p>
                      Reintegro: <strong>{sorteoActual.reintegro}</strong>
                    </p>
                    <small>
                      Sorteo del {formatearFecha(sorteoActual.fecha_sorteo)}
                    </small>

                    <div className="combination-actions">
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => iniciarEdicionSorteo(sorteoActual)}
                      >
                        <Pencil size={18} /> Editar sorteo
                      </button>

                      <button
                        type="button"
                        className="danger-button"
                        onClick={() => setSorteoEliminar(sorteoActual)}
                      >
                        <Trash2 size={18} /> Eliminar sorteo
                      </button>
                    </div>
                  </div>

                  <ImportesPremios
                    key={sorteoActual.id}
                    tabla="primitiva_sorteos"
                    sorteo={sorteoActual}
                    categorias={CATEGORIAS_PRIMITIVA}
                    onGuardado={cargarSorteos}
                  />

                  <h3 className="comparison-title">
                    Comparación de combinaciones
                  </h3>

                  {comparaciones.length === 0 ? (
                    <p className="empty">
                      Guarda combinaciones para poder compararlas.
                    </p>
                  ) : (
                    <div className="comparison-list">
                      {comparaciones.map((item) => (
                        <article className="comparison-item" key={item.id}>
                          <div className="comparison-top">
                            <strong>{codigos[item.id]}</strong>
                            <span className="hit-total">
                              {item.aciertos.total} / 6
                            </span>
                          </div>

                          <div className="comparison-balls">
                            {normalizarLista(item.numeros).map((n) => (
                              <span
                                key={n}
                                className={`ball ${
                                  item.aciertos.acertados.includes(n)
                                    ? "hit-ball"
                                    : ""
                                }`}
                              >
                                {n}
                              </span>
                            ))}
                          </div>

                          <div className="hit-details">
                            <span>
                              Aciertos:{" "}
                              {item.aciertos.acertados.join(", ") || "Ninguno"}
                            </span>
                            <span>
                              Complementario:{" "}
                              {item.aciertos.tieneComplementario ? "Sí" : "No"}
                            </span>
                            <span>
                              Reintegro:{" "}
                              {item.reintegro === null
                                ? "No seleccionado"
                                : item.aciertos.tieneReintegro
                                  ? "Acertado"
                                  : "No acertado"}
                            </span>
                          </div>

                          <div className="comparison-bottom">
                            <strong>{item.aciertos.categoria}</strong>
                            <Premio
                              tabla="primitiva_sorteos"
                              sorteo={sorteoActual}
                              claves={
                                item.aciertos.categoria === "Sin premio"
                                  ? []
                                  : item.aciertos.categoria.split(" + ")
                              }
                            />
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </section>

      {/* RANKING HISTÓRICO */}

      <section className="ranking-section">
        <h2>Ranking histórico</h2>
        <p>
          Rendimiento acumulado de tus combinaciones en los sorteos registrados.
        </p>

        {ranking.length === 0 ? (
          <p>No hay combinaciones registradas.</p>
        ) : (
          <div className="ranking-list">
            {ranking.map((item, index) => (
              <div className="ranking-card" key={item.id}>
                <div className="ranking-position">#{index + 1}</div>

                <div className="ranking-info">
                  <strong>{item.numeros.join(" - ")}</strong>
                  <span>Reintegro: {item.reintegro ?? "Sin seleccionar"}</span>
                  <span>Premios: {item.premios}</span>
                  <span>Mejor resultado: {item.mejorResultado} aciertos</span>
                  <span>Aciertos acumulados: {item.totalAciertos}</span>
                  <span>Sorteos analizados: {item.sorteosAnalizados}</span>
                </div>

                <div className="ranking-total">
                  {item.totalAciertos}
                  <small>aciertos</small>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* MODALES */}

      {eliminarCombinacion && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => !eliminando && setEliminarCombinacion(null)}
        >
          <section
            className="modal-dialog"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-icon">!</div>
            <h2 className="modal-title">¿Eliminar esta combinación?</h2>
            <p className="modal-description">
              Se eliminará {codigos[eliminarCombinacion.id]} y su asociación con
              los ciclos.
            </p>

            <div className="modal-actions">
              <button
                className="secondary-button"
                onClick={() => setEliminarCombinacion(null)}
                disabled={eliminando}
              >
                Cancelar
              </button>
              <button
                className="danger-button"
                onClick={confirmarEliminarCombinacion}
                disabled={eliminando}
              >
                {eliminando ? "Eliminando..." : "Sí, eliminar"}
              </button>
            </div>
          </section>
        </div>
      )}

      {eliminarTodasAbierto && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => !eliminando && setEliminarTodasAbierto(false)}
        >
          <section
            className="modal-dialog"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-icon">!</div>
            <h2 className="modal-title">¿Eliminar todas las combinaciones?</h2>
            <p className="modal-description">
              Se eliminarán las combinaciones de La Primitiva y sus ciclos. Los
              sorteos oficiales se conservarán.
            </p>

            <div className="modal-actions">
              <button
                className="secondary-button"
                onClick={() => setEliminarTodasAbierto(false)}
                disabled={eliminando}
              >
                Cancelar
              </button>
              <button
                className="danger-button"
                onClick={confirmarEliminarTodas}
                disabled={eliminando}
              >
                {eliminando ? "Eliminando..." : "Eliminar todas"}
              </button>
            </div>
          </section>
        </div>
      )}

      {sorteoEliminar && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => !eliminandoSorteo && setSorteoEliminar(null)}
        >
          <section
            className="modal-dialog"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-icon">!</div>
            <h2 className="modal-title">¿Eliminar este sorteo?</h2>
            <p className="modal-description">
              Resultado del {formatearFecha(sorteoEliminar.fecha_sorteo)}.
            </p>

            <div className="modal-actions">
              <button
                className="secondary-button"
                onClick={() => setSorteoEliminar(null)}
                disabled={eliminandoSorteo}
              >
                Cancelar
              </button>
              <button
                className="danger-button"
                onClick={confirmarEliminarSorteo}
                disabled={eliminandoSorteo}
              >
                {eliminandoSorteo ? "Eliminando..." : "Sí, eliminar"}
              </button>
            </div>
          </section>
        </div>
      )}

      <Modal
        titulo="Registrar combinación"
        abierto={modal === "combinacion"}
        onCerrar={() => setModal("")}
      >
        <form className="combination-form" onSubmit={guardarCombinacion}>
          <SelectorPrimitiva
            titulo="Selecciona 6 números"
            seleccionados={numeros}
            onChange={setNumeros}
          />

          <div className="combination-form__field">
            <label>Reintegro (opcional)</label>
            <select
              value={reintegro}
              onChange={(e) => setReintegro(e.target.value)}
            >
              <option value="">Sin seleccionar</option>
              {Array.from({ length: 10 }, (_, i) => (
                <option key={i} value={i}>
                  {i}
                </option>
              ))}
            </select>
          </div>

          <div className="combination-form__field">
            <label>Categoría</label>
            <select
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
            >
              <option value="mixta">Mixta</option>
              <option value="frecuencia">Frecuencia</option>
              <option value="atrasados">Números atrasados</option>
              <option value="parejas">Parejas y tríos</option>
              <option value="equilibrada">Equilibrada</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={guardando}
            style={{ marginTop: "1rem" }}
          >
            {guardando ? "Guardando..." : "Guardar combinación"}
          </button>
        </form>
      </Modal>

      <Modal
        titulo={
          sorteoEditando ? "Editar resultado oficial" : "Resultado oficial"
        }
        abierto={modal === "sorteo" || Boolean(sorteoEditando)}
        onCerrar={() => {
          setModal("");
          limpiarFormularioSorteo();
        }}
      >
        <form onSubmit={guardarSorteo} className="results-form">
          <div className="results-form__field">
            <label>Fecha del sorteo</label>
            <input
              type="date"
              value={fechaSorteo}
              onChange={(e) => setFechaSorteo(e.target.value)}
              required
            />
          </div>

          <SelectorPrimitiva
            titulo="Selecciona los 6 números ganadores"
            seleccionados={numerosGanadores}
            onChange={setNumerosGanadores}
          />

          <div className="results-form__field">
            <label>Número complementario</label>
            <select
              value={complementario}
              onChange={(e) => setComplementario(e.target.value)}
              required
            >
              <option value="">Seleccionar</option>
              {Array.from({ length: 49 }, (_, i) => i + 1)
                .filter((n) => !numerosGanadores.includes(n))
                .map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
            </select>
          </div>

          <div className="results-form__field">
            <label>Reintegro oficial</label>
            <select
              value={reintegroSorteo}
              onChange={(e) => setReintegroSorteo(e.target.value)}
              required
            >
              <option value="">Seleccionar</option>
              {Array.from({ length: 10 }, (_, i) => (
                <option key={i} value={i}>
                  {i}
                </option>
              ))}
            </select>
          </div>

          <div className="results-form__actions">
            <button type="submit" disabled={guardandoSorteo}>
              {guardandoSorteo
                ? "Guardando..."
                : sorteoEditando
                  ? "Actualizar sorteo"
                  : "Guardar resultado"}
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={limpiarFormularioSorteo}
            >
              Cancelar / Limpiar
            </button>
          </div>
        </form>
      </Modal>
    </main>
  );
}

export default Primitiva;
