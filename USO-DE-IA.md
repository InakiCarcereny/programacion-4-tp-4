# USO-DE-IA — Bitácora del uso de agentes

Formato por entrada: qué se le pidió · qué devolvió · qué estaba mal o era inseguro · cómo se detectó (test o revisión) · cómo se corrigió.

## Entrada 1 — Helpers de errores GraphQL (2026-12-16)

- **Pedido:** helpers de errores con `extensions.code` y su test.
- **Devolvió:** `errors.ts` con `toGraphQLError` mapeando `ErrorHttp.status` a códigos GraphQL.
- **Error:** el test "toGraphQLError survives non-Error values" explotó (`Cannot read properties of undefined (reading 'status')`): el agente no contemplaba errores que no son objetos.
- **Detección:** test en rojo antes de integrar (TDD).
- **Corrección:** guardia `typeof error !== "object" || error === null` → `internalError()`.

## Entrada 2 — Tipado de loadMany en los tests de loaders (2026-12-17)

- **Pedido:** tests de DataLoaders con conteo de consultas SQL.
- **Devolvió:** tests que asumían `loadMany → (T | null)[]`.
- **Error:** DataLoader tipa `loadMany` como `(T | Error)[]` → 4 errores de typecheck.
- **Detección:** `pnpm typecheck` antes del commit verde.
- **Corrección:** helper `sinErrores()` con `assert.ok` (afirma y estrecha el tipo); sin casts y sin cambiar las aserciones.

## Entrada 3 — Teardown del pool duplicado (2026-12-18)

- **Pedido:** el mismo archivo de tests de loaders.
- **Devolvió:** un `after` a nivel raíz que cerraba el pool.
- **Error:** `Called end on pool more than once` — `tests/helpers.ts` ya cierra el pool en su propio `after` al importarse.
- **Detección:** corrida en el contenedor: los 5 tests en verde pero el archivo en rojo.
- **Corrección:** se quitó el `after` redundante y la limpieza pasó dentro del `describe`.

## Entrada 4 — YAML de OpenSpec (2026-12-18)

- **Pedido:** reglas del proyecto en `openspec/config.yaml` para que cada spec salga con el formato del PDF.
- **Devolvió:** ítems de lista sin comillas que contenían `:` (dos puntos + espacio).
- **Error:** `could not parse config.yaml (Nested mappings are not allowed...)` — el parser los leía como claves anidadas.
- **Detección:** `openspec update` ignoró el config con un warning en pantalla.
- **Corrección:** ítems comillados con comillas simples; el config volvió a parsear.

## Entrada 5 — Recodificación de errores de validación, fallas 26/27/28 (2026-12-18)

- **Pedido:** traducir al castellano los mensajes de las reglas de seguridad GraphQL.
- **Devolvió:** los mensajes traducidos, pero sin tocar los patrones que recuperan el código `TOO_MANY_REQUESTS`.
- **Error:** Apollo recodea los errores de validación como `GRAPHQL_VALIDATION_FAILED`, y el matching por texto en inglés era el mecanismo que restauraba el código. Con los mensajes en castellano, los alias y la complejidad cayeron al enmascarado (`INTERNAL_SERVER_ERROR`).
- **Detección:** corrida de `tests/graphql-security.test.ts` — los dos tests viejos de alias y complejidad se pusieron en rojo (regresión visible antes del commit).
- **Corrección:** patrones en ambos idiomas y la rama de límites devuelve el mensaje original. Los 11 tests en verde.

## Entrada 6 — Enum generado vs. union de strings (2026-12-20)

- **Pedido:** resolver de `products`/`product` con mapeo de `ProductType`.
- **Devolvió:** tipo local `ProductType` como union de strings y `z.enum([...])`.
- **Error:** `pnpm typecheck` — `"ESPRESSO"` no es asignable a `ProductType`, porque `generated.ts` lo exporta como `enum` real (`ProductType.Espresso = 'ESPRESSO'`), no como union.
- **Detección:** `npm run typecheck` antes del commit verde.
- **Corrección:** usar el enum importado de `../generated` y `z.nativeEnum(ProductType)` en vez de `z.enum([...])`.
