# Technical architecture
Use Next.js App Router + React + TypeScript strict, Tailwind, shadcn/ui, Motion, Recharts, Leaflet (client-only), Zod, Firebase client SDK and Admin SDK, Neon PostgreSQL + Drizzle, Gemini server SDK, Vitest and Playwright. Pin mutually compatible stable versions and commit lockfile. Use Node LTS supported by deployment provider; verify at implementation time.

## Architecture
Browser → Next.js server routes → authentication/authorization → domain services → deterministic compute engines → PostgreSQL. Gemini receives sanitized structured computed evidence via a server-only adapter. No separate backend needed for MVP. Use server components for read views where practical, client components for interactive charts and filters. Never expose DB or Gemini secrets.

## Suggested repository
```
src/app/(marketing)/
src/app/(workspace)/
src/app/api/
src/components/{ui,charts,layout,features}/
src/lib/{auth,db,validation,compute,services,ai}/
src/lib/compute/{stockout,expiry,redistribution,procurement,simulation}.ts
src/db/{schema,migrations,seed}/
tests/{unit,integration,e2e}/
public/
Dockerfile
.env.example
README.md
```
Pure engines accept explicit as-of dates, typed inputs and configuration, return results plus evidence and algorithm version. Database services own transactions; UI never computes authoritative transfer quantities. Use UTC storage and explicit display timezone. Avoid background workers for MVP: recompute on demand and after mutations; cache by tenant/data revision/as-of/config version. Add scheduled jobs only if supported and necessary.
