import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { beforeEach, describe, test } from "vitest";

type Variables = Record<string, unknown>;

interface Llamada {
  operacion: string;
  variables: Variables | undefined;
}

interface Resena {
  id: string;
  author: string;
  text: string;
  rating: number;
  createdAt: string;
}

interface OperacionesResenas {
  LISTAR_RESENAS: string;
  CREAR_RESENA: string;
  USUARIO_ACTUAL: string;
  INICIAR_SESION: string;
  listarResenas: () => Promise<Resena[]>;
  crearResena: (texto: string, puntaje: number) => Promise<Resena>;
  usuarioActual: () => Promise<{ username: string } | null>;
  iniciarSesion: (usuario: string, contrasena: string) => Promise<unknown>;
  estrellas: (puntaje: unknown) => string;
}

const rutaReviews = path.join(__dirname, "../../src/public/js/operations/reviews.js");
const rutaApp = path.join(__dirname, "../../src/public/js/app.js");

let llamadas: Llamada[];
let respuesta: () => Promise<Record<string, unknown>>;

function cargarModulo(): OperacionesResenas {
  llamadas = [];
  const contexto: Record<string, unknown> = {
    consultar: (operacion: string, variables?: Variables) => {
      llamadas.push({ operacion, variables });
      return respuesta();
    },
  };
  vm.createContext(contexto);
  vm.runInContext(fs.readFileSync(rutaReviews, "utf8"), contexto);
  return contexto.OperacionesResenas as OperacionesResenas;
}

function plano(valor: unknown): unknown {
  return JSON.parse(JSON.stringify(valor));
}

beforeEach(() => {
  respuesta = async () => ({});
});

describe("operations/reviews.js", () => {
  test("CA-1: the operations are named constants that ask only for the needed fields", () => {
    const ops = cargarModulo();

    assert.match(ops.LISTAR_RESENAS, /^\s*query Resenas\b/);
    assert.match(ops.CREAR_RESENA, /mutation CrearResena\(\$text: String!, \$rating: Int!\)/);
    for (const campo of ["id", "author", "text", "rating", "createdAt"]) {
      assert.match(ops.LISTAR_RESENAS, new RegExp(`\\b${campo}\\b`));
    }
  });

  test("CA-2: user values travel as variables, never inside the query text", async () => {
    const ops = cargarModulo();
    const hostil = `"}) { id } } mutation { logout } #`;
    respuesta = async () => ({ createReview: { id: "1" } });

    await ops.crearResena(hostil, 4);

    assert.equal(llamadas.length, 1);
    assert.equal(llamadas[0].operacion, ops.CREAR_RESENA);
    assert.ok(!llamadas[0].operacion.includes("logout"));
    assert.deepEqual(plano(llamadas[0].variables), { text: hostil, rating: 4 });
  });

  test("CA-3: login sends the credentials as variables", async () => {
    const ops = cargarModulo();
    respuesta = async () => ({ login: { username: "cliente" } });

    await ops.iniciarSesion("cliente", "secreta");

    assert.equal(llamadas[0].operacion, ops.INICIAR_SESION);
    assert.ok(!llamadas[0].operacion.includes("secreta"));
    assert.deepEqual(plano(llamadas[0].variables), {
      username: "cliente",
      password: "secreta",
    });
  });

  test("CA-4: listarResenas returns the reviews, or an empty list if there are none", async () => {
    const ops = cargarModulo();

    respuesta = async () => ({
      reviews: [{ id: "1", author: "Ana", text: "Rico", rating: 5, createdAt: "x" }],
    });
    assert.equal((await ops.listarResenas()).length, 1);

    respuesta = async () => ({});
    assert.deepEqual(plano(await ops.listarResenas()), []);
  });

  test("CA-5: usuarioActual returns null when nobody is logged in", async () => {
    const ops = cargarModulo();
    respuesta = async () => ({ currentUser: null });
    assert.equal(await ops.usuarioActual(), null);
  });

  test("CA-6: GraphQL errors reach the caller with their original message", async () => {
    const ops = cargarModulo();
    respuesta = async () => {
      throw new Error("Necesitás iniciar sesión.");
    };

    await assert.rejects(() => ops.crearResena("hola", 5), {
      message: "Necesitás iniciar sesión.",
    });
  });

  test("CA-7: estrellas draws one star per point and tolerates bad values", () => {
    const ops = cargarModulo();
    assert.equal(ops.estrellas(3), "★★★");
    assert.equal(ops.estrellas(0), "");
    assert.equal(ops.estrellas(9), "★★★★★");
    assert.equal(ops.estrellas("x"), "");
  });

  test("CA-8: the module never uses innerHTML nor fetch", () => {
    const fuente = fs.readFileSync(rutaReviews, "utf8");
    assert.ok(!/innerHTML/.test(fuente));
    assert.ok(!/fetch\s*\(/.test(fuente));
  });
});

describe("app.js reviews section", () => {
  test("CA-8: no longer talks to the REST comments API", () => {
    assert.ok(!fs.readFileSync(rutaApp, "utf8").includes("/comentarios"));
  });

  test("CA-8: shows reviews with textContent, not innerHTML", () => {
    assert.ok(!/innerHTML/.test(fs.readFileSync(rutaApp, "utf8")));
  });
});
