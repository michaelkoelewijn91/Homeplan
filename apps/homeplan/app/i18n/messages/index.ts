import type { Locale } from "../config";
import { en } from "./en";
import { nl, type Messages } from "./nl";

export type { Messages };

export const messages: Record<Locale, Messages> = { nl, en };
