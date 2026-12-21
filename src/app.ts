import express from "express";
import helmet from "helmet";
import path from "path";

import config from "./config";
import { verificarCsrf } from "./middleware/csrf";
import { manejadorErrores, rutaNoEncontrada } from "./middleware/errores";
import { requiereRol, requiereSesion } from "./middleware/auth";
import { subirArchivo } from "./routes/admin.routes";

const app = express();

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'none'"],
      },
    },
  }),
);

app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true }));

// Archivos subidos por el panel de administración.
app.use("/uploads", express.static(config.uploadsDir));

// Sitio web estático
app.use(express.static(path.join(__dirname, "public")));



// Healthcheck de Docker.
app.get("/api/salud", (req, res) => {
  res.json({
    ok: true,
    servicio: "cafeteria-origen",
    hora: new Date().toISOString(),
  });
});

// Subida de archivos: única operación REST que cambia estado.
app.post(
  "/api/admin/imagenes",
  express.json({ limit: "3mb" }),
  verificarCsrf,
  requiereSesion,
  requiereRol("admin"),
  subirArchivo,
);

// El endpoint GraphQL (POST /graphql) se monta desde src/graphql/server.ts
// en el arranque del servidor (ver src/server.ts → configureGraphQL).

app.use("/api", rutaNoEncontrada);
app.use(manejadorErrores);

export default app;