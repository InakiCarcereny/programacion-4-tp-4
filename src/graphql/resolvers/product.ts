import { z } from "zod";
import { NOTAS_ORIGEN } from "../../catalogo";
import * as catalogoService from "../../services/catalogo.service";
import type { ProductoConPrecio, TipoProducto, Variedad } from "../../tipos";
import { toGraphQLError } from "../errors";
import type { Resolvers } from "../generated";
import { ProductType } from "../generated";
import { idPositivo, validar } from "../validation";

const TIPO_DB_A_GRAPHQL: Record<TipoProducto, ProductType> = {
  espresso: ProductType.Espresso,
  filtrado: ProductType.Filtered,
  pasteleria: ProductType.Pastry,
};

const TIPO_GRAPHQL_A_DB: Record<ProductType, TipoProducto> = {
  [ProductType.Espresso]: "espresso",
  [ProductType.Filtered]: "filtrado",
  [ProductType.Pastry]: "pasteleria",
};

export const filtroProductosEsquema = z
  .object({
    type: z.nativeEnum(ProductType).nullish(),
    origin: z.string().trim().min(1).max(50).nullish(),
    text: z.string().trim().min(1).max(200).nullish(),
    maxPrice: z.coerce.number().int().positive().nullish(),
  })
  .nullish();

export function mapearProducto(producto: ProductoConPrecio) {
  return {
    id: String(producto.id),
    type: TIPO_DB_A_GRAPHQL[producto.tipo],
    name: producto.nombre,
    size: producto.tamano,
    coffeeGrams: producto.gramos,
    price: producto.precio,
    variety: producto.variedad
      ? {
          name: producto.variedad,
          description: NOTAS_ORIGEN[producto.variedad as Variedad],
        }
      : null,
  };
}

export const productResolvers: Pick<Resolvers, "Query" | "Product"> = {
  Query: {
    products: async (_parent, args) => {
      const filtro = validar(filtroProductosEsquema, args.filter);

      try {
        const productos = await catalogoService.listar({
          tipo: filtro?.type ? TIPO_GRAPHQL_A_DB[filtro.type] : undefined,
          variedad: filtro?.origin ?? undefined,
          q: filtro?.text ?? undefined,
          precioMax: filtro?.maxPrice ?? undefined,
        });

        return productos.map(mapearProducto);
      } catch (error) {
        throw toGraphQLError(error);
      }
    },
    product: async (_parent, args) => {
      const id = validar(idPositivo, args.id);

      try {
        const producto = await catalogoService.obtener(id);
        return producto ? mapearProducto(producto) : null;
      } catch (error) {
        throw toGraphQLError(error);
      }
    },
  },
  Product: {},
};
