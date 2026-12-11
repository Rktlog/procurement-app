# Rocket Logistics app: build and change guide

Dec 10, 2026 · @sushan

## What this guide is for

This guide explains how the Rocket Logistics app is built and how to change it, so a new person or an AI assistant can take it over. It is written for Claude to read, so it is literal and exact. Read all of it before changing anything. The repo's own README is only the Vite starter text, so this is the guide to use.

- **The app:** https://rocket-rho-seven.vercel.app/ (React, hosted on Vercel)
- **The code:** GitHub, repo `Rktlog/procurement-app`
- **The data and background functions:** one Supabase project
- **Who it is for:** Claude Code (or any Claude with the repo), and the person who approves its pull requests

## How the pieces fit

The app is a browser app that talks to one Supabase project. Supabase holds the data and runs the functions that talk to everything else.

| Piece | What it is | Talks to |
| --- | --- | --- |
| Browser app | React and Vite. Source in `src/`. Entry `src/main.jsx`, routes in `src/App.jsx`. | Supabase database (`@supabase/supabase-js`) and Supabase functions (`/functions/v1/`) |
| GitHub | Repo `Rktlog/procurement-app`. Branch `main` is what is live. | Vercel |
| Vercel | Builds and serves the app at https://rocket-rho-seven.vercel.app/ | GitHub |
| Supabase database | Postgres, project id `tpptyqicgclrvgagyidq`. Row-level security limits every query to one company. | The browser app, the functions |
| Supabase functions | `cin7-proxy`, `shopify-proxy`, `metrobaby-proxy`, `seaga-incoming`, `seaga-mail`, `seaga-sales-assistant`, `seaga-sales-mail` | Cin7/DEAR, Shopify, Australia Post, Gmail, the freight Google Sheet, the Claude API |

The source of the Supabase functions is **not in the GitHub repo**. There is no `supabase` folder. It lives in the Supabase dashboard under Edge Functions, and changes are pasted in by hand.

There are three companies: Seaga, 2PRE and Metro Baby. Each is a row in the `businesses` table. That row decides which modules the company sees, its platform (Cin7 or Shopify), its shipping sources, and which function talks to its Shopify store (`businesses.shopify_function`; Metro Baby uses `metrobaby-proxy`, the others use `shopify-proxy`).

## The code, folder by folder

To find the code for a screen: look up its path in `src/app/navigation.js`, find that path in `src/App.jsx`, then open the file in `src/pages/` that the route loads. Each page file is a thin wrapper around the real screen.

| Where | What is there |
| --- | --- |
| `src/app/navigation.js` | The one list of every menu item and screen. A page with `hidden: true` is out of the menu but still opens from its address. |
| `src/App.jsx` | The routes. Each route is guarded by `RequireApp`, so a user only reaches screens assigned to them. |
| `src/app/AuthContext.jsx` | Login, which company is active, which screens the user is assigned. |
| `src/supabaseClient.js` | The Supabase address and public key. Sends the `x-business-id` header on every call so row-level security returns only that company's rows. `getActiveBusiness()` gives the company id. `shopifyProxy()` gives the Shopify function name for the company. |
| `src/ShopifyFulfillment.jsx` | Metro Baby and project orders: pick, validate, create the Australia Post label, manifest. Box sizes for Metro Baby are `METRO_SIZES` near the top. |
| `src/Cin7Fulfillment.jsx` | Pantone orders (Cin7 sales) through to the Australia Post manifest. |
| `src/Auspost*.jsx`, `src/AddressEditor.jsx` | The label steps shared by shipping: validate, manifest, saved manifests, tracking, address fixes. |
| `src/ProductSearch.jsx`, `src/IncomingBreakdown.jsx` | Product search and the list of incoming purchase orders for a SKU, with where each date came from. |
| `src/PurchaseOrders.jsx`, `src/Cin7Procurement.jsx`, `src/UrgentSalesShortage.jsx`, `src/LongtermOrders.jsx`, `src/Settings.jsx` | Procurement screens. |
| `src/preorders/` | Customer pre-orders. |
| `src/sales/ProductAssistant.jsx` | The product assistant chat. |
| `src/wms/` | Metro Baby warehouse: orders, purchases, dropship, assistant. |
| `src/CreateInvoice.jsx` | Create an invoice. |
| `src/UserManagementAdmin.jsx` | Admin: which users can see which screens. |
| `src/inbox/`, `src/salesinbox/`, `src/salesagent/` | Inbox, sales inbox and sales agent screens. Hidden from the menu for now. |
| `public/_redirects` | Makes every address load the app. |

Files at the repo root such as `index.js`, `config.js`, `import*.js`, `syncModules.js`, the `*_export.csv` files and `src-old.zip` appear to be older scripts and exports. The Vite app does not use them. Leave them alone unless asked.

## Supabase: functions, tables and secrets

Project id `tpptyqicgclrvgagyidq`. Functions and SQL are deployed by hand in the Supabase dashboard. A copy of each lives in the private repo Rktlog/rocket-supabase.

**Edge functions**

| Function | What it does |
| --- | --- |
| `cin7-proxy` | Talks to Cin7/DEAR and Australia Post: sales, create shipment, create label, manifests. Passes the box size and weight to Australia Post exactly as the app sends them. |
| `shopify-proxy` | Shopify orders and marking them fulfilled, for the companies that share one function. |
| `metrobaby-proxy` | The same for Metro Baby's own Shopify store. |
| `seaga-incoming` | Runs every 10 minutes. Refreshes incoming purchase order lines from DEAR, reads the freight Google Sheet, and puts the shipment date on each purchase order line. |
| `seaga-sales-assistant` | The product assistant chat (stock, prices, incoming). |
| `seaga-mail`, `seaga-sales-mail` | The operations and sales inbox agents. Nothing is sent unless sending is switched on. |

**Tables and database functions that matter**

- `businesses`: one row per company. Decides modules, platform, shipping sources and Shopify function.
- `incoming_pos`, `incoming_lines`, `incoming_invoices`: incoming purchase orders from DEAR. A line's `due_date` is the date shown. `dear_date` is what DEAR said. `date_source` says where the shown date came from.
- `freight_shipments`, `freight_sync`: the shipment report, and when it was last read.
- `get_my_assigned_apps`: which screens a user may open.
- `get_incoming_for_sku`: what product search calls for incoming stock.
- `apply_freight_dates`: puts the shipment date on purchase order lines. Only the schedule (service role) may run it.

**Secrets**

Keys for DEAR, Shopify, Australia Post and the Claude API are stored as Supabase secrets. `FREIGHT_SHEET_URL` is the published CSV link to the freight Google Sheet. Read the names from the dashboard. Never put a secret in the repo or in a doc.

**Database changes**

A database change is SQL run in the Supabase SQL editor. The SQL files are not in the repo yet. Save each one in a `supabase/` folder in the same pull request, so the next person can see the history.

## Making a change, step by step

Change only what was asked. Never commit to `main`. Nothing goes live until the owner approves a pull request.

1. Clone `Rktlog/procurement-app` and run `npm install`.
2. Find the screen: `src/app/navigation.js`, then `src/App.jsx`, then `src/pages/`, then the screen file (see the code map above).
3. Create a new branch from the latest `main`.
4. Make the smallest change that does the job. Match the style already in the file: plain React in `.jsx`, Tailwind classes, no TypeScript.
5. Run `npm run build` and `npm run lint`. Fix any error your change caused. `npm run dev` starts it locally.
6. Commit with a clear message, push the branch, and open a pull request into `main`.
7. In the pull request, say what changed, what you tested and what you could not test. If the change needs a database or Supabase function change, say so at the top.
8. Stop. Do not merge your own pull request. The owner approves it.

**Common changes**

- **Change a Metro Baby box size:** edit `METRO_SIZES` near the top of `src/ShopifyFulfillment.jsx`.
- **Hide or show a screen:** add or delete `hidden: true` on its page in `src/app/navigation.js`.
- **Add a screen:** add it to `src/app/navigation.js`, add its route to `src/App.jsx`, create its file in `src/pages/`, add its app id to `AVAILABLE_APPS` in `src/UserManagementAdmin.jsx`, and add the id to the company's `modules` in the `businesses` table. Then assign it to users in Admin.
- **Change what a company sees:** edit its row in the `businesses` table in Supabase. No code change is needed.

## Putting a change live

A change has up to three parts. Do them in this order, so the app never asks for something that is not there yet.

1. **Database (SQL):** run it in the Supabase SQL editor. Write SQL so it is safe to run twice (`create ... if not exists`, `add column if not exists`).
2. **Supabase functions:** paste the function code into the dashboard under Edge Functions and deploy it.
3. **The app:** merge the pull request into `main`. Vercel then builds and publishes the new version. Reload the app to see it.

A change with only an app part needs only step 3.

**Undo.** Revert the pull request on GitHub and merge the revert. Database changes that only add columns or functions can stay. Put a function back by pasting its previous code.

**Check after going live.** Open the screen you changed. For incoming dates, check `freight_sync` in the SQL editor: `last_ok_at` should be within the last 10 minutes and `error` should be empty.

## Safety rules, and what is switched off

Follow these unless the owner says otherwise in this request.

- **Nothing is written to DEAR/Cin7** by the incoming, inbox or assistant functions. Do not add a write without being asked.
- **Nothing is emailed** by the inbox agents unless an admin has switched sending on. Do not switch it on.
- **Seaga reps must not see suppliers, costs or margins.** 2PRE managers can. Keep that split in any new screen, query or assistant answer.
- **Every query is for one company.** Keep the `x-business-id` header and row-level security. Do not read another company's rows.
- **Never put a secret in the repo, a pull request or a doc.** The public key in `src/supabaseClient.js` is meant to be public. Secret keys are not.
- **Never delete a shipment or a label** that has been printed or manifested. Australia Post will refuse it, and the order may already have gone out.
- **Never merge your own pull request.**

**Hidden for now.** Operations inbox, Sales inbox, Sales inbox (view only), and the Sales agent (Watch report and PO to DEAR) are hidden from the menu with `hidden: true` in `src/app/navigation.js`. The code and data are untouched. The background jobs behind them are separate and may still be running.

## Common problems and where to look first

| Problem | Look here first |
| --- | --- |
| A screen is missing from the menu | `hidden: true` in `src/app/navigation.js`; the company's `modules` in the `businesses` table; the user's assigned screens in Admin |
| A user cannot open a screen | The user's assigned screens in Admin (`src/UserManagementAdmin.jsx`) |
| A change is not showing | Whether the pull request is merged into `main`, and whether Vercel finished building. Then reload. |
| A label has the wrong size or weight | `src/ShopifyFulfillment.jsx` (`METRO_SIZES`). `cin7-proxy` passes the size on unchanged, so the cause is in the app. |
| Labels or shipments vanish after a reload | The shipment is saved with the batch. Check the batch was saved before the reload. |
| An incoming date looks wrong | The line's `date_source` and `dear_date` in `incoming_lines`, then `freight_shipments` and `freight_sync` |
| Incoming dates have stopped updating | `freight_sync`: `last_ok_at` and `error`. Then the `seaga-incoming` logs in Supabase. |
| A shipment on the freight report never matches a PO | The report row has no PO number like `P23-1234` in its PO or reference column, so it cannot match |
| A Shopify order is missing | The company's Shopify function (`businesses.shopify_function`) and its logs in Supabase |

When something fails, read the function's logs in the Supabase dashboard first, then the browser console. Say plainly what you found and what you could not check.
