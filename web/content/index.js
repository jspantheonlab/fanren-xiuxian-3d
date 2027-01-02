// Registers All Built-In Declarative Game Content Modules into GameRegistry

import { ZONES_CONTENT } from "./zones.js";
import { BOSSES_CONTENT } from "./bosses.js";
import { ARTIFACTS_CONTENT } from "./artifacts.js";
import { SCHOOLS_CONTENT, AURAS_CONTENT } from "./schools.js";
import { RECIPES_CONTENT } from "./recipes.js";
import { RIGS_CONTENT } from "./rigs.js";

export function registerBuiltInContent(registry) {
  registry.registerMany("zones", ZONES_CONTENT, "core");
  registry.registerMany("bosses", BOSSES_CONTENT, "core");
  registry.registerMany("artifacts", ARTIFACTS_CONTENT, "core");
  registry.registerMany("schools", SCHOOLS_CONTENT, "core");
  registry.registerMany("auras", AURAS_CONTENT, "core");
  registry.registerMany("recipes", RECIPES_CONTENT, "core");
  registry.registerMany("rigs", RIGS_CONTENT, "core");
  return registry.snapshot();
}
