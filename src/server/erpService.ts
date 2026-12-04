import {
  addLog,
  db,
  enqueueWorkEvent,
  getMeta,
} from './db.ts';
import {
  calculateCustomerRisk,
  calculateDocument,
  calculateStockDisponible,
  fsRound,
  generateReceipts,
  type CalcLineInput,
  type InvoiceOperation,
  type RegimenIVA,
  type TaxMethod,
} from '../utils/facturascriptsMath.ts';

export type ModuloDoc = 'sales' | 'purchase';
export type TipoDoc = 'Presupuesto' | 'Pedido' | 'Albaran' | 'Factura';

export interface CreateDocLinePayload {
  referencia: string;
  descripcion: string;
  cantidad: number;
  pvpunitario: number;
  coste?: number;
  dtopor?: number;
  dtopor2?: number;
  iva?: number;
  recargo?: number;
  irpf?: number;
  suplido?: boolean;
  productType?: 'normal' | 'second-hand' | 'travel';
}

export interface CreateDocPayload {
  modulo: ModuloDoc;
  tipodoc: TipoDoc;
  codserie: 'A' | 'R';
  codsujeto: string;
  operacion?: InvoiceOperation;
  codpago?: string;
  dtopor1?: number;
  dtopor2?: number;
  observaciones?: string;
  idfacturaRectificada?: number;
  codclienteRelacionado?: string;
  lines: CreateDocLinePayload[];
}

export function getCompanyRow(): {
  idempresa: number;
  nombre: string;
  nombrecorto: string;
  cifnif: string;
  regimeniva: RegimenIVA;
  codpais: string;
  coddivisa: string;
  direccion: string;
  ciudad: string;
  codpostal: string;
  email: string;
  telefono: string;
} {
  const row = db.prepare('SELECT * FROM empresas WHERE idempresa = 1').get() as Record<string, unknown> | undefined;
  if (!row) {
    throw new Error('Empresa principal no inicializada.');
  }
  return {
    idempresa: Number(row.idempresa),
    nombre: String(row.nombre),
    nombrecorto: String(row.nombrecorto),
    cifnif: String(row.cifnif),
    regimeniva: String(row.regimeniva) as RegimenIVA,
    codpais: String(row.codpais),
    coddivisa: String(row.coddivisa),
    direccion: String(row.direccion),
    ciudad: String(row.ciudad),
    codpostal: String(row.codpostal),
    email: String(row.email),
    telefono: String(row.telefono),
  };
}

export function computeClientLiveRisk(codcliente: string): {
  invoicesRisk: number;
  deliveryNotesRisk: number;
  ordersRisk: number;
  totalRisk: number;
} {
  const unpaid = db
    .prepare("SELECT COALESCE(SUM(total), 0) AS total FROM documentos WHERE modulo = 'sales' AND tipodoc = 'Factura' AND codsujeto = ? AND pagada = 0")
    .get(codcliente) as { total: number };

  const paidRec = db
    .prepare(
      `SELECT COALESCE(SUM(r.importe), 0) AS total
       FROM recibos r
       JOIN documentos d ON d.iddoc = r.iddoc
       WHERE d.modulo = 'sales' AND d.tipodoc = 'Factura' AND d.codsujeto = ? AND d.pagada = 0 AND r.pagado = 1`
    )
    .get(codcliente) as { total: number };

  const alb = db
    .prepare("SELECT COALESCE(SUM(total), 0) AS total FROM documentos WHERE modulo = 'sales' AND tipodoc = 'Albaran' AND codsujeto = ? AND editable = 1")
    .get(codcliente) as { total: number };

  const ped = db
    .prepare("SELECT COALESCE(SUM(total), 0) AS total FROM documentos WHERE modulo = 'sales' AND tipodoc = 'Pedido' AND codsujeto = ? AND editable = 1")
    .get(codcliente) as { total: number };

  const risk = calculateCustomerRisk({
    unpaidInvoicesTotal: Number(unpaid.total || 0),
    paidReceiptsOnUnpaidInvoices: Number(paidRec.total || 0),
    editableDeliveryNotesTotal: Number(alb.total || 0),
    editableOrdersTotal: Number(ped.total || 0),
  });

  return {
    invoicesRisk: risk.invoicesRisk,
    deliveryNotesRisk: fsRound(Number(alb.total || 0), 2),
    ordersRisk: fsRound(Number(ped.total || 0), 2),
    totalRisk: risk.totalRisk,
  };
}

function getPrefixForType(modulo: ModuloDoc, tipodoc: TipoDoc): string {
  if (modulo === 'sales') {
    if (tipodoc === 'Presupuesto') return 'PRE';
    if (tipodoc === 'Pedido') return 'PED';
    if (tipodoc === 'Albaran') return 'ALB';
    return 'FAC';
  }
  if (tipodoc === 'Presupuesto') return 'PPR';
  if (tipodoc === 'Pedido') return 'PDP';
  if (tipodoc === 'Albaran') return 'ALP';
  return 'PRV';
}

function createAccountingEntryForInvoice(params: {
  modulo: ModuloDoc;
  codigo: string;
  fecha: string;
  nombreSujeto: string;
  operacion: InvoiceOperation;
  neto: number;
  totaliva: number;
  totalrecargo: number;
  totalirpf: number;
  totalsuplidos: number;
  total: number;
  ivaBuckets: { iva: number; neto: number }[];
}): number {
  const nextNumRow = db.prepare('SELECT COALESCE(MAX(numero), 0) + 1 AS nextNum FROM asientos').get() as {
    nextNum: number;
  };
  const numero = Number(nextNumRow.nextNum);
  const concepto =
    params.modulo === 'sales'
      ? `Factura Venta ${params.codigo} - ${params.nombreSujeto}`
      : `Factura Compra ${params.codigo} - ${params.nombreSujeto}`;

  const seatRes = db
    .prepare('INSERT INTO asientos (numero, fecha, concepto, importe, editable, doc_codigo) VALUES (?, ?, ?, ?, 1, ?)')
    .run(numero, params.fecha, concepto, Math.abs(params.total), params.codigo);
  const idasiento = Number(seatRes.lastInsertRowid);

  const insertPartida = db.prepare(
    'INSERT INTO partidas (idasiento, codsubcuenta, concepto, debe, haber) VALUES (?, ?, ?, ?, ?)'
  );

  if (params.modulo === 'sales') {
    insertPartida.run(idasiento, '4300000000', params.nombreSujeto, params.total, 0);
    insertPartida.run(idasiento, '7000000000', `Ventas ${params.codigo}`, 0, fsRound(params.neto + params.totalsuplidos));
    const taxSum = fsRound(params.totaliva + params.totalrecargo);
    if (taxSum !== 0) {
      insertPartida.run(idasiento, '4770000021', `IVA repercutido ${params.codigo}`, 0, taxSum);
    }
    if (params.totalirpf !== 0) {
      insertPartida.run(idasiento, '4751000000', `Retención IRPF ${params.codigo}`, params.totalirpf, 0);
    }
  } else {
    insertPartida.run(idasiento, '6000000000', `Compras ${params.codigo}`, fsRound(params.neto + params.totalsuplidos), 0);
    const isAutoReverse =
      params.operacion === 'INTRA_COMMUNITY' ||
      params.operacion === 'INTRA_COMMUNITY_SERVICES' ||
      params.operacion === 'REVERSE_CHARGE';
    if (isAutoReverse) {
      const autoTax = fsRound(
        params.ivaBuckets.reduce((acc, b) => acc + (b.neto * b.iva) / 100, 0),
        2
      );
      if (autoTax !== 0) {
        insertPartida.run(idasiento, '4720000021', `IVA soportado autorepercutido ${params.codigo}`, autoTax, 0);
        insertPartida.run(idasiento, '4770000021', `IVA repercutido autorepercutido ${params.codigo}`, 0, autoTax);
      }
    } else if (params.totaliva !== 0) {
      insertPartida.run(idasiento, '4720000021', `IVA soportado ${params.codigo}`, params.totaliva, 0);
    }
    if (params.totalirpf !== 0) {
      insertPartida.run(idasiento, '4751000000', `Retención IRPF ${params.codigo}`, 0, params.totalirpf);
    }
    insertPartida.run(idasiento, '4000000000', params.nombreSujeto, 0, params.total);
  }

  db.exec(`
    UPDATE subcuentas SET
      debe = COALESCE((SELECT SUM(debe) FROM partidas WHERE partidas.codsubcuenta = subcuentas.codsubcuenta), 0),
      haber = COALESCE((SELECT SUM(haber) FROM partidas WHERE partidas.codsubcuenta = subcuentas.codsubcuenta), 0),
      saldo = COALESCE((SELECT SUM(debe) - SUM(haber) FROM partidas WHERE partidas.codsubcuenta = subcuentas.codsubcuenta), 0);
  `);

  return idasiento;
}

export function createDocumentTransaction(payload: CreateDocPayload): {
  iddoc: number;
  codigo: string;
  total: number;
  receiptsCreated: number;
} {
  if (payload.modulo !== 'sales' && payload.modulo !== 'purchase') {
    throw new Error('Módulo de documento inválido.');
  }
  if (!['Presupuesto', 'Pedido', 'Albaran', 'Factura'].includes(payload.tipodoc)) {
    throw new Error('Tipo de documento inválido.');
  }
  if (payload.modulo === 'purchase' && payload.tipodoc !== 'Factura') {
    throw new Error('En Compras solo se registran facturas de compra o gasto.');
  }
  if (payload.codserie !== 'A' && payload.codserie !== 'R') {
    throw new Error('Serie de documento inválida.');
  }
  if (!payload.lines || payload.lines.length === 0) {
    throw new Error('El documento debe incluir al menos una línea.');
  }

  const company = getCompanyRow();
  const taxMethod = (getMeta('tax_method', 'classic') as TaxMethod) || 'classic';
  const subjectTable = payload.modulo === 'sales' ? 'clientes' : 'proveedores';
  const subjectCol = payload.modulo === 'sales' ? 'codcliente' : 'codproveedor';
  const subject = db
    .prepare(`SELECT * FROM ${subjectTable} WHERE ${subjectCol} = ?`)
    .get(payload.codsujeto) as Record<string, unknown> | undefined;

  if (!subject) {
    throw new Error(`${payload.modulo === 'sales' ? 'Cliente' : 'Proveedor'} no encontrado.`);
  }

  const codpago = payload.codpago || String(subject.codpago || 'CONT');
  const codclienteRelacionado =
    payload.modulo === 'purchase' ? String(payload.codclienteRelacionado || '').trim() : '';
  if (codclienteRelacionado) {
    const linkedClient = db
      .prepare('SELECT codcliente FROM clientes WHERE codcliente = ?')
      .get(codclienteRelacionado) as { codcliente: string } | undefined;
    if (!linkedClient) {
      throw new Error('Cliente asociado no encontrado.');
    }
  }
  const pagoRow = db.prepare('SELECT * FROM formaspago WHERE codpago = ?').get(codpago) as
    | { plazos: number; dias_vencimiento: number; pagado_defecto: number }
    | undefined;

  const calcLines: CalcLineInput[] = payload.lines.map((line, idx) => ({
    id: String(idx + 1),
    referencia: line.referencia,
    cantidad: Number(line.cantidad),
    pvpunitario: Number(line.pvpunitario),
    coste: Number(line.coste ?? 0),
    dtopor: Number(line.dtopor ?? 0),
    dtopor2: Number(line.dtopor2 ?? 0),
    iva: Number(line.iva ?? 21),
    recargo: Number(line.recargo ?? 0),
    irpf: Number(line.irpf ?? 0),
    suplido: Boolean(line.suplido),
    productType: line.productType ?? 'normal',
  }));

  const calcRes = calculateDocument({
    kind: payload.modulo,
    isSpanishCompany: company.codpais === 'ESP',
    companyRegimen: company.regimeniva,
    subjectRegimen: String(subject.regimeniva || 'General') as RegimenIVA,
    operacion: payload.operacion ?? 'NONE',
    serieTipo: payload.codserie === 'R' ? 'R' : 'A',
    dtopor1: Number(payload.dtopor1 ?? 0),
    dtopor2: Number(payload.dtopor2 ?? 0),
    tasaconv: 1,
    taxMethod,
    decimals: 2,
    lines: calcLines,
  });

  const now = new Date();
  const fecha = now.toISOString().slice(0, 10);
  const hora = now.toISOString().slice(11, 19);
  const year = fecha.slice(0, 4);

  db.exec('BEGIN');
  try {
    const seqRow = db
      .prepare('SELECT COALESCE(MAX(numero), 0) + 1 AS nextNum FROM documentos WHERE modulo = ? AND tipodoc = ? AND codserie = ?')
      .get(payload.modulo, payload.tipodoc, payload.codserie) as { nextNum: number };
    const numero = Number(seqRow.nextNum);
    const prefix = getPrefixForType(payload.modulo, payload.tipodoc);
    const codigo = `${prefix}${year}${payload.codserie}${numero}`;

    const isInvoice = payload.tipodoc === 'Factura';
    const isPaidDefault = isInvoice && pagoRow?.pagado_defecto === 1 ? 1 : 0;

    let idasiento: number | null = null;
    if (isInvoice) {
      idasiento = createAccountingEntryForInvoice({
        modulo: payload.modulo,
        codigo,
        fecha,
        nombreSujeto: String(subject.nombre),
        operacion: payload.operacion ?? 'NONE',
        neto: calcRes.neto,
        totaliva: calcRes.totaliva,
        totalrecargo: calcRes.totalrecargo,
        totalirpf: calcRes.totalirpf,
        totalsuplidos: calcRes.totalsuplidos,
        total: calcRes.total,
        ivaBuckets: calcRes.ivaBuckets.map((b) => ({ iva: b.iva, neto: b.neto })),
      });
    }

    const docRes = db
      .prepare(
        `INSERT INTO documentos (
          modulo, tipodoc, codigo, numero, codserie, fecha, hora, codsujeto, nombre_sujeto, cifnif, regimen_sujeto,
          operacion, codpago, dtopor1, dtopor2, tax_method, netosindto, neto, totaliva, totalrecargo, totalirpf, totalsuplidos,
          totalcoste, totalbeneficio, total, editable, pagada, idfactura_rectificada, observaciones, idasiento, codcliente_relacionado
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        payload.modulo,
        payload.tipodoc,
        codigo,
        numero,
        payload.codserie,
        fecha,
        hora,
        payload.codsujeto,
        String(subject.nombre),
        String(subject.cifnif || ''),
        String(subject.regimeniva || 'General'),
        payload.operacion ?? 'NONE',
        codpago,
        Number(payload.dtopor1 ?? 0),
        Number(payload.dtopor2 ?? 0),
        taxMethod,
        calcRes.netosindto,
        calcRes.neto,
        calcRes.totaliva,
        calcRes.totalrecargo,
        calcRes.totalirpf,
        calcRes.totalsuplidos,
        calcRes.totalcoste,
        calcRes.totalbeneficio,
        calcRes.total,
        isInvoice ? 0 : 1,
        isPaidDefault,
        payload.idfacturaRectificada ?? null,
        payload.observaciones ?? '',
        idasiento,
        codclienteRelacionado
      );

    const iddoc = Number(docRes.lastInsertRowid);

    const insertLine = db.prepare(
      `INSERT INTO lineas_documentos (
        iddoc, orden, referencia, descripcion, cantidad, pvpunitario, coste, dtopor, dtopor2, iva, recargo, irpf, suplido, product_type, pvpsindto, pvptotal
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const updateStock = db.prepare(
      'UPDATE productos SET stockfis = ?, reservada = ?, disponible = ? WHERE referencia = ? AND nostock = 0'
    );

    payload.lines.forEach((rawLine, idx) => {
      const comp = calcRes.lines[idx];
      insertLine.run(
        iddoc,
        idx + 1,
        rawLine.referencia,
        rawLine.descripcion,
        Number(rawLine.cantidad),
        Number(rawLine.pvpunitario),
        Number(rawLine.coste ?? 0),
        Number(rawLine.dtopor ?? 0),
        Number(rawLine.dtopor2 ?? 0),
        comp.effectiveIva,
        comp.effectiveRecargo,
        Number(rawLine.irpf ?? 0),
        rawLine.suplido ? 1 : 0,
        rawLine.productType ?? 'normal',
        fsRound(comp.pvpsindto, 2),
        fsRound(comp.pvptotal, 2)
      );

      // Movimiento real de stock (Pedido reserva, Albarán/Factura descuenta o suma en compras)
      const prod = db.prepare('SELECT stockfis, reservada, nostock FROM productos WHERE referencia = ?').get(rawLine.referencia) as
        | { stockfis: number; reservada: number; nostock: number }
        | undefined;
      if (prod && prod.nostock === 0) {
        let newFis = Number(prod.stockfis);
        let newRes = Number(prod.reservada);
        const qty = Number(rawLine.cantidad);
        if (payload.modulo === 'sales') {
          if (payload.tipodoc === 'Pedido') {
            newRes = fsRound(newRes + qty, 4);
          } else if (payload.tipodoc === 'Albaran' || payload.tipodoc === 'Factura') {
            newFis = fsRound(newFis - qty, 4);
          }
        } else if (payload.tipodoc === 'Albaran' || payload.tipodoc === 'Factura') {
          newFis = fsRound(newFis + qty, 4);
        }
        updateStock.run(newFis, newRes, calculateStockDisponible(newFis, newRes), rawLine.referencia);
      }
    });

    let receiptsCreated = 0;
    if (isInvoice && calcRes.total > 0) {
      const plazos = pagoRow?.plazos || 1;
      const diasStep = pagoRow?.dias_vencimiento || 0;
      const receiptAmounts = generateReceipts(calcRes.total, plazos, 2);
      const insertRec = db.prepare(
        `INSERT INTO recibos (
          modulo, iddoc, codigo_doc, numero, codsujeto, nombre_sujeto, importe, fecha, vencimiento, pagado, fechapago, codpago
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      receiptAmounts.forEach((amount, idx) => {
        const due = new Date(now.getTime() + diasStep * (idx + 1) * 86400000).toISOString().slice(0, 10);
        insertRec.run(
          payload.modulo,
          iddoc,
          codigo,
          idx + 1,
          payload.codsujeto,
          String(subject.nombre),
          amount,
          fecha,
          due,
          isPaidDefault,
          isPaidDefault ? fecha : null,
          codpago
        );
        receiptsCreated++;
      });
    }

    addLog('audit', 'notice', `Documento ${codigo} (${payload.tipodoc}) creado por ${calcRes.total.toFixed(2)} €.`);
    enqueueWorkEvent('document.created', JSON.stringify({ codigo, tipodoc: payload.tipodoc, total: calcRes.total }));
    db.exec('COMMIT');

    return { iddoc, codigo, total: calcRes.total, receiptsCreated };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function stitchDocumentToNextStage(sourceIddoc: number, targetTipo: TipoDoc): {
  iddoc: number;
  codigo: string;
} {
  const src = db.prepare('SELECT * FROM documentos WHERE iddoc = ?').get(sourceIddoc) as Record<string, unknown> | undefined;
  if (!src) {
    throw new Error('Documento origen no encontrado.');
  }
  const srcLines = db
    .prepare('SELECT * FROM lineas_documentos WHERE iddoc = ? ORDER BY orden ASC')
    .all(sourceIddoc) as Record<string, unknown>[];

  const created = createDocumentTransaction({
    modulo: String(src.modulo) as ModuloDoc,
    tipodoc: targetTipo,
    codserie: (String(src.codserie) === 'R' ? 'R' : 'A'),
    codsujeto: String(src.codsujeto),
    operacion: String(src.operacion) as InvoiceOperation,
    codpago: String(src.codpago),
    dtopor1: Number(src.dtopor1),
    dtopor2: Number(src.dtopor2),
    codclienteRelacionado: String(src.codcliente_relacionado || ''),
    observaciones: `Generado desde ${String(src.codigo)}. ${String(src.observaciones || '')}`.trim(),
    lines: srcLines.map((l) => ({
      referencia: String(l.referencia),
      descripcion: String(l.descripcion),
      cantidad: Number(l.cantidad),
      pvpunitario: Number(l.pvpunitario),
      coste: Number(l.coste),
      dtopor: Number(l.dtopor),
      dtopor2: Number(l.dtopor2),
      iva: Number(l.iva),
      recargo: Number(l.recargo),
      irpf: Number(l.irpf),
      suplido: Number(l.suplido) === 1,
      productType: String(l.product_type) as 'normal' | 'second-hand' | 'travel',
    })),
  });

  db.prepare('UPDATE documentos SET editable = 0 WHERE iddoc = ?').run(sourceIddoc);
  addLog('audit', 'notice', `DocumentStitcher: ${String(src.codigo)} convertido en ${created.codigo}.`);
  return { iddoc: created.iddoc, codigo: created.codigo };
}
