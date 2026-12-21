# Propuesta: pruebas E2E de flujos cliente y barra

## Por qué

El TP final pide cubrir con Playwright el flujo de pedido del cliente y el de la cola de la barra. Faltan pruebas extremo a extremo que verifiquen la integración real (UI + GraphQL + sesión) de esos dos flujos sobre la app levantada.

## Qué cambia

- `playwright.config.ts`: configuración de Playwright (baseURL a la app, `testDir: tests/e2e`, chromium).
- `tests/e2e/helpers.ts`: utilidades para resetear/sembrar datos (`resetear`/`sembrar` por GraphQL), login por rol y armado de contexto autenticado.
- `tests/e2e/customer-order.spec.ts`: flujo de pedido del cliente.
- `tests/e2e/barista-queue.spec.ts`: flujo de cola/cambio de estado del barista.

## Dependencias

- Persona 1: `@playwright/test` y script `test:e2e` en `package.json`; mutations `resetear`/`sembrar` disponibles en entorno de test (`NODE_ENV=test`); `POST /graphql` y sesión por cookie.
- Persona 2: catálogo y `createOrder`.
- Persona 3: `login` y control de roles.
- Cambios propios ya integrados en esta rama: reseñas (front), cola backend (`bar-queue`) y pantalla de barra (`bar-screen`).

## Fuera de alcance

- Pruebas E2E de administración/reportes/login de admin.
- Pruebas E2E de reseñas.
- Cambios de backend, de schema GraphQL o de UI (salvo que un defecto bloquee el flujo y se trate en un cambio propio).
- CI/infraestructura de ejecución en contenedor (los E2E se corren en el host con la app en Docker).

## Referencias

Funcionalidades 4 (crear pedido) y 6 (cola de la barra) del TP. Verificación end-to-end pedida en el plan del equipo (Persona 4).
