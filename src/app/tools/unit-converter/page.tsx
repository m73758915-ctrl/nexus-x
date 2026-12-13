import type { Metadata } from "next";
import { UnitConverterTool } from "@/features/tools/unit-converter/unit-converter-tool";

export const metadata: Metadata = {
  title: "محوّل الوحدات",
  description: "Length, weight, area, volume and temperature unit conversion.",
};

export default function Page() {
  return <UnitConverterTool />;
}
