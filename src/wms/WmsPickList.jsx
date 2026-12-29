import { useState } from 'react';
import { Printer, RefreshCw } from 'lucide-react';
import { wms, fmtDateTime, buttonPrimary, buttonPlain } from './api';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// How a line's stock reads: short, fine, or not tracked (e.g. dropship items).
const stockText = (l) => (!l.tracked ? 'Not tracked' : l.short_by > 0 ? `Short by ${l.short_by}` : 'In stock');

function printSheet(data) {
  const w = window.open('', '_blank');
  if (!w) throw new Error('The print window was blocked. Allow pop-ups for this site and try again.');
  const short = data.lines.filter((l) => l.short_by > 0).length;
  const rows = data.lines
    .map(
      (l) => `<tr class="${l.short_by > 0 ? 'short' : ''}">
        <td class="box"><span></span></td>
        <td><b>${esc(l.sku) || '(no SKU)'}</b></td>
        <td>${esc(l.title)}${l.variant_title ? ` <span class="muted">${esc(l.variant_title)}</span>` : ''}</td>
        <td class="n">${l.qty}</td>
        <td class="n">${l.tracked ? l.on_hand : '-'}</td>
        <td class="st">${esc(stockText(l))}</td>
        <td class="muted">${esc(l.orders.join(', '))}</td></tr>`
    )
    .join('');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Pick list</title>
    <style>
      body{font:12px/1.35 Arial,Helvetica,sans-serif;color:#111;margin:14mm}
      h1{font-size:18px;margin:0 0 2px} .sub{color:#555;margin-bottom:10px}
      table{width:100%;border-collapse:collapse} th{text-align:left;font-size:11px;border-bottom:2px solid #111;padding:4px 6px}
      td{border-bottom:1px solid #ccc;padding:5px 6px;vertical-align:top} .n{text-align:right;white-space:nowrap}
      .muted{color:#666} .box span{display:inline-block;width:12px;height:12px;border:1.5px solid #111}
      .short td{background:#fde8e8} .short .st{color:#b00020;font-weight:bold} .st{white-space:nowrap}
      tr{page-break-inside:avoid} thead{display:table-header-group}
    </style></head><body>
    <h1>Metro Baby pick list</h1>
    <div class="sub">${data.order_count} order${data.order_count === 1 ? '' : 's'} to pick &middot; ${data.lines.length} product${data.lines.length === 1 ? '' : 's'}${short ? ` &middot; <b>${short} short</b>` : ''} &middot; Stock from Shopify at ${esc(fmtDateTime(data.as_of))}</div>
    <table><thead><tr><th></th><th>SKU</th><th>Product</th><th class="n">Pick</th><th class="n">On hand</th><th>Stock</th><th>Orders</th></tr></thead><tbody>${rows}</tbody></table>
    </body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 300);
}

// One sheet for every unfulfilled order, combined by product, with Shopify's
// stock beside each line so you can see what is short before you pick.
export default function WmsPickList() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await wms('pick_list'));
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  };

  const print = () => {
    try {
      printSheet(data);
    } catch (err) {
      setError(err.message);
    }
  };

  const shortCount = data ? data.lines.filter((l) => l.short_by > 0).length : 0;

  return (
    <div className="space-y-4">
      <section className="bg-white border border-slate-200 rounded-xl p-4">
        <p className="text-sm text-slate-600 mb-3">
          Every unfulfilled order, combined by product, with the stock Shopify has right now. Load it fresh, then print.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={load} disabled={loading} className={buttonPrimary}>
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            {data ? 'Refresh stock and orders' : 'Load pick list'}
          </button>
          {data && (
            <button type="button" onClick={print} className={buttonPlain}>
              <Printer size={15} /> Print
            </button>
          )}
        </div>
        {error && (
          <div role="alert" className="mt-3 p-2.5 bg-red-50 border border-red-200 text-red-700 text-sm rounded-md">{error}</div>
        )}
      </section>

      {data && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-3 border-b border-slate-100 text-sm text-slate-600">
            {data.order_count} order{data.order_count === 1 ? '' : 's'} &middot; {data.lines.length} product{data.lines.length === 1 ? '' : 's'}
            {shortCount > 0 && <b className="text-red-700"> &middot; {shortCount} short</b>} &middot; stock as of {fmtDateTime(data.as_of)}
            {data.truncated && <div className="mt-1 text-amber-800">More than 200 orders are open, so only the oldest 200 are shown.</div>}
          </div>
          {data.lines.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">Nothing to pick. No unfulfilled orders.</div>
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
                  {data.lines.map((l, i) => (
                    <tr key={`${l.sku}-${l.title}-${i}`} className={`border-b border-slate-100 ${l.short_by > 0 ? 'bg-red-50' : ''}`}>
                      <td className="px-3 py-2 font-bold whitespace-nowrap">{l.sku || '(no SKU)'}</td>
                      <td className="px-3 py-2">{l.title}{l.variant_title && <span className="text-slate-500"> {l.variant_title}</span>}</td>
                      <td className="px-3 py-2 text-right font-bold">{l.qty}</td>
                      <td className="px-3 py-2 text-right">{l.tracked ? l.on_hand : '-'}</td>
                      <td className={`px-3 py-2 whitespace-nowrap ${l.short_by > 0 ? 'text-red-700 font-bold' : 'text-slate-700'}`}>{stockText(l)}</td>
                      <td className="px-3 py-2 text-slate-500">{l.orders.join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
