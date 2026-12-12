# Awadini Blends

E-commerce site for Awadini Blends, a small-batch fragrance oil business for car interiors. Next.js 14 (App Router), React 18, TypeScript, Tailwind 3. Payments through Square, reviews and orders in Neon Postgres, transactional email. Deploys on Vercel. The output is the live storefront.

## Where things live

| Folder | What it holds |
|---|---|
| `src/app/` | pages and API routes (products, checkout, contact, admin, policies) |
| `src/components/` | UI: cart, checkout, product, reviews, layout |
| `src/lib/` | server helpers: database, Square, email, shipping, rate limiting, schemas |
| `src/store/` | client state (cart) |
| `src/data/` | static catalogue, `scents.json` |
| `src/middleware.ts` | security-header middleware (its matcher is empty, so it runs on no route) |
| `public/` | images and static files. Must not move: `llms.txt`, `llms-full.txt`, Apple Pay `.well-known` file |
| `docs/features/` | feature history: one folder per shipped feature (see its CONTEXT.md) |
| `_archive/` | dead material, never loaded (see `_archive/README.md`) |
| `.github/`, `package.json`, `next.config.js`, `tsconfig.json`, `tailwind.config.ts` | toolchain, stay at root |

## Route by task

| Task | Go to |
|---|---|
| change a page or API route | `src/app/` |
| change UI | `src/components/` |
| change a server integration | `src/lib/` |
| look up how a feature was specified or built | `docs/features/` |

## Commands

`npm run dev`, `npm run build`, `npm run lint` (run from the repo root).

## Rules

- Never open or commit `.env*` files. Credentials are not in the repo.
- `tsconfig.json` maps `@/*` to `./src/*`. Import with `@/...`.
- Feature folders under `docs/features/` are read-only records once shipped.
