-- A favorite remembers the colour that was chosen, so one product can be saved in several colours.
ALTER TABLE "Favorite" ADD COLUMN "color" TEXT NOT NULL DEFAULT '';
DROP INDEX "Favorite_customerId_handle_key";
CREATE UNIQUE INDEX "Favorite_customerId_handle_color_key" ON "Favorite"("customerId", "handle", "color");
