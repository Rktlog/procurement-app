import { useMemo, useState } from 'react';
import { Printer, RefreshCw } from 'lucide-react';
import { wms, fmtDateTime, buttonPrimary, buttonPlain } from './api';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const keyOf = (l) => (l.sku ? `sku:${l.sku.toLowerCase()}` : `title:${l.title}|${l.variant_title}`);
const dayMonth = (d) => (d ? new Date(d).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

// Short means the quantity to pick is more than Shopify has on hand.
const shortBy = (l, qty) => (l.tracked && l.on_hand < qty ? qty - Math.max(l.on_hand, 0) : 0);
const stockText = (l, qty) => (!l.tracked ? 'Not tracked' : shortBy(l, qty) > 0 ? `Short by ${shortBy(l, qty)}` : 'In stock');

// What will be picked: the ticked orders, and only the chosen brands' lines.
function build(data, selected, brands) {
  const orders = [];
  for (const o of data.orders) {
    if (!selected.has(o.id)) continue;
    const lines = o.lines.filter((l) => brands.has(l.vendor));
    if (lines.length) orders.push({ ...o, lines });
  }
  const map = new Map();
  for (const o of orders) {
    for (const l of o.lines) {
      const k = keyOf(l);
      const row = map.get(k) || { ...l, qty: 0, orders: [] };
      row.qty += l.qty;
      if (!row.orders.includes(o.name)) row.orders.push(o.name);
      map.set(k, row);
    }
  }
  const products = [...map.values()].sort(
    (a, b) => (shortBy(b, b.qty) > 0) - (shortBy(a, a.qty) > 0) || String(a.sku || a.title).localeCompare(String(b.sku || b.title))
  );
  const total = new Map(products.map((p) => [keyOf(p), p.qty]));
  return { orders, products, total };
}

const CSS = `@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;font:12px/1.35 Arial,Helvetica,sans-serif;color:#111}
.pg{width:210mm;min-height:297mm;padding:16mm 18mm 20mm;page-break-after:always;position:relative}
h1{font-size:19px;font-weight:400;margin:0}.top{display:flex;justify-content:space-between;align-items:flex-start}.r{text-align:right;font-size:11.5px}
.lab{font-size:9.5px;font-weight:700;text-transform:uppercase;margin:12px 0 3px}
table{width:100%;border-collapse:collapse}th{font-size:9.5px;text-align:left;text-transform:uppercase;padding:6px 4px;border-top:1.5px solid #111;border-bottom:1px solid #ccc}
td{padding:7px 4px;vertical-align:middle;border-bottom:1px solid #e3e3e3}.n{text-align:right;white-space:nowrap}.c{text-align:center}tr{page-break-inside:avoid}thead{display:table-header-group}
.th{width:46px}.th img{width:38px;height:38px;object-fit:contain;display:block;border:1px solid #e6e6e6}
.box{display:inline-block;width:14px;height:14px;border:1.6px solid #111;border-radius:2px}
.sku{font-weight:700}.m{color:#666}.chip{display:inline-block;padding:2px 8px;border-radius:99px;font-size:10.5px;font-weight:700;white-space:nowrap}
.ok{background:#e3f4e8;color:#17663a}.bad{background:#fde3e3;color:#b3141d}tr.sb td{background:#fff5f5}
.notes{margin-top:14px;font-size:11.5px}.foot{margin-top:16px;display:flex;justify-content:space-between;font-size:10.5px;color:#555}`;

const chip = (l, qty) => `<span class="chip ${shortBy(l, qty) > 0 ? 'bad' : 'ok'}">${esc(stockText(l, qty))}</span>`;
const thumb = (l) => `<td class="th">${l.image_url ? `<img src="${esc(l.image_url)}">` : ''}</td>`;
const prodName = (l) => `${esc(l.title)}${l.variant_title ? ` <span class="m">${esc(l.variant_title)}</span>` : ''}`;

function printSheets({ orders, products, total }, asOf, { summary, perOrder }) {
  const w = window.open('', '_blank');
  if (!w) throw new Error('The print window was blocked. Allow pop-ups for this site and try again.');
  const short = products.filter((p) => shortBy(p, p.qty) > 0).length;
  const today = new Date().toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
  let html = '';
  if (summary) {
    const rows = products
      .map(
        (p) => `<tr class="${shortBy(p, p.qty) > 0 ? 'sb' : ''}"><td class="c"><span class="box"></span></td>${thumb(p)}
        <td><span class="sku">${esc(p.sku) || '(no SKU)'}</span><br>${prodName(p)}</td><td class="n"><b>${p.qty}</b></td>
        <td class="n">${p.tracked ? p.on_hand : '-'}</td><td>${chip(p, p.qty)}</td><td class="m" style="font-size:10.5px">${esc(p.orders.join(', '))}</td></tr>`
      )
      .join('');
    html += `<div class="pg"><div class="top"><h1>METRO BABY &middot; Pick list</h1><div class="r">${esc(today)}<br>${orders.length} order${orders.length === 1 ? '' : 's'} &middot; ${products.length} product${products.length === 1 ? '' : 's'}${short ? ` &middot; <b>${short} short</b>` : ''}</div></div>
      <div class="lab">All orders combined${short ? ', short items first' : ''}</div>
      <table><thead><tr><th></th><th></th><th>Product</th><th class="n">Pick</th><th class="n">On hand</th><th>Stock</th><th>Orders</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="foot"><span>Stock read from Shopify at ${esc(fmtDateTime(asOf))}</span><span>Summary</span></div></div>`;
  }
  if (perOrder) {
    for (const o of orders) {
      const n = o.lines.reduce((s, l) => s + l.qty, 0);
      const rows = o.lines
        .map(
          (l) => `<tr class="${shortBy(l, total.get(keyOf(l))) > 0 ? 'sb' : ''}"><td class="c"><span class="box"></span></td>${thumb(l)}
          <td>${esc(l.title)}${l.variant_title ? `<br>${esc(l.variant_title)}` : ''}<br><span class="m">${esc(l.vendor)}</span><br><span class="sku">${esc(l.sku)}</span></td>
          <td class="n">${l.qty} of ${l.qty}</td><td class="n">${l.tracked ? l.on_hand : '-'}</td><td>${chip(l, total.get(keyOf(l)))}</td></tr>`
        )
        .join('');
      html += `<div class="pg"><div class="top"><h1>METRO BABY</h1><div class="r">Order ${esc(o.name)}<br>${esc(dayMonth(o.created_at))}</div></div>
        <div class="lab">Ship to</div><div>${esc(o.ship_name)}<br>${esc(o.ship_address)}</div><div style="height:14px"></div>
        <table><thead><tr><th></th><th></th><th>Items</th><th class="n">Quantity</th><th class="n">On hand</th><th>Stock</th></tr></thead><tbody>${rows}</tbody></table>
        ${o.note ? `<div class="notes"><div class="lab">Notes</div>${esc(o.note)}</div>` : ''}
        <div class="foot"><span>${n} item${n === 1 ? '' : 's'}</span><span>Pick list</span></div></div>`;
    }
  }
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Pick list</title><style>${CSS}</style></head><body>${html}</body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 600);
}

// Choose the orders and brands, check stock, print. Stock is read from Shopify
// when you load, so it is what Shopify has right now.
export default function WmsPickList() {
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [brands, setBrands] = useState(new Set());
  const [summary, setSummary] = useState(true);
  const [perOrder, setPerOrder] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await wms('pick_list');
      setData(res);
      // Keep the choices you made if you only refreshed; otherwise start with everything.
      setSelected((prev) => (data ? new Set(res.orders.filter((o) => prev.has(o.id) || !data.orders.some((d) => d.id === o.id)).map((o) => o.id)) : new Set(res.orders.map((o) => o.id))));
      const seen = new Set((data?.orders || []).flatMap((o) => o.lines.map((l) => l.vendor)));
      setBrands((prev) => new Set([...(data ? prev : []), ...res.orders.flatMap((o) => o.lines.map((l) => l.vendor)).filter((v) => !data || !seen.has(v))]));
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  };

  const allBrands = useMemo(() => {
    const m = new Map();
    for (const o of data?.orders || []) for (const l of o.lines) m.set(l.vendor, (m.get(l.vendor) || 0) + 1);
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [data]);
  const picked = useMemo(() => (data ? build(data, selected, brands) : null), [data, selected, brands]);

  const toggle = (set, setter, v) => {
    const n = new Set(set);
    n.has(v) ? n.delete(v) : n.add(v);
    setter(n);
  };
  const print = () => {
    try {
      printSheets(picked, data.as_of, { summary, perOrder });
    } catch (err) {
      setError(err.message);
    }
  };
  const shortCount = picked ? picked.products.filter((p) => shortBy(p, p.qty) > 0).length : 0;

  return (
    <div className="space-y-4">
      <section className="bg-white border border-slate-200 rounded-xl p-4">
        <p className="text-sm text-slate-600 mb-3">
          Unfulfilled orders with the stock Shopify has right now. Tick the orders and brands you want, then print.
        </p>
        <button type="button" onClick={load} disabled={loading} className={buttonPrimary}>
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          {data ? 'Refresh orders and stock' : 'Load orders'}
        </button>
        {error && <div role="alert" className="mt-3 p-2.5 bg-red-50 border border-red-200 text-red-700 text-sm rounded-md">{error}</div>}
      </section>

      {data && (
        <>
          <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <div className="text-sm font-bold text-ink">Brands</div>
                <div className="text-xs space-x-3">
                  <button type="button" className="text-blue-700 cursor-pointer" onClick={() => setBrands(new Set(allBrands.map(([b]) => b)))}>All</button>
                  <button type="button" className="text-blue-700 cursor-pointer" onClick={() => setBrands(new Set())}>None</button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {allBrands.map(([b, n]) => (
                  <button
                    key={b || 'none'}
                    type="button"
                    aria-pressed={brands.has(b)}
                    onClick={() => toggle(brands, setBrands, b)}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold cursor-pointer ${brands.has(b) ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
                  >
                    {b || '(no brand)'} <span className="opacity-70">{n}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <div className="text-sm font-bold text-ink">Orders ({selected.size} of {data.orders.length} ticked)</div>
                <div className="text-xs space-x-3">
                  <button type="button" className="text-blue-700 cursor-pointer" onClick={() => setSelected(new Set(data.orders.map((o) => o.id)))}>All</button>
                  <button type="button" className="text-blue-700 cursor-pointer" onClick={() => setSelected(new Set())}>None</button>
                </div>
              </div>
              <ul className="grid sm:grid-cols-2 gap-x-4 max-h-64 overflow-y-auto divide-y sm:divide-y-0 divide-slate-100">
                {data.orders.map((o) => (
                  <li key={o.id}>
                    <label className="flex items-center gap-2 py-1.5 text-sm cursor-pointer">
                      <input type="checkbox" checked={selected.has(o.id)} onChange={() => toggle(selected, setSelected, o.id)} />
                      <b>{o.name}</b>
                      <span className="text-slate-600 truncate">{o.ship_name}</span>
                      <span className="ml-auto text-xs text-slate-500 whitespace-nowrap">{o.lines.reduce((s, l) => s + l.qty, 0)} items</span>
                    </label>
                  </li>
                ))}
              </ul>
              {data.truncated && <div className="mt-1 text-xs text-amber-800">More than 200 orders are open, so only the oldest 200 are listed.</div>}
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-3 border-b border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-600">
              <span>
                {picked.orders.length} order{picked.orders.length === 1 ? '' : 's'} &middot; {picked.products.length} product{picked.products.length === 1 ? '' : 's'}
                {shortCount > 0 && <b className="text-red-700"> &middot; {shortCount} short</b>} &middot; stock as of {fmtDateTime(data.as_of)}
              </span>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={summary} onChange={(e) => setSummary(e.target.checked)} /> Summary page</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={perOrder} onChange={(e) => setPerOrder(e.target.checked)} /> A page per order</label>
              <button type="button" onClick={print} disabled={!picked.products.length || (!summary && !perOrder)} className={`${buttonPlain} ml-auto`}>
                <Printer size={15} /> Print
              </button>
            </div>
            {picked.products.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">Nothing to pick. Tick an order and a brand.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                      <th className="px-3 py-2">SKU</th><th className="px-3 py-2">Product</th>
                      <th className="px-3 py-2 text-right">Pick</th><th className="px-3 py-2 text-right">On hand</th>
                      <th className="px-3 py-2">Stock</th><th className="px-3 py-2">Orders</th>
                    </tr>
                  </thead>
                  <tbody>
                    {picked.products.map((p) => (
                      <tr key={keyOf(p)} className={`border-b border-slate-100 ${shortBy(p, p.qty) > 0 ? 'bg-red-50' : ''}`}>
                        <td className="px-3 py-2 font-bold whitespace-nowrap">{p.sku || '(no SKU)'}</td>
                        <td className="px-3 py-2">{p.title}{p.variant_title && <span className="text-slate-500"> {p.variant_title}</span>}<div className="text-xs text-slate-500">{p.vendor}</div></td>
                        <td className="px-3 py-2 text-right font-bold">{p.qty}</td>
                        <td className="px-3 py-2 text-right">{p.tracked ? p.on_hand : '-'}</td>
                        <td className={`px-3 py-2 whitespace-nowrap ${shortBy(p, p.qty) > 0 ? 'text-red-700 font-bold' : 'text-slate-700'}`}>{stockText(p, p.qty)}</td>
                        <td className="px-3 py-2 text-slate-500">{p.orders.join(', ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
