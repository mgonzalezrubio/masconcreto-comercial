// HU06 — Precio y forma de pago (RN010, RN021, RN025, RN026, RN027).
// Es la misma fórmula que aplica generar_cotizacion() en la base de datos:
// el frontend la usa para el cálculo en vivo y la base la vuelve a aplicar.
//
//   Valor neto     = valor base + prima de altura − descuento
//   Financiado     = valor neto × % a financiar        (0 si no financia)
//   Cuota inicial  = valor neto − financiado
//   Cuotas         = (cuota inicial − separación) repartida en N meses;
//                    el redondeo se ajusta en la última cuota.

/** Meses completos entre hoy y la fecha de entrega (mínimo 1). */
export function mesesHastaEntrega(fechaEntrega, hoy = new Date()) {
  const f = new Date(fechaEntrega + 'T12:00:00');
  let m = (f.getFullYear() - hoy.getFullYear()) * 12 + (f.getMonth() - hoy.getMonth());
  if (f.getDate() < hoy.getDate()) m -= 1;
  return Math.max(1, m);
}

/** Reglas del proyecto que usa el cálculo. */
export const reglasDe = (proyecto, esDirector = false) => ({
  separacion_minima: Number(proyecto.separacion_minima),
  pct_max_financiacion: Number(proyecto.pct_max_financiacion),
  pct_max_descuento: Number(proyecto.pct_max_descuento),
  max_meses: mesesHastaEntrega(proyecto.fecha_entrega),
  esDirector,
});

const miles = (n) => new Intl.NumberFormat('es-CO').format(Math.round(n));

/**
 * @param {object} p
 * @param {number} p.valorBase      Valor de la tipología
 * @param {number} p.prima          Prima de altura del piso
 * @param {number} p.descuento
 * @param {boolean} p.financia      ¿Va a financiar?
 * @param {number} p.pctFinanciar   % del valor neto que financia el banco
 * @param {number} p.separacion
 * @param {number} p.meses
 * @param {object} p.reglas         reglasDe(proyecto)
 */
export function calcularPlan({ valorBase, prima, descuento, financia, pctFinanciar, separacion, meses, reglas }) {
  const errores = {};
  const R = (n) => Math.round(Number(n) || 0);
  valorBase = R(valorBase);
  prima = R(prima);
  descuento = R(descuento);
  separacion = R(separacion);
  meses = Math.trunc(Number(meses) || 0);
  const pct = financia ? Number(pctFinanciar) || 0 : 0;

  // RN026 — descuento
  const topeDescuento = Math.round((valorBase * reglas.pct_max_descuento) / 100);
  if (descuento < 0) errores.descuento = 'El descuento no puede ser negativo.';
  else if (descuento >= valorBase) errores.descuento = 'El descuento no puede igualar el valor.';
  else if (descuento > topeDescuento && !reglas.esDirector) {
    errores.descuento = `Máximo $${miles(topeDescuento)} (${reglas.pct_max_descuento} %). Para más, pídelo a la Dirección comercial.`;
  }

  // RN025 — valor neto
  const neto = valorBase + prima - descuento;

  // RN027 — financiación
  if (financia && (pct <= 0 || pct > reglas.pct_max_financiacion)) {
    errores.pct = `Se puede financiar entre 1 % y ${reglas.pct_max_financiacion} % del valor neto.`;
  }
  const financiado = Math.round((neto * pct) / 100);
  const cuotaInicial = neto - financiado;

  // RN021 — separación y plazo
  if (meses < 1 || meses > reglas.max_meses) {
    errores.meses = `El plazo debe estar entre 1 y ${reglas.max_meses} meses (entrega del proyecto).`;
  }
  if (separacion < reglas.separacion_minima) {
    errores.separacion = `La separación mínima es de $${miles(reglas.separacion_minima)}.`;
  } else if (separacion >= cuotaInicial) {
    errores.separacion = 'La separación debe ser menor que la cuota inicial.';
  }

  // RN010 — cuotas mensuales
  const m = Math.max(1, meses);
  const aCuotas = cuotaInicial - separacion;
  const cuotaMensual = Math.floor(aCuotas / m);
  const ultimaCuota = aCuotas - cuotaMensual * (m - 1);
  const total = separacion + cuotaMensual * (m - 1) + ultimaCuota + financiado;

  return {
    valorBase, prima, descuento, topeDescuento, neto, financia, pctFinanciar: pct, financiado,
    cuotaInicial, pctCuotaInicial: 100 - pct, separacion, meses: m, aCuotas, cuotaMensual, ultimaCuota,
    total, cuadra: total === neto, errores, valido: Object.keys(errores).length === 0,
  };
}
