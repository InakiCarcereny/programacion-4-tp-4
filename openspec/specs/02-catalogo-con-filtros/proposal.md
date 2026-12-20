# Propuesta: Catálogo con filtros

Funcionalidades del TP: #2 (catálogo con filtros) y #3 (precio del dominio).

## Contexto

`Query.products(filtro)` y `Query.product(id)` reemplazan a
`GET /api/productos` y `GET /api/productos/:id`. El precio sigue
saliendo de `calcularPrecio()` (src/catalogo.ts): ni el resolver ni el
front lo recalculan.

## Fuera de alcance

- Crear/editar/eliminar productos (sigue siendo `POST/PUT/DELETE
/api/admin/*`, no se migra).
- Todo lo de `Order`/`OrderItem` (va en su propio change).
- Las variedades (`src/catalogo.ts: NOTAS_ORIGEN`) no se tocan, solo se
  leen.
