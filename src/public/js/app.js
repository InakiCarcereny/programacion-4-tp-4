/* =============================================================================
   Cafetería Origen — lógica del sitio público
   ============================================================================= */
(() => {
	var API = "/api";
	var CARRITO_KEY = "origen.carrito";

	var estado = {
		tipo: "",
		variedad: "",
		q: "",
		carrito: cargarCarrito(),
	};

	/* ---------------------------------------------------------------- utils */
	function $(sel) {
		return document.querySelector(sel);
	}

	function money(valor) {
		var n = Number(valor || 0);
		return n.toLocaleString("es-AR", { style: "currency", currency: "ARS" });
	}

	function texto(valor) {
		return valor == null ? "" : String(valor);
	}

	function crearEl(tag, opciones, hijos) {
		var nodo = document.createElement(tag);
		opciones = opciones || {};
		Object.keys(opciones).forEach((clave) => {
			if (clave === "class") nodo.className = opciones[clave];
			else nodo.setAttribute(clave, opciones[clave]);
		});
		(hijos || []).forEach((hijo) => {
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
		(hijos || []).forEach((hijo) => {
			if (hijo == null) return;
			nodo.appendChild(
				typeof hijo === "string" ? document.createTextNode(hijo) : hijo,
			);
		});
	}

	function api(url, opciones) {
		return fetch(API + url, opciones).then((res) =>
			res
				.json()
				.catch(() => ({}))
				.then((data) => ({ ok: res.ok, status: res.status, data: data })),
		);
	}

	function postJSON(url, cuerpo) {
		return api(url, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(cuerpo || {}),
		});
	}

	function guardarCarrito() {
		try {
			localStorage.setItem(CARRITO_KEY, JSON.stringify(estado.carrito));
		} catch (e) {}
	}

	function cargarCarrito() {
		try {
			return JSON.parse(localStorage.getItem(CARRITO_KEY)) || [];
		} catch (e) {
			return [];
		}
	}

	/* ------------------------------------------------------------- catálogo */
	function urlCatalogo() {
		var params = new URLSearchParams();
		if (estado.tipo) params.set("tipo", estado.tipo);
		if (estado.variedad) params.set("variedad", estado.variedad);
		if (estado.q) params.set("q", estado.q);
		var s = params.toString();
		return "/productos" + (s ? "?" + s : "");
	}

	function cargarProductos() {
		return api(urlCatalogo()).then((resp) => {
			if (!resp.ok) {
				renderErrorProductos(resp.data && resp.data.error);
				return;
			}
			renderProductos(resp.data.productos);
			renderResultado(resp.data.filtros, resp.data.total);
		});
	}

	function renderProductos(productos) {
		var grid = $("#productos-grid");

		if (!productos || productos.length === 0) {
			reemplazarHijos(grid, [
				crearEl("p", { class: "empty" }, [
					"No encontramos productos con esos filtros.",
				]),
			]);
			return;
		}

		var tarjetas = productos.map((p) => {
			window.__productos[p.id] = p;

			var tags = [crearEl("span", { class: "tag" }, [texto(p.tipo)])];
			if (p.variedad)
				tags.push(
					crearEl("span", { class: "tag tag-origen" }, [texto(p.variedad)]),
				);
			if (p.tamano)
				tags.push(crearEl("span", { class: "tag" }, [texto(p.tamano)]));

			return crearEl("article", { class: "product-card" }, [
				crearEl("div", { class: "product-top" }, [
					crearEl("h3", { class: "product-name" }, [texto(p.nombre)]),
					crearEl("span", { class: "product-price" }, [money(p.precio)]),
				]),
				crearEl("div", { class: "product-tags" }, tags),
				crearEl("p", { class: "product-desc" }, [texto(p.descripcion)]),
				crearEl(
					"button",
					{
						class: "btn btn-ghost btn-agregar",
						type: "button",
						"data-id": texto(p.id),
					},
					["Agregar"],
				),
			]);
		});

		reemplazarHijos(grid, tarjetas);
	}

	function renderResultado(filtros, total) {
		var contenedor = $("#resultado-busqueda");

		if (filtros && filtros.q) {
			reemplazarHijos(contenedor, [
				"Resultados para ",
				crearEl("strong", {}, [texto(filtros.q)]),
				" — " + total + " producto(s)",
			]);
		} else {
			contenedor.textContent = total + " producto(s) en el menú";
		}
	}

	function renderErrorProductos(mensaje) {
		var grid = $("#productos-grid");
		reemplazarHijos(grid, [
			crearEl("p", { class: "empty" }, [
				"No se pudo cargar el menú: " + texto(mensaje || "error desconocido"),
			]),
		]);
	}

	/* --------------------------------------------------------------- carrito */
	function agregarAlCarrito(productoId) {
		var existente = null;
		for (var i = 0; i < estado.carrito.length; i++) {
			if (String(estado.carrito[i].id) === String(productoId))
				existente = estado.carrito[i];
		}
		if (existente) {
			existente.cantidad += 1;
		} else {
			estado.carrito.push({
				id: productoId,
				nombre: window.__productos[productoId]
					? window.__productos[productoId].nombre
					: "Producto",
				precio: window.__productos[productoId]
					? window.__productos[productoId].precio
					: 0,
				cantidad: 1,
			});
		}
		guardarCarrito();
		renderCarrito();
	}

	function cambiarCantidad(indice, delta) {
		var item = estado.carrito[indice];
		if (!item) return;
		item.cantidad += delta;
		if (item.cantidad <= 0) estado.carrito.splice(indice, 1);
		guardarCarrito();
		renderCarrito();
	}

	function quitarDelCarrito(indice) {
		estado.carrito.splice(indice, 1);
		guardarCarrito();
		renderCarrito();
	}

	function renderCarrito() {
		var cont = $("#carrito");
		var lista = $("#resumen-carrito");
		var total = 0;

		if (estado.carrito.length === 0) {
			reemplazarHijos(cont, [
				crearEl("p", { class: "empty" }, ["El carrito está vacío."]),
			]);
			reemplazarHijos(lista, []);
			$("#resumen-total").textContent = money(0);
			return;
		}

		var items = [];
		var filas = [];

		estado.carrito.forEach((item, i) => {
			var subtotal = item.precio * item.cantidad;
			total += subtotal;

			items.push(
				crearEl("div", { class: "cart-item" }, [
					crearEl("div", {}, [
						crearEl("div", { class: "cart-item-name" }, [texto(item.nombre)]),
						crearEl("div", { class: "cart-item-meta" }, [
							money(item.precio) + " c/u",
						]),
					]),
					crearEl("div", { class: "qty-control" }, [
						crearEl(
							"button",
							{ type: "button", "data-acc": "menos", "data-i": String(i) },
							["\u2212"],
						),
						crearEl("span", {}, [String(item.cantidad)]),
						crearEl(
							"button",
							{ type: "button", "data-acc": "mas", "data-i": String(i) },
							["+"],
						),
					]),
					crearEl("div", {}, [
						crearEl("div", { class: "cart-item-price" }, [money(subtotal)]),
						crearEl(
							"button",
							{
								type: "button",
								class: "link-danger",
								"data-acc": "quitar",
								"data-i": String(i),
							},
							["Quitar"],
						),
					]),
				]),
			);

			filas.push(
				crearEl("li", {}, [
					crearEl("span", {}, [texto(item.nombre) + " × " + item.cantidad]),
					crearEl("span", {}, [money(item.precio * item.cantidad)]),
				]),
			);
		});

		reemplazarHijos(cont, items);
		reemplazarHijos(lista, filas);
		$("#resumen-total").textContent = money(total);
	}

	/* ---------------------------------------------------------------- pedidos */
	function enviarPedido(evento) {
		evento.preventDefault();
		var feedback = $("#pedido-feedback");
		feedback.className = "form-feedback";
		feedback.textContent = "Enviando…";

		postJSON("/pedidos", {
			mesa: $("#pedido-mesa").value,
			cliente: $("#pedido-cliente").value,
			items: estado.carrito.map((item) => ({
				productoId: item.id,
				cantidad: item.cantidad,
			})),
		})
			.then((resp) => {
				if (!resp.ok) {
					feedback.className = "form-feedback is-error";
					feedback.textContent =
						"No pudimos enviar el pedido: " +
						(resp.data.error || "error desconocido");
					return;
				}
				feedback.className = "form-feedback is-ok";
				feedback.textContent =
					"¡Pedido #" +
					resp.data.id +
					" recibido! Total " +
					money(resp.data.total) +
					". Te atendemos en la mesa " +
					resp.data.mesa +
					".";
				estado.carrito = [];
				guardarCarrito();
				renderCarrito();
				$("#form-pedido").reset();
			})
			.catch(() => {
				feedback.className = "form-feedback is-error";
				feedback.textContent = "Error de conexión con el servidor.";
			});
	}

	/* --------------------------------------------------------------- reseñas */
	function cargarReseñas() {
		var cont = $("#lista-resenas");
		return OperacionesResenas.listarResenas().then(
			(resenas) => {
				if (resenas.length === 0) {
					reemplazarHijos(cont, [
						crearEl("p", { class: "empty" }, [
							"Todavía no hay reseñas. ¡Sé el primero!",
						]),
					]);
					return;
				}

				reemplazarHijos(
					cont,
					resenas.map((r) =>
						crearEl("article", { class: "review" }, [
							crearEl("div", { class: "review-head" }, [
								crearEl("span", { class: "review-author" }, [texto(r.author)]),
								crearEl("span", { class: "review-stars" }, [
									OperacionesResenas.estrellas(r.rating),
								]),
							]),
							crearEl("p", { class: "review-text" }, [texto(r.text)]),
						]),
					),
				);
			},
			(error) => {
				reemplazarHijos(cont, [
					crearEl("p", { class: "empty" }, [texto(error.message)]),
				]);
			},
		);
	}

	function mostrarSesionResenas(usuario) {
		$("#resena-login").hidden = usuario !== null;
		$("#resena-sesion").textContent = usuario
			? "Publicás como " + usuario.username + "."
			: "";
	}

	function cargarSesionResenas() {
		return OperacionesResenas.usuarioActual().then(mostrarSesionResenas, () =>
			mostrarSesionResenas(null),
		);
	}

	function ingresarResena() {
		var feedback = $("#resena-feedback");
		OperacionesResenas.iniciarSesion(
			$("#resena-usuario").value,
			$("#resena-clave").value,
		).then(
			(usuario) => {
				$("#resena-clave").value = "";
				feedback.className = "form-feedback";
				feedback.textContent = "";
				mostrarSesionResenas(usuario);
			},
			(error) => {
				feedback.className = "form-feedback is-error";
				feedback.textContent = error.message;
			},
		);
	}

	function enviarReseña(evento) {
		evento.preventDefault();
		var feedback = $("#resena-feedback");
		feedback.className = "form-feedback";
		feedback.textContent = "Publicando…";

		OperacionesResenas.crearResena(
			$("#resena-texto").value,
			Number($("#resena-calificacion").value),
		).then(
			() => {
				feedback.className = "form-feedback is-ok";
				feedback.textContent = "¡Gracias por tu reseña!";
				$("#form-resena").reset();
				cargarReseñas();
			},
			(error) => {
				// El texto y el puntaje se conservan para poder reintentar.
				feedback.className = "form-feedback is-error";
				feedback.textContent = "No se pudo publicar: " + error.message;
				cargarSesionResenas();
			},
		);
	}

	/* ------------------------------------------------------------- listeners */
	function init() {
		window.__productos = {};

		// Filtros
		document.querySelectorAll(".chip").forEach((chip) => {
			chip.addEventListener("click", () => {
				document.querySelectorAll(".chip").forEach((c) => {
					c.classList.remove("is-active");
				});
				chip.classList.add("is-active");
				estado.tipo = chip.getAttribute("data-tipo");
				cargarProductos();
			});
		});

		$("#filtro-variedad").addEventListener("change", (e) => {
			estado.variedad = e.target.value;
			cargarProductos();
		});

		var temporizador = null;
		$("#filtro-busqueda").addEventListener("input", (e) => {
			estado.q = e.target.value;
			clearTimeout(temporizador);
			temporizador = setTimeout(cargarProductos, 250);
		});

		$("#productos-grid").addEventListener("click", (e) => {
			var btn = e.target.closest(".btn-agregar");
			if (!btn) return;
			agregarAlCarrito(btn.getAttribute("data-id"));
		});

		$("#carrito").addEventListener("click", (e) => {
			var btn = e.target.closest("button");
			if (!btn) return;
			var i = Number(btn.getAttribute("data-i"));
			var accion = btn.getAttribute("data-acc");
			if (accion === "mas") cambiarCantidad(i, 1);
			else if (accion === "menos") cambiarCantidad(i, -1);
			else if (accion === "quitar") quitarDelCarrito(i);
		});

		$("#form-pedido").addEventListener("submit", enviarPedido);
		$("#form-resena").addEventListener("submit", enviarReseña);
		$("#resena-ingresar").addEventListener("click", ingresarResena);
		$("#resena-clave").addEventListener("keydown", (e) => {
			if (e.key !== "Enter") return;
			e.preventDefault();
			ingresarResena();
		});
		cargarSesionResenas();

		api(urlCatalogo()).then((resp) => {
			if (resp.ok) {
				(resp.data.productos || []).forEach((p) => {
					window.__productos[p.id] = p;
				});
				renderProductos(resp.data.productos);
				renderResultado(resp.data.filtros, resp.data.total);
			} else {
				renderErrorProductos(resp.data.error);
			}
		});
		cargarReseñas();
		renderCarrito();
	}

	if (document.readyState === "loading") {
		document.addEventListener("DOMContentLoaded", init);
	} else {
		init();
	}
})();
