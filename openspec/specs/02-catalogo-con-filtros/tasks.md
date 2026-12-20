# Tareas: Catálogo con filtros

- [ ] Zod: esquema de filtro de productos — test: `rejects invalid
    product filter (CA-8)`
- [ ] Mapas de enum tipo↔DB y traducción de `origin`/`precioMax` en
      `catalogo.service.ts` — test: `maps GraphQL ProductType to DB
    values (CA-2)`
- [ ] `catalogoService.listar` acepta filtro extendido + LIMIT 50 —
      test: `caps product list at 50 rows (CA-9)`
- [ ] `Query.products` resolver, caso feliz y cada filtro — tests
      `CA-1` a `CA-5`
- [ ] `Query.product` resolver — tests `CA-6` (null) y `CA-8` (id
      inválido → BAD_USER_INPUT)
- [ ] `Product.variety` resolver — test `CA-7` (con y sin variedad)
