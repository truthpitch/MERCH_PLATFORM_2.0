-- "Hats & caps" and "Beanies" became one category: "Headwear".
UPDATE "ProductStory" SET "category" = 'headwear' WHERE "category" IN ('hats-caps', 'beanies');

-- These categories no longer exist: products set to them by hand go back to automatic.
UPDATE "ProductStory" SET "category" = '' WHERE "category" IN ('stickers-decals', 'posters-prints', 'mugs-drinkware', 'phone-cases', 'pins-patches');

-- Size guides move along. If both had one, the hats one is used and the beanies row is left as is.
UPDATE "SizeGuide" SET "category" = 'headwear' WHERE "category" = 'hats-caps';
UPDATE "SizeGuide" SET "category" = 'headwear' WHERE "category" = 'beanies' AND NOT EXISTS (SELECT 1 FROM "SizeGuide" WHERE "category" = 'headwear');
