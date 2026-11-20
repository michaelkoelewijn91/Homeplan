import { createContext, useContext, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";

import type { HomePlanInput } from "~/forms/home-plan";
import type { AddressQuery, AddressResult } from "~/lib/address-lookup";

export type FoundHome = Extract<AddressResult, { status: "found" }>;
type Stored = { query: string; home: FoundHome };

type LookupState = {
  stored: Stored | null;
  setStored: (value: Stored | null) => void;
  revealed: boolean;
  reveal: () => void;
};

const LookupContext = createContext<LookupState | null>(null);

const queryKey = ({ postcode, houseNumber, houseNumberAddition }: AddressQuery) =>
  [postcode, houseNumber, houseNumberAddition].map((part) => part.toUpperCase().replace(/[\s-]/g, "")).join("|");

/** Keeps the last found home for the whole planner, so later steps (solar) can show what the lookup found. */
export function LookupProvider({ children }: { children: React.ReactNode }) {
  const [stored, setStored] = useState<Stored | null>(null);
  const [revealed, setRevealed] = useState(false);
  return (
    <LookupContext value={{ stored, setStored, revealed, reveal: () => setRevealed(true) }}>{children}</LookupContext>
  );
}

function useLookupContext() {
  const context = useContext(LookupContext);
  if (!context) throw new Error("useLookupContext needs a <LookupProvider>");
  return context;
}

/** Remembers a found home for the address it was looked up with. */
export function useRememberLookup() {
  const { setStored } = useLookupContext();
  return (query: AddressQuery, home: FoundHome | null) => setStored(home && { query: queryKey(query), home });
}

/** The last found home, but only while the form still holds the address it was found for. */
export function useFoundHome(): FoundHome | null {
  const { stored } = useLookupContext();
  const { control } = useFormContext<HomePlanInput>();
  const [postcode, houseNumber, houseNumberAddition] = useWatch({
    control,
    name: ["postcode", "houseNumber", "houseNumberAddition"],
  });
  if (!stored || stored.query !== queryKey({ postcode, houseNumber, houseNumberAddition })) return null;
  return stored.home;
}

/**
 * Whether the rest of the home step is shown: only after the address check has answered (or can't run).
 * Stays on once set, so editing the address later doesn't make the form jump.
 */
export function useAddressRevealed() {
  const { revealed, reveal } = useLookupContext();
  return [revealed, reveal] as const;
}
