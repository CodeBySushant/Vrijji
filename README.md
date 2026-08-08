# Vrijji

Cross-border spare parts storefront — India catalogue, Nepal delivery.

## Stack
- **client** — React 18 + Vite + React Router. Plain CSS with a token system, no UI framework.
- **server** — Node + Express. Prisma schema targets MySQL 8.
- **catalogue** — swappable provider. `mock` by default, `boodmo` once credentials land.

## Run it

```bash
# terminal 1
cd server
npm install
cp .env.example .env
npm run dev            # http://localhost:4000

# terminal 2
cd client
npm install
npm run dev            # http://localhost:5173
```

The client proxies `/api` to port 4000, so nothing else needs configuring.

## Database

MySQL. Chosen over Mongo because orders, order items, shipments and the COD
ledger are transactional relational data where integrity matters, and the Nepal
geo hierarchy is a natural relational tree. The one genuinely document-shaped
thing — the unknown supplier payload — lives in JSON columns (`PartCache.raw`).

```bash
cd server
# set DATABASE_URL in .env first
npx prisma db push
npx prisma studio
```

### Storage switch

Orders persist to MySQL when `DATABASE_URL` is set, and fall back to an
in-memory store when it is not — so a demo can never fail because the database
is unreachable. Both paths go through `src/store/orderStore.js` and return an
identical shape.

Check which one is live:

```bash
curl localhost:4000/api/health
# -> {"storage":"mysql"}  or  {"storage":"memory"}
```

### First-time setup

```bash
cd server
# put your connection string in .env:
# DATABASE_URL="mysql://root:yourpassword@localhost:3306/vrijji"
npm run db:push     # create every table
npm run db:seed     # pricing settings + 60 Nepal municipalities
npm run db:studio   # browse the data
```

`db:seed` never overwrites rates an admin has already edited, so it is safe to
re-run. Use `npm run db:reset` to wipe and rebuild during development.

## Pricing

`server/src/pricing.js` is the single source of truth. Right now:

```
price shown = boodmo price x 1.60
```

Freight, insurance, customs duty, VAT and margin are all wired but switched off
via `enabled: false`. When the real rates arrive, flip the flags and fill in the
numbers — no other file changes. The receipt component on the front end already
renders those lines greyed out as "not yet applied", so the customer can see
what is coming.

## Swapping in the real boodmo API

1. Put the documentation URL and credentials in `server/.env`
2. Set `CATALOG_SOURCE=boodmo`
3. Adjust endpoint paths and response mapping in `src/catalog/boodmoProvider.js`

Nothing else in the app touches the supplier. Everything goes through the
`CatalogProvider` interface.

## Known gaps (deliberate)

- Auth is not built — checkout is guest-only for the MVP
- Admin panel not built yet
- Part numbers hidden pending confirmation of display rights from boodmo
- Product photography replaced with schematic category glyphs for the same reason
