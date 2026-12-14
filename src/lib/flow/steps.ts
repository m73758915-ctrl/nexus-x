import { cleanWhitespace, convertCase } from "@/lib/tools/text";
import { decodeBase64, decodeUrl, encodeBase64, encodeUrl } from "@/lib/tools/encoding";
import { formatJson } from "@/lib/tools/json";

export type StepOp =
  | "trim"
  | "collapse"
  | "removeEmpty"
  | "upper"
  | "lower"
  | "title"
  | "snake"
  | "base64enc"
  | "base64dec"
  | "urlenc"
  | "urldec"
  | "jsonpretty"
  | "jsonmin";

export interface FlowStep {
  id: string;
  op: StepOp;
}

export interface StepDef {
  op: StepOp;
  ar: string;
  en: string;
}

export const stepDefs: StepDef[] = [
  { op: "trim", ar: "إزالة المسافات الطرفية", en: "Trim lines" },
  { op: "collapse", ar: "دمج المسافات المتكررة", en: "Collapse spaces" },
  { op: "removeEmpty", ar: "حذف الأسطر الفارغة", en: "Remove empty lines" },
  { op: "upper", ar: "أحرف كبيرة", en: "UPPERCASE" },
  { op: "lower", ar: "أحرف صغيرة", en: "lowercase" },
  { op: "title", ar: "حالة عنوان", en: "Title Case" },
  { op: "snake", ar: "snake_case", en: "snake_case" },
  { op: "base64enc", ar: "ترميز Base64", en: "Base64 encode" },
  { op: "base64dec", ar: "فك Base64", en: "Base64 decode" },
  { op: "urlenc", ar: "ترميز رابط", en: "URL encode" },
  { op: "urldec", ar: "فك ترميز رابط", en: "URL decode" },
  { op: "jsonpretty", ar: "تنسيق JSON", en: "Pretty JSON" },
  { op: "jsonmin", ar: "تصغير JSON", en: "Minify JSON" },
];

export const stepLabel = (op: StepOp, lang: "ar" | "en") =>
  stepDefs.find((step) => step.op === op)?.[lang] ?? op;

export interface FlowResult {
  output: string;
  failedAt: number | null;
  message: string | null;
}

/** Runs the steps in order. A failing step stops the pipeline and says where. */
export function runFlow(input: string, steps: FlowStep[]): FlowResult {
  let value = input;

  for (let index = 0; index < steps.length; index += 1) {
    const step = steps[index];
    switch (step.op) {
      case "trim":
        value = cleanWhitespace(value, {
          collapseSpaces: false,
          trimLines: true,
          removeEmptyLines: false,
          joinLines: false,
          removeInvisible: true,
        });
        break;
      case "collapse":
        value = cleanWhitespace(value, {
          collapseSpaces: true,
          trimLines: false,
          removeEmptyLines: false,
          joinLines: false,
          removeInvisible: true,
        });
        break;
      case "removeEmpty":
        value = cleanWhitespace(value, {
          collapseSpaces: false,
          trimLines: false,
          removeEmptyLines: true,
          joinLines: false,
          removeInvisible: false,
        });
        break;
      case "upper":
        value = convertCase(value, "upper");
        break;
      case "lower":
        value = convertCase(value, "lower");
        break;
      case "title":
        value = convertCase(value, "title");
        break;
      case "snake":
        value = convertCase(value, "snake");
        break;
      case "base64enc":
        value = encodeBase64(value);
        break;
      case "base64dec": {
        const decoded = decodeBase64(value);
        if (!decoded.ok) return { output: "", failedAt: index, message: "base64" };
        value = decoded.value;
        break;
      }
      case "urlenc":
        value = encodeUrl(value, "component");
        break;
      case "urldec": {
        const decoded = decodeUrl(value);
        if (!decoded.ok) return { output: "", failedAt: index, message: "url" };
        value = decoded.value;
        break;
      }
      case "jsonpretty":
      case "jsonmin": {
        const formatted = formatJson(value, {
          indent: 2,
          sortKeys: false,
          minify: step.op === "jsonmin",
        });
        if (!formatted.ok) return { output: "", failedAt: index, message: "json" };
        value = formatted.output;
        break;
      }
      default:
        break;
    }
  }

  return { output: value, failedAt: null, message: null };
}

export const FLOW_STORAGE_KEY = "nexus-flow-v1";

export interface SavedFlow {
  id: string;
  name: string;
  steps: FlowStep[];
  savedAt: number;
}
