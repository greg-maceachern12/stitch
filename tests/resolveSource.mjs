import { registerHooks } from "node:module";

const source = new URL("../src/", import.meta.url).href;
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/")) specifier = source + specifier.slice(2);
    if (specifier.startsWith(".") && context.parentURL?.startsWith(source)) {
      specifier = new URL(specifier, context.parentURL).href;
    }
    if (specifier.startsWith(source) && !specifier.endsWith(".js")) {
      specifier += ".js";
    }
    return next(specifier, context);
  },
});
