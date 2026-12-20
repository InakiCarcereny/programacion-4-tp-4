import { calcularPrecio } from "../catalogo";
import * as db from "../db";
import type {
  DatosProducto,
  Producto,
  ProductoConPrecio,
  TipoProducto,
  Variedad,
} from "../tipos";

/** Filtros del menú, tal como llegan en la query string. */
export interface FiltrosCatalogo {
  tipo?: string;
  variedad?: string;
  q?: string;
  precioMax?: number;
}

/** Datos que manda el panel de administración al crear o editar. */
export type DatosProductoEntrada = Partial<DatosProducto> & {
  activo?: boolean;
};

/** Id tal como llega en la URL (texto) o ya convertido. */
type Id = number | string;

const TIPOS_PERMITIDOS: readonly TipoProducto[] = [
  "espresso",
  "filtrado",
  "pasteleria",
];
const VARIEDADES_PERMITIDAS: readonly Variedad[] = [
  "Brasil",
  "Colombia",
  "Etiopía",
];

/** Lista productos aplicando los filtros del menú. */
export async function listar(
  filtros: FiltrosCatalogo = {},
): Promise<ProductoConPrecio[]> {
  const { tipo, variedad, q, precioMax } = filtros;

  if (tipo && !TIPOS_PERMITIDOS.includes(tipo as TipoProducto)) {
    return [];
  }
  if (variedad && !VARIEDADES_PERMITIDAS.includes(variedad as Variedad)) {
    return [];
  }

  const condiciones = ["activo = true"];
  const params: unknown[] = [];

  if (tipo) {
    params.push(tipo);
    condiciones.push(`tipo = $${params.length}`);
  }
  if (variedad) {
    params.push(variedad);
    condiciones.push(`variedad = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    condiciones.push(
      `(nombre ILIKE $${params.length} OR descripcion ILIKE $${params.length})`,
    );
  }
  if (precioMax !== undefined) {
    params.push(precioMax);
    condiciones.push(
      `(COALESCE(gramos, 0) * precio_por_gramo + precio_base) <= $${params.length}`,
    );
  }

  const sql = `SELECT * FROM productos WHERE ${condiciones.join(" AND ")} ORDER BY tipo, variedad NULLS FIRST, id LIMIT 50`;

  const { rows } = await db.query<Producto>(sql, params);

  return rows.map((p) => ({ ...p, precio: calcularPrecio(p) }));
}

/** Obtiene un producto por id. */
export async function obtener(id: Id): Promise<ProductoConPrecio | null> {
  const idNumerico = Number(id);
  if (!Number.isInteger(idNumerico) || idNumerico <= 0) {
    return null;
  }

  const { rows } = await db.query<Producto>(
    "SELECT * FROM productos WHERE id = $1",
    [idNumerico],
  );
  if (!rows[0]) return null;
  return { ...rows[0], precio: calcularPrecio(rows[0]) };
}

/** Crea un producto nuevo. */
export async function crear(datos: DatosProductoEntrada): Promise<Producto> {
  const { rows } = await db.query<Producto>(
    `INSERT INTO productos (nombre, tipo, variedad, tamano, gramos, precio_base, precio_por_gramo, descripcion)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      datos.nombre,
      datos.tipo,
      datos.variedad || null,
      datos.tamano || null,
      datos.gramos ?? null,
      datos.precio_base ?? 0,
      datos.precio_por_gramo ?? 0,
      datos.descripcion || "",
    ],
  );
  return rows[0];
}

/** Actualiza un producto. */
export async function actualizar(
  id: Id,
  datos: DatosProductoEntrada,
): Promise<Producto | null> {
  const { rows } = await db.query<Producto>(
    `UPDATE productos
        SET nombre = $1, tipo = $2, variedad = $3, tamano = $4, gramos = $5,
            precio_base = $6, precio_por_gramo = $7, descripcion = $8, activo = $9
      WHERE id = $10
      RETURNING *`,
    [
      datos.nombre,
      datos.tipo,
      datos.variedad || null,
      datos.tamano || null,
      datos.gramos ?? null,
      datos.precio_base ?? 0,
      datos.precio_por_gramo ?? 0,
      datos.descripcion || "",
      datos.activo !== false,
      id,
    ],
  );
  return rows[0] || null;
}

/** Elimina (desactiva) un producto. */
export async function eliminar(id: Id): Promise<Producto | null> {
  const { rows } = await db.query<Producto>(
    "UPDATE productos SET activo = false WHERE id = $1 RETURNING *",
    [id],
  );
  return rows[0] || null;
}

/** Lista las variedades disponibles en el catálogo. */
export async function variedades(): Promise<string[]> {
  const { rows } = await db.query<{ variedad: string }>(
    "SELECT DISTINCT variedad FROM productos WHERE variedad IS NOT NULL ORDER BY variedad",
  );
  return rows.map((r) => r.variedad);
}

/** Busca varios productos por id en una sola consulta (para pedidos con N ítems). */
export async function obtenerVarios(
  ids: number[],
): Promise<ProductoConPrecio[]> {
  if (ids.length === 0) return [];

  const { rows } = await db.query<Producto>(
    "SELECT * FROM productos WHERE id = ANY($1::int[]) AND activo = true",
    [ids],
  );

  return rows.map((p) => ({ ...p, precio: calcularPrecio(p) }));
}
