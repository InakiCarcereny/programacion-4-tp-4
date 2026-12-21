import { z } from "zod";

import { badUserInput } from "../errors";
import { OrderStatus } from "../generated";
import { idPositivo } from "../validation";

const ESTADO_EN_BASE: Record<OrderStatus, string> = {
  [OrderStatus.Pending]: "pendiente",
  [OrderStatus.InPreparation]: "en_preparacion",
  [OrderStatus.Ready]: "listo",
  [OrderStatus.Delivered]: "entregado",
  [OrderStatus.Cancelled]: "cancelado",
};

/** Estado que usaba la versión REST para un pedido recién creado. */
const ESTADO_LEGADO_PENDIENTE = "abierto";

const TRANSICIONES: Record<OrderStatus, readonly OrderStatus[]> = {
  [OrderStatus.Pending]: [OrderStatus.InPreparation, OrderStatus.Cancelled],
  [OrderStatus.InPreparation]: [OrderStatus.Ready],
  [OrderStatus.Ready]: [OrderStatus.Delivered],
  [OrderStatus.Delivered]: [],
  [OrderStatus.Cancelled]: [],
};

export function toDbStatus(status: OrderStatus): string {
  return ESTADO_EN_BASE[status];
}

/** Valores de la base que equivalen a un estado (PENDING incluye `abierto`). */
export function dbStatusesOf(status: OrderStatus): string[] {
  return status === OrderStatus.Pending
    ? [ESTADO_EN_BASE[status], ESTADO_LEGADO_PENDIENTE]
    : [ESTADO_EN_BASE[status]];
}

export function toGraphQLStatus(estado: string): OrderStatus {
  if (estado === ESTADO_LEGADO_PENDIENTE) return OrderStatus.Pending;
  const status = Object.values(OrderStatus).find(
    (candidato) => ESTADO_EN_BASE[candidato] === estado,
  );
  if (status === undefined) {
    throw new Error(`Estado de pedido desconocido en la base: ${estado}`);
  }
  return status;
}

export function isValidTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSICIONES[from].includes(to);
}

export function assertTransition(from: OrderStatus, to: OrderStatus): void {
  if (!isValidTransition(from, to)) {
    throw badUserInput(
      "El pedido no puede pasar de su estado actual al estado pedido.",
    );
  }
}

export const changeOrderStatusInput = z.object({
  id: idPositivo,
  status: z.enum(OrderStatus),
});
