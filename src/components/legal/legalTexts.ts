/**
 * TEXTOS LEGAIS (Portão D) — versão preliminar para revisão do dono
 * ─────────────────────────────────────────────────────────────
 * Escritos a partir do que o app realmente coleta (ver syncService.ts,
 * assessment.ts e o Arsenal). Antes do beta aberto: revisar com um
 * advogado, preencher quem é o controlador (nome ou CNPJ), o e-mail do
 * encarregado (DPO) e a região do banco no Supabase.
 * Mudou o texto? Troque LEGAL_VERSION: quem já aceitou vê o pedido de novo.
 */

export const LEGAL_VERSION = '2026-12-05';
export const LEGAL_UPDATED_LABEL = '5 de dezembro de 2026';

export interface LegalSection {
  title: string;
  paragraphs: string[];
}

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    title: 'Quem somos',
    paragraphs: [
      'O Making Legends é um app de hábitos em forma de jogo: missões diárias, desafios e ranks de caçador. Esta política explica quais dados o app usa, para quê e quais são os seus direitos pela Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018).',
      'Esta é uma versão preliminar, publicada durante o teste fechado (beta). O nome do controlador e o canal do encarregado de dados serão informados aqui antes da abertura ao público.',
    ],
  },
  {
    title: 'O que coletamos',
    paragraphs: [
      'Conta: e-mail, senha (guardada só como código pelo provedor de login, nunca em texto), nome de caçador, gênero e, se você informar, WhatsApp.',
      'Progresso no jogo: missões, marcações por dia, XP, Ouro, ranks, desafios, quadros de operação, compras na loja do jogo e configurações de lembrete.',
      'Dados de saúde e bem-estar (dados sensíveis): respostas da Avaliação de Despertar (frequência de exercício, sono, alimentação, água, altura, peso e se há restrição médica para atividade física), registros do Arsenal (nutrição, treino, água e sono), medidas corporais, fotos de antes e depois e o diário, se você usar.',
      'Não coletamos localização, contatos, dados de publicidade nem a lista de apps do seu aparelho.',
    ],
  },
  {
    title: 'Para que usamos',
    paragraphs: [
      'Para fazer o jogo funcionar: calcular XP, ranks, sequência e desafios, sugerir missões do seu nível e mostrar a sua evolução.',
      'Para sincronizar os seus aparelhos quando você cria uma conta.',
      'Para lembretes que você mesmo configura.',
      'Os dados de saúde são usados só para personalizar o jogo (por exemplo, definir o rank inicial de Força e Vitalidade). Eles não são vendidos, não vão para anúncios e não são usados para decisões fora do app.',
    ],
  },
  {
    title: 'Base legal',
    paragraphs: [
      'Dados da conta e do jogo: execução do serviço que você pediu (art. 7º, V).',
      'Dados de saúde: o seu consentimento específico e destacado (art. 11, I), pedido em separado no cadastro. Sem conta, nada sai do seu aparelho.',
    ],
  },
  {
    title: 'Onde ficam e com quem compartilhamos',
    paragraphs: [
      'Sem conta, tudo fica só no seu aparelho. Com conta, os dados também ficam no Supabase (banco de dados e login) e o app é entregue pela Vercel (hospedagem). Eles agem como operadores, seguindo as nossas instruções.',
      'Esses serviços podem guardar dados fora do Brasil. Nesse caso, a transferência internacional segue o art. 33 da LGPD, com cláusulas de proteção dos próprios provedores.',
      'Não vendemos nem alugamos dados a ninguém.',
    ],
  },
  {
    title: 'Por quanto tempo',
    paragraphs: [
      'Enquanto a sua conta existir. Ao excluir a conta, o perfil, as missões e o histórico são apagados da nuvem e do aparelho em que você excluiu. Cópias de segurança dos provedores são sobrescritas no ciclo normal deles.',
    ],
  },
  {
    title: 'Seus direitos',
    paragraphs: [
      'Você pode, a qualquer momento: ver e corrigir os seus dados no próprio app; baixar uma cópia (Ajustes → Seus dados → Baixar cópia de segurança); excluir a conta e os dados (Ajustes → Conta e sincronização → Excluir minha conta); e retirar o consentimento dos dados de saúde, o que hoje é feito excluindo a conta ou deixando de usar os recursos de saúde.',
      'Você também pode pedir informações sobre o uso dos seus dados e reclamar à Autoridade Nacional de Proteção de Dados (ANPD).',
    ],
  },
  {
    title: 'Segurança',
    paragraphs: [
      'Cada conta só enxerga os próprios dados (regras de acesso no banco), a conexão é criptografada e a senha nunca é guardada em texto. Nenhum sistema é 100% seguro: se houver um incidente que traga risco a você, avisaremos e informaremos a ANPD.',
    ],
  },
  {
    title: 'Crianças e adolescentes',
    paragraphs: [
      'O app é para maiores de 18 anos ou para adolescentes com autorização dos responsáveis. Não é destinado a crianças.',
    ],
  },
  {
    title: 'Mudanças',
    paragraphs: [
      'Quando esta política mudar, a data abaixo muda e o app pede o seu aceite de novo antes de continuar sincronizando.',
    ],
  },
];

export const TERMS_SECTIONS: LegalSection[] = [
  {
    title: 'O que é o Making Legends',
    paragraphs: [
      'Um jogo para construir hábitos: você recebe missões, ganha XP e sobe de rank cumprindo o que se propôs. Está em teste fechado (beta): recursos podem mudar, e falhas podem acontecer.',
    ],
  },
  {
    title: 'Não é orientação médica',
    paragraphs: [
      'O app não substitui médico, nutricionista, educador físico ou psicólogo. Missões de exercício, sono e alimentação são sugestões gerais. Antes de começar atividade física, principalmente se você tem alguma condição de saúde, consulte um profissional. Pare qualquer atividade que cause dor ou mal-estar.',
      'Em crise emocional, procure ajuda: CVV, telefone 188 (24 horas, gratuito).',
    ],
  },
  {
    title: 'Sua conta',
    paragraphs: [
      'Você é responsável pela sua senha e pelo que é feito na sua conta. Use dados verdadeiros no cadastro. Uma conta é pessoal.',
      'Você pode excluir a conta quando quiser, pelo próprio app.',
    ],
  },
  {
    title: 'Regras do jogo',
    paragraphs: [
      'XP, Ouro, itens e ranks não têm valor em dinheiro, não podem ser vendidos nem trocados fora do app e podem ser ajustados para manter o jogo justo (por exemplo, para corrigir erros ou trapaças).',
      'É proibido tentar burlar o sistema, acessar dados de outras pessoas ou atrapalhar o funcionamento do serviço. Contas que fizerem isso podem ser suspensas.',
    ],
  },
  {
    title: 'Planos pagos',
    paragraphs: [
      'Durante o beta o app é gratuito. Se houver planos pagos no futuro, preço, teste grátis, renovação e cancelamento serão informados antes de qualquer cobrança, e você poderá desistir em até 7 dias da contratação (Código de Defesa do Consumidor, art. 49).',
    ],
  },
  {
    title: 'Responsabilidade',
    paragraphs: [
      'Fazemos o possível para o app funcionar e para os seus dados não se perderem (há cópia no aparelho e na nuvem), mas não garantimos funcionamento sem interrupções durante o beta. Nada nestes termos limita os seus direitos de consumidor.',
    ],
  },
  {
    title: 'Mudanças e lei aplicável',
    paragraphs: [
      'Podemos atualizar estes termos; mudanças importantes serão avisadas no app. Vale a lei brasileira.',
    ],
  },
];

/** Texto do consentimento de dados de saúde (art. 11, I, LGPD). */
export const HEALTH_CONSENT_TEXT =
  'Autorizo o Making Legends a guardar e usar os meus dados de saúde e bem-estar (respostas da avaliação, altura, peso, sono, alimentação, treinos, medidas, fotos e diário) para personalizar o jogo. Posso retirar esta autorização excluindo a conta.';
