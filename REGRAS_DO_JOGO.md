# Regras do Jogo — Making Legends

Referência rápida de como cada sistema funciona. Desde 24/11/2026 o tema é **O Sistema**: o usuário é um caçador que desperta e sobe de rank com esforço real — a batalha é pelo wellness.
Todos os números abaixo vêm do código (`src/core/*`) e são cobertos por testes (`npm test`).

> Os ids internos antigos (`taijutsu`, `genin`, `ryo`...) continuam no código e nos dados salvos de propósito, para não quebrar a sincronização. Só o que aparece na tela mudou.

---

## 0. O Sistema: atributos, ranks, classes e habilidades

Regras em `src/core/hunter.ts` (testes em `src/tests/hunter.test.ts`).

### Atributos

| Sigla | Atributo | O que treina | id interno |
| :-- | :-- | :-- | :-- |
| FOR | Força | treino, esporte, movimento — **+50% de XP** | `taijutsu` |
| AGI | Agilidade | agir sem adiar: rotina, prazos, disciplina digital | `chakra` |
| VIT | Vitalidade | sono, alimentação, água, autocuidado, resiliência | `espirito` |
| INT | Inteligência | leitura, estudo, novas habilidades | `ninjutsu` |
| PER | Percepção | foco profundo, meditação, presença | `genjutsu` |

- Cada atributo começa em **10 pontos** e ganha **+1 a cada 100 XP** nele.
- **Atividade física é o que mais rende XP**: toda missão ou ferramenta de Força recebe **+50%** (habilidade *Corpo em Movimento*). Os "grandes movimentos" (missões A/S, desafios concluídos, chefes) já são as maiores recompensas.

### Ranks 2.0: rank por atributo (desde 05/12/2026)

Regras em `src/core/ranks.ts`, `src/core/assessment.ts` e `src/core/penalties.ts` (testes em `src/tests/ranks.test.ts` e `src/tests/stores.test.ts`).

- **Cada atributo tem o seu rank** (E, D, C, B, A, S). O rank **não vem mais do XP**: vem de Pontos de Rank (PR), desafios, constância e uma Missão de Prova.
- **Rank de caçador** = o rank que pelo menos **3 dos 5 atributos** alcançaram. **Nacional** = os 5 atributos em S.
- O rank **nunca cai**. O nível (XP) continua existindo e pode cair com perdas, mas não muda o rank.

| Rank de caçador | id interno | Missões que pagam por dia | Meta do dia |
| :--: | :-- | --: | --: |
| E | `aspirante` | 5 | 50% |
| D | `genin` | 6 | 60% |
| C | `chunin` | 7 | 70% |
| B | `jonin` | 8 | 75% |
| A | `anbu` | 9 | 80% |
| S / Nacional | `sannin` / `kage` | 10 | 85% |

- Passando do limite de missões do dia, a missão ainda conta para a meta e a sequência, mas **não paga XP nem PR**.
- Classes, habilidades, aura, bônus de Ouro e o chefe do portão seguem o **rank de caçador** (pelo nível equivalente: E 1, D 5, C 12, B 22, A 35, S 50, Nacional 66).

#### Avaliação de Despertar

- 19 perguntas (Força 3 + corpo, Inteligência 3, Percepção 3, Vitalidade 4, Agilidade 4), uma por tela, no cadastro.
- Pontuação por atributo: **E** abaixo de 35, **D** de 35 a 64, **C** de 65 em diante. A avaliação **vai no máximo até o C**: B, A e S só jogando.
- IMC 35 ou mais limita Força a **D**; restrição médica deixa Força em **E**.
- Quem já jogava faz a avaliação uma vez (abre sozinha) e **mantém XP, Ouro, desafios e histórico**. Dá para refazer **até 7 dias** depois da primeira; refazer zera os PR do período.
- O resultado sugere 5 missões iniciais do catálogo, uma por atributo, no rank dele (para quem já tem hábitos, a opção vem desligada).

#### Catálogo e missões livres

- **Catálogo**: a missão é uma atividade com medida (ex.: Corrida em km). O rank sai da medida (Corrida: E 1 km, D 3, C 8, B 16, A 25, S 38).
- **Livre**: missão sem medida. Vale até o rank do atributo (acima disso paga como o rank do atributo) e dá só **2 PR**.
- Missão do catálogo **do rank do atributo**: **10 PR**. **Abaixo**: 2 PR.
- **Um rank acima** = **desafio de rank**: **40 PR**, **+25% de XP** e **+50% de Ouro**, **1 por semana em cada atributo**. É opcional: **fica fora da meta do dia e não dá perda**.
- **Dois ranks acima**: bloqueada.
- Dia cumprido num **quadro de operação**: 10 PR em Agilidade.

#### Subir de rank

| Sair do rank | PR | Desafios (semanas diferentes) | Constância | Ouro na promoção |
| :--: | --: | --: | :-- | --: |
| E | 200 | 2 | — | 300 |
| D | 700 | 3 | 60% dos últimos 28 dias | 600 |
| C | 1.800 | 4 | 70% dos últimos 28 dias | 1.200 |
| B | 4.500 | 5 | 80% dos últimos 56 dias | 2.500 |
| A | 10.000 | 6 | 85% dos últimos 84 dias | 5.000 |

- Com os requisitos cumpridos, o próximo desafio do atributo vira a **Missão de Prova**: concluir promove o atributo (não esbarra no limite semanal de desafios). Desmarcar a prova desfaz a promoção.
- Os PR e os desafios recomeçam a cada rank.

#### Dia não cumprido (perda)

- Cada dia encerrado sem bater a meta custa **1/5 do XP base e do PR** de cada missão prevista que faltou. Num quadro de operação, o dia não cumprido custa 12 XP e 2 PR de Agilidade.
- **Corrigir o dia desfaz a perda só até o fim do dia seguinte.** Depois, a perda fica.
- O **escudo protege só a sequência**, não a perda.
- **Ouro nunca é tocado**; o XP total nunca fica negativo; os PR param em zero.
- A perda só começa no dia seguinte à avaliação.

### Classes

- A classe **desperta no Rank D** (nível 5) e segue o atributo mais treinado: FOR → **Lutador**, AGI → **Assassino**, VIT → **Tanque**, INT → **Mago**, PER → **Arqueiro**. Bônus: **+10% de XP** no atributo da classe.
- Atributos equilibrados (o menor tem ao menos 60% do maior) → **Curandeiro** (+5% em tudo). Equilibrado no Rank S → classe oculta **Soberano** (+10% em tudo).
- Sem escolha, vale a **classe sugerida**, que muda sozinha se outro atributo passar a liderar.
- O caçador pode **escolher a classe** no Status (toque em Classe): **2 trocas em qualquer período de 14 dias**. Voltar à sugerida também conta como troca. Soberano só pode ser escolhido no Rank S.

### Habilidades (efeito real)

| Habilidade | Rank | Efeito |
| :-- | :-- | :-- |
| Corpo em Movimento | E | +50% de XP em Força |
| Tenacidade | E | 1 escudo por semana (protege a sequência) |
| Ritmo de Caçada | E | até +66% de Ouro pela sequência |
| Despertar de Classe | D | +10% de XP no atributo da classe |
| Olho do Mercador | D | +5% a +35% de Ouro pelo rank |
| Investida | C | +10% de dano nos chefes |
| Vontade Inabalável | B | +1 escudo por semana (fora do Modo Elite) |
| Domínio | A | +10% de XP em tudo |
| Presença Absoluta | S | +10% de XP e +10% de dano |

Todos os bônus de XP são **somados** (nunca multiplicados entre si) e ficam gravados no lançamento — desmarcar devolve exatamente o que foi dado.

### Missões: modelos e cenas

- Modelos prontos (Treino, Mente, Foco, Vitalidade, Disciplina) em `src/core/missionTemplates.ts`, cada um com cena animada, passo a passo e ficha (séries, repetições, tempo...). O rank do modelo é rebaixado ao limite do caçador.
- O modelo é reconhecido pelo **título**, sem salvar nada extra na missão (os dados da nuvem não mudam). Missões criadas à mão ganham a cena por palavras do título ("flexão", "leitura", "foco"...) ou pelo atributo.
- Tocar na missão abre a janela dela: cena grande, instruções, ficha, recompensa e o botão de concluir.

### Meditação: trilha Atenção Plena

- 8 semanas na ordem do livro *Atenção Plena* (Williams e Penman), em `src/core/mindfulness.ts`. Cada semana tem uma prática principal; a seguinte **libera com 6 dias de prática** (dias diferentes).
- Prática guiada com timer e passo a passo (texto próprio). O áudio do livro é um link que o próprio caçador cola em cada semana.
- Cada prática conta como meditação no Arsenal (XP de Percepção, dentro do limite diário).

### Perfil

- Foto própria: carregada no perfil, recortada em 256×256 e sincronizada junto com o avatar.

### Visual

Janelas do Sistema (`SystemWindow` em `src/components/ui/kit.tsx`, classes `.sys-window` em `src/index.css`). As cores têm significado:
**azul** = aviso padrão, missão, progresso · **roxo** = classe, habilidade, algo oculto · **amarelo** = recompensa, level up, rank up · **vermelho** = penalidade, alerta.

---

## 1. Missões, XP e Ouro

| Rank | Esforço sugerido | XP base | Ouro base |
| :--: | :-- | --: | --: |
| E | < 5 min | 25 | 15 |
| D | 10–20 min | 50 | 35 |
| C | 30–45 min | 85 | 70 |
| B | 45–90 min | 140 | 130 |
| A | 2h+ | 220 | 220 |
| S | Desafio máximo | 350 | 400 |

- **Bônus de XP** (somados, nunca multiplicados entre si): **Força** (+50%), classe (+5% a +10%), habilidades de rank (+10% a +20%), relíquias equipadas (+15% a +40%), **Modo Elite** (+20%) e **Poção de Foco** (+25% no dia).
- **Bônus de Ouro**: sequência (+5% com 3 dias … +66% com 66 dias), rank (+5% no Rank D … +35% no Nacional) e metade do bônus das relíquias.
- **Desmarcar uma missão devolve exatamente o que ela deu** (XP, Ouro, XP do pilar e o dano no chefe). Editar o rank ou excluir uma missão concluída hoje também acerta a conta. Marcar/desmarcar várias vezes não gera nada extra.
- Recompensa só no **próprio dia**. Pelo detalhe do desafio dá para corrigir um dia passado (esqueci de marcar): a correção conta para a presença e para o desafio, mas não paga XP nem Ouro.

## 2. Dia Cumprido (presença)

- O dia conta como **Dia Cumprido** quando você soma a **meta do dia** sobre o XP base previsto das missões do dia: **50% no Rank E**, subindo até **85% no Rank S** (veja Ranks 2.0). Desafios de rank ficam fora da conta.
- A presença é **automática** — não existe mais botão manual.
- Ao cumprir o dia você recebe o **bônus diário do Sistema**: 40 Ouro + bônus de sequência e rank. Se desmarcar missões e cair abaixo de 50%, o bônus diário é estornado.

## 3. Sequência e Escudo de Tenacidade

- **Sequência** = Dias Cumpridos seguidos. O dia de hoje, ainda em andamento, nunca quebra a sequência.
- **Escudo de Tenacidade**: 1 por semana (segunda a domingo). Quando um dia termina sem ser cumprido e você tem uma sequência ativa, o escudo é usado automaticamente e a sequência **não quebra** (o dia protegido não soma, mas também não zera).
- Se um dia protegido depois se revelar cumprido (os dados chegaram de outro aparelho ou você corrigiu o dia), o escudo é **devolvido**.
- Escudos extras: relíquia *Pedra de Selamento Ancestral*, *Elixir de Ervas da Montanha* (loja) ou *Selo de Proteção* (loja, 1 por semana).
- **Modo Elite**: sem escudos.

## 4. Desafios (modelo único, de 7 a 365 dias)

- **Todo desafio é do mesmo tipo** e vários podem correr ao mesmo tempo. Cada um tem os **seus próprios hábitos** (missões). Hábitos fora de desafio são **avulsos**.
- A tela **Hoje** mostra a meta do dia e, abaixo, **cada desafio em andamento com os hábitos dele**. Desafios que ainda vão começar aparecem com "Começa em N dias".
- Começa hoje, em uma data futura (até 30 dias) ou no passado (para registrar dias já feitos; esses dias não contam como falta).
- O dia N do desafio é sempre a data de início + (N − 1). Fases: Despertar, Forja e Mestria — cada uma com 1/3 da duração.
- **Dia cumprido no desafio** = metade do XP dos hábitos dele que valem naquele dia.
- **Falta** = um dia do desafio que **já terminou** sem ser cumprido. O dia de hoje nunca é falta, e o dia em que você cria o desafio (e os anteriores) também não.
- **Faltas não encerram o desafio**: elas aparecem no mapa, na semana ("2 faltas na semana 3") e pesam na **adesão** (% dos dias encerrados que foram cumpridos).
- **Modo Elite** (escolhido em cada desafio): +20% de XP, sem Escudo de Tenacidade e **a primeira falta encerra o desafio**. Se o dia da falta for corrigido (ou a marcação chegar de outro aparelho), o desafio **volta sozinho**.
- O desafio é **concluído depois do último dia** (o último dia é jogado). Recompensa: **+10 XP e +15 Ouro por dia de duração** (ex.: 66 dias = +660 XP e +990 Ouro).
- **Quando o desafio termina** (concluído, encerrado por você ou no Modo Elite), **os hábitos dele saem da tela Hoje**. O histórico continua no desafio, e dá para **começar outro com os mesmos hábitos** (cópia).
- No menu ⋯ do desafio: **Concluir agora** (sem bônus), **Encerrar** (abandonar), **Reabrir**, **Editar** e **Excluir** (desfaz os hábitos, as marcações e as recompensas daquele desafio — e só dele).
- **Retirar um hábito** que já tem histórico só o tira dos próximos dias; os dias em que ele contou continuam valendo. Sem histórico, ele é excluído.
- Pelo **mapa** do desafio dá para abrir qualquer dia e corrigir as marcações (conta para o desafio e para a sequência, sem XP nem Ouro).
- O Escudo de Tenacidade protege a **sequência**, não as faltas do desafio.

## 4.1 Quadro de operação (desafio personalizado em formato de quadro)

Para rotinas com muitas tarefas por dia (ex.: **Operação Afiliado · 40 dias**). Criado em *Desafios → + → Quadro de operação*.

- O quadro tem **seções**: *lista* (uma tarefa por linha) ou *tabela* (linhas × colunas, ex.: vídeo × rede social). Seções completas se fecham sozinhas.
- Tudo é editável em **Editar quadro**: seções, linhas, colunas, cor, atributo que recebe o XP, tarefas **extra** (dão recompensa mas não entram na meta) e **dias da semana** de cada linha (ex.: revisão só no domingo).
- **Dia cumprido** = marcar a **meta do dia** (padrão 80%, ajustável) das tarefas obrigatórias.
- Recompensas (só no próprio dia, estornáveis ao desmarcar): **+5 XP e +3 Ouro por tarefa**, **+25 XP e +15 Ouro por seção completa** e **+60 XP e +40 Ouro pelo dia cumprido** (seção e dia também causam dano no chefe).
- Dias passados podem ser corrigidos pelo seletor de dia ou pelo mapa: contam para o desafio, sem XP nem Ouro.
- Indicadores: dia N, fase (Despertar, Forja e Mestria), dias cumpridos, sequência (hoje em andamento não quebra), adesão média e **datas marcantes** com contagem regressiva.
- O quadro é um desafio como os outros (encerrar, reabrir, excluir, Modo Elite, bônus de conclusão), mas a meta do dia dele é por tarefas e não entra na meta de XP da sequência.
- Marcações de dois aparelhos no mesmo dia se juntam célula a célula (vale a mudança mais recente de cada tarefa).
- Regras em `src/core/board.ts` (testes em `src/tests/board.test.ts`).

## 5. Níveis (o rank não vem mais do nível: veja Ranks 2.0)

Curva contínua (custo do nível *n* ≈ 220 × n^0,75). O nível mostra o XP acumulado; perdas de dias não cumpridos podem baixar o nível, mas o rank nunca cai.

Cada novo nível paga **50 + 10 × nível** Ouro. 

## 6. Masmorras (chefes)

- O XP final de cada missão vira dano no **primeiro chefe ainda de pé** (mesmo se você estiver vendo outro).
- Ponto fraco do chefe: +35% de dano. Crítico: 15% de chance, ×1,5. Relíquias e habilidades de dano (Investida, Presença Absoluta) somam.
- Derrotar um chefe dá **50 + 20 × nível do chefe** Ouro e sua relíquia. Se você já tiver a relíquia, o ferreiro paga **100 + 15 × nível** Ouro extra.
- Desmarcar a missão que derrotou um chefe devolve a vida dele, a relíquia e o Ouro da vitória.

## 7. Ferramentas do Arsenal (limites diários de recompensa)

| Ferramenta | Recompensa | Limite |
| :-- | :-- | :-- |
| Refeição | +10 XP Vitalidade, +8 Ouro | 3 por dia |
| Treino | +60 XP Força (+50% = 90), +30 Ouro | 3 por dia |
| Sono | +20 XP Vitalidade, +15 Ouro | 1 por dia |
| Água (8 copos) | +25 XP Vitalidade, +15 Ouro | 1 por dia (estorna se remover copo) |
| Selo de Bloqueio | +30 XP Agilidade, +20 Ouro | 1 por dia |
| Pomodoro | 1,4 XP Percepção por minuto | 6 sessões por dia |
| Meditação | 5 XP Percepção por minuto | 30 min por dia |

Registrar além do limite continua salvando os dados, só não paga XP. O Pomodoro continua contando ao trocar de aba.

## 8. Loja do Sistema (só o que tem uso)

Regras em `src/core/cosmetics.ts` (testes em `src/tests/gamification.test.ts`).

- **Aparência** — o que todo mundo vê no seu avatar:
  - **Aura**: a do rank é automática e cresce a cada promoção (cinza fraca no E → dourada no S → vermelha no Nacional). Auras compradas trocam só a cor: Carmesim e Esmeralda (2.500), Sombria e Glacial (4.000), Solar (8.000).
  - **Moldura**: Bronze, Prata, Ouro e Lendária liberam pela **melhor sequência** (7, 30, 66 e 100 dias). Neon (1.500) e Arcana (3.500) são compradas.
  - Compras ficam no livro-razão (`shop:cosmetic:<id>`): nunca são cobradas duas vezes e valem em todos os aparelhos.
- **Proteção**: **Selo de Proteção** — 900 Ouro — +1 escudo na semana (1 por semana, fora do Modo Elite).
- A Poção de Foco e as relíquias saíram da loja e o Inventário saiu do Status. Relíquias que já estavam equipadas continuam valendo.

## 9. Portão da semana, jornada, títulos, dicas e liga

- **Portão da semana** (tela Hoje, `src/core/weeklyGate.ts`): um chefe do seu rank por semana. A vida dele = **5 dias de meta cumprida** (5 × metade do maior XP previsto da semana); o dano = XP das missões da semana. Limpar paga Ouro pelo rank (E 150 · D 200 · C 300 · B 400 · A 500 · S 700). Desmarcar missões devolve a vida e estorna o Ouro. Só decide depois que os dados da nuvem chegam.
- **Jornada** (aba própria, no lugar de Sabedoria): os portões de rank do E ao Nacional, o que cada um libera (classe, habilidades, missões, Ouro do portão), o seu avatar no rank atual, a trilha de molduras da sequência e a Liga da semana.
- **Títulos**: cada conquista desbloqueada vira um título; escolha no Status (embaixo do nome).
- **Dicas do Sistema**: os antigos ensinamentos agora aparecem dentro da janela de cada missão (combinando com o atributo) e no lembrete da manhã. Continuam liberando pelos Dias Cumpridos.
- **Liga Semanal**: sua divisão depende dos Dias Cumpridos da semana, e o rival é você mesmo na semana anterior.

## 10. Dados e sincronização

- Tudo funciona offline (salvo no aparelho). Com conta, cada sincronização **baixa, mescla e só então envia** — um aparelho nunca sobrescreve o progresso feito em outro:
  - XP e Ouro: soma do que cada aparelho ganhou (e do que foi desfeito);
  - missões marcadas: união, respeitando o que foi desmarcado;
  - dias: um Dia Cumprido em qualquer aparelho vale em todos — nunca vira falta;
  - nome, avatar, preferências e textos: vale a edição mais recente;
  - reset completo: o mais recente zera todos os aparelhos.
- Ao abrir o app (ou na virada do dia), **nenhum dia é fechado antes de os dados da nuvem chegarem**. Sem internet, o app decide com o que tem e se corrige quando a conexão voltar.
- A sincronização acontece ao abrir, ao voltar para o app, ~1 s depois de qualquer alteração e ao sair.
- Dados antigos são migrados automaticamente na primeira abertura, preservando XP, Ouro, nível e histórico. O antigo "desafio principal" vira um desafio comum com as missões dentro dele; se ele tinha sido encerrado pela antiga regra de faltas, volta a ficar em andamento.
  - desafios: por desafio — definição e decisões (encerrar, reabrir) da edição mais recente; nenhum desafio criado em um aparelho some pelo outro.

## 11. Como o sistema é construído (para manutenção)

A regra de ouro: **nada é somado "na mão" nem decidido no momento em que o app abriu.** Tudo é recalculado a partir de fatos, por funções puras e testadas.

| Módulo (`src/core`) | Responsabilidade |
| :-- | :-- |
| `ledger.ts` | Livro-razão: cada ganho ou gasto é um lançamento com chave única. XP, nível, rank e Ouro são **derivados** dele. |
| `dayLog.ts` | Registro diário: um dia é calculado pelas missões marcadas. Dia passado só melhora, nunca piora sozinho. |
| `streak.ts` | Sequência e Escudo de Tenacidade. |
| `challenges.ts` | Desafios: estado (em curso, concluído, encerrado), dia, faltas, adesão e mapa **calculados** das marcações; conversão do formato antigo; mesclagem. |
| `cycle.ts` | Leitura dos ciclos do formato antigo. |
| `progression.ts` | `reconcileProgression`: o **único** lugar que decide dias, escudos e sequência. |
| `syncMerge.ts` | Regras de mesclagem entre aparelhos. |
| `hunter.ts` | Ranks do caçador, acesso às missões, atributos, classes e habilidades. |

- Os stores (`src/state`) só guardam dados e chamam `reconcile()` depois de qualquer mudança. Rodar `reconcile()` várias vezes não altera nada.
- `src/services/syncService.ts` só transporta dados; as regras ficam em `syncMerge.ts`.
- Testes (`npm test`): regras puras (`engines`, `progression`, `challenges`, `board`), stores com viagem no tempo (`stores`) e dois aparelhos sincronizando contra uma nuvem em memória (`sync`).
