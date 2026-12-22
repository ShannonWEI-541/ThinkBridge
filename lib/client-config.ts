import { failedCall, type ModelResult } from "./contracts.ts";
export const cardsPath = "/cards.html";
export async function configuredModel(): Promise<string | null> { return null; }
export async function chooseAction(_body: object): Promise<ModelResult> { return failedCall("unavailable"); }
