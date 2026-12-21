import { expect, type APIRequestContext, type BrowserContext } from "@playwright/test";

const GRAPHQL = "/graphql";
const SESSION_COOKIE = "origen_session";

interface GqlBody<T> {
  data?: T;
  errors?: Array<{ message: string; extensions?: { code?: string } }>;
}

export async function gql<T>(
  request: APIRequestContext,
  query: string,
  variables?: Record<string, unknown>,
): Promise<GqlBody<T>> {
  const response = await request.post(GRAPHQL, {
    data: { query, variables },
  });
  expect(response.ok()).toBeTruthy();
  return (await response.json()) as GqlBody<T>;
}

export async function resetAndSeed(request: APIRequestContext): Promise<void> {
  const reset = await gql<{ resetear: boolean }>(
    request,
    "mutation Resetear { resetear }",
  );
  expect(reset.errors, reset.errors?.[0]?.message).toBeUndefined();
  expect(reset.data?.resetear).toBe(true);

  const seed = await gql<{ sembrar: { pedidos: number; resenas: number } }>(
    request,
    "mutation Sembrar { sembrar { pedidos resenas } }",
  );
  expect(seed.errors, seed.errors?.[0]?.message).toBeUndefined();
  expect(seed.data?.sembrar.pedidos).toBeGreaterThan(0);
}

export async function loginAs(
  request: APIRequestContext,
  context: BrowserContext,
  baseURL: string,
  username: string,
  password: string,
): Promise<void> {
  const body = await gql<{ login: { username: string; role: string } }>(
    request,
    `mutation Login($username: String!, $password: String!) {
      login(username: $username, password: $password) { username role }
    }`,
    { username, password },
  );
  expect(body.errors, body.errors?.[0]?.message).toBeUndefined();
  expect(body.data?.login.username).toBe(username);

  const state = await request.storageState();
  const session = state.cookies.find((cookie) => cookie.name === SESSION_COOKIE);
  expect(session, "no se recibió la cookie de sesión").toBeTruthy();

  const url = new URL(baseURL);
  await context.addCookies([
    {
      name: session!.name,
      value: session!.value,
      domain: url.hostname,
      path: "/",
      httpOnly: session!.httpOnly,
      secure: session!.secure,
      sameSite: session!.sameSite,
    },
  ]);
}

export const USERS = {
  barista: { username: "barista", password: "cafe123" },
  admin: { username: "admin", password: "admin" },
  cliente: { username: "cliente", password: "cliente" },
} as const;
