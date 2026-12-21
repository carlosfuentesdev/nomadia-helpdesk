/** Aviso visible en toda la demo: qué es real y qué no se puede hacer. */
export function DemoBanner() {
  return (
    <p className="border-b border-sky-200 bg-sky-50 px-4 py-2 text-center text-xs text-sky-900">
      Demo con datos ficticios, ya clasificados por el modelo. Puedes mover tickets y corregir categorías; todo se restaura cada mañana.
    </p>
  );
}
