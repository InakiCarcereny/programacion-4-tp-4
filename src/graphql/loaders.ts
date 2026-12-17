import DataLoader from "dataloader";

import type {
  PedidoItem as OrderItemRow,
  Producto as ProductRow,
} from "../tipos";
import { query } from "../db";

export interface GraphQLLoaders {
  productsById: DataLoader<number, ProductRow | null>;
  itemsByOrderId: DataLoader<number, OrderItemRow[]>;
}

async function loadProducts(
  ids: readonly number[],
): Promise<ReadonlyArray<ProductRow | null>> {
  const result = await query<ProductRow>(
    `
      SELECT *
      FROM productos
      WHERE id = ANY($1::int[])
    `,
    [ids],
  );

  const productsById = new Map(
    result.rows.map((product) => [product.id, product]),
  );

  return ids.map((id) => productsById.get(id) ?? null);
}

async function loadItemsByOrderId(
  orderIds: readonly number[],
): Promise<ReadonlyArray<OrderItemRow[]>> {
  const result = await query<OrderItemRow>(
    `
      SELECT
        pi.id,
        pi.pedido_id,
        pi.producto_id,
        pi.cantidad,
        pi.precio_unitario,
        p.nombre AS producto_nombre
      FROM pedido_items pi
      INNER JOIN productos p ON p.id = pi.producto_id
      WHERE pi.pedido_id = ANY($1::int[])
      ORDER BY pi.pedido_id, pi.id
    `,
    [orderIds],
  );

  const itemsByOrderId = new Map<number, OrderItemRow[]>();

  for (const item of result.rows) {
    const items = itemsByOrderId.get(item.pedido_id) ?? [];
    items.push(item);
    itemsByOrderId.set(item.pedido_id, items);
  }

  return orderIds.map((orderId) => itemsByOrderId.get(orderId) ?? []);
}

export function createGraphQLLoaders(): GraphQLLoaders {
  return {
    productsById: new DataLoader<number, ProductRow | null>(loadProducts),
    itemsByOrderId: new DataLoader<number, OrderItemRow[]>(
      loadItemsByOrderId,
    ),
  };
}