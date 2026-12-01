// Correo de la cotización (HU08) a través de la Edge Function "enviar-correo".
// La confirmación y el recordatorio de reuniones (HU10) son del sprint 2: ver el tag git "app-completa".
import { sb, sesion, funcion, datos } from './sb.js';
import { esc, dinero, numero, FORMAS_PAGO, correoValido } from './ui.js';
import { pdfBase64, nombreArchivo, numeroCotizacion } from './pdf-cotizacion.js';

function plantilla(titulo, cuerpo) {
  const p = sesion.proyecto ?? {};
  return `<!doctype html><html><body style="margin:0;background:#f4f3ef;font-family:Segoe UI,Arial,sans-serif;color:#1b1924">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
    <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e8e5de">
      <tr><td style="background:#34459b;padding:22px 28px;color:#fff">
        <div style="font-size:11px;letter-spacing:.12em;font-weight:700;opacity:.85">INVERSIONES MÁS CONCRETO S.A.S.</div>
        <div style="font-size:22px;font-weight:800;margin-top:4px">${esc(titulo)}</div>
        <div style="font-size:13px;opacity:.85;margin-top:2px">${esc(p.nombre ?? '')} · ${esc(p.ciudad ?? '')}</div>
      </td></tr>
      <tr><td style="padding:24px 28px;font-size:14.5px;line-height:1.6">${cuerpo}</td></tr>
      <tr><td style="padding:16px 28px;background:#faf9f6;border-top:1px solid #e8e5de;font-size:12px;color:#787484">
        ${esc(sesion.perfil?.nombre ?? '')} · Asesor comercial · ${esc(sesion.perfil?.correo ?? '')}<br>${esc(p.sala_ventas ?? '')}
      </td></tr>
    </table>
  </td></tr></table></body></html>`;
}

const fila = (k, v) => `<tr><td style="padding:6px 0;color:#787484;width:45%">${k}</td><td style="padding:6px 0;font-weight:700;text-align:right">${v}</td></tr>`;

export function enviarCorreo(cuerpo) {
  return funcion('enviar-correo', cuerpo);
}

// ------------------------------------------------------------ HU08
export async function enviarCotizacion(cot) {
  const cliente = datos(await sb.from('clientes').select('id,nombre,correo').eq('id', cot.cliente_id).single());
  if (!cliente.correo || !correoValido(cliente.correo)) {                    // HU08-CA2
    throw new Error('El cliente no tiene un correo válido registrado. Agrégalo en su ficha para continuar.');
  }
  const A = cot.snapshot.apartamento;
  const html = plantilla(`Tu cotización No. ${numeroCotizacion(cot)}`, `
    <p>Hola <b>${esc(cliente.nombre.split(' ')[0])}</b>,</p>
    <p>Gracias por tu interés en <b>${esc(cot.snapshot.proyecto.nombre)}</b>. Adjuntamos la cotización del apartamento que elegiste:</p>
    <table width="100%" style="border-collapse:collapse;margin:14px 0;font-size:14px">
      ${fila('Apartamento', `No. ${esc(A.numero)} · ${esc(A.tipo)}`)}
      ${fila('Área', `${numero(A.area_m2)} m²`)}
      ${fila('Valor', dinero(cot.valor_base))}
      ${fila('Prima de altura', dinero(cot.prima_altura))}
      ${Number(cot.descuento) ? fila('Descuento', `− ${dinero(cot.descuento)}`) : ''}
      ${fila('<b>Valor neto</b>', dinero(cot.precio))}
      ${fila(`Cuota inicial (${numero(cot.pct_cuota_inicial)} %)`, dinero(cot.cuota_inicial))}
      ${fila('Separación', dinero(cot.separacion))}
      ${fila('Cuotas mensuales', `${cot.meses} × ~${dinero(cot.cuota_mensual)}`)}
      ${fila(cot.financia ? `Financiado (${numero(cot.pct_financiar)} %)` : 'Financiación', cot.financia ? `${dinero(cot.saldo)} · ${esc(FORMAS_PAGO[cot.forma_pago_saldo])}` : 'No financia')}
    </table>
    <p>El detalle completo y el cronograma de pagos están en el PDF adjunto. Si quieres ajustar el apartamento o la forma de pago, responde este correo y te enviamos una nueva versión.</p>
    <p style="font-size:12.5px;color:#787484">Esta cotización no separa el apartamento; la disponibilidad se confirma al momento de la separación.</p>`);
  return enviarCorreo({
    tipo: 'cotizacion', para: cliente.correo, cliente_id: cliente.id, referencia_id: cot.id,
    asunto: `Cotización ${numeroCotizacion(cot)} · ${cot.snapshot.proyecto.nombre} · Apto ${A.numero}`,
    html, adjuntos: [{ nombre: nombreArchivo(cot), base64: pdfBase64(cot) }],
  });
}
