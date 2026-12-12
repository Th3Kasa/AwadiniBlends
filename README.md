# Awadini Blends

E-commerce website for Awadini Blends, a fragrance blends business, built with Next.js and TypeScript.

Live site: https://awadini-blends.vercel.app

## What it does

- Presents a product catalogue with individual product pages for each blend.
- Provides a shopping cart and a checkout flow with card payments through Square.
- Includes product reviews, a contact page, and refund policy and terms pages.
- Calculates shipping and sends email from server-side code, with request rate limiting on the API.
- Includes an admin area for managing the store.

## Tech stack

- Next.js 14 (App Router), React 18 and TypeScript
- Tailwind CSS and Framer Motion
- Zustand for cart state
- Square Web Payments SDK and Square API for payments
- Neon serverless Postgres for data
- Zod for input validation
- Deployed on Vercel

## Project structure

```
src/app          Pages and API routes (products, checkout, contact, admin, policies)
src/components   UI components (cart, checkout, product, reviews, layout)
src/lib          Server helpers (database, Square, email, shipping, rate limiting)
src/store        Client state
src/data         Static product data
public           Images, icons and static assets
docs/features    Feature history: spec and plan per shipped feature
_archive         Dead material, never loaded
```

## Running locally

```
npm install
npm run dev
```

Other scripts: `npm run build`, `npm run start` and `npm run lint`.

The project needs credentials for Square, the database and email. They are not included in this repository.

Built by Basem Morkos for Awadini Blends as a client project.
