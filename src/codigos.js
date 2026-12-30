// Código visible de cada combinación (C001, P001...), por orden de creación.
// El id desempata las que se guardaron en el mismo instante.
export function calcularCodigos(combinaciones, letra) {
  const ordenadas = [...combinaciones].sort((a, b) => {
    const fechaA = new Date(a.created_at || 0).getTime();
    const fechaB = new Date(b.created_at || 0).getTime();
    if (fechaA !== fechaB) return fechaA - fechaB;
    return String(a.id).localeCompare(String(b.id));
  });

  return Object.fromEntries(
    ordenadas.map((item, i) => [item.id, `${letra}${String(i + 1).padStart(3, "0")}`]),
  );
}
