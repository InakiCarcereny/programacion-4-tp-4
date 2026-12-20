import * as pedidos from "../../services/pedidos.service";
import type { Pedido } from "../../tipos";
import { requireRole } from "../authorization";
import { badUserInput, notFound, toGraphQLError } from "../errors";
import type { Order, Resolvers } from "../generated";
import { validar } from "../validation";
import {
  assertTransition,
  changeOrderStatusInput,
  dbStatusesOf,
  toDbStatus,
  toGraphQLStatus,
} from "../validation/order-status-validation";

const MAX_PEDIDOS_POR_MESA = 50;

/**
 * Mismo formato que usa `order.ts` para el valor padre de `Order`: lleva
 * `mesaId` para que `Order.table` no vuelva a consultar, y `Order.items` se
 * resuelve aparte.
 */
type FilaDePedido = Pick<Pedido, "id" | "estado" | "total" | "creado_en" | "mesa_id">;

function toOrderParent(pedido: FilaDePedido): Order & { mesaId: number | null } {
  return {
    id: String(pedido.id),
    status: toGraphQLStatus(pedido.estado),
    total: Number(pedido.total),
    createdAt: pedido.creado_en.toISOString(),
    table: null,
    items: [],
    mesaId: pedido.mesa_id,
  };
}

export const barResolvers: Pick<
  Resolvers,
  "Query" | "Mutation" | "Table"
> = {
  Query: {},
  Mutation: {
    changeOrderStatus: async (_parent, args, context) => {
      requireRole(context, "barista", "admin");
      const { id, status } = validar(changeOrderStatusInput, {
        id: args.id,
        status: args.status,
      });

      try {
        const actual = await pedidos.obtenerPorId(id);
        if (!actual) {
          throw notFound("El pedido no existe.");
        }

        const desde = toGraphQLStatus(actual.estado);
        assertTransition(desde, status);

        const actualizado = await pedidos.cambiarEstadoSi(
          id,
          dbStatusesOf(desde),
          toDbStatus(status),
        );
        if (!actualizado) {
          throw badUserInput(
            "El pedido cambió de estado. Actualizá la cola e intentá de nuevo.",
          );
        }
        return toOrderParent(actualizado);
      } catch (error) {
        throw toGraphQLError(error);
      }
    },
  },
  Table: {
    orders: async (parent, args, context) => {
      requireRole(context, "barista", "mozo", "admin");

      try {
        const filas = await context.loaders.ordersByTableId.load(
          Number(parent.id),
        );
        return filas
          .map(toOrderParent)
          .filter((pedido) => !args.status || pedido.status === args.status)
          .sort((a, b) => Number(b.id) - Number(a.id))
          .slice(0, MAX_PEDIDOS_POR_MESA);
      } catch (error) {
        throw toGraphQLError(error);
      }
    },
  },
};
