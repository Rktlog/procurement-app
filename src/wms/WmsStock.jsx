import { useState } from 'react';
import { Search } from 'lucide-react';
import { wms, fmtDateTime, inputClass, buttonPrimary } from './api';

// Look up stock straight from Shopify. Nothing is copied, so the numbers are
// what Shopify shows right now. On hand is what is there; available is on hand
// less what is committed to open orders.
export default function WmsStock() {
  const [query, setQuery] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const search = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      setData(await wms('stock_live', { query }));
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  };

  return (
    <div className="space-y-4">
      <form onSubmit={search} className="bg-white border border-slate-200 rounded-xl p-4 flex gap-2">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="SKU or product name" aria-label="Search stock" className={inputClass} />
        <button type="submit" disabled={loading || query.trim().length < 2} className={buttonPrimary}>
          <Search size={15} /> {loading ? 'Checking' : 'Check stock'}
        </button>
      </form>
      {error && <div role="alert" className="p-2.5 bg-red-50 border border-red-200 text-red-700 text-sm rounded-md">{error}</div>}
      {data && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-3 border-b border-slate-100 text-xs text-slate-500">Live from Shopify at {fmtDateTime(data.as_of)}</div>
          {data.products.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No products match.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                    <th className="px-3 py-2">SKU</th><th className="px-3 py-2">Product</th>
                    <th className="px-3 py-2 text-right">On hand</th><th className="px-3 py-2 text-right">Committed</th>
                    <th className="px-3 py-2 text-right">Available</th><th className="px-3 py-2 text-right">Incoming</th>
                  </tr>
                </thead>
                <tbody>
                  {data.products.map((p) => (
                    <tr key={`${p.sku}-${p.name}`} className="border-b border-slate-100">
                      <td className="px-3 py-2 font-bold whitespace-nowrap">{p.sku || '(no SKU)'}</td>
                      <td className="px-3 py-2">{p.name}</td>
                      {p.tracked ? (
                        <>
                          <td className="px-3 py-2 text-right font-bold">{p.on_hand}</td>
                          <td className="px-3 py-2 text-right">{p.committed}</td>
                          <td className={`px-3 py-2 text-right ${p.available <= 0 ? 'text-red-700 font-bold' : ''}`}>{p.available}</td>
                          <td className="px-3 py-2 text-right">{p.incoming}</td>
                        </>
                      ) : (
                        <td className="px-3 py-2 text-right text-slate-500" colSpan={4}>Stock not tracked</td>
                      )}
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
