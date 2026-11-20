export type AddressQuery = { postcode: string; houseNumber: string; houseNumberAddition: string };

/** Home data returned by the postcode API (shape to be filled in once the API is chosen). */
export type AddressResult = {
  street: string;
  city: string;
};

/**
 * Looks up a home by postcode + huisnummer. Placeholder until the postcode API is connected:
 * resolves to `null` (no data), so the user fills in the home details by hand.
 */
export async function lookupAddress(query: AddressQuery): Promise<AddressResult | null> {
  void query;
  await new Promise((resolve) => setTimeout(resolve, 400));
  return null;
}
