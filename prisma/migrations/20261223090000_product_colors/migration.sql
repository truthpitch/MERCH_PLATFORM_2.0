-- Colours ticked in the admin (Products tab), for the shop's Colour filter.
ALTER TABLE "ProductStory" ADD COLUMN "colors" TEXT NOT NULL DEFAULT '';

-- The Socks category no longer exists: products set to it by hand go back to automatic.
UPDATE "ProductStory" SET "category" = '' WHERE "category" = 'socks';
