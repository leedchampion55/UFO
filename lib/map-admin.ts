import { z } from "zod";
import { CORNWALL_BOUNDS } from "@/lib/map-data";

const optionalCoordinate = z.preprocess(
  (value) => typeof value === "string" && value.trim() === "" ? undefined : value,
  z.coerce.number().finite().optional(),
);

export const mapLocationFormSchema = z.object({
  id: z.string().uuid(),
  intent: z.enum(["save", "remove"]),
  publicMapLatitude: optionalCoordinate,
  publicMapLongitude: optionalCoordinate,
  publicMapLocationLabel: z.string().trim().max(120).optional(),
  publicMapVisible: z.boolean(),
}).superRefine((value, context) => {
  if (value.intent === "remove") return;
  const hasLatitude = value.publicMapLatitude !== undefined;
  const hasLongitude = value.publicMapLongitude !== undefined;
  const hasLabel = Boolean(value.publicMapLocationLabel);
  if (hasLatitude !== hasLongitude || hasLatitude !== hasLabel) {
    context.addIssue({ code: "custom", message: "Coordinates and a public location label must be supplied together." });
    return;
  }
  if (value.publicMapVisible && !hasLatitude) {
    context.addIssue({ code: "custom", message: "A complete public location is required before showing the marker." });
  }
  if (hasLatitude && (value.publicMapLatitude! < CORNWALL_BOUNDS.south || value.publicMapLatitude! > CORNWALL_BOUNDS.north)) {
    context.addIssue({ code: "custom", path: ["publicMapLatitude"], message: "Latitude must fall within the Cornwall and Isles of Scilly map area." });
  }
  if (hasLongitude && (value.publicMapLongitude! < CORNWALL_BOUNDS.west || value.publicMapLongitude! > CORNWALL_BOUNDS.east)) {
    context.addIssue({ code: "custom", path: ["publicMapLongitude"], message: "Longitude must fall within the Cornwall and Isles of Scilly map area." });
  }
});

export function parseMapLocationForm(formData: FormData) {
  return mapLocationFormSchema.parse({
    id: formData.get("id"),
    intent: formData.get("intent"),
    publicMapLatitude: formData.get("publicMapLatitude"),
    publicMapLongitude: formData.get("publicMapLongitude"),
    publicMapLocationLabel: formData.get("publicMapLocationLabel") || undefined,
    publicMapVisible: formData.get("publicMapVisible") === "on",
  });
}

export function mapLocationUpdateData(value: z.infer<typeof mapLocationFormSchema>) {
  if (value.intent === "remove") return {
    publicMapLatitude: null,
    publicMapLongitude: null,
    publicMapLocationLabel: null,
    publicMapVisible: false,
  };
  return {
    publicMapLatitude: value.publicMapLatitude ?? null,
    publicMapLongitude: value.publicMapLongitude ?? null,
    publicMapLocationLabel: value.publicMapLocationLabel || null,
    publicMapVisible: value.publicMapVisible,
  };
}
