import crypto from "node:crypto";

import { sesiones } from "../../src/middleware/sesion";
import type { Rol, UsuarioSesion } from "../../src/tipos";

export function usuarioDeSesion(rol: Rol): UsuarioSesion {
  return {
    id: 1,
    username: `test-${rol}`,
    rol,
    nombre: "Usuario de prueba",
  };
}

export function cookieDeSesion(usuario: UsuarioSesion): string {
  const id = crypto.randomUUID();
  const ahora = Date.now();

  sesiones.set(id, {
    usuario,
    creadaEn: ahora,
    expiraEn: ahora + 30 * 60 * 1000,
  });

  return `sid=${id}`;
}

export function cookieDeRol(rol: Rol): string {
  return cookieDeSesion(usuarioDeSesion(rol));
}