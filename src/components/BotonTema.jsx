import { useState } from "react";
import { Moon, Sun } from "lucide-react";

// El tema inicial lo pone index.html, antes de pintar la página
function BotonTema() {
  const [tema, setTema] = useState(document.documentElement.dataset.tema);
  const oscuro = tema === "oscuro";
  const Icono = oscuro ? Sun : Moon;
  const texto = oscuro ? "Modo claro" : "Modo oscuro";

  function cambiar() {
    const nuevo = oscuro ? "claro" : "oscuro";
    document.documentElement.dataset.tema = nuevo;
    localStorage.setItem("tema", nuevo);
    setTema(nuevo);
  }

  return (
    <button type="button" className="boton-tema" aria-label={texto} title={texto} onClick={cambiar}>
      <Icono size={20} aria-hidden="true" />
      <span>{texto}</span>
    </button>
  );
}

export default BotonTema;
