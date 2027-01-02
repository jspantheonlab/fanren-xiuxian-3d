// Declarative Alchemy Pills, Forge Runes (器靈銘文) & Material Refining Manifests

export const RECIPES_CONTENT = [
  { id: "pill_heal", category: "alchemy", pillId: 0, nameKey: "pill.0", stoneCost: 15, herbCost: 1 },
  { id: "pill_break", category: "alchemy", pillId: 1, nameKey: "pill.1", stoneCost: 30, herbCost: 2 },
  { id: "pill_fury", category: "alchemy", pillId: 2, nameKey: "pill.2", stoneCost: 25, herbCost: 2 },
  { id: "rune_breaker", category: "rune", runeId: 1, nameKey: "rune.1", stoneCost: 45, mat: "iron" },
  { id: "rune_gale", category: "rune", runeId: 2, nameKey: "rune.2", stoneCost: 45, mat: "jade" },
  { id: "rune_vamp", category: "rune", runeId: 3, nameKey: "rune.3", stoneCost: 60, mat: "core" },
  { id: "rune_thunder", category: "rune", runeId: 4, nameKey: "rune.4", stoneCost: 60, mat: "core" },
  { id: "refine_iron", category: "refine", recipeId: 0, stoneCost: 25, outputMat: "iron", outputQty: 2 },
  { id: "refine_jade", category: "refine", recipeId: 1, stoneCost: 30, outputMat: "jade", outputQty: 2 },
  { id: "refine_core", category: "refine", recipeId: 2, stoneCost: 65, outputMat: "core", outputQty: 1 },
];
