# Tareas: pruebas E2E cliente y barra

- [ ] 1. Configuración Playwright y helpers (reset/seed + login por cookie) → base de CA-6 (`playwright.config.ts`, `tests/e2e/helpers.ts`)
- [ ] 2. E2E flujo cliente: pedido exitoso muestra id y vacía carrito (CA-1, CA-6) → `tests/e2e/customer-order.spec.ts` (red hasta integrar P1/P2)
- [ ] 3. E2E flujo cliente: error en crear pedido conserva carrito y muestra mensaje (CA-2) → `tests/e2e/customer-order.spec.ts` (red hasta integrar P1/P2)
- [ ] 4. E2E barra: barista ve cola sembrada con pendientes/en preparación (CA-3, CA-6) → `tests/e2e/barista-queue.spec.ts` (red hasta integrar P1/P3 + bar-queue/bar-screen)
- [ ] 5. E2E barra: avanzar estado actualiza la cola; error conserva cola y muestra mensaje (CA-4, CA-5) → `tests/e2e/barista-queue.spec.ts` (red hasta integrar P1/P3 + bar-queue/bar-screen)

Notas: ejecutar en host con `docker compose up -d --build` y `pnpm exec playwright test` (dep `@playwright/test`/script la agrega Persona 1). No modificar tests para que pasen; si un caso está mal, se corrige la spec primero.
