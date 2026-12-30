import { useEffect, useState } from "react";
import { supabase } from "./supabase";

/* Inicio de sesión, registro y cambio de contraseña */

function useAvisos(errorInicial = "") {
  const [error, setError] = useState(errorInicial);
  const [mensaje, setMensaje] = useState("");

  useEffect(() => {
    if (!error && !mensaje) return undefined;
    const temporizador = window.setTimeout(() => {
      setError("");
      setMensaje("");
    }, 5000);
    return () => window.clearTimeout(temporizador);
  }, [error, mensaje]);

  function limpiar() {
    setError("");
    setMensaje("");
  }

  return { error, mensaje, setError, setMensaje, limpiar };
}

export function NuevaPassword({ onListo }) {
  const [password, setPassword] = useState("");
  const [mostrar, setMostrar] = useState(false);
  const { error, setError, limpiar } = useAvisos();

  async function cambiar(e) {
    e.preventDefault();
    limpiar();

    if (password.length < 6) {
      setError("La nueva contraseña debe tener al menos 6 caracteres.");
      return;
    }

    try {
      const { error: errorCambio } = await supabase.auth.updateUser({ password });
      if (errorCambio) throw errorCambio;
      onListo();
    } catch (err) {
      setError(err.message || "No se pudo actualizar la contraseña.");
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="logo">🔐</div>
        <h1>Nueva contraseña</h1>
        <p>Escribe la nueva contraseña para tu cuenta.</p>
        <form onSubmit={cambiar}>
          <label>Nueva contraseña</label>
          <input
            type={mostrar ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mínimo 6 caracteres"
            minLength={6}
            autoComplete="new-password"
            required
          />
          <button
            type="button"
            className="secondary-button"
            onClick={() => setMostrar(!mostrar)}
          >
            {mostrar ? "Ocultar contraseña" : "Mostrar contraseña"}
          </button>
          <button type="submit">Guardar nueva contraseña</button>
        </form>
        {error && <p className="error">{error}</p>}
      </section>
    </main>
  );
}

export function Acceso({ errorInicial }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [registro, setRegistro] = useState(false);
  const [mostrar, setMostrar] = useState(false);
  const { error, mensaje, setError, setMensaje, limpiar } =
    useAvisos(errorInicial);

  async function autenticar(e) {
    e.preventDefault();
    limpiar();

    if (password.length < 6) {
      setError("La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    try {
      const resultado = registro
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });

      if (resultado.error) throw resultado.error;
      if (registro && !resultado.data.session) {
        setMensaje("Cuenta creada. Revisa tu correo para confirmar el registro.");
      }
    } catch (err) {
      setError(err.message || "No se pudo completar la autenticación.");
    }
  }

  async function recuperar() {
    limpiar();
    if (!email.trim()) {
      setError("Introduce primero tu correo electrónico.");
      return;
    }

    try {
      const { error: errorEnvio } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        { redirectTo: window.location.origin },
      );
      if (errorEnvio) throw errorEnvio;
      setMensaje(
        "Te hemos enviado un enlace para cambiar tu contraseña. Revisa tu correo.",
      );
    } catch (err) {
      setError(err.message || "No se pudo enviar el correo de recuperación.");
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="logo">🎱</div>
        <h1>EuroMillones</h1>
        <p>Control de combinaciones y ciclos</p>
        <form onSubmit={autenticar}>
          <label>Correo electrónico</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="correo@ejemplo.com"
            autoComplete="email"
            required
          />
          <label>Contraseña</label>
          <input
            type={mostrar ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mínimo 6 caracteres"
            minLength={6}
            autoComplete={registro ? "new-password" : "current-password"}
            required
          />
          <button
            type="button"
            className="secondary-button"
            onClick={() => setMostrar(!mostrar)}
          >
            {mostrar ? "Ocultar contraseña" : "Mostrar contraseña"}
          </button>
          <button type="submit">
            {registro ? "Crear cuenta" : "Iniciar sesión"}
          </button>
        </form>
        {!registro && (
          <button type="button" className="secondary-button" onClick={recuperar}>
            He olvidado mi contraseña
          </button>
        )}
        <button
          type="button"
          className="secondary-button"
          onClick={() => {
            setRegistro(!registro);
            limpiar();
          }}
        >
          {registro ? "Ya tengo una cuenta" : "Crear una cuenta nueva"}
        </button>
        {error && <p className="error">{error}</p>}
        {mensaje && <p className="success">{mensaje}</p>}
      </section>
    </main>
  );
}
