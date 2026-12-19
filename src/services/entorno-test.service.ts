import { calcularPrecio } from "../catalogo";
import * as db from "../db";
import type { Producto } from "../tipos";

export interface SembrarResultado {
  pedidos: number;
  resenas: number;
}

export async function resetear(): Promise<void> {
  await db.query("DELETE FROM pedidos");
  await db.query("DELETE FROM comentarios");
}

export async function sembrar(): Promise<SembrarResultado> {
  await resetear();

  const { rows: mesas } = await db.query<{ id: number }>(
    "SELECT id FROM mesas ORDER BY numero LIMIT 3",
  );
  const { rows: productos } = await db.query<Producto>(
    "SELECT * FROM productos WHERE activo = TRUE ORDER BY id LIMIT 2",
  );

  const estados = ["pendiente", "en_preparacion", "listo"];

  for (const [indice, mesa] of mesas.entries()) {
    const estado = estados[indice] ?? "pendiente";
    const cantidadUno = 1 + indice;
    const cantidadDos = 2;
    const precioUno = calcularPrecio(productos[0]);
    const precioDos = calcularPrecio(productos[1]);
    const total = precioUno * cantidadUno + precioDos * cantidadDos;

    const { rows: creados } = await db.query<{ id: number }>(
      `INSERT INTO pedidos (mesa_id, cliente, estado, total)
       VALUES ($1, 'e2e', $2, $3) RETURNING id`,
      [mesa.id, estado, total],
    );

    await db.query(
      `INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
       VALUES ($1, $2, $3, $4), ($1, $5, $6, $7)`,
      [
        creados[0].id,
        productos[0].id,
        cantidadUno,
        precioUno,
        productos[1].id,
        cantidadDos,
        precioDos,
      ],
    );
  }

  await db.query(
    `INSERT INTO comentarios (autor, texto, calificacion)
     VALUES ('e2e', 'Excelente café de origen.', 5), ('e2e', 'Muy buena atención.', 4)`,
  );

  return { pedidos: mesas.length, resenas: 2 };
}