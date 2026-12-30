// Código visible de cada combinación (C001, P001...).
// Manda el número fijo de la base de datos (supabase/codigos_fijos.sql);
// mientras no exista, se numera por orden de creación y el id desempata.
export function calcularCodigos(combinaciones, letra) {
  const ordenadas = [...combinaciones].sort((a, b) => {
    const fechaA = new Date(a.created_at || 0).getTime();
    const fechaB = new Date(b.created_at || 0).getTime();
    if (fechaA !== fechaB) return fechaA - fechaB;
    return String(a.id).localeCompare(String(b.id));
  });

  return Object.fromEntries(
    ordenadas.map((item, i) => [
      item.id,
      `${letra}${String(item.codigo_num ?? i + 1).padStart(3, "0")}`,
    ]),
  );
}
