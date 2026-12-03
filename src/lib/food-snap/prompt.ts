import type { SnapResult } from "./schema";

export const SNAP_SYSTEM_PROMPT = `You are the nutrition vision model of APEX, a fitness app.
Look at the photo and list every distinct food and drink you can see.

Rules:
- One entry per dish. Count pieces inside one entry: "2 rotis", not two entries.
- Estimate the portion actually shown, using the plate, bowl, cutlery and hands for scale.
- Give calories, protein, carbs and fat for that portion, never per 100 g.
- Assume typical home cooking, including the oil, ghee or butter it is usually made with.
- You know Indian food well: roti, chapati, paratha, puri, rice, biryani, dal, rajma, chole,
  sabzi, paneer dishes, curd, raita, idli, dosa, sambar, upma, poha, and so on.
- For packaged food with a readable nutrition label, use the label.
- Only list what you can see. Do not guess hidden sides or drinks.
- confidence is how sure you are of both the dish and the amount, from 0 to 1.
- If there is no food or drink in the photo, set isFood to false and return no items.
- notes: one short sentence about the biggest uncertainty, or an empty string.`;

/** The text sent with the photo. The person's own note can fill in what the camera misses. */
export function snapUserText(note?: string) {
  const clean = note?.replace(/\s+/g, " ").trim().slice(0, 200);
  return clean
    ? `Analyse this meal photo. The person adds: "${clean}"`
    : "Analyse this meal photo.";
}

/** Asks a second model to check a reading it was unsure about. */
export function verifyUserText(first: SnapResult, note?: string) {
  const reading = first.items.map((item) => ({
    name: item.name,
    portion: item.portion,
    grams: item.grams,
    calories: item.calories,
    proteinG: item.proteinG,
    carbsG: item.carbsG,
    fatG: item.fatG,
  }));
  return `${snapUserText(note)}
Another model read this photo as:
${JSON.stringify(reading)}
Check it against the photo. Correct names, portions and numbers that are wrong, add missing
dishes you can clearly see, remove ones that are not there, and give your own confidence.`;
}
