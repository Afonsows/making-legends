# Banco de dados (Supabase)

Projeto em produção: `fqpgfnowhpgninqlnsgv` (organização "Mastigando Livros", plano Free).

| Arquivo | O que faz | Em produção |
| :-- | :-- | :-- |
| `20261205000000_baseline.sql` | Tabelas `profiles` e `missions`, índice e RLS por pessoa | Só registrado: as tabelas e políticas equivalentes já existiam |
| `20261205000100_delete_my_account.sql` | Função `delete_my_account()` (apaga missões, perfil e login; o resto cai em cascata) | Aplicada em 05/12/2026 |
| `20261205000200_server_owned_fields.sql` | Tabela `subscriptions` (só o servidor escreve) e gatilho que ignora o `subscription_status` enviado pelo app | Aplicada em 05/12/2026 |
| `20261205000300_avatars_storage.sql` | Bucket `avatars` com uma pasta por pessoa | **Não aplicada**: o app ainda guarda a foto em `avatar_config`; aplicar quando a foto passar para o Storage |
| `20261205000400_waitlist_push.sql` | Lista de espera (só inserir) e inscrições de Web Push | Aplicada em 05/12/2026 |

Aplicadas pelo editor SQL do painel, numa transação só, com o histórico gravado em
`supabase_migrations.schema_migrations` (o `db push` do CLI pula as que já estão lá).
Antes, uma cópia de `profiles` e `missions` foi guardada em `backup.profiles_20261205` e
`backup.missions_20261205` (schema fora da API, com RLS). Testes feitos: exclusão de conta e
gatilho da assinatura (numa transação desfeita) e uma inscrição real na lista de espera (apagada depois).

Regras de acesso que já existiam: em `profiles`, `missions`, `mission_logs`, `duel_progress`,
`nutrition_logs`, `body_journal` e `training_logs`, cada pessoa só lê e grava o que é dela.

## Como aplicar as próximas (precisa da conta dona do projeto)

O Supabase CLI desta máquina usa a variável de ambiente `SUPABASE_ACCESS_TOKEN` de outra conta (Lion Solutions).
Para o CLI, use um token da conta dona (Account → Access Tokens) só no comando. Sem isso, use o editor SQL do painel.

```powershell
npx supabase login
npx supabase link --project-ref fqpgfnowhpgninqlnsgv
npx supabase db pull          # baixa o schema real para comparar com o baseline
npx supabase db push          # aplica as migrações desta pasta
```

Antes do `db push` em produção, aplicar primeiro no **projeto de teste** (ver abaixo).

## O que ainda depende do painel ou de uma conta

- **Projeto de teste separado**: criar um segundo projeto no Supabase, rodar `db push` nele e pôr a URL e a chave anon dele num `.env.test`.
- **Supabase Pro** (cerca de US$ 25 por mês): backup diário e o projeto não pausa parado.
- **Confirmação de e-mail com envio próprio**: em Authentication → Providers → Email, ligar "Confirm email" e configurar um SMTP (Resend ou Amazon SES) com o domínio do app. O app já trata o cadastro sem sessão (avisa e oferece reenviar o e-mail).
- **Link de "esqueci a senha"**: em Authentication → URL Configuration, deixar `https://making-legends.vercel.app` como Site URL e incluir `https://making-legends.vercel.app/**` em Redirect URLs.
- **Login com Google**: Authentication → Providers → Google, com o Client ID e o segredo do Google Cloud. Depois, na Vercel, `VITE_GOOGLE_LOGIN=1` para o botão aparecer.
- **Sentry**: criar o projeto e pôr o DSN em `VITE_SENTRY_DSN` na Vercel.
- **Web Push**: gerar as chaves VAPID (`npx web-push generate-vapid-keys`), pôr a pública em `VITE_VAPID_PUBLIC_KEY` na Vercel e a privada numa Edge Function agendada que envia os lembretes. O app já está pronto: com a chave pública, cada aparelho que liga os lembretes se inscreve sozinho e grava a inscrição em `push_subscriptions` (com os horários e o fuso); o service worker já mostra a notificação e abre o app no toque (`public/push-sw.js`).

## Próximo passo: XP validado no servidor

O app calcula XP, nível e Ouro a partir do livro-razão (`avatar_config._grants`) e continua funcionando offline.
Para o ranking de temporada (Portão A), uma Edge Function com a `service_role` vai:

1. ler `_grants` de cada perfil;
2. recalcular o XP com as mesmas regras de `src/core/ledger.ts`, com teto por dia;
3. gravar o resultado em colunas que só o servidor escreve (ex.: `season_xp`), protegidas pelo mesmo tipo de gatilho de `20261205000200`.

O ranking lê só essas colunas, nunca o `total_xp` que o aparelho envia.
