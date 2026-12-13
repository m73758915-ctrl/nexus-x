export type UnitCategoryId = "length" | "weight" | "area" | "volume" | "temperature";

export interface UnitDef {
  id: string;
  ar: string;
  en: string;
  /** how many base units one of this unit is worth */
  factor: number;
  symbol: string;
}

export interface UnitCategory {
  id: UnitCategoryId;
  ar: string;
  en: string;
  baseAr: string;
  baseEn: string;
  units: UnitDef[];
}

export const unitCategories: UnitCategory[] = [
  {
    id: "length",
    ar: "الطول",
    en: "Length",
    baseAr: "متر",
    baseEn: "metre",
    units: [
      { id: "mm", ar: "مليمتر", en: "Millimetre", factor: 0.001, symbol: "mm" },
      { id: "cm", ar: "سنتيمتر", en: "Centimetre", factor: 0.01, symbol: "cm" },
      { id: "m", ar: "متر", en: "Metre", factor: 1, symbol: "m" },
      { id: "km", ar: "كيلومتر", en: "Kilometre", factor: 1000, symbol: "km" },
      { id: "in", ar: "إنش", en: "Inch", factor: 0.0254, symbol: "in" },
      { id: "ft", ar: "قدم", en: "Foot", factor: 0.3048, symbol: "ft" },
      { id: "yd", ar: "يارد", en: "Yard", factor: 0.9144, symbol: "yd" },
      { id: "mi", ar: "ميل", en: "Mile", factor: 1609.344, symbol: "mi" },
    ],
  },
  {
    id: "weight",
    ar: "الوزن",
    en: "Weight",
    baseAr: "غرام",
    baseEn: "gram",
    units: [
      { id: "mg", ar: "ميليغرام", en: "Milligram", factor: 0.001, symbol: "mg" },
      { id: "g", ar: "غرام", en: "Gram", factor: 1, symbol: "g" },
      { id: "kg", ar: "كيلوغرام", en: "Kilogram", factor: 1000, symbol: "kg" },
      { id: "t", ar: "طن", en: "Tonne", factor: 1_000_000, symbol: "t" },
      { id: "oz", ar: "أونصة", en: "Ounce", factor: 28.349523125, symbol: "oz" },
      { id: "lb", ar: "باوند", en: "Pound", factor: 453.59237, symbol: "lb" },
    ],
  },
  {
    id: "area",
    ar: "المساحة",
    en: "Area",
    baseAr: "متر مربع",
    baseEn: "square metre",
    units: [
      { id: "cm2", ar: "سنتيمتر مربع", en: "Square centimetre", factor: 0.0001, symbol: "cm²" },
      { id: "m2", ar: "متر مربع", en: "Square metre", factor: 1, symbol: "m²" },
      { id: "km2", ar: "كيلومتر مربع", en: "Square kilometre", factor: 1_000_000, symbol: "km²" },
      { id: "ha", ar: "هكتار", en: "Hectare", factor: 10_000, symbol: "ha" },
      { id: "ft2", ar: "قدم مربع", en: "Square foot", factor: 0.09290304, symbol: "ft²" },
      { id: "yd2", ar: "يارد مربع", en: "Square yard", factor: 0.83612736, symbol: "yd²" },
      { id: "ac", ar: "أكر", en: "Acre", factor: 4046.8564224, symbol: "ac" },
    ],
  },
  {
    id: "volume",
    ar: "الحجم",
    en: "Volume",
    baseAr: "لتر",
    baseEn: "litre",
    units: [
      { id: "ml", ar: "مليلتر", en: "Millilitre", factor: 0.001, symbol: "ml" },
      { id: "l", ar: "لتر", en: "Litre", factor: 1, symbol: "L" },
      { id: "m3", ar: "متر مكعب", en: "Cubic metre", factor: 1000, symbol: "m³" },
      { id: "gal", ar: "غالون أمريكي", en: "US gallon", factor: 3.785411784, symbol: "gal" },
      { id: "qt", ar: "كوارت", en: "Quart", factor: 0.946352946, symbol: "qt" },
      { id: "cup", ar: "كوب", en: "Cup", factor: 0.2365882365, symbol: "cup" },
      { id: "floz", ar: "أونصة سائلة", en: "Fluid ounce", factor: 0.0295735295625, symbol: "fl oz" },
    ],
  },
  {
    id: "temperature",
    ar: "درجة الحرارة",
    en: "Temperature",
    baseAr: "سيلسيوس",
    baseEn: "Celsius",
    units: [
      { id: "c", ar: "سيلسيوس", en: "Celsius", factor: 1, symbol: "°C" },
      { id: "f", ar: "فهرنهايت", en: "Fahrenheit", factor: 1, symbol: "°F" },
      { id: "k", ar: "كلفن", en: "Kelvin", factor: 1, symbol: "K" },
    ],
  },
];

export function categoryById(id: UnitCategoryId): UnitCategory {
  return unitCategories.find((category) => category.id === id) ?? unitCategories[0];
}

export function convertUnit(
  categoryId: UnitCategoryId,
  value: number,
  fromId: string,
  toId: string,
): number | null {
  if (!Number.isFinite(value)) return null;

  if (categoryId === "temperature") {
    let celsius: number;
    if (fromId === "c") celsius = value;
    else if (fromId === "f") celsius = ((value - 32) * 5) / 9;
    else if (fromId === "k") celsius = value - 273.15;
    else return null;

    if (toId === "c") return celsius;
    if (toId === "f") return (celsius * 9) / 5 + 32;
    if (toId === "k") return celsius + 273.15;
    return null;
  }

  const category = categoryById(categoryId);
  const from = category.units.find((unit) => unit.id === fromId);
  const to = category.units.find((unit) => unit.id === toId);
  if (!from || !to) return null;

  const base = value * from.factor;
  return base / to.factor;
}
