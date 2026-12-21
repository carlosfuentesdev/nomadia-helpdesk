/** Aviso visible en toda la demo: qué es real y qué no se puede hacer. */
export function DemoBanner() {
  return (
    <p className="border-b border-sky-200 bg-sky-50 px-4 py-2 text-center text-xs text-sky-900">
      Demo de solo lectura: correos ficticios con las clasificaciones que dio el modelo el 15/12/2026. Lo que muevas en el tablero no se guarda.
    </p>
  );
}
