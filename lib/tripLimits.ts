export const TRIP_NAME_MAX_LENGTH = 40;

export function trimTripName(value: string) {
  return value.trim().slice(0, TRIP_NAME_MAX_LENGTH);
}

export function validateTripName(value: unknown) {
  const name = typeof value === "string" ? value.trim() : "";

  if (!name) {
    return { ok: false as const, error: "Trip name is required.", name };
  }

  if (name.length > TRIP_NAME_MAX_LENGTH) {
    return {
      ok: false as const,
      error: `Trip name must be ${TRIP_NAME_MAX_LENGTH} characters or fewer.`,
      name,
    };
  }

  return { ok: true as const, error: "", name };
}
