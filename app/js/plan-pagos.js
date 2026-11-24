// HU06 — Cálculo del plan de pagos (RN010, RN021).
// Es la misma fórmula que aplica generar_cotizacion() en la base de datos:
// el frontend la usa para mostrar el cálculo en vivo y la base la vuelve a
// aplicar y validar al generar.

/** Meses completos entre hoy y la fecha de entrega (mínimo 1). */
export function mesesHastaEntrega(fechaEntrega, hoy = new Date()) {
  const f = new Date(fechaEntrega + 'T12:00:00');
  let m = (f.getFullYear() - hoy.getFullYear()) * 12 + (f.getMonth() - hoy.getMonth());
  if (f.getDate() < hoy.getDate()) m -= 1;
  return Math.max(1, m);
}

/**
 * @param {object} p
 * @param {number} p.precio       Precio del apartamento
 * @param {number} p.separacion   Valor de la separación
 * @param {number} p.pct          % de cuota inicial
 * @param {number} p.meses        Número de cuotas mensuales
 * @param {object} p.reglas       { pct_min, pct_max, separacion_minima, max_meses }
 */
export function calcularPlan({ precio, separacion, pct, meses, reglas }) {
  const errores = {};
  precio = Math.round(Number(precio) || 0);
  separacion = Math.round(Number(separacion) || 0);
  pct = Number(pct) || 0;
  meses = Math.trunc(Number(meses) || 0);

  if (pct < reglas.pct_min || pct > reglas.pct_max) {
    errores.pct = `La cuota inicial debe estar entre ${reglas.pct_min} % y ${reglas.pct_max} %.`;
  }
  if (meses < 1 || meses > reglas.max_meses) {
    errores.meses = `El plazo debe estar entre 1 y ${reglas.max_meses} meses (entrega del proyecto).`;
  }

  const cuotaInicial = Math.round((precio * pct) / 100);
  if (separacion < reglas.separacion_minima) {
    errores.separacion = `La separación mínima es de ${new Intl.NumberFormat('es-CO').format(reglas.separacion_minima)}.`;
  } else if (separacion >= cuotaInicial) {
    errores.separacion = 'La separación debe ser menor que la cuota inicial.';
  }

  const aFinanciar = cuotaInicial - separacion;
  const m = Math.max(1, meses);
  const cuotaMensual = Math.floor(aFinanciar / m);
  const ultimaCuota = aFinanciar - cuotaMensual * (m - 1);
  const saldo = precio - cuotaInicial;
  if (saldo < 0) errores.saldo = 'El saldo a financiar no puede ser negativo.';

  const total = separacion + cuotaMensual * (m - 1) + ultimaCuota + saldo;
  return {
    precio, separacion, pct, meses: m, cuotaInicial, aFinanciar, cuotaMensual, ultimaCuota, saldo,
    total, cuadra: total === precio, errores, valido: Object.keys(errores).length === 0,
  };
}
