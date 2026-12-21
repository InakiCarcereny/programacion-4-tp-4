import { beforeEach, describe, expect, test } from "vitest";

import {
  intentosAgotados,
  registrarFallo,
  reiniciarIntentos,
} from "../../src/middleware/limite-login";

describe("límite de intentos de login", () => {
  beforeEach(() => {
    reiniciarIntentos();
  });

  test("CA-10: no bloquea hasta el quinto fallo y bloquea después", () => {
    for (let i = 0; i < 5; i += 1) {
      expect(intentosAgotados("1.1.1.1")).toBe(false);
      registrarFallo("1.1.1.1");
    }

    expect(intentosAgotados("1.1.1.1")).toBe(true);
  });

  test("CA-10: cada IP lleva su propia cuenta", () => {
    for (let i = 0; i < 5; i += 1) {
      registrarFallo("1.1.1.1");
    }

    expect(intentosAgotados("2.2.2.2")).toBe(false);
  });

  test("CA-10: la ventana vence a los 15 minutos", () => {
    const inicio = 1_000_000;
    for (let i = 0; i < 5; i += 1) {
      registrarFallo("1.1.1.1", inicio);
    }

    expect(intentosAgotados("1.1.1.1", inicio + 14 * 60 * 1000)).toBe(true);
    expect(intentosAgotados("1.1.1.1", inicio + 15 * 60 * 1000 + 1)).toBe(false);
  });

  test("CA-12: sin fallos registrados nunca hay bloqueo", () => {
    expect(intentosAgotados("3.3.3.3")).toBe(false);
  });
});
