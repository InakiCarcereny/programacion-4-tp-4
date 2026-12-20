# Diseño: Crear pedido

## Tipos compartidos (`src/tipos.ts`)

A `Pedido` le falta `mesa_id` (la columna existe en la base desde la
migración de `mesas`, pero la interfaz nunca se actualizó):

export interface Pedido {
id: number;
mesa: string | null;
cliente: string | null;
mesa_id: number | null; // nuevo
estado: string;
total: Numerico;
creado_en: Date;
}

## Services

`src/services/catalogo.service.ts`: nueva `obtenerVarios(ids: number[])`
— una sola consulta por lote (`WHERE id = ANY($1::int[])`), misma
técnica que `loaders.ts`. Sirve para validar y calcular el precio de
todos los ítems de una sola vez (sin loop de consultas).

`src/services/pedidos.service.ts`: nueva `crearConMesa(datos)` (la
`crear()` existente sigue siendo solo para REST, no se toca):

export interface ItemPedidoGraphQL { productoId: number; cantidad: number }
export interface NuevoPedidoGraphQL { mesaId: number | null; items: ItemPedidoGraphQL[] }
export async function crearConMesa(datos: NuevoPedidoGraphQL): Promise<Pedido>

- Busca todos los productos con `catalogoService.obtenerVarios`.
- Lanza error (reutilizando el helper `errorValidacion` que ya existe)
  si algún `productoId` no existe o no está activo.
- `total = Σ calcularPrecio(producto) × cantidad`.
- Inserta en `pedidos` con `mesa_id`, `estado = 'pendiente'`, y deja
  `mesa`/`cliente` en `NULL`.

## Resolver (`src/graphql/resolvers/order.ts`)

- Zod: `tableId` opcional (id positivo), `items`: entre 1 y 20, cada
  `quantity` entre 1 y 20 (`idPositivo`/`enteroEntre` de
  `../validation`).
- Si viene `tableId`, se chequea que exista con
  `context.loaders.tablesById.load(tableId)` — `null` → `BAD_USER_INPUT`
  ("la mesa no existe"). El mismo loader lo va a reusar `Order.table`.
- Llama a `pedidosService.crearConMesa`, envuelto en try/catch →
  `toGraphQLError`.
- `status` mapea la base (`pendiente|en_preparacion|listo|entregado|cancelado`,
  con `abierto` legado → `pendiente`) al enum de GraphQL
  (`OrderStatus.Pending`, etc.) — el mismo diccionario lo reusan los
  specs #5/#6.
- Resolver de campo `Order.table`: lee el `mesaId` interno que viaja en
  el padre, devuelve `null` si no hay, si no
  `context.loaders.tablesById.load(mesaId)` mapeado a la forma GraphQL
  de `Table` (`id`, `number`, `orders: []` de relleno — `Table.orders`
  es el resolver de Persona 4, en `bar.ts`).

## Riesgos de seguridad

- `tableId`/`items` viajan como variables de GraphQL validadas con
  Zod — nunca se interpolan en SQL (falla 1-4).
- Una mesa o producto inexistente nunca filtra cuál es ni por qué,
  más allá del mensaje genérico en castellano (falla 21-22).
