-- Public map locations are separate from contributor-supplied location text.
-- Existing and future encounters remain off the map unless an administrator
-- deliberately approves a generalised public coordinate.
ALTER TYPE "ModerationAction" ADD VALUE 'MAP_LOCATION_UPDATED';

ALTER TABLE "Encounter"
  ADD COLUMN "publicMapLatitude" DOUBLE PRECISION,
  ADD COLUMN "publicMapLongitude" DOUBLE PRECISION,
  ADD COLUMN "publicMapLocationLabel" TEXT,
  ADD COLUMN "publicMapVisible" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Encounter"
  ADD CONSTRAINT "Encounter_public_map_coordinates_pair_check"
    CHECK (("publicMapLatitude" IS NULL) = ("publicMapLongitude" IS NULL)),
  ADD CONSTRAINT "Encounter_public_map_latitude_check"
    CHECK ("publicMapLatitude" IS NULL OR "publicMapLatitude" BETWEEN -90 AND 90),
  ADD CONSTRAINT "Encounter_public_map_longitude_check"
    CHECK ("publicMapLongitude" IS NULL OR "publicMapLongitude" BETWEEN -180 AND 180),
  ADD CONSTRAINT "Encounter_public_map_visibility_check"
    CHECK (
      NOT "publicMapVisible"
      OR (
        "status" = 'PUBLISHED'
        AND "publishedAt" IS NOT NULL
        AND "deletedAt" IS NULL
        AND "publicMapLatitude" IS NOT NULL
        AND "publicMapLongitude" IS NOT NULL
        AND "publicMapLocationLabel" IS NOT NULL
        AND length(btrim("publicMapLocationLabel")) BETWEEN 2 AND 120
      )
    );

CREATE INDEX "Encounter_publicMapVisible_status_publishedAt_idx"
  ON "Encounter"("publicMapVisible", "status", "publishedAt");
