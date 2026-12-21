# Propuesta: pantalla de la cola de la barra (frontend)

## Por qué

Parte visible de la funcionalidad 6 del TP final: una pantalla nueva
(`barra.html`) con los pedidos PENDING e IN_PREPARATION, sus ítems y su mesa, en
una sola consulta, con botones para avanzar el estado y actualización cada 10
segundos.

## Qué cambia

- `src/public/barra.html` y `src/public/css/barra.css`.
- `src/public/js/operations/bar.js`: operaciones como constantes con nombre y
  funciones que llaman a `consultar()`.
- `src/public/js/barra.js`: dibuja la cola, maneja los botones y el refresco.

## Dependencias

- Persona 2: la query `orders(status)` y los campos de `Order`.
- Persona 3: la mutation `login` (la pantalla incluye un acceso mínimo).
- Mi cambio `bar-queue`: `changeOrderStatus`.

## Fuera de alcance

Editar pedidos, ver el total, o mostrar los pedidos LISTO y ENTREGADO.
