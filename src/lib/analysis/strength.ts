import { DEFAULT_ANALYSIS_SETTINGS, type AnalysisSettings } from './analyzer';

/** Quanto o motor pensa em cada partida. */
export type AnalysisStrength = 'fast' | 'standard' | 'deep';

export interface StrengthOption {
  id: AnalysisStrength;
  label: string;
  description: string;
  settings: AnalysisSettings;
}

/**
 * Os três orçamentos. A padrão é a medida no benchmark da fase 1; as outras
 * dividem ou dobram os nós das duas passadas, então o tempo cai à metade ou
 * dobra (o motor leva ~2 s para subir, isso não muda).
 */
export const STRENGTHS: Record<AnalysisStrength, StrengthOption> = {
  fast: {
    id: 'fast',
    label: 'Rápida',
    description: 'Cerca de metade do tempo. Boa para lotes grandes; pode errar a nota de um lance ou outro.',
    settings: { ...DEFAULT_ANALYSIS_SETTINGS, quickNodes: 250_000, deepNodes: 2_000_000 },
  },
  standard: {
    id: 'standard',
    label: 'Padrão',
    description: 'O equilíbrio entre tempo e precisão medido no seu PC.',
    settings: DEFAULT_ANALYSIS_SETTINGS,
  },
  deep: {
    id: 'deep',
    label: 'Profunda',
    description: 'Cerca do dobro do tempo, com o motor olhando mais longe. Para as partidas que você quer estudar a fundo.',
    settings: { ...DEFAULT_ANALYSIS_SETTINGS, quickNodes: 1_000_000, deepNodes: 8_000_000 },
  },
};

export const STRENGTH_ORDER: AnalysisStrength[] = ['fast', 'standard', 'deep'];

const STRENGTH_KEY = 'izichess:analysis-strength';

const isStrength = (value: unknown): value is AnalysisStrength => typeof value === 'string' && value in STRENGTHS;

export function savedStrength(storage: Pick<Storage, 'getItem'> = localStorage): AnalysisStrength {
  try {
    const value = storage.getItem(STRENGTH_KEY);
    return isStrength(value) ? value : 'standard';
  } catch {
    return 'standard';
  }
}

export function saveStrength(strength: AnalysisStrength, storage: Pick<Storage, 'setItem'> = localStorage): void {
  storage.setItem(STRENGTH_KEY, strength);
}

/** O orçamento escolhido nas configurações. */
export function analysisSettings(): AnalysisSettings {
  return STRENGTHS[savedStrength()].settings;
}

/** De qual força veio uma análise salva (undefined: orçamento antigo ou feito à mão). */
export function strengthOf(settings: AnalysisSettings | undefined): AnalysisStrength | undefined {
  if (!settings) return undefined;
  return STRENGTH_ORDER.find((id) => {
    const option = STRENGTHS[id].settings;
    return option.quickNodes === settings.quickNodes && option.deepNodes === settings.deepNodes;
  });
}
