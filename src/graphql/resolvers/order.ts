import { z } from "zod";
import { calcularPrecio } from "../../catalogo";
import * as pedidosService from "../../services/pedidos.service";
import type { Pedido, ProductoConPrecio } from "../../tipos";
import { requireRole } from "../authorization";
import {
  badUserInput,
  internalError,
  notFound,
  toGraphQLError,
} from "../errors";
import type { Order, Resolvers, Table } from "../generated";
import { OrderStatus } from "../generated";
import { enteroEntre, idPositivo, validar } from "../validation";
import { mapearProducto } from "./product";

const ESTADO_DB_A_GRAPHQL: Record<string, OrderStatus> = {
  pendiente: OrderStatus.Pending,
  abierto: OrderStatus.Pending, // legado del TP4
  en_preparacion: OrderStatus.InPreparation,
  listo: OrderStatus.Ready,
  entregado: OrderStatus.Delivered,
  cancelado: OrderStatus.Cancelled,
};

function mapearEstado(estado: string): OrderStatus {
  const mapeado = ESTADO_DB_A_GRAPHQL[estado];
  if (!mapeado) {
    throw internalError();
  }
  return mapeado;
}

const ESTADO_GRAPHQL_A_DB_FILTRO: Record<OrderStatus, string[]> = {
  [OrderStatus.Pending]: ["pendiente", "abierto"],
  [OrderStatus.InPreparation]: ["en_preparacion"],
  [OrderStatus.Ready]: ["listo"],
  [OrderStatus.Delivered]: ["entregado"],
  [OrderStatus.Cancelled]: ["cancelado"],
};

const ESTADO_GRAPHQL_A_DB: Record<OrderStatus, string> = {
  [OrderStatus.Pending]: "pendiente",
  [OrderStatus.InPreparation]: "en_preparacion",
  [OrderStatus.Ready]: "listo",
  [OrderStatus.Delivered]: "entregado",
  [OrderStatus.Cancelled]: "cancelado",
};

const filtroOrdersEsquema = z.object({
  tableId: z.coerce.number().int().positive().nullish(),
  status: z.nativeEnum(OrderStatus).nullish(),
});

const cambiarEstadoEsquema = z.object({
  id: idPositivo,
  status: z.nativeEnum(OrderStatus),
});

const itemPedidoEsquema = z.object({
  productId: idPositivo,
  quantity: enteroEntre(1, 20),
});

const nuevoPedidoEsquema = z.object({
  tableId: idPositivo.nullish(),
  items: z
    .array(itemPedidoEsquema)
    .min(1, "El pedido debe tener al menos 1 ítem.")
    .max(20, "El pedido admite como máximo 20 ítems."),
});

// Lleva mesaId "de pasada" para que Order.table lo use sin re-consultar.
function mapearPedidoBase(pedido: Pedido): Order & { mesaId: number | null } {
  return {
    id: String(pedido.id),
    status: mapearEstado(pedido.estado),
    total: Number(pedido.total),
    createdAt: pedido.creado_en.toISOString(),
    table: null, // lo resuelve Order.table
    items: [], // lo resuelve Order.items
    mesaId: pedido.mesa_id,
  };
}

export const orderResolvers: Pick<
  Resolvers,
  "Query" | "Mutation" | "Order" | "OrderItem"
> = {
  Query: {
    order: async (_parent, args) => {
      const id = validar(idPositivo, args.id);
      try {
        const pedido = await pedidosService.obtenerPorId(id);
        return pedido ? mapearPedidoBase(pedido) : null;
      } catch (error) {
        throw toGraphQLError(error);
      }
    },
    orders: async (_parent, args, context) => {
      const filtro = validar(filtroOrdersEsquema, args);
      requireRole(context, "barista", "mozo", "admin");
      try {
        const pedidos = await pedidosService.listarConFiltros({
          ...(filtro.tableId ? { mesaId: filtro.tableId } : {}),
          ...(filtro.status
            ? { estados: ESTADO_GRAPHQL_A_DB_FILTRO[filtro.status] }
            : {}),
        });
        return pedidos.map(mapearPedidoBase);
      } catch (error) {
        throw toGraphQLError(error);
      }
    },
  },
  Mutation: {
    createOrder: async (_parent, args, context) => {
      const input = validar(nuevoPedidoEsquema, args.input);
      const tableId = input.tableId ?? null;

      if (tableId !== null) {
        const mesa = await context.loaders.tablesById.load(tableId);
        if (!mesa) {
          throw badUserInput("La mesa no existe.");
        }
      }

      try {
        const pedido = await pedidosService.crearConMesa({
          mesaId: tableId,
          items: input.items.map((item) => ({
            productoId: item.productId,
            cantidad: item.quantity,
          })),
        });
        return mapearPedidoBase(pedido);
      } catch (error) {
        throw toGraphQLError(error);
      }
    },
    changeOrderStatus: async (_parent, args, context) => {
      const input = validar(cambiarEstadoEsquema, args);
      requireRole(context, "barista", "mozo", "admin");
      try {
        const pedido = await pedidosService.cambiarEstado(
          input.id,
          ESTADO_GRAPHQL_A_DB[input.status],
        );
        if (!pedido) {
          throw notFound("El pedido no existe.");
        }
        return mapearPedidoBase(pedido);
      } catch (error) {
        throw toGraphQLError(error);
      }
    },
  },
  Order: {
    table: async (parent, _args, context) => {
      const mesaId = (parent as Order & { mesaId: number | null }).mesaId;
      if (mesaId === null) {
        return null;
      }
      const mesa = await context.loaders.tablesById.load(mesaId);
      if (!mesa) {
        return null;
      }
      return { id: String(mesa.id), number: mesa.numero, orders: [] } as Table;
    },
    items: async (parent, _args, context) => {
      const orderId = Number((parent as Order & { mesaId: number | null }).id);
      const filas = await context.loaders.itemsByOrderId.load(orderId);
      return filas.map((fila) => ({
        quantity: fila.cantidad,
        subtotal: fila.cantidad * Number(fila.precio_unitario),
        product: null, // lo resuelve OrderItem.product
        productoId: fila.producto_id,
      })) as unknown as Order["items"];
    },
  },
  OrderItem: {
    product: async (parent, _args, context) => {
      const productoId = (parent as unknown as { productoId: number })
        .productoId;
      const producto = await context.loaders.productsById.load(productoId);
      if (!producto) {
        throw internalError();
      }
      const productoConPrecio: ProductoConPrecio = {
        ...producto,
        precio: calcularPrecio(producto),
      };
      return mapearProducto(productoConPrecio);
    },
  },
};
