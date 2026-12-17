import type {
  ASTNode,
  DocumentNode,
  FieldNode,
  GraphQLFormattedError,
  ValidationContext,
  ValidationRule,
} from "graphql";
import { GraphQLError, visit } from "graphql";
import depthLimit from "graphql-depth-limit";

const MAX_ALIASES = 10;
const MAX_FIELDS = 100;
const MAX_COMPLEXITY = 100;

const expensiveFields = new Set([
  "products",
  "orders",
  "originReport",
  "users",
]);

export const depthLimitRule: ValidationRule = depthLimit(6);

export function aliasLimitRule(
  context: ValidationContext,
): ReturnType<ValidationRule> {
  let aliasCount = 0;

  return {
    OperationDefinition: {
      enter(): void {
        aliasCount = 0;
      },
      leave(): void {
        if (aliasCount > MAX_ALIASES) {
          context.reportError(
            new GraphQLError("The operation contains too many aliases.", {
              extensions: {
                code: "TOO_MANY_REQUESTS",
              },
            }),
          );
        }
      },
    },
    Field(node: FieldNode): void {
      if (node.alias !== undefined) {
        aliasCount += 1;
      }
    },
  };
}

export function fieldLimitRule(
  context: ValidationContext,
): ReturnType<ValidationRule> {
  let fieldCount = 0;

  return {
    OperationDefinition: {
      enter(): void {
        fieldCount = 0;
      },
      leave(): void {
        if (fieldCount > MAX_FIELDS) {
          context.reportError(
            new GraphQLError("The operation contains too many fields.", {
              extensions: {
                code: "TOO_MANY_REQUESTS",
              },
            }),
          );
        }
      },
    },
    Field(): void {
      fieldCount += 1;
    },
  };
}

export function complexityLimitRule(
  context: ValidationContext,
): ReturnType<ValidationRule> {
  let complexity = 0;

  return {
    OperationDefinition: {
      enter(): void {
        complexity = 0;
      },
      leave(): void {
        if (complexity > MAX_COMPLEXITY) {
          context.reportError(
            new GraphQLError("The operation is too complex.", {
              extensions: {
                code: "TOO_MANY_REQUESTS",
              },
            }),
          );
        }
      },
    },
    Field(node: FieldNode): void {
      complexity += expensiveFields.has(node.name.value) ? 10 : 1;
    },
  };
}

export function calculateDocumentSize(document: DocumentNode): number {
  let size = 0;

  visit(document, {
    enter(node: ASTNode): void {
      size += node.kind.length;
    },
  });

  return size;
}

export function formatGraphQLError(
  formattedError: GraphQLFormattedError,
): GraphQLFormattedError {
  const originalCode =
    typeof formattedError.extensions?.code === "string"
      ? formattedError.extensions.code
      : null;

  const message = formattedError.message.toLowerCase();

  const isTooManyRequests =
    originalCode === "TOO_MANY_REQUESTS" ||
    (
      originalCode === "GRAPHQL_VALIDATION_FAILED" &&
      (
        message.includes("too many aliases") ||
        message.includes("too many fields") ||
        message.includes("too complex") ||
        message.includes("maximum query depth") ||
        message.includes("exceeds maximum depth") ||
        message.includes("exceeds the maximum")
      )
    );

  if (isTooManyRequests) {
    return {
      message: formattedError.message,
      path: formattedError.path,
      locations: formattedError.locations,
      extensions: {
        code: "TOO_MANY_REQUESTS",
      },
    };
  }

  const safeCodes = new Set([
    "BAD_USER_INPUT",
    "NOT_FOUND",
    "UNAUTHENTICATED",
    "FORBIDDEN",
    "TOO_MANY_REQUESTS",
    "INTERNAL_SERVER_ERROR",
  ]);

  if (
    originalCode === null ||
    !safeCodes.has(originalCode) ||
    originalCode === "INTERNAL_SERVER_ERROR"
  ) {
    return {
      message: "An unexpected error occurred.",
      extensions: {
        code: "INTERNAL_SERVER_ERROR",
      },
    };
  }

  return {
    message: formattedError.message,
    path: formattedError.path,
    locations: formattedError.locations,
    extensions: {
      code: originalCode,
    },
  };
}