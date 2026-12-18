declare module "graphql-depth-limit" {
  import type { ValidationRule } from "graphql";

  const depthLimit: (maxDepth: number) => ValidationRule;

  export default depthLimit;
}