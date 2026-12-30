// Ventana de "¿seguro que quieres eliminar?"
function ModalConfirmar({
  titulo,
  children,
  textoConfirmar,
  procesando,
  onConfirmar,
  onCancelar,
}) {
  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={() => !procesando && onCancelar()}
    >
      <section
        className="modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-icon" aria-hidden="true">
          !
        </div>
        <h2 className="modal-title">{titulo}</h2>
        {children}
        <div className="modal-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={onCancelar}
            disabled={procesando}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="danger-button"
            onClick={onConfirmar}
            disabled={procesando}
          >
            {procesando ? "Eliminando..." : textoConfirmar}
          </button>
        </div>
      </section>
    </div>
  );
}

export default ModalConfirmar;
