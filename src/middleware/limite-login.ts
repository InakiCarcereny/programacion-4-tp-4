/**
 * Límite de intentos de login fallidos.
 *
 * Se cuenta por intento ejecutado dentro del resolver y no por petición HTTP:
 * una sola petición GraphQL puede traer varios `login` con alias, y un
 * limitador a nivel de ruta no los distingue.
 */

export const MAX_INTENTOS_FALLIDOS = 5;
export const VENTANA_MS = 15 * 60 * 1000;

interface Registro {
  fallos: number;
  inicio: number;
}

const registros = new Map<string, Registro>();

function vigente(clave: string, ahora: number): Registro | null {
  const registro = registros.get(clave);
  if (registro === undefined) {
    return null;
  }
  if (ahora - registro.inicio > VENTANA_MS) {
    registros.delete(clave);
    return null;
  }
  return registro;
}

export function intentosAgotados(clave: string, ahora = Date.now()): boolean {
  const registro = vigente(clave, ahora);
  return registro !== null && registro.fallos >= MAX_INTENTOS_FALLIDOS;
}

export function registrarFallo(clave: string, ahora = Date.now()): void {
  const registro = vigente(clave, ahora);
  if (registro === null) {
    registros.set(clave, { fallos: 1, inicio: ahora });
    return;
  }
  registro.fallos += 1;
}

export function reiniciarIntentos(): void {
  registros.clear();
}
