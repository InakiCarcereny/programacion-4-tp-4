import bcrypt from "bcryptjs";

import * as db from "../../src/db";
import type { Rol } from "../../src/tipos";

export interface UsuarioPrueba {
  id: number;
  username: string;
  password: string;
  rol: Rol;
}

export async function crearUsuarioPrueba(
  username: string,
  password: string,
  rol: Rol,
): Promise<UsuarioPrueba> {
  const hash = await bcrypt.hash(password, 4);
  const { rows } = await db.query<{ id: number }>(
    `INSERT INTO usuarios (username, password, rol, nombre)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (username) DO UPDATE
       SET password = EXCLUDED.password, rol = EXCLUDED.rol
     RETURNING id`,
    [username, hash, rol, "Usuario de prueba"],
  );
  return { id: rows[0].id, username, password, rol };
}

export async function borrarUsuariosPrueba(prefijo: string): Promise<void> {
  await db.query("DELETE FROM usuarios WHERE username LIKE $1", [
    `${prefijo}%`,
  ]);
}

export function cookieDeSetCookie(
  setCookie: string[] | string | undefined,
): string | null {
  const lista = Array.isArray(setCookie)
    ? setCookie
    : setCookie
      ? [setCookie]
      : [];
  const sid = lista.find((c) => c.startsWith("sid="));
  if (sid === undefined) {
    return null;
  }
  return sid.split(";")[0];
}
