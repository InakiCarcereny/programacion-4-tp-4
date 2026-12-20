import assert from "node:assert/strict";
import { before, beforeEach, describe, test } from "node:test";
import request from "supertest";

import app from "../src/app";
import * as db from "../src/db";
import { configureGraphQL } from "../src/graphql/server";
import type { Rol } from "../src/tipos";
import { cookieDeSesion, usuarioDeSesion } from "./helpers/graphql-auth";
import { prepararBase } from "./helpers";

process.env.NODE_ENV = "test";

const LISTAR = `
  query Resenas {
    reviews { id author text rating createdAt }
  }
`;

const CREAR = `
  mutation CrearResena($text: String!, $rating: Int!) {
    createReview(text: $text, rating: $rating) { id author text rating createdAt }
  }
`;

interface Respuesta {
  data: Record<string, unknown> | null;
  errors?: { message: string; extensions?: { code?: string } }[];
}

interface ResenaDto {
  id: string;
  author: string;
  text: string;
  rating: number;
  createdAt: string;
}

async function enviar(
  query: string,
  variables: Record<string, unknown> = {},
  cookie?: string,
): Promise<Respuesta> {
  const peticion = request(app)
    .post("/graphql")
    .set("Content-Type", "application/json");
  if (cookie) peticion.set("Cookie", cookie);
  const respuesta = await peticion.send({ query, variables });
  return respuesta.body as Respuesta;
}

function cookieDe(rol: Rol): string {
  return cookieDeSesion({ ...usuarioDeSesion(rol), nombre: "Ana Prueba" });
}

function codigo(cuerpo: Respuesta): string | undefined {
  return cuerpo.errors?.[0]?.extensions?.code;
}

async function contarResenas(): Promise<number> {
  const { rows } = await db.query<{ total: number }>(
    "SELECT COUNT(*)::int AS total FROM comentarios",
  );
  return rows[0].total;
}

before(async () => {
  await prepararBase();
  await configureGraphQL(app);
});

beforeEach(async () => {
  await db.query("DELETE FROM comentarios");
});

describe("Reviews", () => {
  test("CA-1: lists reviews without a session, newest first, with ISO dates", async () => {
    await db.query(
      `INSERT INTO comentarios (autor, texto, calificacion) VALUES
         ('uno', 'primera', 4), ('dos', 'segunda', 5)`,
    );

    const cuerpo = await enviar(LISTAR);
    const resenas = (cuerpo.data as { reviews: ResenaDto[] }).reviews;

    assert.equal(cuerpo.errors, undefined);
    assert.equal(resenas.length, 2);
    assert.equal(resenas[0].text, "segunda");
    assert.equal(resenas[0].author, "dos");
    assert.equal(resenas[0].rating, 5);
    assert.equal(new Date(resenas[0].createdAt).toISOString(), resenas[0].createdAt);
  });

  test("CA-2: returns at most 50 reviews", async () => {
    await db.query(
      `INSERT INTO comentarios (autor, texto, calificacion)
       SELECT 'bot', 'resena ' || n, 3 FROM generate_series(1, 55) AS n`,
    );

    const cuerpo = await enviar(LISTAR);
    assert.equal((cuerpo.data as { reviews: ResenaDto[] }).reviews.length, 50);
  });

  test("CA-3: rejects createReview without a session with UNAUTHENTICATED", async () => {
    const cuerpo = await enviar(CREAR, { text: "hola", rating: 5 });

    assert.equal(codigo(cuerpo), "UNAUTHENTICATED");
    assert.equal(await contarResenas(), 0);
  });

  test("CA-4: creates a review whose author comes from the session", async () => {
    const cuerpo = await enviar(
      CREAR,
      { text: "Excelente espresso", rating: 5 },
      cookieDe("cliente"),
    );
    const creada = (cuerpo.data as { createReview: ResenaDto }).createReview;

    assert.equal(cuerpo.errors, undefined);
    assert.equal(creada.author, "Ana Prueba");
    assert.equal(creada.text, "Excelente espresso");
    assert.equal(creada.rating, 5);

    const lista = await enviar(LISTAR);
    const resenas = (lista.data as { reviews: ResenaDto[] }).reviews;
    assert.equal(resenas.length, 1);
    assert.equal(resenas[0].id, creada.id);
  });

  test("CA-5: rejects empty or blank text with BAD_USER_INPUT", async () => {
    for (const text of ["", "   "]) {
      const cuerpo = await enviar(CREAR, { text, rating: 4 }, cookieDe("cliente"));
      assert.equal(codigo(cuerpo), "BAD_USER_INPUT");
    }
    assert.equal(await contarResenas(), 0);
  });

  test("CA-6: accepts 500 characters and rejects 501 with BAD_USER_INPUT", async () => {
    const cookie = cookieDe("cliente");

    const largo = await enviar(CREAR, { text: "a".repeat(501), rating: 4 }, cookie);
    assert.equal(codigo(largo), "BAD_USER_INPUT");

    const justo = await enviar(CREAR, { text: "a".repeat(500), rating: 4 }, cookie);
    assert.equal(justo.errors, undefined);
    assert.equal(await contarResenas(), 1);
  });

  test("CA-7: rejects rating 0 and 6 with BAD_USER_INPUT", async () => {
    for (const rating of [0, 6]) {
      const cuerpo = await enviar(CREAR, { text: "ok", rating }, cookieDe("cliente"));
      assert.equal(codigo(cuerpo), "BAD_USER_INPUT");
    }
    assert.equal(await contarResenas(), 0);
  });

  test("CA-8: stores HTML exactly as typed", async () => {
    const html = "<img src=x onerror=alert(1)>";
    const cuerpo = await enviar(CREAR, { text: html, rating: 3 }, cookieDe("cliente"));
    assert.equal((cuerpo.data as { createReview: ResenaDto }).createReview.text, html);

    const { rows } = await db.query<{ texto: string }>("SELECT texto FROM comentarios");
    assert.equal(rows[0].texto, html);
  });

  test("CA-9: validation errors do not reflect the input", async () => {
    const hostil = `<script>alert(1)</script>${"x".repeat(600)}`;
    const cuerpo = await enviar(CREAR, { text: hostil, rating: 3 }, cookieDe("cliente"));

    assert.equal(codigo(cuerpo), "BAD_USER_INPUT");
    assert.ok(!JSON.stringify(cuerpo).includes("<script>"));
  });

  test("CA-10: any logged-in role can publish", async () => {
    for (const rol of ["cliente", "mozo", "barista", "admin"] as const) {
      const cuerpo = await enviar(CREAR, { text: `hola ${rol}`, rating: 4 }, cookieDe(rol));
      assert.equal(cuerpo.errors, undefined, `el rol ${rol} debería poder publicar`);
    }
    assert.equal(await contarResenas(), 4);
  });

  test("CA-11: without a session, invalid data still gives UNAUTHENTICATED", async () => {
    const cuerpo = await enviar(CREAR, { text: "", rating: 99 });
    assert.equal(codigo(cuerpo), "UNAUTHENTICATED");
  });
});
