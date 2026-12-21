import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { buildSchema, parse, print, validate } from "graphql";
import { describe, expect, test } from "vitest";

const carpeta = path.join(__dirname, "../../src/public/js/operations");
const esquema = buildSchema(
  fs.readFileSync(
    path.join(__dirname, "../../src/graphql/schema.graphql"),
    "utf8",
  ),
);

function cargar(archivo: string, nombre: string): Record<string, string> {
  const contexto: Record<string, unknown> = {};
  vm.createContext(contexto);
  vm.runInContext(
    `${fs.readFileSync(path.join(carpeta, archivo), "utf8")}\nglobalThis.__ops = ${nombre};`,
    contexto,
  );
  return contexto.__ops as Record<string, string>;
}

const grupos: [string, string, string][] = [
  ["auth.js", "OperacionesAuth", "sesión"],
  ["admin.js", "OperacionesAdmin", "administración"],
];

describe.each(grupos)("operaciones de %s", (archivo, nombre) => {
  const operaciones = cargar(archivo, nombre);

  test("cada operación es válida contra el esquema", () => {
    for (const [clave, texto] of Object.entries(operaciones)) {
      const errores = validate(esquema, parse(texto));
      expect(errores.map((e) => `${clave}: ${e.message}`)).toEqual([]);
    }
  });

  test("cada operación lleva nombre y usa variables, sin valores incrustados", () => {
    for (const [clave, texto] of Object.entries(operaciones)) {
      expect(texto, clave).toMatch(/^(query|mutation) [A-Z][A-Za-z]+/);
      expect(texto, clave).not.toMatch(/"[^"]*"/);
    }
  });
});

describe("campos pedidos", () => {
  test("la lista de usuarios no pide nada fuera de id, username y role", () => {
    const { usuarios } = cargar("admin.js", "OperacionesAdmin");
    expect(print(parse(usuarios))).toBe(
      print(parse("query Usuarios { users { id username role } }")),
    );
  });
});
