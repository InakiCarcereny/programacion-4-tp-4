import * as comentarios from "../../services/comentarios.service";
import type { Comentario } from "../../tipos";
import { requireAuth } from "../authorization";
import { toGraphQLError } from "../errors";
import type { Resolvers, Review } from "../generated";
import { validar } from "../validation";
import { createReviewInput } from "../validation/review-validation";

function toReview(fila: Comentario): Review {
  return {
    id: String(fila.id),
    author: fila.autor ?? "",
    text: fila.texto ?? "",
    rating: fila.calificacion ?? 0,
    createdAt: fila.creado_en.toISOString(),
  };
}

export const reviewResolvers: Pick<
  Resolvers,
  "Query" | "Mutation" | "Review"
> = {
  Query: {
    reviews: async (): Promise<Review[]> => {
      try {
        const filas = await comentarios.listar();
        return filas.map(toReview);
      } catch (error) {
        throw toGraphQLError(error);
      }
    },
  },
  Mutation: {
    createReview: async (_parent, args, context): Promise<Review> => {
      const user = requireAuth(context);
      const input = validar(createReviewInput, {
        text: args.text,
        rating: args.rating,
      });

      try {
        const fila = await comentarios.crear({
          autor: (user.nombre?.trim() || user.username).slice(0, 80),
          texto: input.text,
          calificacion: input.rating,
        });
        return toReview(fila);
      } catch (error) {
        throw toGraphQLError(error);
      }
    },
  },
  Review: {},
};
