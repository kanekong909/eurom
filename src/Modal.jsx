function Modal({ titulo, abierto, onCerrar, children }) {
  if (!abierto) return null;

  return (
    <div className="modal-backdrop" role="presentation">
      <section
        className="modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        style={{ width: "min(720px, 100%)" }}
        onKeyDown={(e) => e.key === "Escape" && onCerrar()}
      >
        <div className="section-heading">
          <h2>{titulo}</h2>
          <button type="button" className="secondary-button" onClick={onCerrar} autoFocus>
            Cerrar
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

export default Modal;