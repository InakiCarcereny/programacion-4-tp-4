# Pantalla de la cola de la barra

## Operaciones GraphQL que usa (el schema no cambia)

```graphql
query ColaBarra {
  pendientes: orders(status: PENDING) { ...PedidoCola }
  enPreparacion: orders(status: IN_PREPARATION) { ...PedidoCola }
}
fragment PedidoCola on Order {
  id status createdAt table { number } items { quantity product { name size } }
}
mutation CambiarEstado($id: ID!, $status: OrderStatus!) { changeOrderStatus(id: $id, status: $status) { id status } }
```

## Criterios de aceptación

- **CA-1** Dado el módulo de la barra, cuando se lee la consulta de la cola,
  entonces es una operación con nombre que trae pendientes y en preparación en
  una sola petición y no pide campos que la pantalla no usa (sin `total` ni
  `price`).
- **CA-2** Dado un pedido y un estado, cuando se cambia, entonces el id y el
  estado viajan solo como variables.
- **CA-3** Dado un pedido PENDING, cuando se dibujan sus acciones, entonces
  ofrece "Preparar" (→ IN_PREPARATION) y "Cancelar" (→ CANCELLED).
- **CA-4** Dado un pedido IN_PREPARATION, cuando se dibujan sus acciones,
  entonces ofrece "Marcar listo" (→ READY).
- **CA-5** Dado cualquier otro estado, cuando se piden las acciones, entonces no
  hay ninguna.
- **CA-6** Dado el módulo, cuando se lee el intervalo de refresco, entonces vale
  10000 ms y `barra.js` lo usa con `setInterval`.
- **CA-7** Dado un error de GraphQL, cuando falla una operación, entonces el
  mensaje original llega intacto a quien la llamó.
- **CA-8** Dado el código del front, cuando se revisan `operations/bar.js` y
  `barra.js`, entonces no usan `innerHTML` y no usan `fetch`.
- **CA-9** Dado `barra.html`, cuando se revisa, entonces carga `graphql.js`,
  `operations/bar.js` y `barra.js`, y no tiene scripts en línea (CSP).
- **CA-10** (visual, se prueba a mano y en E2E) Dado un error al refrescar o al
  cambiar un estado, cuando se muestra el mensaje con `textContent`, entonces la
  cola que ya estaba en pantalla se conserva.

## Errores

`UNAUTHENTICATED` y `FORBIDDEN` se muestran como mensaje y se ofrece iniciar
sesión. Cualquier otro error se muestra tal cual, sin borrar la cola.
