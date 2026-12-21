/* =============================================================================
   Cola de la barra: pedidos PENDING e IN_PREPARATION en una sola consulta.

   Todo el texto se inserta con textContent. Si una consulta falla se muestra el
   mensaje y se conserva la cola que ya estaba en pantalla.
   ============================================================================= */
(function () {
  "use strict";

  var Ops = OperacionesBarra;
  var temporizador = null;
  var cargando = false;

  function $(selector) {
    return document.querySelector(selector);
  }

  function crearEl(etiqueta, atributos, hijos) {
    var el = document.createElement(etiqueta);
    Object.keys(atributos || {}).forEach(function (clave) {
      el.setAttribute(clave, atributos[clave]);
    });
    (hijos || []).forEach(function (hijo) {
      el.appendChild(
        typeof hijo === "string" ? document.createTextNode(hijo) : hijo,
      );
    });
    return el;
  }

  function reemplazarHijos(contenedor, hijos) {
    while (contenedor.firstChild) contenedor.removeChild(contenedor.firstChild);
    hijos.forEach(function (hijo) {
      contenedor.appendChild(hijo);
    });
  }

  function mostrarMensaje(mensaje, esError) {
    var el = $("#barra-mensaje");
    el.className = esError ? "form-feedback is-error" : "form-feedback";
    el.textContent = mensaje;
  }

  function horaDe(iso) {
    var fecha = new Date(iso);
    return isNaN(fecha.getTime())
      ? ""
      : fecha.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" });
  }

  function descripcionDeItem(item) {
    var producto = item.product || {};
    var nombre = producto.size ? producto.name + " " + producto.size : producto.name;
    return item.quantity + " × " + nombre;
  }

  function tarjetaDePedido(pedido) {
    var mesa = pedido.table ? "Mesa " + pedido.table.number : "Para retirar";

    var acciones = Ops.accionesDeEstado(pedido.status).map(function (accion) {
      var boton = crearEl("button", { type: "button", class: accion.clase }, [
        accion.texto,
      ]);
      boton.addEventListener("click", function () {
        cambiarEstado(pedido.id, accion.status, boton);
      });
      return boton;
    });

    return crearEl("article", { class: "card barra-pedido" }, [
      crearEl("div", { class: "barra-pedido-cabecera" }, [
        crearEl("span", { class: "barra-mesa" }, [mesa]),
        crearEl("span", { class: "barra-hora" }, [
          "#" + pedido.id + " · " + horaDe(pedido.createdAt),
        ]),
      ]),
      crearEl(
        "ul",
        { class: "barra-items" },
        (pedido.items || []).map(function (item) {
          return crearEl("li", {}, [descripcionDeItem(item)]);
        }),
      ),
      crearEl("div", { class: "barra-acciones" }, acciones),
    ]);
  }

  function dibujarLista(selector, contador, pedidos) {
    var cont = $(selector);
    $(contador).textContent = "(" + pedidos.length + ")";
    if (pedidos.length === 0) {
      reemplazarHijos(cont, [crearEl("p", { class: "empty" }, ["Sin pedidos."])]);
      return;
    }
    reemplazarHijos(cont, pedidos.map(tarjetaDePedido));
  }

  function dibujarCola(cola) {
    dibujarLista("#barra-pendientes", "#barra-contador-pendientes", cola.pendientes);
    dibujarLista("#barra-preparacion", "#barra-contador-preparacion", cola.enPreparacion);
  }

  function esErrorDeSesion(error) {
    return /sesi[oó]n|permiso/i.test(error.message || "");
  }

  function cargarCola() {
    if (cargando) return Promise.resolve();
    cargando = true;
    return Ops.consultarCola()
      .then(function (cola) {
        dibujarCola(cola);
        mostrarMensaje("", false);
      })
      .catch(function (error) {
        // La cola que ya estaba en pantalla se conserva.
        mostrarMensaje(error.message, true);
        if (esErrorDeSesion(error)) mostrarLogin(true);
      })
      .then(function () {
        cargando = false;
      });
  }

  function cambiarEstado(id, status, boton) {
    boton.disabled = true;
    Ops.cambiarEstado(id, status)
      .then(function () {
        return cargarCola();
      })
      .catch(function (error) {
        boton.disabled = false;
        mostrarMensaje(error.message, true);
      });
  }

  function mostrarLogin(visible) {
    $("#barra-login").hidden = !visible;
    $("#barra-cola").hidden = visible;
  }

  function arrancarRefresco() {
    if (temporizador !== null) return;
    temporizador = setInterval(cargarCola, Ops.INTERVALO_REFRESCO_MS);
  }

  function ingresar() {
    Ops.iniciarSesion(
      $("#barra-usuario-input").value,
      $("#barra-clave-input").value,
    ).then(
      function () {
        $("#barra-clave-input").value = "";
        mostrarLogin(false);
        mostrarMensaje("", false);
        cargarCola();
        arrancarRefresco();
      },
      function (error) {
        mostrarMensaje(error.message, true);
      },
    );
  }

  function iniciar() {
    $("#barra-ingresar").addEventListener("click", ingresar);
    $("#barra-clave-input").addEventListener("keydown", function (e) {
      if (e.key !== "Enter") return;
      e.preventDefault();
      ingresar();
    });

    Ops.usuarioActual().then(
      function (usuario) {
        if (usuario === null) {
          mostrarLogin(true);
          return;
        }
        $("#barra-usuario").textContent = usuario.username;
        mostrarLogin(false);
        cargarCola();
        arrancarRefresco();
      },
      function (error) {
        mostrarMensaje(error.message, true);
        mostrarLogin(true);
      },
    );
  }

  document.addEventListener("DOMContentLoaded", iniciar);
})();
