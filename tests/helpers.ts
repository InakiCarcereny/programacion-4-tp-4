import * as db from "../src/db";
import { inicializarBase } from "../src/inicializar";
import app from "../src/app";

export { app };

export async function prepararBase(): Promise<void> {
  await inicializarBase();
}