import type { HomePlanInput } from "@sustainability/homescan";
import { createContext, useContext, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";

import type { AddressQuery, AddressResult } from "~/lib/address-lookup";

export type FoundHome = Extract<AddressResult, { status: "found" }>;
type Stored = { query: string; home: FoundHome };

type LookupState = {
  stored: Stored | null;
  setStored: (value: Stored | null) => void;
  /** Address key of the last finished lookup, whatever its outcome. */
  checked: string | null;
  setChecked: (value: string | null) => void;
};

const LookupContext = createContext<LookupState | null>(null);

const queryKey = ({ postcode, houseNumber, houseNumberAddition }: AddressQuery) =>
  [postcode, houseNumber, houseNumberAddition].map((part) => part.toUpperCase().replace(/[\s-]/g, "")).join("|");

/** Keeps the last found home for the whole planner, so later steps (solar) can show what the lookup found. */
export function LookupProvider({ children }: { children: React.ReactNode }) {
  const [stored, setStored] = useState<Stored | null>(null);
  const [checked, setChecked] = useState<string | null>(null);
  return <LookupContext value={{ stored, setStored, checked, setChecked }}>{children}</LookupContext>;
}

function useLookupContext() {
  const context = useContext(LookupContext);
  if (!context) throw new Error("useLookupContext needs a <LookupProvider>");
  return context;
}

/** Remembers a finished lookup (and the home, when found) for the address it was looked up with. */
export function useRememberLookup() {
  const { setStored, setChecked } = useLookupContext();
  return (query: AddressQuery, home: FoundHome | null) => {
    setChecked(queryKey(query));
    setStored(home && { query: queryKey(query), home });
  };
}

function useAddressKey() {
  const { control } = useFormContext<HomePlanInput>();
  const [postcode, houseNumber, houseNumberAddition] = useWatch({
    control,
    name: ["postcode", "houseNumber", "houseNumberAddition"],
  });
  return queryKey({ postcode, houseNumber, houseNumberAddition });
}

/** True once "Zoek mijn woning" finished for the address the form holds now (found or not). */
export function useAddressChecked(): boolean {
  const { checked } = useLookupContext();
  return checked === useAddressKey();
}

/** The last found home, but only while the form still holds the address it was found for. */
export function useFoundHome(): FoundHome | null {
  const { stored } = useLookupContext();
  const key = useAddressKey();
  if (!stored || stored.query !== key) return null;
  return stored.home;
}
