"use server";

import { requireUser } from "@/lib/auth/session";
import {
  cleanBarcode,
  isValidBarcode,
  OFF_FIELDS,
  productToSuggestion,
  type OffProduct,
} from "@/lib/barcode/barcode";
import type { Suggestion } from "@/lib/food-review/review";

export type BarcodeState =
  | { status: "ok"; suggestion: Suggestion; code: string }
  | { status: "error"; message: string; notFound?: boolean };

/**
 * Looks a product up in Open Food Facts, a free, open food database. Only the barcode is
 * sent: nothing about the person.
 */
export async function lookupBarcode(input: unknown): Promise<BarcodeState> {
  await requireUser();

  const code = cleanBarcode(typeof input === "string" ? input : "");
  if (!isValidBarcode(code)) {
    return {
      status: "error",
      message: "That does not look like a product barcode. Check the numbers under the bars.",
    };
  }

  try {
    const response = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${OFF_FIELDS}`,
      {
        headers: { "User-Agent": "APEX fitness tracker/0.1 (open source)" },
        signal: AbortSignal.timeout(8000),
      },
    );
    if (response.status === 404) return notFound();
    if (!response.ok) throw new Error(`Open Food Facts answered ${response.status}`);

    const body = (await response.json()) as { status?: number; product?: OffProduct };
    if (body.status !== 1 || !body.product) return notFound();

    const suggestion = productToSuggestion(body.product);
    if (!suggestion) {
      return {
        status: "error",
        notFound: true,
        message:
          "We found the product but not its calories. Take a photo of the nutrition label instead.",
      };
    }
    return { status: "ok", suggestion, code };
  } catch (error) {
    console.error("[barcode] lookup failed:", error instanceof Error ? error.message : error);
    return {
      status: "error",
      message: "The food database did not answer. Try again in a minute.",
    };
  }
}

function notFound(): BarcodeState {
  return {
    status: "error",
    notFound: true,
    message:
      "That product is not in the food database yet. Take a photo of its nutrition label instead.",
  };
}
