import type { Municipality } from "../municipality";
import { kaagEnBraassem } from "./kaag-en-braassem";
import { waddinxveen } from "./waddinxveen";
import { zoeterwoude } from "./zoeterwoude";

/** All municipalities. Add one by creating municipalities/<slug>.ts and listing it here. */
export const municipalities: Municipality[] = [kaagEnBraassem, waddinxveen, zoeterwoude];

export const municipalitiesBySlug = new Map(municipalities.map((m) => [m.slug, m]));
