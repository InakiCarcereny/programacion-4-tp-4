/* =============================================================================
   Cafetería Origen — lógica del panel de administración
   ============================================================================= */
(function () {
  "use strict";

  var usuario = null;

  var ESTADOS_PEDIDO = [
    "PENDING",
    "IN_PREPARATION",
    "READY",
    "DELIVERED",
    "CANCELLED",
  ];
  var ROLES = ["CUSTOMER", "WAITER", "BARISTA", "ADMIN"];
  var ETIQUETAS_ROL = {
    CUSTOMER: "cliente",
    WAITER: "mozo",
    BARISTA: "barista",
    ADMIN: "admin",
  };
  var ETIQUETAS_ESTADO = {
    PENDING: "Pendiente",
    IN_PREPARATION: "En preparación",
    READY: "Listo",
    DELIVERED: "Entregado",
    CANCELLED: "Cancelado",
  };

  function etiquetaRol(rol) {
    return ETIQUETAS_ROL[rol] || texto(rol);
  }

  function etiquetaEstado(estado) {
    return ETIQUETAS_ESTADO[estado] || texto(estado);
  }

  function $(sel) {
    return document.querySelector(sel);
  }
  function $$(sel) {
    return Array.prototype.slice.call(document.querySelectorAll(sel));
  }

  function money(valor) {
    return Number(valor || 0).toLocaleString("es-AR", {
      style: "currency",
      currency: "ARS",
    });
  }

  function texto(valor) {
    return valor == null ? "" : String(valor);
  }

  function crearEl(tag, opciones, hijos) {
    var nodo = document.createElement(tag);
    opciones = opciones || {};
    Object.keys(opciones).forEach(function (clave) {
      if (clave === "class") nodo.className = opciones[clave];
      else nodo.setAttribute(clave, opciones[clave]);
    });
    (hijos || []).forEach(function (hijo) {
      if (hijo == null) return;
      nodo.appendChild(
        typeof hijo === "string" ? document.createTextNode(hijo) : hijo,
      );
    });
    return nodo;
  }

  function vaciar(nodo) {
    while (nodo.firstChild) nodo.removeChild(nodo.firstChild);
  }

  function reemplazarHijos(nodo, hijos) {
    vaciar(nodo);
    (hijos || []).forEach(function (hijo) {
      if (hijo == null) return;
      nodo.appendChild(
        typeof hijo === "string" ? document.createTextNode(hijo) : hijo,
      );
    });
  }

  function feedback(el, mensaje, ok) {
    el.className = "form-feedback " + (ok ? "is-ok" : "is-error");
    el.textContent = mensaje;
  }

  function crearKpi(k) {
    return crearEl("div", { class: "kpi" }, [
      crearEl("div", { class: "kpi-label" }, [texto(k.label)]),
      crearEl("div", { class: "kpi-value" }, [texto(k.value)]),
    ]);
  }

  /* ------------------------------------------------------------------ login */
  function iniciarSesion(evento) {
    evento.preventDefault();
    var caja = $("#login-feedback");
    caja.className = "form-feedback";

    consultar(OperacionesAuth.login, {
      username: $("#login-usuario").value,
      password: $("#login-password").value,
    })
      .then(function (datos) {
        usuario = datos.login;
        $("#login-password").value = "";
        mostrarPanel();
      })
      .catch(function (error) {
        feedback(caja, error.message, false);
      });
  }

  function cerrarSesion() {
    consultar(OperacionesAuth.logout)
      .then(function () {
        usuario = null;
        $("#vista-login").hidden = false;
        $("#vista-panel").hidden = true;
        $("#admin-user").textContent = "";
        $("#panel-feedback").textContent = "";
      })
      .catch(function (error) {
        feedback($("#panel-feedback"), error.message, false);
      });
  }

  function mostrarPanel() {
    $("#vista-login").hidden = true;
    $("#vista-panel").hidden = false;
    $("#panel-feedback").textContent = "";
    reemplazarHijos($("#admin-user"), [
      "Sesión de ",
      crearEl("strong", {}, [texto(usuario.username)]),
      " · rol: ",
      crearEl("strong", {}, [etiquetaRol(usuario.role)]),
    ]);
    $("#panel-bienvenida").textContent = "Hola, " + usuario.username;
    cargarTodo();
  }

  function cargarTodo() {
    cargarResumen();
    cargarPedidos();
    cargarProductos();
    cargarReportes();
    cargarUsuarios();
  }

  /* ---------------------------------------------------------------- resumen */
  function calcularKpisOrigen(filas) {
    var facturado = 0;
    var unidades = 0;
    var mejor = null;
    filas.forEach(function (fila) {
      facturado += fila.revenue;
      unidades += fila.units;
      if (mejor === null || fila.revenue > mejor.revenue) mejor = fila;
    });
    return [
      { label: "Facturación total", value: money(facturado) },
      { label: "Unidades vendidas", value: unidades },
      {
        label: "Origen que más factura",
        value: mejor ? texto(mejor.origin) : "—",
      },
      {
        label: "Unidades por origen",
        value:
          filas
            .map(function (fila) {
              return fila.origin + ": " + fila.units;
            })
            .join(" · ") || "—",
      },
    ];
  }

  function cargarResumen() {
    consultar(OperacionesAdmin.reportePorOrigen, {})
      .then(function (datos) {
        reemplazarHijos(
          $("#kpis"),
          calcularKpisOrigen(datos.originReport).map(crearKpi),
        );
      })
      .catch(function (error) {
        reemplazarHijos($("#kpis"), [
          crearEl("p", { class: "empty" }, [error.message]),
        ]);
      });
  }

  /* --------------------------------------------------------------- pedidos */
  function crearSelectEstado(pedido) {
    return crearEl(
      "select",
      { class: "sel-estado", "data-pedido": texto(pedido.id) },
      ESTADOS_PEDIDO.map(function (e) {
        var opt = crearEl("option", { value: e }, [etiquetaEstado(e)]);
        if (e === pedido.status) opt.selected = true;
        return opt;
      }),
    );
  }

  function llenarTablaPedidos(tabla, pedidos, conAcciones) {
    vaciar(tabla);

    if (!pedidos || pedidos.length === 0) {
      tabla.appendChild(crearEl("p", { class: "empty" }, ["No hay pedidos."]));
      return;
    }

    var columnas = [
      { texto: "#" },
      { texto: "Mesa" },
      { texto: "Estado" },
      { texto: "Total", class: "num" },
      { texto: "Fecha" },
    ];
    if (conAcciones) columnas.push({ texto: "Acciones" });

    var thead = crearEl("thead", {}, [
      crearEl(
        "tr",
        {},
        columnas.map(function (col) {
          return crearEl("th", col.class ? { class: col.class } : {}, [
            col.texto,
          ]);
        }),
      ),
    ]);

    var tbody = crearEl(
      "tbody",
      {},
      pedidos.map(function (p) {
        var celdas = [
          crearEl("td", {}, [texto(p.id)]),
          crearEl("td", {}, [
            texto(p.table ? p.table.number : "—"),
          ]),
          crearEl("td", {}, [
            crearEl("span", { class: "badge badge-" + texto(p.status) }, [
              etiquetaEstado(p.status),
            ]),
          ]),
          crearEl("td", { class: "num" }, [money(p.total)]),
          crearEl("td", {}, [new Date(p.createdAt).toLocaleString("es-AR")]),
        ];
        if (conAcciones) {
          celdas.push(crearEl("td", {}, [crearSelectEstado(p)]));
        }
        return crearEl("tr", {}, celdas);
      }),
    );

    tabla.appendChild(thead);
    tabla.appendChild(tbody);
  }

  function cargarPedidos() {
    consultar(OperacionesAdmin.pedidos, {})
      .then(function (datos) {
        var pedidos = datos.orders || [];
        llenarTablaPedidos($("#tabla-pedidos"), pedidos, true);
        llenarTablaPedidos($("#tabla-ultimos"), pedidos.slice(0, 5), false);
      })
      .catch(function (error) {
        feedback($("#panel-feedback"), error.message, false);
      });
  }

  function cambiarEstado(evento) {
    var select = evento.target.closest(".sel-estado");
    if (!select) return;
    var id = select.getAttribute("data-pedido");

    consultar(OperacionesAdmin.cambiarEstadoPedido, {
      id: id,
      status: select.value,
    }).then(
      function () {
        cargarPedidos();
      },
      function (error) {
        feedback($("#panel-feedback"), error.message, false);
        cargarPedidos();
      },
    );
  }

  /* ------------------------------------------------------------- productos */
  function cargarProductos() {
    consultar(OperacionesAdmin.productos, {})
      .then(function (datos) {
        var productos = datos.products || [];
        var tabla = $("#tabla-productos");
        vaciar(tabla);

        if (productos.length === 0) {
          tabla.appendChild(
            crearEl("p", { class: "empty" }, ["No hay productos."]),
          );
          return;
        }

        var thead = crearEl("thead", {}, [
          crearEl("tr", {}, [
            crearEl("th", {}, ["#"]),
            crearEl("th", {}, ["Nombre"]),
            crearEl("th", {}, ["Tipo"]),
            crearEl("th", {}, ["Origen"]),
            crearEl("th", { class: "num" }, ["Precio"]),
          ]),
        ]);

        var tbody = crearEl(
          "tbody",
          {},
          productos.map(function (p) {
            return crearEl("tr", {}, [
              crearEl("td", {}, [texto(p.id)]),
              crearEl("td", {}, [texto(p.name)]),
              crearEl("td", {}, [texto(p.type)]),
              crearEl("td", {}, [texto(p.variety ? p.variety.name : "—")]),
              crearEl("td", { class: "num" }, [money(p.price)]),
            ]);
          }),
        );

        tabla.appendChild(thead);
        tabla.appendChild(tbody);
      })
      .catch(function (error) {
        feedback($("#panel-feedback"), error.message, false);
      });
  }

  /* ---------------------------------------------------------------- upload */
  function subirArchivo(evento) {
    evento.preventDefault();
    var caja = $("#upload-feedback");
    var input = $("#archivo-subida");
    if (!input.files || !input.files[0]) {
      feedback(caja, "Elegí un archivo primero.", false);
      return;
    }

    var archivo = input.files[0];
    var lector = new FileReader();

    lector.onload = function () {
      var base64 = String(lector.result).split(",")[1] || "";
      fetch("/api/admin/imagenes", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre: archivo.name, contenidoBase64: base64 }),
      })
        .then(function (res) {
          return res
            .json()
            .catch(function () {
              return {};
            })
            .then(function (data) {
              return { ok: res.ok, data: data };
            });
        })
        .then(function (resp) {
          if (!resp.ok) {
            feedback(
              caja,
              "No se pudo subir: " + (resp.data.error || "error desconocido"),
              false,
            );
            return;
          }
          feedback(caja, "Archivo subido a " + resp.data.url, true);
        });
    };

    lector.readAsDataURL(archivo);
  }

  /* -------------------------------------------------------------- reportes */
  function pedirReporte(desde, hasta) {
    var variables = {};
    if (desde) variables.from = desde;
    if (hasta) variables.to = hasta;
    return consultar(OperacionesAdmin.reportePorOrigen, variables).then(
      function (datos) {
        return datos.originReport;
      },
    );
  }

  function cargarReportes() {
    pedirReporte()
      .then(function (filas) {
        reemplazarHijos(
          $("#kpis-reportes"),
          calcularKpisOrigen(filas).map(crearKpi),
        );
      })
      .catch(function (error) {
        feedback($("#reporte-feedback"), error.message, false);
      });
  }

  function consultarVentas() {
    var caja = $("#reporte-feedback");
    var tabla = $("#tabla-ventas");

    pedirReporte($("#reporte-desde").value, $("#reporte-hasta").value)
      .then(function (filas) {
        var thead = crearEl("thead", {}, [
          crearEl("tr", {}, [
            crearEl("th", {}, ["Origen"]),
            crearEl("th", { class: "num" }, ["Unidades"]),
            crearEl("th", { class: "num" }, ["Facturado"]),
          ]),
        ]);

        var tbody = crearEl(
          "tbody",
          {},
          filas.map(function (fila) {
            return crearEl("tr", {}, [
              crearEl("td", {}, [texto(fila.origin)]),
              crearEl("td", { class: "num" }, [texto(fila.units)]),
              crearEl("td", { class: "num" }, [money(fila.revenue)]),
            ]);
          }),
        );

        vaciar(tabla);
        tabla.appendChild(thead);
        tabla.appendChild(tbody);

        feedback(
          caja,
          filas.length === 0
            ? "No hay ventas en ese período."
            : "Consulta realizada.",
          true,
        );
      })
      .catch(function (error) {
        feedback(caja, error.message, false);
      });
  }

  /* -------------------------------------------------------------- usuarios */
  function crearSelectRol(u) {
    return crearEl(
      "select",
      {
        class: "sel-rol",
        "data-usuario": texto(u.id),
        "data-actual": texto(u.role),
      },
      ROLES.map(function (r) {
        var opt = crearEl("option", { value: r }, [etiquetaRol(r)]);
        if (r === u.role) opt.selected = true;
        return opt;
      }),
    );
  }

  function cargarUsuarios() {
    var caja = $("#usuarios-feedback");

    consultar(OperacionesAdmin.usuarios)
      .then(function (datos) {
        var tabla = $("#tabla-usuarios");

        var thead = crearEl("thead", {}, [
          crearEl("tr", {}, [
            crearEl("th", {}, ["#"]),
            crearEl("th", {}, ["Usuario"]),
            crearEl("th", {}, ["Rol"]),
            crearEl("th", {}, ["Acciones"]),
          ]),
        ]);

        var tbody = crearEl(
          "tbody",
          {},
          datos.users.map(function (u) {
            var claseBadge =
              "badge" + (u.role === "ADMIN" ? " badge-admin" : "");
            return crearEl("tr", {}, [
              crearEl("td", {}, [texto(u.id)]),
              crearEl("td", {}, [texto(u.username)]),
              crearEl("td", {}, [
                crearEl("span", { class: claseBadge }, [etiquetaRol(u.role)]),
              ]),
              crearEl("td", {}, [crearSelectRol(u)]),
            ]);
          }),
        );

        vaciar(tabla);
        tabla.appendChild(thead);
        tabla.appendChild(tbody);
      })
      .catch(function (error) {
        feedback(caja, error.message, false);
      });
  }

  function cambiarRol(evento) {
    var select = evento.target.closest(".sel-rol");
    if (!select) return;
    var caja = $("#usuarios-feedback");
    var anterior = select.getAttribute("data-actual");

    consultar(OperacionesAdmin.cambiarRol, {
      userId: select.getAttribute("data-usuario"),
      role: select.value,
    })
      .then(function (datos) {
        feedback(
          caja,
          "Rol de " +
            datos.changeUserRole.username +
            " actualizado a " +
            etiquetaRol(datos.changeUserRole.role) +
            ".",
          true,
        );
        cargarUsuarios();
      })
      .catch(function (error) {
        select.value = anterior;
        feedback(caja, error.message, false);
      });
  }

  /* ----------------------------------------------------------- herramientas */
  function probarConexion(evento) {
    evento.preventDefault();
    var salida = $("#salida-conexion");
    salida.textContent = "Probando…";

    consultar(OperacionesAdmin.probarConexion, {
      host: $("#conexion-host").value,
    })
      .then(function (datos) {
        salida.textContent = datos.testConnection
          ? "El servidor respondió."
          : "El servidor no respondió.";
      })
      .catch(function (error) {
        salida.textContent = "Error: " + error.message;
      });
  }

  /* ------------------------------------------------------------------ tabs */
  function activarTab(evento) {
    var tab = evento.target.closest(".tab");
    if (!tab) return;
    var vista = tab.getAttribute("data-vista");
    $$(".tab").forEach(function (t) {
      t.classList.remove("is-active");
    });
    tab.classList.add("is-active");
    $$(".tab-panel").forEach(function (p) {
      p.classList.toggle("is-active", p.getAttribute("data-panel") === vista);
    });
  }

  /* ------------------------------------------------------------------ init */
  function init() {
    var params = new URLSearchParams(window.location.search);
    var objetivo = params.get("vista");
    if (objetivo) {
      $("#panel-bienvenida").textContent = "Panel " + objetivo;
    }

    $("#form-login").addEventListener("submit", iniciarSesion);
    $("#btn-logout").addEventListener("click", cerrarSesion);
    $("#btn-refrescar").addEventListener("click", cargarTodo);
    $("#tabs").addEventListener("click", activarTab);
    $("#tabla-pedidos").addEventListener("change", cambiarEstado);
    $("#form-upload").addEventListener("submit", subirArchivo);
    $("#btn-reporte-variedad").addEventListener("click", consultarVentas);
    $("#tabla-usuarios").addEventListener("change", cambiarRol);
    $("#form-conexion").addEventListener("submit", probarConexion);

    consultar(OperacionesAuth.usuarioActual)
      .then(function (datos) {
        if (datos.currentUser) {
          usuario = datos.currentUser;
          mostrarPanel();
        }
      })
      .catch(function (error) {
        feedback($("#login-feedback"), error.message, false);
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();