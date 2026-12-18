import DataLoader from "dataloader";

import type {
  Mesa,
  Numerico,
  PedidoItem as OrderItemRow,
  Producto as ProductRow,
} from "../tipos";
import { query } from "../db";

export interface OrderTableRow {
  id: number;
  mesa_id: number;
  mesa: string | null;
  cliente: string | null;
  estado: string;
  total: Numerico;
  creado_en: Date;
}

export interface GraphQLLoaders {
  productsById: DataLoader<number, ProductRow | null>;
  itemsByOrderId: DataLoader<number, OrderItemRow[]>;
  tablesById: DataLoader<number, Mesa | null>;
  ordersByTableId: DataLoader<number, OrderTableRow[]>;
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

async function loadTables(
  ids: readonly number[],
): Promise<ReadonlyArray<Mesa | null>> {
  const result = await query<Mesa>(
    `
      SELECT id, numero
      FROM mesas
      WHERE id = ANY($1::int[])
    `,
    [ids],
  );

  const tablesById = new Map(result.rows.map((table) => [table.id, table]));

  return ids.map((id) => tablesById.get(id) ?? null);
}

async function loadOrdersByTableId(
  tableIds: readonly number[],
): Promise<ReadonlyArray<OrderTableRow[]>> {
  const result = await query<OrderTableRow>(
    `
      SELECT id, mesa_id, mesa, cliente, estado, total, creado_en
      FROM pedidos
      WHERE mesa_id = ANY($1::int[])
      ORDER BY mesa_id, id
    `,
    [tableIds],
  );

  const ordersByTableId = new Map<number, OrderTableRow[]>();

  for (const order of result.rows) {
    const orders = ordersByTableId.get(order.mesa_id) ?? [];
    orders.push(order);
    ordersByTableId.set(order.mesa_id, orders);
  }

  return tableIds.map((tableId) => ordersByTableId.get(tableId) ?? []);
}

export function createGraphQLLoaders(): GraphQLLoaders {
  return {
    productsById: new DataLoader<number, ProductRow | null>(loadProducts),
    itemsByOrderId: new DataLoader<number, OrderItemRow[]>(
      loadItemsByOrderId,
    ),
    tablesById: new DataLoader<number, Mesa | null>(loadTables),
    ordersByTableId: new DataLoader<number, OrderTableRow[]>(
      loadOrdersByTableId,
    ),
  };
}