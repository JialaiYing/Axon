-- Permanently deletes every saved flashcard. There is no undo.
--
-- Run once in the Supabase SQL editor, after the version of Axon without
-- flashcards is live. Older versions stop syncing when these tables are gone.
--
-- Afterwards, delete the "flashcard-images" bucket under Storage. Supabase only
-- lets you do that from the dashboard, not from SQL.

drop table if exists public.flashcard_sets;
drop table if exists public.flashcard_folders;

drop policy if exists "flashcard_images_select" on storage.objects;
drop policy if exists "flashcard_images_insert" on storage.objects;
drop policy if exists "flashcard_images_update" on storage.objects;
drop policy if exists "flashcard_images_delete" on storage.objects;
