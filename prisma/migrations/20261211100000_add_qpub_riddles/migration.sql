-- CreateTable
CREATE TABLE "public"."QpubRiddle" (
    "id" TEXT NOT NULL,
    "door" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "answers" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QpubRiddle_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "QpubRiddle_door_idx" ON "public"."QpubRiddle"("door");


-- The riddles that were written in the code until now (approved 2026-12-11).
INSERT INTO "public"."QpubRiddle" ("id", "door", "text", "answers", "updatedAt") VALUES
  ('up', 'beer', 'A recently widowed senior finds a child on his porch. Instead of calling the boy''s parents, he takes him to another continent. Nobody comes looking. In the end, the kid annoys him so much he brings him back home.', ARRAY['up', 'là-haut']::TEXT[], CURRENT_TIMESTAMP),
  ('nemo', 'beer', 'A widower with severe anxiety lets his only son out of his sight once, on the first day of school. It goes exactly as badly as he said it would. He spends the next week with a woman who forgets who he is every few minutes, while his son is held in a glass cell by a dentist.', ARRAY['finding nemo', 'le monde de nemo', 'nemo']::TEXT[], CURRENT_TIMESTAMP),
  ('oz', 'beer', 'A girl kills a woman the moment she arrives in a new country, then teams up with three strangers to kill the woman''s sister.', ARRAY['the wizard of oz', 'le magicien d''oz']::TEXT[], CURRENT_TIMESTAMP),
  ('diehard', 'beer', 'A New York cop crashes his estranged wife''s Christmas Eve party uninvited, refuses to leave the building and throws a fit. By morning he has destroyed several floors and killed people. Her colleagues have a rough night.', ARRAY['die hard', 'piège de cristal']::TEXT[], CURRENT_TIMESTAMP),
  ('truman', 'beer', 'A man''s wife, best friend and mother have lied to him every day of his life. For money. Millions of people knew, and nobody told him.', ARRAY['the truman show']::TEXT[], CURRENT_TIMESTAMP),
  ('starwars', 'popcorn', 'A farm boy is recruited by an old hermit into a religion he''d never heard of the day before. Days later he uses it to blow up a government facility with hundreds of thousands of people inside. They give him a medal.', ARRAY['star wars', 'a new hope', 'star wars a new hope', 'star wars episode iv', 'star wars episode 4', 'la guerre des étoiles', 'un nouvel espoir']::TEXT[], CURRENT_TIMESTAMP),
  ('frozen', 'popcorn', 'A woman with severe anxiety moves to a mountain to avoid her sister, who got engaged that morning to a man she''d just met.', ARRAY['frozen', 'la reine des neiges']::TEXT[], CURRENT_TIMESTAMP),
  ('groundhog', 'popcorn', 'A weatherman can''t leave a small town until a woman finally likes him. It takes him years.', ARRAY['groundhog day', 'un jour sans fin']::TEXT[], CURRENT_TIMESTAMP),
  ('toystory', 'popcorn', 'In a shared room, the residents live in terror of the day they''ll be replaced. A new resident arrives convinced he can fly and that the others report to him, so the longest-serving resident, a local cowboy, tries to have him removed. It escalates, and both end up held by the neighbour''s kid, who runs experiments.', ARRAY['toy story']::TEXT[], CURRENT_TIMESTAMP),
  ('bttf', 'popcorn', 'A high-school kid''s best friend is a sixty-something scientist who scammed a group of terrorists. When they come to collect, the kid flees in the scientist''s car and ends up having to set his own parents up on a date. That''s hard, because his mother is into him.', ARRAY['back to the future', 'retour vers le futur']::TEXT[], CURRENT_TIMESTAMP),
  ('avatar', 'final', 'Basically Pocahontas in space.', ARRAY['avatar']::TEXT[], CURRENT_TIMESTAMP),
  ('lionking', 'final', 'Hamlet, with fur.', ARRAY['the lion king', 'le roi lion']::TEXT[], CURRENT_TIMESTAMP),
  ('lotr', 'final', 'A short guy inherits his uncle''s jewelry and spends a year walking it across a continent to destroy it. Nine people set out with him, and most quit or die along the way. A creepy stranger follows them the whole way, insisting it was his birthday present.', ARRAY['the lord of the rings', 'the fellowship of the ring', 'lotr', 'le seigneur des anneaux', 'la communauté de l''anneau']::TEXT[], CURRENT_TIMESTAMP),
  ('inception', 'final', 'A man is hired to plant an idea in an heir''s head. To do it he has to fall asleep inside a sleep inside a sleep, his dead wife keeps crashing the job, and nobody is sure he ever woke up.', ARRAY['inception']::TEXT[], CURRENT_TIMESTAMP),
  ('fightclub', 'final', 'An insomniac with a furniture problem starts an evening sports club with a soap salesman.', ARRAY['fight club']::TEXT[], CURRENT_TIMESTAMP);
