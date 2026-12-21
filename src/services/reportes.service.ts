import * as db from '../db';
import type { Numerico, Variedad } from '../tipos';

export interface Facturacion {
  facturado: Numerico;
  pedidos: Numerico;
}

export interface ProductoMasVendido {
  id: number;
  nombre: string;
  tipo: string;
  unidades: Numerico;
}

export interface VentaPorVariedad {
  variedad: string | null;
  nombre: string;
  unidades: Numerico;
  total: Numerico;
}

const VARIEDADES_PERMITIDAS: readonly Variedad[] = ['Brasil', 'Colombia', 'Etiopía'];

/** Facturación total: suma de los totales de todos los pedidos. */
export async function facturacion(): Promise<Facturacion> {
  const { rows } = await db.query<Facturacion>(
    'SELECT COALESCE(SUM(total), 0) AS facturado, COUNT(*) AS pedidos FROM pedidos'
  );
  return rows[0];
}

/** Cantidad vendida por producto, agrupada por tipo. */
export async function cantidadVendidaPorTipo(): Promise<Record<string, number>> {
  const { rows } = await db.query<{ tipo: string; unidades: Numerico }>(
    `SELECT pr.tipo, SUM(pi.cantidad) AS unidades
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      GROUP BY pr.tipo
      ORDER BY unidades DESC`
  );
  const resultado: Record<string, number> = {};
  for (const fila of rows) {
    resultado[fila.tipo] = Number(fila.unidades);
  }
  return resultado;
}

/** Producto más vendido. */
export async function masVendido(): Promise<ProductoMasVendido | null> {
  const { rows } = await db.query<ProductoMasVendido>(
    `SELECT pr.id, pr.nombre, pr.tipo, SUM(pi.cantidad) AS unidades
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      GROUP BY pr.id, pr.nombre, pr.tipo
      ORDER BY unidades DESC
      LIMIT 1`
  );
  return rows[0] || null;
}

/** Ventas por origen (variedad). */
export async function ventasPorVariedad(variedad: string): Promise<VentaPorVariedad[]> {
  if (!VARIEDADES_PERMITIDAS.includes(variedad as Variedad)) {
    return [];
  }

  const { rows } = await db.query<VentaPorVariedad>(
    `SELECT pr.variedad, pr.nombre, SUM(pi.cantidad) AS unidades,
            SUM(pi.cantidad * pi.precio_unitario) AS total
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      GROUP BY pr.variedad, pr.nombre
     HAVING pr.variedad = $1`,
    [variedad]
  );
  return rows;
}

/** Ticket promedio por pedido. */
export async function ticketPromedio(): Promise<{ promedio: Numerico }> {
  const { rows } = await db.query<{ promedio: Numerico }>(
    'SELECT COALESCE(AVG(total), 0) AS promedio FROM pedidos'
  );
  return rows[0];
}

export interface ReporteOrigen {
  origen: string;
  unidades: number;
  facturado: number;
}

/**
 * Unidades y facturación por origen del café. Ignora los pedidos cancelados y
 * los productos sin origen. `desde` es inclusivo y `hasta` exclusivo.
 */
export async function reportePorOrigen(
  desde: Date | null,
  hasta: Date | null
): Promise<ReporteOrigen[]> {
  const { rows } = await db.query<{ origen: string; unidades: Numerico; facturado: Numerico }>(
    `SELECT pr.variedad AS origen,
            SUM(pi.cantidad) AS unidades,
            SUM(pi.cantidad * pi.precio_unitario) AS facturado
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
       JOIN pedidos pe ON pe.id = pi.pedido_id
      WHERE pr.variedad IS NOT NULL
        AND pe.estado <> 'cancelado'
        AND ($1::timestamptz IS NULL OR pe.creado_en >= $1::timestamptz)
        AND ($2::timestamptz IS NULL OR pe.creado_en < $2::timestamptz)
      GROUP BY pr.variedad
      ORDER BY facturado DESC, pr.variedad
      LIMIT 50`,
    [desde, hasta]
  );
  return rows.map((fila) => ({
    origen: fila.origen,
    unidades: Number(fila.unidades),
    facturado: Math.round(Number(fila.facturado)),
  }));
}
