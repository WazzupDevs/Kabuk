-- The packs give the kanki's 3D pieces (docs/SPEC_V4.md §4.U, §4.AP; the owner's call, 2 Ocak 2027).
-- Their ids have dashes ("flower-crown"). The pieces themselves come with the seed, in none of the
-- capsule's six slots; the 2D accessories leave the packs there and stay with whoever owns them.
-- Nothing else changes: the draw, the count and the locks are as before (rule 10).
alter table public.gift_accessories drop constraint gift_accessories_id_check;
alter table public.gift_accessories
  add constraint gift_accessories_id_check check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
