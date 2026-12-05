# Banco de dados (Supabase)

Projeto em produção: `fqpgfnowhpgninqlnsgv` (organização "Mastigando Livros", plano Free).

| Arquivo | O que faz | Em produção |
| :-- | :-- | :-- |
| `20261205000000_baseline.sql` | Tabelas `profiles` e `missions`, índice e RLS por pessoa | Só registrado: as tabelas e políticas equivalentes já existiam |
| `20261205000100_delete_my_account.sql` | Função `delete_my_account()` (apaga missões, perfil e login; o resto cai em cascata) | Aplicada em 05/12/2026 |
| `20261205000200_server_owned_fields.sql` | Tabela `subscriptions` (só o servidor escreve) e gatilho que ignora o `subscription_status` enviado pelo app | Aplicada em 05/12/2026 |
| `20261205000300_avatars_storage.sql` | Bucket `avatars` com uma pasta por pessoa | **Não aplicada**: o app ainda guarda a foto em `avatar_config`; aplicar quando a foto passar para o Storage |
| `20261205000400_waitlist_push.sql` | Lista de espera (só inserir) e inscrições de Web Push | Aplicada em 05/12/2026 |
| `20261206000000_billing.sql` | Cobrança (Portão C): `app_config`, `plans`, `campaigns`, `checkouts`, `payments` e as funções `quote_plan`, `register_payment`, `recompute_subscription` e `my_entitlement` | Aplicada em 05/12/2026, com a cobrança **desligada** |
| `20261207000000_metrics.sql` | Painel do Sistema (Portão B): `admins`, `am_i_admin()`, `admin_metrics()` e `feedback` (motivo de quem termina o teste sem assinar) | Aplicada em 05/12/2026 |
| `20261208000000_push_reminders.sql` | Lembretes com o app fechado: `push_due()`, `claim_push_reminders()`, colunas de envio em `push_subscriptions`, `pg_cron` + `pg_net` e os agendamentos `push-reminders` (a cada 5 min) e `limpa-historico-cron` | Aplicada em 05/12/2026 |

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

## Cobrança (Portão C)

Planos: mensal R$ 14,90 (30 dias), anual R$ 89,90 (365 dias, até 6x) e vitalício R$ 199 (só em campanha).
Pagamento único pelo Checkout Pro do Mercado Pago (Pix e cartão; boleto fora), sem renovação automática.
Teste grátis de 7 dias sem cartão, contado do cadastro ou do dia em que a cobrança foi ligada (o que vier depois).
Plano grátis para sempre: 5 missões e 1 desafio, sequência, ranks, Diário do Corpo e Pomodoro.

- **Chave geral**: `app_config.billing_enabled`. Desligada, todo mundo tem acesso completo e o app não mostra tela de planos.
- **Quem decide o acesso é o servidor**: `my_entitlement()`. O app só repete a conta para funcionar offline.
- **Preço**: `quote_plan(plano, cupom)` aplica a melhor campanha automática ou o cupom (não somam). O vitalício só existe dentro de campanha com `enables_lifetime`.
- **Pagamentos**: o webhook busca o pagamento na API do Mercado Pago (nunca confia no corpo da notificação) e chama `register_payment`; `recompute_subscription` refaz a assinatura a partir dos pagamentos aprovados. Estorno ou chargeback tira o plano. Valor menor que o do checkout fica como `valor_divergente`.
- **Cortesia**: a conta do dono tem `subscriptions.provider = 'cortesia'` (vitalício), que o recálculo não mexe.

### Edge Functions

| Função | O que faz | JWT |
| :-- | :-- | :-- |
| `checkout` | Recebe `{ plan, coupon }` da pessoa logada, calcula o preço, grava o checkout e devolve o link do Mercado Pago | Sim |
| `mp-webhook` | Recebe a notificação do Mercado Pago, confere a assinatura (se `MP_WEBHOOK_SECRET` existir) e registra o pagamento | **Não** (`--no-verify-jwt`) |
| `push-reminders` | Envia os lembretes de manhã e de noite (chamada pelo `pg_cron` com `x-cron-secret`) e a confirmação "Lembretes ativados" (pessoa logada, modo `test`) | **Não** (`--no-verify-jwt`): confere o segredo ou o JWT por conta própria |

As duas foram publicadas em 05/12/2026. Sem `MP_ACCESS_TOKEN`, o webhook responde 503 (o Mercado Pago tenta de novo) e o checkout recusa com `cobranca_desligada` ou `nao_configurado`.

```powershell
npx supabase functions deploy checkout --project-ref fqpgfnowhpgninqlnsgv
npx supabase functions deploy mp-webhook --project-ref fqpgfnowhpgninqlnsgv --no-verify-jwt
```

Segredos (Edge Functions → Secrets): `MP_ACCESS_TOKEN` (obrigatório), `MP_WEBHOOK_SECRET` (recomendado) e
`APP_URL` (opcional; o padrão é `https://making-legends.vercel.app`). Um token `TEST-` usa o checkout de teste do Mercado Pago.

### Para ligar a cobrança

1. Mercado Pago → Suas integrações → criar a aplicação (Checkout Pro). Pôr o **Access Token de teste** em `MP_ACCESS_TOKEN`.
2. Em Webhooks da aplicação: URL `https://fqpgfnowhpgninqlnsgv.supabase.co/functions/v1/mp-webhook`, evento **Pagamentos**. Copiar a assinatura secreta para `MP_WEBHOOK_SECRET`.
3. Testar com um usuário de teste do Mercado Pago (Pix e cartão de teste) e conferir a linha em `payments` e a assinatura em `subscriptions`.
4. Trocar para o **Access Token de produção**.
5. Em `src/components/legal/legalTexts.ts`: tirar a frase "As vendas ainda não abriram" e subir `LEGAL_VERSION` (o e-mail de suporte já está nos termos).
6. Ligar: `update public.app_config set billing_enabled = true, billing_started_at = now() where id = 1;`

Campanha (exemplo): `insert into public.campaigns (title, percent_off, plan_ids, enables_lifetime, starts_at, ends_at) values ('Black Friday', 30, '{mensal,anual,vitalicio}', true, now(), now() + interval '5 days');`
Com `code` preenchido ela vira cupom; sem `code`, vale para todo mundo e aparece na tela de planos e em `/planos`.

## Painel do Sistema (Portão B)

Em Ajustes → Painel do Sistema, só para quem está em `public.admins` (hoje, a conta do dono).
Tudo sai do banco, sem rastreador de terceiros: "usou o app num dia" = ganhou XP naquele dia
(`profiles.avatar_config._dayLog`). Contas de administrador ficam fora dos números.

- **Retenção por janela**: dia 1, dias 7 a 13 e dias 30 a 36 depois do cadastro, contando só quem já passou da janela inteira.
- **Régua do app nativo** (em `src/core/metrics.ts`, `REGUA`): depois de 60 dias de vendas abertas e 300 cadastros, 10% ou mais usando entre os dias 30 e 36 e 3% ou mais pagando.
- **Pergunta de quem sai**: com a cobrança ligada, quem termina o teste sem assinar vê uma pergunta, uma vez só; a resposta vai para `feedback`.

Para dar acesso a outra pessoa: `insert into public.admins (user_id) values ('<uuid>');`

## Lembretes com o app fechado (Web Push)

- **Aparelho**: quem liga os lembretes se inscreve (`src/services/pushService.ts`) e a inscrição vai para `push_subscriptions` com o fuso. Na abertura do app, uma vez por dia, a inscrição é conferida (quem já tinha os lembretes ligados passa a receber sozinho). Sair da conta ou desligar os lembretes apaga a inscrição. Com o push ativo no aparelho, o lembrete local fica quieto.
- **Horários**: os do perfil (`notification_settings`), iguais em todos os aparelhos; o fuso é o de cada aparelho. Cada lembrete sai uma vez por dia, até 60 minutos depois do horário.
- **Envio**: o `pg_cron` roda a cada 5 minutos e só chama a função quando `push_due()` tem alguém no horário. `claim_push_reminders()` devolve os lembretes e já marca como enviados. A função criptografa cada mensagem (`_shared/webpush.ts`, RFC 8291 e VAPID do RFC 8292, sem biblioteca; o teste confere com o exemplo do RFC) e apaga as inscrições que o navegador cancelou (404/410). Dez falhas seguidas tiram a inscrição da fila.
- **Segredos da função**: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` e `PUSH_CRON_SECRET`. O mesmo segredo fica no Vault como `push_cron_secret`, de onde o agendamento lê. A chave pública também está em `pushService.ts` (ou em `VITE_VAPID_PUBLIC_KEY`).
- **Trocar as chaves**: gerar um par P-256 novo, gravar os dois segredos e a pública no app. Os aparelhos refazem a inscrição sozinhos na próxima abertura.
- **Ver se está rodando**: `select * from cron.job_run_details order by start_time desc limit 5;` e `select status_code, content from net._http_response order by id desc limit 5;`

## Próximo passo: XP validado no servidor

O app calcula XP, nível e Ouro a partir do livro-razão (`avatar_config._grants`) e continua funcionando offline.
Para o ranking de temporada (Portão A), uma Edge Function com a `service_role` vai:

1. ler `_grants` de cada perfil;
2. recalcular o XP com as mesmas regras de `src/core/ledger.ts`, com teto por dia;
3. gravar o resultado em colunas que só o servidor escreve (ex.: `season_xp`), protegidas pelo mesmo tipo de gatilho de `20261205000200`.

O ranking lê só essas colunas, nunca o `total_xp` que o aparelho envia.
