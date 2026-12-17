import app from './app';
import config from './config';
import { inicializarBase } from './inicializar';
import { configureGraphQL } from "./graphql/server";

export async function arrancar(): Promise<void> {
  try {
    await inicializarBase();
    console.log("[origen] initial data verified");
  } catch (error) {
    console.error(
      "[origen] initial data could not be loaded:",
      (error as Error).message,
    );
  }

  await configureGraphQL(app);

  app.listen(config.port, () => {
    const hostPort = process.env.APP_PORT || config.port;
    console.log(
      `[origen] Cafetería Origen listening on http://localhost:${hostPort}`,
    );
  });
}
arrancar();
