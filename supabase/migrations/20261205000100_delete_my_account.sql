-- ─────────────────────────────────────────────────────────────
-- EXCLUIR CONTA (LGPD / App Store) — rascunho, ainda NÃO aplicado
-- ─────────────────────────────────────────────────────────────
-- O app (DeleteAccountPanel → authFlows.deleteMyAccount) chama esta
-- função. Ela apaga as missões, o perfil e o login da própria pessoa.
-- Enquanto ela não existir, o app apaga só as linhas e avisa que o
-- e-mail de login continua registrado.
-- Arquivos no Storage (foto de perfil) devem ser apagados pelo app
-- antes de chamar a função: o Supabase não deixa apagar storage.objects
-- direto por SQL.

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'não autenticado';
  end if;
  delete from public.missions where user_id = uid;
  delete from public.profiles where id = uid;
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
