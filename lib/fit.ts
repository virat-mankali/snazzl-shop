import { makeFunctionReference } from "convex/server";
import type { ProductSize } from "./sizes";

export type Area = "chest" | "waist" | "hips";
export type Range = { min: number; max: number };
export type Row = { size: ProductSize; waist: Range; chest?: Range; hips?: Range };
export type Sizing = { rows: Row[]; stretch: "unknown" | "rigid" | "moderate" | "high" };
export type Preview = {
  audience: "men" | "women" | "unisex";
  garment: "top" | "bottom" | "dress";
  rows: Row[];
  examples: { productId: string; name: string; rows: Row[] }[];
};
export const previewQuery = makeFunctionReference<"query", {
  main: string; type: string; sizes: ProductSize[];
}, Preview | null>("products:fitPreview");

export const areas: Area[] = ["chest", "waist", "hips"];
export const areaName = (area: Area, preview: Preview) =>
  area === "chest" ? (preview.audience === "women" ? "Bust" : "Chest") : area === "waist" ? "Waist" : "Hips";

export type Draft = {
  context: string;
  stretch: Sizing["stretch"];
  // An empty field stays empty while editing. Store canonical values in inches.
  rows: Row[];
};
export function mergeRows(standards: Row[], edits: Row[]) {
  return standards.map(standard => edits.find(r => r.size === standard.size) ?? standard);
}

export function checkRows(rows: Row[]) {
  for (const [index, row] of rows.entries()) {
    for (const area of areas) {
      const value = row[area];
      if (!value) continue;
      if (!(value.min >= 10 && value.max <= 100 && value.min < value.max))
        return "Check size " + row.size + ". Enter a minimum below the maximum, between 10 and 100 inches.";
      const before = rows[index - 1]?.[area];
      if (before && (value.min <= before.min || value.max <= before.max))
        return "Check size " + row.size + ". Both ends of each range must increase with size.";
    }
  }
  return null;
}
