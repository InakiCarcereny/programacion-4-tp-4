# Diseño: Catálogo con filtros

## Resolvers (`src/graphql/resolvers/product.ts`)

- `Query.products(_, { filtro }, context)`: valida `filtro` con Zod,
  llama a `catalogoService.listar(filtro)`, envuelve en
  `try/catch → toGraphQLError`.
- `Query.product(_, { id }, context)`: valida `id` con `idPositivo`,
  llama a `catalogoService.obtener(id)`, devuelve `null` si no existe
  (no lanza NOT_FOUND: el PDF pide `null`).
- `Product.variety(producto)`: si `producto.variedad` es `null` →
  `null`. Si no, arma `{ name: variedad, description:
NOTAS_ORIGEN[variedad] }` (ya existe en `src/catalogo.ts`).
- Público: sin `requireAuth`/`requireRole` (el menú lo ve cualquiera).

## Services (`src/services/catalogo.service.ts`)

`listar(filtro)` se extiende para aceptar `{ tipo, origin, texto,
precioMax }` (nombres GraphQL) y traducirlos a columnas:

- `tipo` (ProductType inglés) → `tipo` en DB (mapa
  ESPRESSO↔espresso, FILTERED↔filtrado, PASTRY↔pasteleria).
- `origin` (string) → columna `variedad` tal cual (ya está en español:
  "Brasil"/"Colombia"/"Etiopía").
- `texto` → mismo `ILIKE` que ya existe (nombre/descripción).
- `precioMax`: como el precio es calculado (`gramos * precio_por_gramo
  - precio_base`), se filtra en SQL con esa misma fórmula, no con una
columna`precio` (no existe).
- **`LIMIT 50` siempre** (decisión de equipo, falla 28).

## Validación (Zod, en el resolver, usando `src/graphql/validation.ts`)

```ts
const filtroProductosEsquema = z
  .object({
    type: z.enum(["ESPRESSO", "FILTERED", "PASTRY"]).optional(),
    origin: z.string().trim().max(50).optional(),
    text: z.string().trim().max(200).optional(),
    maxPrice: z.coerce.number().int().positive().optional(),
  })
  .optional();
```

`product(id)` usa `idPositivo` (ya existe en `validation.ts`).

## Riesgos de seguridad

- Inyección SQL: todo sigue parametrizado ($1, $2...), nunca
  concatenado (falla 1-4).
- `LIMIT 50` fijo evita que un filtro vacío traiga toda la tabla
  (falla 28, consultas costosas).
- `origin`/`text` no se interpolan directo: van como parámetro de
  `ILIKE`, igual que ya hace el service REST.
