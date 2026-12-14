-- Updates default texts that mentioned products the shop doesn't sell (mugs, stickers) or made
-- vague environmental claims. Only rows still holding the old default are changed.

UPDATE "SiteSettings" SET "aboutStoryText" = 'I started TruthPitch because I kept noticing how much noise there is in the world, and how little truth gets through. Headlines, ads and feeds compete for our attention every second, and the real, simple things often get lost along the way.

Some words have the power to wake us up. You are beyond words. Things aren''t always black or white. The truth always comes to light. When I read lines like that, something shifts, even if just for a moment. I wanted those moments to last longer than a scroll.

So I asked myself: what if truth could travel? On a shirt in a crowded street, on a hoodie on a cold morning, on a cap on the way to work. Small reminders that spark a thought, a question or a real conversation.

TruthPitch is my way of putting truth back into everyday life. Every design is carefully chosen, because I believe the words we carry with us matter.

Thank you for being part of it. Wear it, share it, and keep the truth alive.' WHERE "aboutStoryText" = 'I started TruthPitch because I kept noticing how much noise there is in the world, and how little truth gets through. Headlines, ads and feeds compete for our attention every second, and the real, simple things often get lost along the way.

Some words have the power to wake us up. You are beyond words. Things aren''t always black or white. The truth always comes to light. When I read lines like that, something shifts, even if just for a moment. I wanted those moments to last longer than a scroll.

So I asked myself: what if truth could travel? On a shirt in a crowded street, on a mug at the start of the day, on a sticker on someone''s laptop. Small reminders that spark a thought, a question or a real conversation.

TruthPitch is my way of putting truth back into everyday life. Every design is carefully chosen, because I believe the words we carry with us matter.

Thank you for being part of it. Wear it, share it, and keep the truth alive.';
UPDATE "SiteSettings" SET "aboutText" = 'There is a lot of noise out there: spin, hype and sales talk. In all of that, the truth often gets lost. TruthPitch is a pitch for the truth: clear words, honest ideas and the courage to say them out loud.

This shop is one way to carry that idea into everyday life. Each piece is a small, visible statement and a conversation starter for the things worth saying.

Every item is made to order: it''s only printed after you order it, so we don''t produce stock that might never be sold.' WHERE "aboutText" = 'There is a lot of noise out there: spin, hype and sales talk. In all of that, the truth often gets lost. TruthPitch is a pitch for the truth: clear words, honest ideas and the courage to say them out loud.

This shop is one way to carry that idea into everyday life. Each piece is a small, visible statement and a conversation starter for the things worth saying.

Every item is printed on demand when you order it, which means less waste and no warehouses full of unsold stock.';
UPDATE "SiteSettings" SET "aboutValue3Text" = 'Everything is printed only after you order it, so we don''t make stock that might never be sold.' WHERE "aboutValue3Text" = 'Everything is printed on demand when you order it, so nothing is wasted on stock nobody wants.';
