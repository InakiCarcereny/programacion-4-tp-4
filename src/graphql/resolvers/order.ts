import { z } from "zod";
import * as pedidosService from "../../services/pedidos.service";
import type { Pedido } from "../../tipos";
import { badUserInput, internalError, toGraphQLError } from "../errors";
import type { Order, Resolvers, Table } from "../generated";
import { OrderStatus } from "../generated";
import { enteroEntre, idPositivo, validar } from "../validation";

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
    items: [], // lo resuelve Order.items (próximo spec)
    mesaId: pedido.mesa_id,
  };
}

export const orderResolvers: Pick<
  Resolvers,
  "Query" | "Mutation" | "Order" | "OrderItem"
> = {
  Query: {},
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
  },
  OrderItem: {},
};
