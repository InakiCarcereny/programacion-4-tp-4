var DIRECCION_GRAPHQL = "/graphql";

async function consultar(operacion, variables) {
  var respuesta;
  try {
    respuesta = await fetch(DIRECCION_GRAPHQL, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: operacion,
        variables: variables || {},
      }),
    });
  } catch (error) {
    throw new Error("No se pudo conectar con el servidor.");
  }

  var cuerpo = null;
  try {
    cuerpo = await respuesta.json();
  } catch (error) {
    cuerpo = null;
  }

  if (cuerpo && Array.isArray(cuerpo.errors) && cuerpo.errors.length > 0) {
    var mensaje = cuerpo.errors[0].message;
    throw new Error(
      typeof mensaje === "string" ? mensaje : "Ocurrió un error inesperado.",
    );
  }

  if (!respuesta.ok) {
    throw new Error("La operación no pudo completarse.");
  }

  if (cuerpo === null || cuerpo.data === null || typeof cuerpo.data !== "object") {
    throw new Error("Respuesta inválida del servidor.");
  }

  return cuerpo.data;
}