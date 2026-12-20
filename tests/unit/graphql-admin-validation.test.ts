import { describe, expect, test } from "vitest";

import { Role } from "../../src/graphql/generated";
import { validar } from "../../src/graphql/validation";
import {
  changeUserRoleSchema,
  originReportSchema,
  testConnectionSchema,
} from "../../src/graphql/validation/admin-validation";

const BAD_USER_INPUT = expect.objectContaining({
  extensions: { code: "BAD_USER_INPUT" },
});

describe("changeUserRoleSchema", () => {
  test("CA-6: convierte el userId a número", () => {
    const datos = validar(changeUserRoleSchema, {
      userId: "12",
      role: Role.Barista,
    });
    expect(datos).toEqual({ userId: 12, role: Role.Barista });
  });

  test.each(["abc", "-3", "1.5", "0", ""])(
    "CA-6: rechaza el userId %j",
    (userId) => {
      expect(() =>
        validar(changeUserRoleSchema, { userId, role: Role.Admin }),
      ).toThrow(BAD_USER_INPUT);
    },
  );
});

describe("originReportSchema", () => {
  test("CA-8: sin fechas no hay rango", () => {
    expect(validar(originReportSchema, {})).toEqual({
      desde: null,
      hasta: null,
    });
    expect(validar(originReportSchema, { from: null, to: null })).toEqual({
      desde: null,
      hasta: null,
    });
  });

  test("CA-8: una fecha `to` incluye el día completo (hasta es exclusivo)", () => {
    const rango = validar(originReportSchema, {
      from: "2024-01-10",
      to: "2024-01-10",
    });

    expect(rango.desde?.toISOString()).toBe("2024-01-10T00:00:00.000Z");
    expect(rango.hasta?.toISOString()).toBe("2024-01-11T00:00:00.000Z");
  });

  test("CA-8: acepta fechas y horas ISO 8601 con zona", () => {
    const rango = validar(originReportSchema, {
      from: "2024-01-10T08:30:00Z",
      to: "2024-01-10T20:00:00-03:00",
    });

    expect(rango.desde?.toISOString()).toBe("2024-01-10T08:30:00.000Z");
    expect(rango.hasta?.getTime()).toBe(
      Date.parse("2024-01-10T23:00:00.000Z") + 1,
    );
  });

  test.each([
    ["2024-13-45"],
    ["2023-02-30"],
    ["ayer"],
    ["2024-01-10 12:00"],
    ["1' OR '1'='1"],
    [""],
  ])("CA-9: rechaza la fecha %j", (valor) => {
    expect(() => validar(originReportSchema, { from: valor })).toThrow(
      BAD_USER_INPUT,
    );
  });

  test("CA-9: rechaza un rango invertido", () => {
    expect(() =>
      validar(originReportSchema, { from: "2024-05-02", to: "2024-05-01" }),
    ).toThrow(BAD_USER_INPUT);
  });
});

describe("testConnectionSchema", () => {
  test.each(["localhost", "127.0.0.1", "proveedor.origen.com", "a"])(
    "CA-11: acepta el host %j",
    (host) => {
      expect(validar(testConnectionSchema, { host })).toEqual({ host });
    },
  );

  test.each([
    "127.0.0.1; id",
    "127.0.0.1 && id",
    "$(id)",
    "`id`",
    "a b",
    "-c",
    ".oculto",
    "termina.",
    "a|b",
    "a\nb",
    "",
    "a".repeat(254),
  ])("CA-13: rechaza el host %j", (host) => {
    expect(() => validar(testConnectionSchema, { host })).toThrow(
      BAD_USER_INPUT,
    );
  });
});
