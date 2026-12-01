// HU05-CA2 — PDF de la cotización con jsPDF (datos tomados del snapshot).
import { dinero, numero, fecha, FORMAS_PAGO, TIPOS_ID } from './ui.js';

const VIOLETA = [52, 69, 155];   // azul del logo de Inversiones Más Concreto
const TINTA = [27, 25, 36];
const GRIS = [120, 116, 132];
const LINEA = [232, 229, 222];

// Logo de la empresa para el encabezado (se carga una vez; si falla, el PDF sale sin logo)
let LOGO = null;
try {
  const r = await fetch(new URL('../img/logo-masconcreto.png', import.meta.url));
  if (r.ok) {
    const b = await r.blob();
    LOGO = await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(b); });
  }
} catch { /* sin logo */ }

export const numeroCotizacion = (c) => `${String(c.numero).padStart(4, '0')}-v${c.version}`;

function crear(cot) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const s = cot.snapshot;
  const P = s.proyecto, A = s.apartamento, C = s.cliente;
  const W = 210, M = 16;

  // Encabezado: logo de la empresa en recuadro blanco + datos de la cotización
  doc.setFillColor(...VIOLETA); doc.rect(0, 0, W, 40, 'F');
  doc.setFillColor(100, 120, 200); doc.circle(W + 4, -12, 30, 'F');
  if (LOGO) {
    doc.setFillColor(255, 255, 255); doc.roundedRect(M, 7, 70, 26, 3, 3, 'F');
    doc.addImage(LOGO, 'PNG', M + 4, 10.5, 62, 18);        // proporción del logo ≈ 3,45 : 1
  } else {
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
    doc.text('INVERSIONES MÁS CONCRETO S.A.S.', M, 22);
  }
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(20);
  doc.text('Cotización', W - M, 16, { align: 'right' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
  doc.text(`No. ${numeroCotizacion(cot)}  ·  ${fecha(cot.fecha + 'T12:00:00')}`, W - M, 23, { align: 'right' });
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
  doc.text(`${P.nombre} · ${P.ciudad}`, W - M, 31, { align: 'right' });

  let y = 50;
  const titulo = (t) => {
    doc.setTextColor(...VIOLETA); doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5);
    doc.text(t.toUpperCase(), M, y); y += 2.5;
    doc.setDrawColor(...LINEA); doc.setLineWidth(0.4); doc.line(M, y, W - M, y); y += 2;
  };
  const tabla2 = (filas) => {
    doc.autoTable({
      startY: y, margin: { left: M, right: M }, theme: 'plain',
      styles: { fontSize: 9.5, cellPadding: { top: 1.6, bottom: 1.6, left: 0, right: 2 }, textColor: TINTA },
      columnStyles: { 0: { textColor: GRIS, cellWidth: 38 }, 1: { fontStyle: 'bold', cellWidth: 52 }, 2: { textColor: GRIS, cellWidth: 38 }, 3: { fontStyle: 'bold' } },
      body: filas,
    });
    y = doc.lastAutoTable.finalY + 7;
  };

  titulo('Proyecto');
  tabla2([
    ['Proyecto', P.nombre, 'Constructora', P.constructora],
    ['Dirección', P.direccion, 'NIT', P.nit_constructora ?? '—'],
    ['Ciudad', P.ciudad, 'Entrega estimada', fecha(P.fecha_entrega + 'T12:00:00')],
  ]);

  titulo('Apartamento');
  tabla2([
    ['Apartamento', `No. ${A.numero} · Piso ${A.piso}`, 'Tipo', A.tipo],
    ['Área total', `${numero(A.area_m2)} m²`, 'Habitaciones / baños', `${A.habitaciones} / ${A.banos}`],
    ['Parqueadero', A.parqueadero ? 'Sí' : 'No', 'Cuarto útil', A.cuarto_util ? 'Sí' : 'No'],
  ]);

  titulo('Comprador');
  tabla2([
    ['Nombre', C.nombre, 'Identificación', `${TIPOS_ID[C.tipo_identificacion] ?? C.tipo_identificacion ?? ''} ${C.identificacion ?? ''}`],
    ['Teléfono', C.telefono, 'Correo', C.correo ?? '—'],
    ['Dir. residencia', C.dir_residencia ?? '—', 'Dir. oficina', C.dir_oficina || '—'],
  ]);

  // Precio y forma de pago — mismo formato de la constructora
  titulo('Precio y forma de pago');
  const n = cot.meses;
  const gris = [220, 217, 210];
  const negrita = { fontStyle: 'bold' };
  doc.autoTable({
    startY: y, margin: { left: M, right: M }, theme: 'grid',
    styles: { fontSize: 9.5, cellPadding: 2.6, textColor: TINTA, lineColor: [27, 25, 36], lineWidth: 0.25 },
    columnStyles: { 0: { cellWidth: 36 }, 1: { halign: 'right', cellWidth: 53 }, 2: { cellWidth: 38 }, 3: { halign: 'right' } },
    head: [[{ content: 'PRECIO Y FORMA DE PAGO', colSpan: 4, styles: { halign: 'center', fillColor: gris, textColor: TINTA, fontStyle: 'bold' } }]],
    body: [
      [{ content: 'Valor:', styles: negrita }, dinero(cot.valor_base), '¿Va a financiar?', { content: cot.financia ? 'SÍ' : 'NO', styles: { ...negrita, halign: 'center', fillColor: gris } }],
      ['Prima de altura:', dinero(cot.prima_altura), '% a financiar:', cot.financia ? `${numero(cot.pct_financiar)} %  ·  ${dinero(cot.saldo)}` : '—'],
      ['Descuento:', dinero(cot.descuento), { content: 'CUOTA INICIAL', styles: negrita }, { content: `${numero(cot.pct_cuota_inicial)} %  ·  ${dinero(cot.cuota_inicial)}`, styles: negrita }],
      [{ content: 'Valor neto:', styles: negrita }, { content: dinero(cot.precio), styles: negrita }, 'Financia con:', cot.financia ? (FORMAS_PAGO[cot.forma_pago_saldo] ?? cot.forma_pago_saldo) : 'Recursos propios'],
    ],
  });
  y = doc.lastAutoTable.finalY + 5;
  doc.autoTable({
    startY: y, margin: { left: M, right: M }, theme: 'striped',
    headStyles: { fillColor: VIOLETA, fontSize: 9.5 },
    styles: { fontSize: 9.5, cellPadding: 2.4, textColor: TINTA },
    alternateRowStyles: { fillColor: [242, 244, 251] },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right', fontStyle: 'bold' } },
    head: [['Plan de pagos', 'Detalle', 'Valor']],
    body: [
      ['Separación', 'Al firmar la separación', dinero(cot.separacion)],
      ['Cuotas mensuales', n > 1 ? `${n - 1} cuotas de ${dinero(cot.cuota_mensual)} + 1 de ${dinero(cot.ultima_cuota)}` : '1 cuota', dinero(cot.cuota_inicial - cot.separacion)],
      [{ content: `Cuota inicial (${numero(cot.pct_cuota_inicial)} %)`, styles: negrita }, 'Separación + cuotas mensuales', dinero(cot.cuota_inicial)],
      ['Saldo a la entrega', cot.financia ? `${FORMAS_PAGO[cot.forma_pago_saldo] ?? ''} (${numero(cot.pct_financiar)} %)` : 'Sin saldo: se paga todo con la cuota inicial', dinero(cot.saldo)],
    ],
    foot: [['Valor neto del apartamento', '', dinero(cot.precio)]],
    footStyles: { fillColor: TINTA, textColor: 255, fontSize: 10.5, halign: 'right' },
  });
  y = doc.lastAutoTable.finalY + 8;

  // Cronograma de cuotas (en hoja nueva si no cabe el título con algunas filas)
  if (y > 240) { doc.addPage(); y = 20; }
  titulo('Cronograma de la cuota inicial');
  const base = new Date(cot.fecha + 'T12:00:00');
  const filas = [['0', fecha(base), 'Separación', dinero(cot.separacion)]];
  for (let i = 1; i <= n; i++) {
    const f = new Date(base.getFullYear(), base.getMonth() + i, Math.min(base.getDate(), 28), 12);
    filas.push([String(i), fecha(f), i === n ? 'Última cuota' : 'Cuota mensual', dinero(i === n ? cot.ultima_cuota : cot.cuota_mensual)]);
  }
  doc.autoTable({
    startY: y, margin: { left: M, right: M }, theme: 'grid',
    headStyles: { fillColor: [232, 235, 247], textColor: VIOLETA, fontSize: 9 },
    styles: { fontSize: 8.8, cellPadding: 1.8, lineColor: LINEA, textColor: TINTA },
    columnStyles: { 0: { cellWidth: 12, halign: 'center' }, 3: { halign: 'right' } },
    head: [['#', 'Fecha estimada', 'Concepto', 'Valor']],
    body: filas,
  });

  // Pie de página en todas las hojas
  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    doc.setDrawColor(...LINEA); doc.line(M, 280, W - M, 280);
    doc.setFontSize(7.8); doc.setTextColor(...GRIS); doc.setFont('helvetica', 'normal');
    doc.text('Esta cotización no separa ni reserva el apartamento. Precio y disponibilidad sujetos a confirmación al momento de la separación.', M, 285);
    const pie = `Asesor: ${s.asesor?.nombre ?? '—'}${s.asesor?.correo ? ' · ' + s.asesor.correo : ''}${P.telefono ? '  ·  Sala de ventas ' + P.telefono : ''}`;
    doc.text(doc.splitTextToSize(pie, W - 2 * M - 26)[0], M, 289);
    doc.text(`Página ${i} de ${paginas}`, W - M, 289, { align: 'right' });
  }
  return doc;
}

export const nombreArchivo = (cot) => `Cotizacion-${numeroCotizacion(cot)}-${cot.snapshot.proyecto.nombre.replace(/\s+/g, '')}-Apto${cot.snapshot.apartamento.numero}.pdf`;
export const descargarPDF = (cot) => crear(cot).save(nombreArchivo(cot));
export function verPDF(cot) {
  const url = crear(cot).output('bloburl');
  window.open(url, '_blank', 'noopener');
}
export const pdfBase64 = (cot) => crear(cot).output('datauristring').split(',')[1];
