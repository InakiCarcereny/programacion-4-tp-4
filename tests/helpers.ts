import * as db from "../src/db";
import { inicializarBase } from "../src/inicializar";

export { app } from "../src/app";

export async function prepararBase(): Promise<void> {
  await inicializarBase();
}