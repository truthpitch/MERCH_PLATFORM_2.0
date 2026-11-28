/*
  Warnings:

  - The column `imageUrl` is replaced by `imageUrls` (JSON list); existing photos are copied over.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_SocialPost" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "caption" TEXT NOT NULL DEFAULT '',
    "imageUrls" TEXT NOT NULL DEFAULT '[]',
    "productHandle" TEXT,
    "scheduledAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
-- Keep existing photos: the single imageUrl becomes a one-item JSON list.
INSERT INTO "new_SocialPost" ("caption", "createdAt", "id", "imageUrls", "productHandle", "scheduledAt", "updatedAt") SELECT "caption", "createdAt", "id", CASE WHEN "imageUrl" IS NULL OR "imageUrl" = '' THEN '[]' ELSE json_array("imageUrl") END, "productHandle", "scheduledAt", "updatedAt" FROM "SocialPost";
DROP TABLE "SocialPost";
ALTER TABLE "new_SocialPost" RENAME TO "SocialPost";
CREATE INDEX "SocialPost_scheduledAt_idx" ON "SocialPost"("scheduledAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
