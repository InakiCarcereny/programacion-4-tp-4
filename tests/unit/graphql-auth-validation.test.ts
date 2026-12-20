import { describe, expect, test } from "vitest";

import { validar } from "../../src/graphql/validation";
import { loginSchema } from "../../src/graphql/validation/auth-validation";

describe("loginSchema", () => {
  test("CA-4: acepta un usuario y una contraseña válidos", () => {
    const datos = validar(loginSchema, { username: "valentina", password: "x" });
    expect(datos).toEqual({ username: "valentina", password: "x" });
  });

  test("CA-4: rechaza un usuario vacío con BAD_USER_INPUT", () => {
    expect(() => validar(loginSchema, { username: "   ", password: "x" })).toThrow(
      expect.objectContaining({
        extensions: { code: "BAD_USER_INPUT" },
      }),
    );
  });

  test("CA-4: rechaza una contraseña vacía con BAD_USER_INPUT", () => {
    expect(() => validar(loginSchema, { username: "u", password: "" })).toThrow(
      expect.objectContaining({
        extensions: { code: "BAD_USER_INPUT" },
      }),
    );
  });

  test("CA-4: rechaza usuarios o contraseñas demasiado largos", () => {
    expect(() =>
      validar(loginSchema, { username: "u".repeat(51), password: "x" }),
    ).toThrow();
    expect(() =>
      validar(loginSchema, { username: "u", password: "x".repeat(129) }),
    ).toThrow();
  });

  test("CA-4: no recorta la contraseña", () => {
    const datos = validar(loginSchema, { username: "u", password: " x " });
    expect(datos.password).toBe(" x ");
  });
});
