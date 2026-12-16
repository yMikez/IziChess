import type { Motif } from '../tactics/motifs';

export type CoachId = 'pocoto' | 'vovo-torre' | 'mestre-bispo';

type BadClass = 'inaccuracy' | 'mistake' | 'blunder' | 'miss';
type GoodClass = 'best' | 'excellent' | 'good';

/**
 * Um coach: o mesmo conteúdo (táticas, linhas, números do motor) contado com
 * outro jeito e outro nível de detalhe.
 */
export interface Coach {
  id: CoachId;
  name: string;
  /** Uma linha sobre o estilo, para a escolha do coach. */
  tagline: string;
  level: 'Iniciante' | 'Intermediário' | 'Avançado';
  /** Explica o que é cada tática ("Garfo é quando..."). */
  glossary: boolean;
  /** Depois de um erro, sugere um hábito para não repetir. */
  habits: boolean;
  /** Mostra a avaliação do motor antes e depois do lance. */
  numbers: boolean;
  /** Meios-lances nas linhas que o tabuleiro anima. */
  lineLength: number;
  /** Abertura do comentário de um lance ruim. `{loss}` vira "15%". */
  openers: Record<BadClass, string[]>;
  /** Interjeição antes de um mate que o adversário ganhou. */
  alarm: string[];
  praise: Record<GoodClass, string[]>;
  brilliant: string[];
  /** `{move}` e `{gap}`. */
  great: string[];
  checkmate: string[];
}

export const COACHES: Record<CoachId, Coach> = {
  pocoto: {
    id: 'pocoto',
    name: 'Pocotó',
    tagline: 'Brincalhão, explica o porquê de cada lance.',
    level: 'Intermediário',
    glossary: false,
    habits: false,
    numbers: false,
    lineLength: 6,
    openers: {
      inaccuracy: ['Imprecisão.', 'Dava para fazer melhor.'],
      mistake: ['Erro.', 'Esse lance custa caro.'],
      blunder: ['Erro grave!', 'Opa, que deslize!'],
      miss: ['Chance perdida!'],
    },
    alarm: ['Cuidado:', 'Ih!', 'Xi...'],
    praise: {
      best: ['Melhor lance!', 'Na mosca!', 'Isso aí!'],
      excellent: ['Excelente.', 'Muito bom.'],
      good: ['Bom lance.', 'Lance sólido.'],
    },
    brilliant: ['Que lance!'],
    great: ['Lance único! {move} era o caminho, e a segunda melhor opção perdia {gap} de chance de vitória.'],
    checkmate: ['Xeque-mate!', 'É mate!', 'Mate! Fim de jogo.'],
  },
  'vovo-torre': {
    id: 'vovo-torre',
    name: 'Vovó Torre',
    tagline: 'Paciente: explica cada tática e ensina um hábito para não repetir o erro.',
    level: 'Iniciante',
    glossary: true,
    habits: true,
    numbers: false,
    lineLength: 4,
    openers: {
      inaccuracy: ['Hmm, aqui dava para melhorar um pouquinho.', 'Quase! Tinha um lance melhor.'],
      mistake: ['Ah, esse lance tem um problema.', 'Esse aqui merece atenção.'],
      blunder: ['Ai, ai, ai... esse custou caro.', 'Opa! Esse lance deixa uma brecha grande.'],
      miss: ['Ah, você tinha uma chance de ouro aqui!'],
    },
    alarm: ['Olha só:', 'Presta atenção:'],
    praise: {
      best: ['Muito bem! É o melhor lance.', 'Isso mesmo! Lance perfeito.', 'Bonito! Era esse.'],
      excellent: ['Muito bom! Quase perfeito.', 'Ótima escolha.'],
      good: ['Bom lance, pode seguir assim.', 'Lance tranquilo, sem problema.'],
    },
    brilliant: ['Que maravilha!'],
    great: ['Muito bem! {move} era o único lance bom aqui: os outros perdiam {gap} de chance de vitória.'],
    checkmate: ['Xeque-mate! Parabéns!', 'É mate! Que orgulho!'],
  },
  'mestre-bispo': {
    id: 'mestre-bispo',
    name: 'Mestre Bispo',
    tagline: 'Direto e técnico: números do motor e linhas mais longas.',
    level: 'Avançado',
    glossary: false,
    habits: false,
    numbers: true,
    lineLength: 10,
    openers: {
      inaccuracy: ['Imprecisão (−{loss}).'],
      mistake: ['Erro (−{loss}).'],
      blunder: ['Erro grave (−{loss}).'],
      miss: ['Chance perdida (−{loss}).'],
    },
    alarm: ['Atenção:'],
    praise: {
      best: ['Correto: lance do motor.', 'Preciso.'],
      excellent: ['Preciso o bastante.', 'Correto.'],
      good: ['Aceitável.', 'Jogável.'],
    },
    brilliant: ['Sacrifício correto.'],
    great: ['Único lance: {move}. A segunda opção perdia {gap}.'],
    checkmate: ['Mate.'],
  },
};

export const COACH_ORDER: CoachId[] = ['vovo-torre', 'pocoto', 'mestre-bispo'];
export const DEFAULT_COACH: CoachId = 'pocoto';

/** O que é cada tática, em uma frase, para quem está começando. */
export const GLOSSARY: Partial<Record<Motif['type'], string>> = {
  fork: 'Garfo é quando uma peça ataca duas ao mesmo tempo: só dá para salvar uma.',
  pin: 'Cravada: a peça da frente não pode sair, senão a peça mais valiosa que está atrás fica exposta.',
  skewer: 'Espeto é o contrário da cravada: a peça valiosa está na frente, sai do caminho, e a de trás cai.',
  'discovered-attack': 'No ataque descoberto, uma peça sai da frente e revela o ataque de outra que estava escondida atrás.',
  'double-check': 'No xeque duplo, duas peças dão xeque juntas: a única saída é mexer o rei.',
  'hanging-piece': 'Peça solta é peça sem defesa suficiente: o adversário toma e ganha material.',
  'trapped-piece': 'Peça presa é a que está atacada e não tem nenhuma casa segura para fugir.',
  'mate-threat': 'Ameaça de mate: se ninguém reagir, o próximo lance é xeque-mate.',
  'double-attack': 'Ataque duplo: um lance que cria duas ameaças de uma vez. Defender as duas é difícil.',
  promotion: 'Promoção: o peão que chega à última fileira vira outra peça, quase sempre uma dama.',
};

/** Tipo de erro, para hábitos e para o perfil: um motivo tático ou um caso especial. */
export type MistakeKind = Motif['type'] | 'mate' | 'back-rank' | 'miss' | 'positional';

/** Hábito que evita cada tipo de erro. `mate` e `miss` não são motivos, mas têm hábito. */
export const HABITS: Partial<Record<MistakeKind, string>> = {
  fork: 'Hábito: antes de jogar, veja de que casas uma peça adversária atacaria duas peças suas de uma vez.',
  'double-attack': 'Hábito: antes de jogar, veja de que casas uma peça adversária atacaria duas coisas suas de uma vez.',
  'hanging-piece': 'Hábito: antes de soltar a peça, pergunte "ela fica defendida na casa nova?" e "o que eu deixei sem defesa?".',
  pin: 'Hábito: cuidado com peças valiosas na mesma linha, coluna ou diagonal: bispo, torre e dama adoram isso.',
  skewer: 'Hábito: cuidado com peças valiosas na mesma linha, coluna ou diagonal: bispo, torre e dama adoram isso.',
  'discovered-attack': 'Hábito: quando uma peça adversária está na frente de um bispo, torre ou dama, imagine ela saindo dali.',
  'double-check': 'Hábito: a cada lance, procure os xeques que o adversário pode dar.',
  'trapped-piece': 'Hábito: antes de avançar uma peça, veja se ela tem por onde voltar.',
  'mate-threat': 'Hábito: a cada lance, pergunte "qual é a ameaça do adversário?" antes de pensar no seu plano.',
  mate: 'Hábito: a cada lance, procure os xeques que o adversário pode dar. Rei desprotegido é o primeiro alvo.',
  'back-rank': 'Hábito: com torres e damas no tabuleiro, abra uma "janela" para o rei, empurrando um peão da frente do roque.',
  miss: 'Hábito: depois de cada lance do adversário, pergunte "o que ele deixou sem defesa? tem xeque, captura ou ameaça?".',
  positional: 'Hábito: antes de jogar, compare pelo menos dois lances candidatos.',
};

export function coachById(id: string | null | undefined): Coach {
  return COACHES[(id ?? '') as CoachId] ?? COACHES[DEFAULT_COACH];
}

/** Troca `{nome}` pelos valores. */
export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}
