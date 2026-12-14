-- Migration 12: Story Music popularity ranking + clearer categories.
-- Plans unlock songs per category by popularity: Basic = #1, Popular = top 3, Grand = all.
-- The #1 song in the category matching an event is played by default on new events.

alter table public.story_music
  add column if not exists popularity_rank integer check (popularity_rank is null or popularity_rank >= 1);

create index if not exists story_music_category_popularity_idx
  on public.story_music (is_active, category, popularity_rank);

-- Rename legacy categories to the new names (tracks are kept; only the label changes)
update public.story_music set category = 'Birthday Party' where category = 'Birthday';
update public.story_music set category = 'Owambe & Afrobeats' where category in ('Owambe', 'Afrobeats', 'Celebration');
