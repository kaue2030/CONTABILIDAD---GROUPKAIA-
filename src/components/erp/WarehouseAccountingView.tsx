import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { apiRequest } from '../../api/client';

interface ProductItem {
  idproducto: number;
  referencia: string;
  descripcion: string;
  tipo: 'normal' | 'second-hand';
  codimpuesto: string;
  iva: number;
  coste: number;
  precio: number;
  margen: number;
  stockfis: number;
  reservada: number;
  disponible: number;
  nostock: number;
  priceWithTax: number;
}

interface AccountingData {
  subcuentas: { codsubcuenta: string; descripcion: string; debe: number; haber: number; saldo: number }[];
  asientos: {
    idasiento: number;
    numero: number;
    fecha: string;
    concepto: string;
    importe: number;
    doc_codigo: string;
    partidas: { idpartida: number; codsubcuenta: string; concepto: string; debe: number; haber: number }[];
  }[];
}

interface CatalogData {
  impuestos: { codimpuesto: string; descripcion: string; iva: number; recargo: number }[];
  retenciones: { codretencion: string; descripcion: string; porcentaje: number }[];
  series: { codserie: string; descripcion: string; tipo: string }[];
  formaspago: { codpago: string; descripcion: string; plazos: number; dias_vencimiento: number }[];
}

export default function WarehouseAccountingView({ mode }: { mode: 'warehouse' | 'accounting' }) {
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [accounting, setAccounting] = useState<AccountingData | null>(null);
  const [catalogs, setCatalogs] = useState<CatalogData | null>(null);
  const [accTab, setAccTab] = useState<'asientos' | 'subcuentas' | 'catalogs'>('asientos');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [prodForm, setProdForm] = useState({
    referencia: '',
    descripcion: '',
    tipo: 'normal' as 'normal' | 'second-hand',
    codimpuesto: 'IVA21',
    coste: 50,
    margen: 40,
    precio: 70,
    stockfis: 10,
    reservada: 0,
    nostock: false,
  });

  const loadData = useCallback(async () => {
    try {
      if (mode === 'warehouse') {
        const res = await apiRequest<ProductItem[]>('/api/products');
        setProducts(res);
      } else {
        const [acc, cat] = await Promise.all([
          apiRequest<AccountingData>('/api/accounting'),
          apiRequest<CatalogData>('/api/catalogs'),
        ]);
        setAccounting(acc);
        setCatalogs(cat);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error cargando datos.');
    }
  }, [mode]);

  useEffect(() => {
    setStatusMsg('');
    setErrorMsg('');
    loadData();
  }, [loadData]);

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      const res = await apiRequest<{ referencia: string; precio: number; priceWithTax: number; disponible: number }>(
        '/api/products',
        {
          method: 'POST',
          body: JSON.stringify(prodForm),
        }
      );
      setStatusMsg(
        `Producto ${res.referencia} guardado: PVP ${res.precio.toFixed(2)} € (con IVA ${res.priceWithTax.toFixed(2)} €) · Disponible: ${res.disponible}.`
      );
      setProdForm({
        referencia: '',
        descripcion: '',
        tipo: 'normal',
        codimpuesto: 'IVA21',
        coste: 50,
        margen: 40,
        precio: 70,
        stockfis: 10,
        reservada: 0,
        nostock: false,
      });
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error guardando producto.');
    }
  };

  if (mode === 'warehouse') {
    return (
      <div className="space-y-6">
        <div className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg px-6 py-4">
          <div className="text-xs text-[#6E7174] font-mono">Módulo Almacén · Producto, Variante y Stock</div>
          <h1 className="text-xl font-bold text-[#232323] mt-0.5 tracking-tight">Productos y control de stock</h1>
        </div>

        {statusMsg && (
          <div className="p-3 text-xs font-medium text-[#232323] bg-[#F4F4F4] border border-[#D5D3D3] rounded-md">
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div role="alert" className="p-3 text-xs font-medium text-[#F9F9F9] bg-[#232323] border border-[#111111] rounded-md">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
            <div className="px-5 py-3 bg-[#E7E5E5]/75 border-b border-[#D5D3D3]">
              <h2 className="text-sm font-semibold text-[#232323]">
                Catálogo y disponibilidad ({products.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#E7E5E5]/50 border-b border-[#D5D3D3] text-[#6E7174] font-semibold">
                  <tr>
                    <th className="py-2.5 px-3">Referencia</th>
                    <th className="py-2.5 px-3">Descripción</th>
                    <th className="py-2.5 px-3 text-right">Coste</th>
                    <th className="py-2.5 px-3 text-right">PVP Neto</th>
                    <th className="py-2.5 px-3 text-right">PVP + IVA</th>
                    <th className="py-2.5 px-3 text-right">Físico / Res.</th>
                    <th className="py-2.5 px-3 text-right">Disponible</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E5E5]">
                  {products.map((p) => (
                    <tr key={p.idproducto} className="even:bg-[#E7E5E5]/30 hover:bg-[#E7E5E5]/65 transition-colors">
                      <td className="py-2.5 px-3 font-mono font-semibold text-[#232323]">{p.referencia}</td>
                      <td className="py-2.5 px-3 text-[#232323]">
                        <div>{p.descripcion}</div>
                        <div className="text-[#6E7174] font-mono">
                          {p.tipo === 'second-hand' ? 'REBU 2ª mano' : 'Estándar'} · {p.codimpuesto}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#232323]">
                        {p.coste.toFixed(2)} €
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#232323]">
                        {p.precio.toFixed(2)} €
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#111111]">
                        {p.priceWithTax.toFixed(2)} €
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#6E7174]">
                        {p.nostock ? 'Servicio' : `${p.stockfis} / ${p.reservada}`}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#232323]">
                        {p.nostock ? '∞' : p.disponible}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <form onSubmit={handleSaveProduct} className="lg:col-span-4 bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden text-xs">
            <div className="px-5 py-3 bg-[#E7E5E5]/75 border-b border-[#D5D3D3]">
              <h3 className="text-sm font-semibold text-[#232323]">Nuevo / Actualizar artículo</h3>
            </div>
            <div className="p-5 space-y-3">
              <div>
                <label htmlFor="pr-ref" className="block text-[#6E7174] mb-1">
                  Referencia
                </label>
                <input
                  id="pr-ref"
                  type="text"
                  required
                  value={prodForm.referencia}
                  onChange={(e) => setProdForm((p) => ({ ...p, referencia: e.target.value }))}
                  className="w-full px-3 py-2 font-mono border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                />
              </div>
              <div>
                <label htmlFor="pr-desc" className="block text-[#6E7174] mb-1">
                  Descripción
                </label>
                <input
                  id="pr-desc"
                  type="text"
                  required
                  value={prodForm.descripcion}
                  onChange={(e) => setProdForm((p) => ({ ...p, descripcion: e.target.value }))}
                  className="w-full px-3 py-2 border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pr-tipo" className="block text-[#6E7174] mb-1">
                    Tipo
                  </label>
                  <select
                    id="pr-tipo"
                    value={prodForm.tipo}
                    onChange={(e) => setProdForm((p) => ({ ...p, tipo: e.target.value as 'normal' | 'second-hand' }))}
                    className="w-full px-2.5 py-2 border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                  >
                    <option value="normal">Estándar</option>
                    <option value="second-hand">2ª Mano (REBU)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="pr-tax" className="block text-[#6E7174] mb-1">
                    Impuesto
                  </label>
                  <select
                    id="pr-tax"
                    value={prodForm.codimpuesto}
                    onChange={(e) => setProdForm((p) => ({ ...p, codimpuesto: e.target.value }))}
                    className="w-full px-2.5 py-2 border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                  >
                    <option value="IVA21">IVA 21%</option>
                    <option value="IVA10">IVA 10%</option>
                    <option value="IVA4">IVA 4%</option>
                    <option value="IVA0">IVA 0%</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="pr-cost" className="block text-[#6E7174] mb-1">
                    Coste €
                  </label>
                  <input
                    id="pr-cost"
                    type="number"
                    step="0.01"
                    value={prodForm.coste}
                    onChange={(e) => setProdForm((p) => ({ ...p, coste: Number(e.target.value) || 0 }))}
                    className="w-full px-2 py-2 font-mono tabular-nums border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                  />
                </div>
                <div>
                  <label htmlFor="pr-marg" className="block text-[#6E7174] mb-1">
                    Margen %
                  </label>
                  <input
                    id="pr-marg"
                    type="number"
                    step="0.1"
                    value={prodForm.margen}
                    onChange={(e) => setProdForm((p) => ({ ...p, margen: Number(e.target.value) || 0 }))}
                    className="w-full px-2 py-2 font-mono tabular-nums border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                  />
                </div>
                <div>
                  <label htmlFor="pr-pvp" className="block text-[#6E7174] mb-1">
                    PVP manual
                  </label>
                  <input
                    id="pr-pvp"
                    type="number"
                    step="0.01"
                    value={prodForm.precio}
                    onChange={(e) => setProdForm((p) => ({ ...p, precio: Number(e.target.value) || 0 }))}
                    className="w-full px-2 py-2 font-mono tabular-nums border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pr-stk" className="block text-[#6E7174] mb-1">
                    Stock físico
                  </label>
                  <input
                    id="pr-stk"
                    type="number"
                    value={prodForm.stockfis}
                    onChange={(e) => setProdForm((p) => ({ ...p, stockfis: Number(e.target.value) || 0 }))}
                    className="w-full px-2.5 py-2 font-mono tabular-nums border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                  />
                </div>
                <div>
                  <label htmlFor="pr-res" className="block text-[#6E7174] mb-1">
                    Reservado
                  </label>
                  <input
                    id="pr-res"
                    type="number"
                    value={prodForm.reservada}
                    onChange={(e) => setProdForm((p) => ({ ...p, reservada: Number(e.target.value) || 0 }))}
                    className="w-full px-2.5 py-2 font-mono tabular-nums border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-[#232323]">
                <input
                  type="checkbox"
                  checked={prodForm.nostock}
                  onChange={(e) => setProdForm((p) => ({ ...p, nostock: e.target.checked }))}
                  className="accent-[#111111]"
                />
                <span>Artículo sin control de stock (servicio)</span>
              </label>
              <button
                type="submit"
                className="w-full px-4 py-2 text-xs font-semibold text-[#F9F9F9] bg-[#111111] hover:bg-[#000000] rounded-md whitespace-nowrap shrink-0 transition-colors"
              >
                Guardar artículo
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs text-[#6E7174] font-mono">Módulo Contabilidad · Libro Diario y PGC</div>
          <h1 className="text-xl font-bold text-[#232323] mt-0.5 tracking-tight">Contabilidad e impuestos</h1>
        </div>
        <div className="flex items-center gap-1 p-1 bg-[#E7E5E5] border border-[#D5D3D3] rounded-md">
          <button
            type="button"
            onClick={() => setAccTab('asientos')}
            className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
              accTab === 'asientos' ? 'bg-[#111111] text-[#F9F9F9] shadow-sm' : 'text-[#232323] hover:bg-[#F9F9F9]'
            }`}
          >
            Asientos ({accounting?.asientos.length ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setAccTab('subcuentas')}
            className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
              accTab === 'subcuentas' ? 'bg-[#111111] text-[#F9F9F9] shadow-sm' : 'text-[#232323] hover:bg-[#F9F9F9]'
            }`}
          >
            Subcuentas ({accounting?.subcuentas.length ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setAccTab('catalogs')}
            className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
              accTab === 'catalogs' ? 'bg-[#111111] text-[#F9F9F9] shadow-sm' : 'text-[#232323] hover:bg-[#F9F9F9]'
            }`}
          >
            Impuestos, Series y Pagos
          </button>
        </div>
      </div>

      {accTab === 'asientos' && accounting && (
        <div className="space-y-4">
          {accounting.asientos.map((seat) => (
            <div key={seat.idasiento} className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
              <div className="px-5 py-3 bg-[#E7E5E5]/75 border-b border-[#D5D3D3] flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-mono font-bold text-[#232323]">Asiento #{seat.numero}</span>
                  <span className="mx-2 text-[#6E7174]">·</span>
                  <span className="font-mono text-[#232323]">{seat.fecha}</span>
                  <span className="mx-2 text-[#6E7174]">·</span>
                  <span className="font-semibold text-[#232323]">{seat.concepto}</span>
                </div>
                <span className="font-mono tabular-nums font-bold text-[#111111] bg-[#F9F9F9] px-2 py-0.5 rounded border border-[#D5D3D3]">
                  {seat.importe.toFixed(2)} €
                </span>
              </div>
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#E7E5E5]/45 text-[#6E7174] border-b border-[#D5D3D3]">
                    <th className="py-2 px-5">Subcuenta</th>
                    <th className="py-2 px-3">Concepto partida</th>
                    <th className="py-2 px-3 text-right">Debe</th>
                    <th className="py-2 px-5 text-right">Haber</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E5E5] font-mono tabular-nums">
                  {seat.partidas.map((pt) => (
                    <tr key={pt.idpartida} className="even:bg-[#E7E5E5]/25 hover:bg-[#E7E5E5]/65 transition-colors">
                      <td className="py-2 px-5 font-semibold text-[#232323]">{pt.codsubcuenta}</td>
                      <td className="py-2 px-3 font-sans text-[#232323]">{pt.concepto}</td>
                      <td className="py-2 px-3 text-right text-[#232323]">{pt.debe > 0 ? `${pt.debe.toFixed(2)} €` : '—'}</td>
                      <td className="py-2 px-5 text-right text-[#232323]">{pt.haber > 0 ? `${pt.haber.toFixed(2)} €` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}

      {accTab === 'subcuentas' && accounting && (
        <div className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#E7E5E5]/75 border-b border-[#D5D3D3] text-[#232323] font-semibold">
                <tr>
                  <th className="py-2.5 px-4">Subcuenta</th>
                  <th className="py-2.5 px-3">Descripción PGC</th>
                  <th className="py-2.5 px-3 text-right">Debe</th>
                  <th className="py-2.5 px-3 text-right">Haber</th>
                  <th className="py-2.5 px-4 text-right">Saldo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E5E5] font-mono tabular-nums">
                {accounting.subcuentas.map((sub) => (
                  <tr key={sub.codsubcuenta} className="even:bg-[#E7E5E5]/30 hover:bg-[#E7E5E5]/65 transition-colors">
                    <td className="py-2.5 px-4 font-semibold text-[#232323]">{sub.codsubcuenta}</td>
                    <td className="py-2.5 px-3 font-sans text-[#232323]">{sub.descripcion}</td>
                    <td className="py-2.5 px-3 text-right text-[#232323]">{sub.debe.toFixed(2)} €</td>
                    <td className="py-2.5 px-3 text-right text-[#232323]">{sub.haber.toFixed(2)} €</td>
                    <td className="py-2.5 px-4 text-right font-semibold text-[#111111]">{sub.saldo.toFixed(2)} €</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {accTab === 'catalogs' && catalogs && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
            <div className="px-5 py-3 bg-[#E7E5E5]/75 border-b border-[#D5D3D3]">
              <h2 className="text-sm font-semibold text-[#232323]">Impuestos (EditImpuesto)</h2>
            </div>
            <div className="p-5">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#D5D3D3] text-[#6E7174]">
                    <th className="py-2">Código</th>
                    <th className="py-2">Descripción</th>
                    <th className="py-2 text-right">IVA</th>
                    <th className="py-2 text-right">Recargo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E5E5] font-mono tabular-nums">
                  {catalogs.impuestos.map((t) => (
                    <tr key={t.codimpuesto}>
                      <td className="py-2 font-semibold text-[#232323]">{t.codimpuesto}</td>
                      <td className="py-2 font-sans text-[#232323]">{t.descripcion}</td>
                      <td className="py-2 text-right text-[#232323]">{t.iva}%</td>
                      <td className="py-2 text-right text-[#232323]">{t.recargo}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
            <div className="px-5 py-3 bg-[#E7E5E5]/75 border-b border-[#D5D3D3]">
              <h2 className="text-sm font-semibold text-[#232323]">Retenciones IRPF y Formas de pago</h2>
            </div>
            <div className="p-5 space-y-5">
              <div>
                <h3 className="text-xs font-semibold text-[#6E7174] mb-2">Retenciones IRPF</h3>
                <ul className="divide-y divide-[#E7E5E5] text-xs">
                  {catalogs.retenciones.map((r) => (
                    <li key={r.codretencion} className="py-2 flex justify-between text-[#232323]">
                      <span>{r.descripcion}</span>
                      <span className="font-mono font-semibold tabular-nums">{r.porcentaje}%</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-[#6E7174] mb-2">Formas de pago y plazos</h3>
                <ul className="divide-y divide-[#E7E5E5] text-xs">
                  {catalogs.formaspago.map((fp) => (
                    <li key={fp.codpago} className="py-2 flex justify-between text-[#232323]">
                      <span>{fp.descripcion}</span>
                      <span className="font-mono text-[#6E7174] tabular-nums">
                        {fp.plazos} plazos · {fp.dias_vencimiento}d
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
