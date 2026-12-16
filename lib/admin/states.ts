/** The backend's office `location` choices, in its own spelling. */
export const NIGERIAN_STATES = [
  "Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno",
  "Cross River", "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu", "FCT", "Gombe", "Imo",
  "Jigawa", "Kaduna", "Kano", "Katsina", "Kebbi", "Kogi", "Kwara", "Lagos", "Nasarawa",
  "Niger", "Ogun", "Ondo", "Osun", "Oyo", "Plateau", "Rivers", "Sokoto", "Taraba",
  "Yobe", "Zamfara",
] as const;

/** The backend refuses coordinates outside these (Nigeria's bounding box). */
export const LATITUDE_RANGE = { min: 4, max: 14 } as const;
export const LONGITUDE_RANGE = { min: 2, max: 15 } as const;

/**
 * A coordinate field as the backend wants it - at most six decimals - or an
 * error to show under the field.
 */
export function checkCoordinate(
  raw: string,
  range: { min: number; max: number },
  name: "Latitude" | "Longitude",
): { value: string } | { error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { error: `Enter the ${name.toLowerCase()}.` };
  const value = Number(trimmed);
  if (!Number.isFinite(value)) return { error: `${name} must be a number.` };
  if (value < range.min || value > range.max) {
    return { error: `${name} must be between ${range.min} and ${range.max} (inside Nigeria).` };
  }
  return { value: value.toFixed(6) };
}
