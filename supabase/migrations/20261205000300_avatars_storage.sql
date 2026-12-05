-- ─────────────────────────────────────────────────────────────
-- FOTO DE PERFIL NO STORAGE — rascunho, ainda NÃO aplicado
-- ─────────────────────────────────────────────────────────────
-- Hoje a foto vai em base64 dentro de avatar_config e sobe inteira a
-- cada sincronização. Com este bucket, cada pessoa grava só na pasta
-- com o próprio id: avatars/<user_id>/foto.jpg

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 1048576, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "avatars: gravar na própria pasta" on storage.objects;
drop policy if exists "avatars: trocar na própria pasta" on storage.objects;
drop policy if exists "avatars: apagar na própria pasta" on storage.objects;
create policy "avatars: gravar na própria pasta" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: trocar na própria pasta" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: apagar na própria pasta" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
