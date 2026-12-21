import type { Rol } from "../tipos";
import { Role } from "./generated";
import type { User } from "./generated";

const ROL_A_ENUM: Record<Rol, Role> = {
  admin: Role.Admin,
  barista: Role.Barista,
  mozo: Role.Waiter,
  cliente: Role.Customer,
};

const ENUM_A_ROL: Record<Role, Rol> = {
  [Role.Admin]: "admin",
  [Role.Barista]: "barista",
  [Role.Waiter]: "mozo",
  [Role.Customer]: "cliente",
};

function esRol(valor: string): valor is Rol {
  return Object.prototype.hasOwnProperty.call(ROL_A_ENUM, valor);
}

export interface FilaUsuario {
  id: number;
  username: string;
  rol: string;
}

/**
 * Convierte una fila de la base al tipo `User` del esquema. Copia solo los
 * campos públicos: la contraseña y su hash nunca salen de acá. Un rol
 * desconocido se expone con el menor privilegio.
 */
export function toUser(fila: FilaUsuario): User {
  return {
    id: String(fila.id),
    username: fila.username,
    role: esRol(fila.rol) ? ROL_A_ENUM[fila.rol] : Role.Customer,
  };
}

export function fromGraphQLRole(role: Role): Rol {
  return ENUM_A_ROL[role];
}
