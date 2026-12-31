import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { supabase } from "./supabase";
import { calcularCodigos } from "./codigos";
import "./App.css";
import { Pencil, Trash2 } from "lucide-react";
import Primitiva from "./Primitiva";
import Analisis from "./Analisis";
import { Premio, ImportesPremios } from "./Premios";
import { CATEGORIAS_EURO, evaluar } from "./calculoPremios";
import Modal from "./Modal";
import ModalConfirmar from "./components/ModalConfirmar";
import SelectorBolas from "./components/SelectorBolas";
import { Acceso, NuevaPassword } from "./Acceso";
import SelectorSorteo from "./SelectorSorteo";
import { Menu, Balance, Importar } from "./Extras";

/* =========================================
   FUNCIONES AUXILIARES
========================================= */

function normalizarLista(lista) {
  if (!Array.isArray(lista)) return [];
  return lista.map(Number).sort((a, b) => a - b);
}

function validarCombinacion(numeros, estrellas) {
  if (
    numeros.length !== 5 ||
    numeros.some((n) => !Number.isInteger(n) || n < 1 || n > 50) ||
    new Set(numeros).size !== 5
  ) {
    return "Selecciona exactamente 5 números diferentes.";
  }

  if (
    estrellas.length !== 2 ||
    estrellas.some((n) => !Number.isInteger(n) || n < 1 || n > 12) ||
    new Set(estrellas).size !== 2
  ) {
    return "Selecciona exactamente 2 estrellas diferentes.";
  }

  return "";
}

function formatearFecha(fecha) {
  if (!fecha) return "";
  return new Date(`${fecha}T12:00:00`).toLocaleDateString("es-ES");
}

function calcularAciertos(combinacion, sorteo) {
  const { numeros, estrellas, claves } = evaluar("euro", combinacion, sorteo);

  return {
    numeros,
    estrellas,
    claves,
    totalNumeros: numeros.length,
    totalEstrellas: estrellas.length,
    total: numeros.length + estrellas.length,
  };
}

const COMBINACIONES_INICIALES = [
  { numeros: [15, 22, 37, 44, 49], estrellas: [5, 10] },
  { numeros: [7, 18, 24, 36, 43], estrellas: [6, 8] },
  { numeros: [10, 21, 32, 38, 47], estrellas: [2, 11] },
  { numeros: [15, 22, 37, 44, 49], estrellas: [5, 10] },
  { numeros: [7, 18, 24, 36, 43], estrellas: [6, 8] },
  { numeros: [7, 22, 35, 41, 48], estrellas: [2, 11] },
  { numeros: [4, 20, 28, 33, 40], estrellas: [1, 9] },
  { numeros: [12, 16, 32, 38, 47], estrellas: [4, 12] },
  { numeros: [10, 17, 37, 44, 47], estrellas: [2, 6] },
  { numeros: [5, 16, 26, 35, 48], estrellas: [5, 10] },
  { numeros: [10, 18, 31, 37, 47], estrellas: [2, 5] },
  { numeros: [6, 20, 29, 40, 44], estrellas: [1, 12] },
  { numeros: [8, 19, 26, 34, 45], estrellas: [6, 9] },
];

/* =========================================
   COMPONENTE PRINCIPAL
========================================= */

function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [recuperacion, setRecuperacion] = useState(false);

  const [apartado, setApartado] = useState("euromillones");

  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  const [combinaciones, setCombinaciones] = useState([]);
  const [numeros, setNumeros] = useState([]);
  const [estrellas, setEstrellas] = useState([]);
  const [categoria, setCategoria] = useState("mixta");
  const [guardandoCombinacion, setGuardandoCombinacion] = useState(false);
  const [importandoCombinaciones, setImportandoCombinaciones] = useState(false);
  const [eliminandoCombinaciones, setEliminandoCombinaciones] = useState(false);
  const [modalEliminarAbierto, setModalEliminarAbierto] = useState(false);

  // Edición y eliminación individual
  const [combinacionEditando, setCombinacionEditando] = useState(null);
  const [numerosEdicion, setNumerosEdicion] = useState([]);
  const [estrellasEdicion, setEstrellasEdicion] = useState([]);
  const [categoriaEdicion, setCategoriaEdicion] = useState("mixta");
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);
  const [combinacionEliminar, setCombinacionEliminar] = useState(null);
  const [eliminandoIndividual, setEliminandoIndividual] = useState(false);

  const [cicloActivo, setCicloActivo] = useState(null);
  const [elementosCiclo, setElementosCiclo] = useState([]);
  const [procesandoCiclo, setProcesandoCiclo] = useState(false);

  const [sorteos, setSorteos] = useState([]);
  const [fechaSorteo, setFechaSorteo] = useState("");
  const [numerosGanadores, setNumerosGanadores] = useState([]);
  const [estrellasGanadoras, setEstrellasGanadoras] = useState([]);
  const [guardandoSorteo, setGuardandoSorteo] = useState(false);
  const [sorteoSeleccionado, setSorteoSeleccionado] = useState("");
  const [eliminandoSorteo, setEliminandoSorteo] = useState(false);
  const [modalEliminarSorteoAbierto, setModalEliminarSorteoAbierto] =
    useState(false);

  const [modal, setModal] = useState("");

  // El menú vuelve a comprobar los premios cuando cambian los datos.
  useEffect(() => {
    window.dispatchEvent(new Event("datos-cambiados"));
  }, [combinaciones, sorteos]);

  // Los avisos se muestran arriba, sin obligar a desplazarse por la página.
  useEffect(() => {
    if (!error && !mensaje) return undefined;
    const temporizador = window.setTimeout(() => {
      setError("");
      setMensaje("");
    }, 5000);
    return () => window.clearTimeout(temporizador);
  }, [error, mensaje]);

  const codigosCombinaciones = useMemo(
    () => calcularCodigos(combinaciones, "C"),
    [combinaciones],
  );

  /* SESIÓN */

  useEffect(() => {
    let activo = true;

    async function iniciarSesion() {
      const { data, error: errorSesion } = await supabase.auth.getSession();
      if (!activo) return;
      if (errorSesion) setError(errorSesion.message);
      setSession(data?.session || null);
      setLoading(false);
    }

    iniciarSesion();

    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, nuevaSesion) => {
        setSession(nuevaSesion);
        if (!nuevaSesion) {
          setCombinaciones([]);
          setCicloActivo(null);
          setElementosCiclo([]);
          setSorteos([]);
          setSorteoSeleccionado("");
        }
        if (event === "PASSWORD_RECOVERY") {
          setRecuperacion(true);
          setError("");
          setMensaje("");
        }
      },
    );

    return () => {
      activo = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function cargarDatos() {
    await Promise.all([
      cargarCombinaciones(),
      cargarRotacion(),
      cargarSorteos(),
    ]);
  }

  // Solo al entrar o cambiar de usuario, no en cada renovación de la sesión
  const userId = session?.user?.id;
  const cargarAlEntrar = useEffectEvent(cargarDatos);
  useEffect(() => {
    if (userId) cargarAlEntrar();
  }, [userId]);

  /* COMBINACIONES */

  async function cargarCombinaciones() {
    const { data, error: errorConsulta } = await supabase
      .from("combinaciones")
      .select("*")
      .order("created_at", { ascending: false });

    if (errorConsulta) {
      setError(errorConsulta.message);
      return;
    }
    setCombinaciones(data || []);
  }

  async function importarCombinacionesIniciales() {
    if (!session?.user?.id || importandoCombinaciones) return;
    setError("");
    setMensaje("");
    setImportandoCombinaciones(true);

    try {
      const { data: existentes, error: errorConsulta } = await supabase
        .from("combinaciones")
        .select("id")
        .limit(1);

      if (errorConsulta) throw errorConsulta;
      if (existentes?.length > 0) {
        throw new Error(
          "Ya existen combinaciones en tu cuenta. No se ha importado nada para evitar duplicados.",
        );
      }

      const filas = COMBINACIONES_INICIALES.map((combinacion) => ({
        user_id: session.user.id,
        numeros: combinacion.numeros,
        estrellas: combinacion.estrellas,
        categoria: "mixta",
      }));

      const { error: errorInsercion } = await supabase
        .from("combinaciones")
        .insert(filas);
      if (errorInsercion) throw errorInsercion;

      await Promise.all([cargarCombinaciones(), cargarRotacion()]);
      setMensaje(
        "Se importaron correctamente las 13 combinaciones, incluidas las repetidas.",
      );
    } catch (err) {
      setError(err.message || "No se pudieron importar las combinaciones.");
    } finally {
      setImportandoCombinaciones(false);
    }
  }

  function eliminarMisCombinaciones() {
    if (combinaciones.length === 0 || eliminandoCombinaciones) return;
    setModalEliminarAbierto(true);
  }

  async function confirmarEliminacionCombinaciones() {
    if (combinaciones.length === 0 || eliminandoCombinaciones) return;
    setModalEliminarAbierto(false);
    setError("");
    setMensaje("");
    setEliminandoCombinaciones(true);

    try {
      const { data, error: errorBorrado } = await supabase.rpc(
        "eliminar_mis_combinaciones",
      );
      if (errorBorrado) throw errorBorrado;

      setCombinaciones([]);
      setElementosCiclo([]);
      await cargarRotacion();

      const total = data?.combinaciones_eliminadas ?? combinaciones.length;
      setMensaje(
        `Se eliminaron correctamente ${total} combinaciones. Tu cuenta, tus ciclos y tus sorteos se conservaron.`,
      );
    } catch (err) {
      setError(err.message || "No se pudieron eliminar las combinaciones.");
    } finally {
      setEliminandoCombinaciones(false);
    }
  }

  async function guardarCombinacion(e) {
    e.preventDefault();
    setError("");
    setMensaje("");

    const errorValidacion = validarCombinacion(numeros, estrellas);
    if (errorValidacion) {
      setError(errorValidacion);
      return;
    }

    setGuardandoCombinacion(true);
    try {
      const { error: errorInsercion } = await supabase
        .from("combinaciones")
        .insert({
          user_id: session.user.id,
          numeros,
          estrellas,
          categoria,
        });
      if (errorInsercion) throw errorInsercion;

      setNumeros([]);
      setEstrellas([]);
      setCategoria("mixta");
      await Promise.all([cargarCombinaciones(), cargarRotacion()]);
      setMensaje("Combinación guardada correctamente.");
    } catch (err) {
      setError(err.message || "No se pudo guardar la combinación.");
    } finally {
      setGuardandoCombinacion(false);
    }
  }

  function iniciarEdicion(item) {
    setCombinacionEditando(item.id);
    setNumerosEdicion(normalizarLista(item.numeros));
    setEstrellasEdicion(normalizarLista(item.estrellas));
    setCategoriaEdicion(item.categoria || "mixta");
    setError("");
    setMensaje("");
  }

  function cancelarEdicion() {
    setCombinacionEditando(null);
    setNumerosEdicion([]);
    setEstrellasEdicion([]);
    setCategoriaEdicion("mixta");
  }

  async function guardarEdicion(e) {
    e.preventDefault();

    if (!combinacionEditando || guardandoEdicion) return;

    const errorValidacion = validarCombinacion(
      numerosEdicion,
      estrellasEdicion,
    );

    if (errorValidacion) {
      setError(errorValidacion);
      return;
    }

    setGuardandoEdicion(true);
    setError("");
    setMensaje("");

    try {
      const { error: errorActualizacion } = await supabase
        .from("combinaciones")
        .update({
          numeros: numerosEdicion,
          estrellas: estrellasEdicion,
          categoria: categoriaEdicion,
        })
        .eq("id", combinacionEditando);

      if (errorActualizacion) throw errorActualizacion;

      await Promise.all([cargarCombinaciones(), cargarRotacion()]);

      cancelarEdicion();
      setMensaje("Combinación actualizada correctamente.");
    } catch (err) {
      setError(err.message || "No se pudo actualizar la combinación.");
    } finally {
      setGuardandoEdicion(false);
    }
  }

  async function confirmarEliminarIndividual() {
    if (!combinacionEliminar || eliminandoIndividual) return;

    setEliminandoIndividual(true);
    setError("");
    setMensaje("");

    try {
      const { error: errorBorrado } = await supabase.rpc(
        "eliminar_mi_combinacion",
        {
          p_combinacion_id: combinacionEliminar.id,
        },
      );

      if (errorBorrado) throw errorBorrado;

      const codigo = codigosCombinaciones[combinacionEliminar.id];

      setCombinacionEliminar(null);

      await Promise.all([cargarCombinaciones(), cargarRotacion()]);

      setMensaje(`${codigo || "Combinación"} eliminada correctamente.`);
    } catch (err) {
      setError(err.message || "No se pudo eliminar la combinación.");
    } finally {
      setEliminandoIndividual(false);
    }
  }

  /* ROTACIÓN */

  async function cargarRotacion() {
    const { data: ciclo, error: errorCiclo } = await supabase
      .from("ciclos")
      .select("*")
      .eq("estado", "activo")
      .maybeSingle();

    if (errorCiclo) {
      setError(errorCiclo.message);
      return;
    }

    setCicloActivo(ciclo);
    if (!ciclo) {
      setElementosCiclo([]);
      return;
    }

    const { data, error: errorRelaciones } = await supabase
      .from("ciclo_combinaciones")
      .select(
        `
        id,
        posicion,
        estado,
        fecha_jugada,
        combinaciones (
          id,
          numeros,
          estrellas,
          categoria
        )
      `,
      )
      .eq("ciclo_id", ciclo.id)
      .order("posicion", { ascending: true });

    if (errorRelaciones) {
      setError(errorRelaciones.message);
      return;
    }
    setElementosCiclo(data || []);
  }

  async function crearCiclo() {
    if (procesandoCiclo) return;
    setError("");
    setMensaje("");
    setProcesandoCiclo(true);

    try {
      const { error: errorCreacion } = await supabase.rpc("crear_ciclo");
      if (errorCreacion) throw errorCreacion;

      await cargarRotacion();
      setMensaje("Nuevo ciclo creado correctamente.");
    } catch (err) {
      setError(err.message || "No se pudo crear el ciclo.");
    } finally {
      setProcesandoCiclo(false);
    }
  }

  async function marcarComoJugada(id) {
    setError("");
    setMensaje("");
    setProcesandoCiclo(true);

    try {
      const { error: errorJugada } = await supabase.rpc(
        "marcar_combinacion_jugada",
        {
          p_ciclo_combinacion_id: id,
        },
      );
      if (errorJugada) throw errorJugada;

      await cargarRotacion();
      await cargarCombinaciones();
      setMensaje("Jugada registrada correctamente.");
    } catch (err) {
      setError(err.message || "No se pudo registrar la jugada.");
    } finally {
      setProcesandoCiclo(false);
    }
  }

  /* SORTEOS */

  async function cargarSorteos() {
    const { data, error: errorConsulta } = await supabase
      .from("sorteos")
      .select("*")
      .order("fecha_sorteo", { ascending: false });

    if (errorConsulta) {
      setError(errorConsulta.message);
      return;
    }

    setSorteos(data || []);
    setSorteoSeleccionado((actual) => {
      if (data?.some((s) => s.id === actual)) return actual;
      return data?.[0]?.id || "";
    });
  }

  function limpiarFormularioSorteo() {
    setFechaSorteo("");
    setNumerosGanadores([]);
    setEstrellasGanadoras([]);
    setError("");
    setMensaje(
      "Formulario de resultado oficial limpiado. No se ha eliminado ningún sorteo.",
    );
  }

  function solicitarEliminarSorteo() {
    if (!sorteoActual || eliminandoSorteo) return;
    setModalEliminarSorteoAbierto(true);
  }

  async function confirmarEliminarSorteo() {
    if (!sorteoActual || eliminandoSorteo) return;

    setModalEliminarSorteoAbierto(false);
    setError("");
    setMensaje("");
    setEliminandoSorteo(true);

    try {
      const { error: errorBorrado } = await supabase.rpc("eliminar_mi_sorteo", {
        p_sorteo_id: sorteoActual.id,
      });

      if (errorBorrado) throw errorBorrado;

      await cargarSorteos();

      setMensaje("El sorteo seleccionado se ha eliminado correctamente.");
    } catch (err) {
      setError(err.message || "No se pudo eliminar el sorteo.");
    } finally {
      setEliminandoSorteo(false);
    }
  }

  async function guardarSorteo(e) {
    e.preventDefault();
    setError("");
    setMensaje("");

    if (!fechaSorteo) {
      setError("Selecciona la fecha del sorteo.");
      return;
    }

    const errorValidacion = validarCombinacion(
      numerosGanadores,
      estrellasGanadoras,
    );
    if (errorValidacion) {
      setError(errorValidacion);
      return;
    }

    setGuardandoSorteo(true);
    try {
      const { error: errorInsercion } = await supabase.from("sorteos").insert({
        user_id: session.user.id,
        fecha_sorteo: fechaSorteo,
        numeros_ganadores: numerosGanadores,
        estrellas_ganadoras: estrellasGanadoras,
      });
      if (errorInsercion) throw errorInsercion;

      setNumerosGanadores([]);
      setEstrellasGanadoras([]);
      setFechaSorteo("");
      await cargarSorteos();
      setMensaje("Resultado guardado correctamente.");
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

  /* SESIÓN: CIERRE */

  async function cerrarSesion() {
    setError("");
    const { error: errorSalida } = await supabase.auth.signOut();
    if (errorSalida) setError(errorSalida.message);
  }

  /* CARGA */

  if (loading) return <main className="loading">Cargando aplicación...</main>;

  if (recuperacion) {
    return (
      <NuevaPassword
        onListo={() => {
          setRecuperacion(false);
          setMensaje("Contraseña actualizada correctamente.");
        }}
      />
    );
  }

  if (!session) return <Acceso errorInicial={error} />;

  const menu = <Menu apartado={apartado} onCambiar={setApartado} />;
  const volver = () => setApartado("euromillones");
  const pantallas = {
    analisis: <Analisis key="analisis" onBack={volver} onGuardado={cargarDatos} />,
    bonoloto: <Primitiva key="bonoloto" juego="bono" onBack={volver} />,
    primitiva: <Primitiva key="primitiva" onBack={volver} />,
    balance: <Balance />,
    importar: <Importar onImportado={cargarDatos} />,
  };

  if (pantallas[apartado]) {
    return (
      <>
        {menu}
        {pantallas[apartado]}
      </>
    );
  }

  /* DATOS DERIVADOS */

  const siguienteCombinacion = elementosCiclo.find(
    (item) => item.estado === "pendiente",
  );
  const jugadasRealizadas = elementosCiclo.filter(
    (item) => item.estado === "jugada",
  ).length;
  const progresoCiclo = elementosCiclo.length
    ? (jugadasRealizadas / elementosCiclo.length) * 100
    : 0;
  const sorteoActual = sorteos.find(
    (sorteo) => sorteo.id === sorteoSeleccionado,
  );

  const comparaciones = sorteoActual
    ? combinaciones
        .map((combinacion) => ({
          ...combinacion,
          aciertos: calcularAciertos(combinacion, sorteoActual),
        }))
        .sort((a, b) => {
          if (b.aciertos.total !== a.aciertos.total)
            return b.aciertos.total - a.aciertos.total;
          return b.aciertos.totalNumeros - a.aciertos.totalNumeros;
        })
    : [];

  return (
    <main className="dashboard">
      {menu}
      {/* NOTIFICACIÓN FLOTANTE: SIEMPRE VISIBLE SIN DESPLAZARSE */}
      {(error || mensaje) && (
        <div
          className="toast"
          role="status"
          aria-live="polite"
          data-variant={error ? "error" : "success"}
        >
          <strong aria-hidden="true" className="toast__icon">
            {error ? "!" : "✓"}
          </strong>
          <span className="toast__message">{error || mensaje}</span>
          <button
            type="button"
            aria-label="Cerrar aviso"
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
          <h1>EuroMillones</h1>
          <p>Control de combinaciones</p>
        </div>

        <div className="topbar-actions">
          <button className="logout" onClick={cerrarSesion}>
            Cerrar sesión
          </button>
        </div>
      </header>

      <div className="combination-actions">
        <button type="button" onClick={() => setModal("sorteo")}>
          + Resultado oficial
        </button>
        <button type="button" onClick={() => setModal("combinacion")}>
          + Combinación
        </button>
      </div>

      <section className="stats">
        <article className="stat-card">
          <span>Combinaciones guardadas</span>
          <strong className="stat-value">{combinaciones.length}</strong>
        </article>
        <article className="stat-card">
          <span>Jugadas del ciclo actual</span>
          <strong className="stat-value">{jugadasRealizadas}</strong>
        </article>
      </section>

      {/* ROTACIÓN */}
      <section className="panel rotation-panel">
        <div className="section-heading">
          <h2>Rotación de combinaciones</h2>
          <span>
            {cicloActivo
              ? `Ciclo ${String(cicloActivo.numero_ciclo).padStart(3, "0")}`
              : "Sin ciclo activo"}
          </span>
        </div>

        {!cicloActivo ? (
          <div className="rotation-empty">
            <div className="rotation-icon">🔄</div>
            <h3>Prepara tu primer ciclo</h3>
            <p>
              Mezclaremos tus combinaciones guardadas y crearemos un orden
              aleatorio sin repeticiones.
            </p>
            <button
              onClick={crearCiclo}
              disabled={procesandoCiclo || combinaciones.length === 0}
            >
              {procesandoCiclo ? "Preparando..." : "Crear ciclo aleatorio"}
            </button>
            {combinaciones.length === 0 && (
              <small>Primero guarda alguna combinación.</small>
            )}
          </div>
        ) : (
          <>
            <div className="progress-info">
              <span>
                {jugadasRealizadas} de {elementosCiclo.length} jugadas
              </span>
              <strong>{Math.round(progresoCiclo)}%</strong>
            </div>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{ width: `${progresoCiclo}%` }}
              />
            </div>

            {siguienteCombinacion ? (
              <div className="next-combination">
                <span className="next-label">SIGUIENTE COMBINACIÓN</span>
                <div className="next-balls" key={siguienteCombinacion.id}>
                  {normalizarLista(
                    siguienteCombinacion.combinaciones?.numeros,
                  ).map((n, i) => (
                    <span className="ball" key={`n-${i}`}>
                      {n}
                    </span>
                  ))}
                  <span className="separator">★</span>
                  {normalizarLista(
                    siguienteCombinacion.combinaciones?.estrellas,
                  ).map((n, i) => (
                    <span className="ball star" key={`e-${i}`}>
                      {n}
                    </span>
                  ))}
                </div>
                <button
                  onClick={() => marcarComoJugada(siguienteCombinacion.id)}
                  disabled={procesandoCiclo}
                >
                  {procesandoCiclo ? "Registrando..." : "Marcar como jugada"}
                </button>
              </div>
            ) : (
              <div className="cycle-complete">
                <h3>¡Ciclo completado!</h3>
                <p>Has recorrido todas las combinaciones de este ciclo.</p>
                <button onClick={crearCiclo} disabled={procesandoCiclo}>
                  {procesandoCiclo
                    ? "Preparando..."
                    : "Crear nuevo ciclo aleatorio"}
                </button>
              </div>
            )}

            <h3 className="cycle-list-title">Orden del ciclo</h3>
            <div className="cycle-list">
              {elementosCiclo.map((item) => (
                <div className="cycle-item" key={item.id}>
                  <span className="cycle-position">
                    {String(item.posicion).padStart(2, "0")}
                  </span>
                  <div className="cycle-mini-balls">
                    {normalizarLista(item.combinaciones?.numeros).map(
                      (n, i) => (
                        <span key={`n-${i}`}>{n}</span>
                      ),
                    )}
                    <span className="mini-star">★</span>
                    {normalizarLista(item.combinaciones?.estrellas).map(
                      (n, i) => (
                        <span className="mini-star" key={`e-${i}`}>
                          {n}
                        </span>
                      ),
                    )}
                  </div>
                  <span
                    className={`cycle-status ${item.estado === "jugada" ? "jugada" : ""}`}
                  >
                    {item.estado === "jugada" ? "Jugada" : "Pendiente"}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {/* RESULTADOS OFICIALES */}
      <section className="panel results-panel">
        <div className="section-heading">
          <h2>Resultados de EuroMillones</h2>
          <span>{sorteos.length} sorteos registrados</span>
        </div>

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
                    <div className="next-balls" key={sorteoActual.id}>
                      {normalizarLista(sorteoActual.numeros_ganadores).map(
                        (n, i) => (
                          <span className="ball" key={`n-${i}`}>
                            {n}
                          </span>
                        ),
                      )}
                      <span className="separator">★</span>
                      {normalizarLista(sorteoActual.estrellas_ganadoras).map(
                        (n, i) => (
                          <span className="ball star" key={`e-${i}`}>
                            {n}
                          </span>
                        ),
                      )}
                    </div>
                    <small>
                      Sorteo del {formatearFecha(sorteoActual.fecha_sorteo)}
                    </small>
                    <button
                      type="button"
                      className="danger-button"
                      onClick={solicitarEliminarSorteo}
                      disabled={eliminandoSorteo}
                    >
                      {eliminandoSorteo
                        ? "Eliminando..."
                        : "Eliminar este sorteo"}
                    </button>
                  </div>

                  <ImportesPremios
                    key={sorteoActual.id}
                    tabla="sorteos"
                    sorteo={sorteoActual}
                    categorias={CATEGORIAS_EURO}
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
                            <strong>
                              {codigosCombinaciones[item.id] || "Combinación"}
                            </strong>
                            <span className="hit-total">
                              {item.aciertos.totalNumeros} +{" "}
                              {item.aciertos.totalEstrellas}
                            </span>
                          </div>
                          <div className="comparison-balls">
                            {normalizarLista(item.numeros).map((n, i) => (
                              <span
                                key={`n-${i}`}
                                className={`ball ${item.aciertos.numeros.includes(n) ? "hit-ball" : ""}`}
                              >
                                {n}
                              </span>
                            ))}
                            <span className="separator">★</span>
                            {normalizarLista(item.estrellas).map((n, i) => (
                              <span
                                key={`e-${i}`}
                                className={`ball star ${item.aciertos.estrellas.includes(n) ? "hit-star" : ""}`}
                              >
                                {n}
                              </span>
                            ))}
                          </div>
                          <div className="comparison-bottom">
                            <strong>
                              {item.aciertos.claves.length
                                ? `🏆 Premio de ${item.aciertos.claves[0]}`
                                : "Sin premio"}
                            </strong>
                            <span>Números: {item.aciertos.totalNumeros}/5</span>
                            <span>
                              Estrellas: {item.aciertos.totalEstrellas}/2
                            </span>
                          </div>
                          <div className="hit-details">
                            <span>
                              Números acertados:{" "}
                              {item.aciertos.numeros.join(", ") || "Ninguno"}
                            </span>
                            <span>
                              Estrellas acertadas:{" "}
                              {item.aciertos.estrellas.join(", ") || "Ninguna"}
                            </span>
                          </div>
                          <Premio
                            tabla="sorteos"
                            sorteo={sorteoActual}
                            claves={item.aciertos.claves}
                          />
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

      {/* MIS COMBINACIONES */}
      <section className="panel">
        <div className="section-heading">
          <h2>Mis combinaciones</h2>
          <div className="combination-actions">
            <span>
              {combinaciones.length}{" "}
              {combinaciones.length === 1 ? "registrada" : "registradas"}
            </span>
            <button
              type="button"
              className="secondary-button"
              onClick={eliminarMisCombinaciones}
              disabled={combinaciones.length === 0 || eliminandoCombinaciones}
            >
              {eliminandoCombinaciones
                ? "Eliminando..."
                : "Eliminar todas las combinaciones"}
            </button>
          </div>
        </div>

        {combinaciones.length === 0 ? (
          <div className="empty">
            <p>Todavía no tienes combinaciones guardadas.</p>
            <p>
              Puedes recuperar las 13 combinaciones que habías preparado
              anteriormente.
            </p>
            <button
              type="button"
              onClick={importarCombinacionesIniciales}
              disabled={importandoCombinaciones}
            >
              {importandoCombinaciones
                ? "Importando combinaciones..."
                : "Importar mis 13 combinaciones"}
            </button>
          </div>
        ) : (
          <div className="combinations">
            {[...combinaciones]
              .sort((a, b) =>
                codigosCombinaciones[a.id].localeCompare(codigosCombinaciones[b.id], "es", {
                  numeric: true,
                }),
              )
              .map((item) => (
              <article className="combination" key={item.id}>
                <div className="combination-heading">
                  <strong>
                    {codigosCombinaciones[item.id] || "Combinación"}
                  </strong>
                  <span>{item.categoria}</span>
                </div>

                {combinacionEditando === item.id ? (
                  <form className="combination-form" onSubmit={guardarEdicion}>
                    <SelectorBolas
                      titulo="Editar números"
                      total={5}
                      maximo={50}
                      seleccionados={numerosEdicion}
                      onChange={setNumerosEdicion}
                    />

                    <SelectorBolas
                      titulo="Editar estrellas"
                      total={2}
                      maximo={12}
                      seleccionados={estrellasEdicion}
                      onChange={setEstrellasEdicion}
                      tipo="estrella"
                    />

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
                        disabled={guardandoEdicion}
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="balls">
                      {normalizarLista(item.numeros).map((n, i) => (
                        <span className="ball" key={`n-${i}`}>
                          {n}
                        </span>
                      ))}
                      <span className="separator">★</span>
                      {normalizarLista(item.estrellas).map((n, i) => (
                        <span className="ball star" key={`e-${i}`}>
                          {n}
                        </span>
                      ))}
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
                        <Pencil size={18} aria-hidden="true" /> Editar
                      </button>

                      <button
                        type="button"
                        className="danger-button"
                        onClick={() => setCombinacionEliminar(item)}
                      >
                        <Trash2 size={18} aria-hidden="true" /> Eliminar
                      </button>
                    </div>
                  </>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {modalEliminarAbierto && (
        <ModalConfirmar
          titulo="¿Eliminar todas las combinaciones?"
          textoConfirmar="Eliminar combinaciones"
          procesando={eliminandoCombinaciones}
          onConfirmar={confirmarEliminacionCombinaciones}
          onCancelar={() => setModalEliminarAbierto(false)}
        >
          <p className="modal-description">
            Vas a eliminar definitivamente{" "}
            <strong>
              {combinaciones.length}{" "}
              {combinaciones.length === 1 ? "combinación" : "combinaciones"}
            </strong>{" "}
            de tu cuenta y sus relaciones con los ciclos.
          </p>
          <div className="modal-info">
            <p className="modal-info__keep">Se conservarán:</p>
            <ul>
              <li>Tu cuenta de usuario.</li>
              <li>Los ciclos, aunque quedarán sin combinaciones.</li>
              <li>Los sorteos registrados.</li>
            </ul>
            <p className="modal-info__warn">Esta acción no se puede deshacer.</p>
          </div>
        </ModalConfirmar>
      )}

      {combinacionEliminar && (
        <ModalConfirmar
          titulo="¿Eliminar esta combinación?"
          textoConfirmar="Sí, eliminar"
          procesando={eliminandoIndividual}
          onConfirmar={confirmarEliminarIndividual}
          onCancelar={() => setCombinacionEliminar(null)}
        >
          <p className="modal-description">
            Vas a eliminar{" "}
            <strong>
              {codigosCombinaciones[combinacionEliminar.id] ||
                "esta combinación"}
            </strong>
            .
          </p>
          <div className="modal-info">
            <p>Se eliminará únicamente esta combinación.</p>
            <p className="modal-info__keep">
              Las demás combinaciones, los sorteos y los ciclos se conservarán.
            </p>
            <p className="modal-info__warn">
              También se quitará su asociación de los ciclos. Esta acción no se
              puede deshacer.
            </p>
          </div>
        </ModalConfirmar>
      )}

      {modalEliminarSorteoAbierto && sorteoActual && (
        <ModalConfirmar
          titulo="¿Eliminar este sorteo?"
          textoConfirmar="Sí, eliminar sorteo"
          procesando={eliminandoSorteo}
          onConfirmar={confirmarEliminarSorteo}
          onCancelar={() => setModalEliminarSorteoAbierto(false)}
        >
          <p className="modal-description">
            Vas a eliminar el resultado oficial del día{" "}
            <strong>{formatearFecha(sorteoActual.fecha_sorteo)}</strong>.
          </p>
          <div className="modal-info">
            <p>Esta acción eliminará únicamente el sorteo seleccionado.</p>
            <p className="modal-info__keep">Tus combinaciones se conservarán.</p>
            <p className="modal-info__warn">Esta acción no se puede deshacer.</p>
          </div>
        </ModalConfirmar>
      )}

      <Modal
        titulo="Registrar combinación"
        abierto={modal === "combinacion"}
        onCerrar={() => setModal("")}
      >
        <form onSubmit={guardarCombinacion} className="combination-form">
          <SelectorBolas
            titulo="Selecciona 5 números"
            total={5}
            maximo={50}
            seleccionados={numeros}
            onChange={setNumeros}
          />
          <SelectorBolas
            titulo="Selecciona 2 estrellas"
            total={2}
            maximo={12}
            seleccionados={estrellas}
            onChange={setEstrellas}
            tipo="estrella"
          />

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
            disabled={guardandoCombinacion}
            style={{ marginTop: "1rem" }}
          >
            {guardandoCombinacion ? "Guardando..." : "Guardar combinación"}
          </button>
        </form>
      </Modal>

      <Modal
        titulo="Resultado oficial"
        abierto={modal === "sorteo"}
        onCerrar={() => setModal("")}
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

          <SelectorBolas
            titulo="Selecciona los 5 números ganadores"
            total={5}
            maximo={50}
            seleccionados={numerosGanadores}
            onChange={setNumerosGanadores}
          />
          <SelectorBolas
            titulo="Selecciona las 2 estrellas ganadoras"
            total={2}
            maximo={12}
            seleccionados={estrellasGanadoras}
            onChange={setEstrellasGanadoras}
            tipo="estrella"
          />

          <div className="results-form__actions">
            <button type="submit" disabled={guardandoSorteo}>
              {guardandoSorteo ? "Guardando..." : "Guardar resultado"}
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={limpiarFormularioSorteo}
            >
              Limpiar formulario
            </button>
          </div>
        </form>
      </Modal>
    </main>
  );
}

export default App;
