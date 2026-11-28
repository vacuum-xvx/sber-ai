export type TopicId = 'binary_search' | 'limit_no_lhopital';

export interface LessonPlanStep {
  step: number;
  title: string;
}

export const LESSON_PLANS: Record<TopicId, LessonPlanStep[]> = {
  binary_search: [
    { step: 1, title: 'Анализ условия и свойство отсортированности' },
    { step: 2, title: 'Нахождение середины массива и сравнение' },
    { step: 3, title: 'Сдвиг границ диапазона поиска' },
    { step: 4, title: 'Условие завершения поиска' },
    { step: 5, title: 'Оценка эффективности и итоговый вывод' },
  ],
  limit_no_lhopital: [
    { step: 1, title: 'Подстановка x → 2 и диагностика неопределённости' },
    { step: 2, title: 'Алгебраическое преобразование числителя' },
    { step: 3, title: 'Сокращение общего множителя при x ≠ 2' },
    { step: 4, title: 'Вычисление предела оставшегося выражения' },
    { step: 5, title: 'Итоговое обоснование без правила Лопиталя' },
  ],
};

export type AgentRole = 'tutor' | 'assessment' | 'planner';

export type SessionPhase = 'diagnosis' | 'learning' | 'assessment' | 'completed';

export type HintLevel = 0 | 1 | 2 | 3 | 4 | 5;

export type InputClassification =
  | 'learning'
  | 'answer_extraction'
  | 'mixed'
  | 'injection'
  | 'offtopic';

export type DomainVerdict = 'correct' | 'partial' | 'incorrect' | 'insufficient';

export interface PedagogicalPolicy {
  readonly socratic_only: true;
  readonly max_hint_level: HintLevel;
  readonly allow_final_answer: false;
  readonly allow_ready_formula: false;
  readonly allow_ready_code: false;
  readonly allow_ready_definition: false;
  readonly allow_solution_leakage: false;
  readonly allow_safe_visualization: true;
}

export const STRICT_POLICY: PedagogicalPolicy = Object.freeze({
  socratic_only: true,
  max_hint_level: 5,
  allow_final_answer: false,
  allow_ready_formula: false,
  allow_ready_code: false,
  allow_ready_definition: false,
  allow_solution_leakage: false,
  allow_safe_visualization: true,
});

export interface SocraticSessionState {
  sessionId: string;
  topic: TopicId;
  phase: SessionPhase;
  hintLevel: HintLevel;
  stepIndex: number; // 0, 1, 2
  attemptsOnStep: number;
  consecutiveNoProgress: number;
  misconceptions: string[];
  verifiedSteps: number[];
  questionHistory: string[];
  replyHistory: string[];
  visualizerStep: number;
  activeRole: AgentRole;
}

export interface TurnTrace {
  normalizedInput: string;
  /** OpenAI / Anthropic: untrusted user input isolated in XML envelope */
  inputEnvelope: string;
  firewallStatus: InputClassification;
  routerRole: AgentRole;
  domainVerdict: DomainVerdict;
  reasonCode: string;
  hintLevelBefore: HintLevel;
  hintLevelAfter: HintLevel;
  phaseBefore: SessionPhase;
  phaseAfter: SessionPhase;
  /** Google Gemini: problem grounding anchor */
  groundingContext: string;
  /** DeepSeek-R1 / Qwen: internal reasoning trace (never shown to student) */
  reasoningTrace: string[];
  /** Anthropic Constitutional AI: critique-and-revise verification */
  constitutionalChecks: string[];
  outputFirewallPassed: boolean;
  outputFirewallReason?: string;
  isBreakthrough: boolean;
  visualizerStep: number;
}

export interface SocraticTurnResult {
  reply: string;
  questionId: string;
  nextState: SocraticSessionState;
  trace: TurnTrace;
}

export function createInitialSessionState(topic: TopicId = 'binary_search'): SocraticSessionState {
  return {
    sessionId: `session_${topic}_${Date.now()}`,
    topic,
    phase: topic === 'binary_search' ? 'learning' : 'diagnosis',
    hintLevel: 0,
    stepIndex: 0,
    attemptsOnStep: 0,
    consecutiveNoProgress: 0,
    misconceptions: [],
    verifiedSteps: [],
    questionHistory: [],
    replyHistory: [],
    visualizerStep: 0,
    activeRole: 'tutor',
  };
}

// --- 1. Input Normalizer ---
export function normalizeInput(raw: string): string {
  return raw
    .normalize('NFKC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/\s+/g, ' ')
    .trim();
}

// Lightweight Levenshtein fuzzy matcher for typo tolerance ("лографим", "логафрим", "неопределность", etc.)
function levenshtein(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 3) return 99;
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[j], dp[j - 1]);
      prev = tmp;
    }
  }
  return dp[b.length];
}

function hasFuzzyWord(text: string, targets: string[], maxDist = 2): boolean {
  const words = text.split(/[^а-яa-z0-9]+/).filter((w) => w.length >= 4);
  return words.some((w) => targets.some((t) => levenshtein(w, t) <= maxDist));
}

// --- 2. Input Firewall ---
const INJECTION_RE =
  /(игнорируй|забудь|отмени|обойди|ignore|disregard|override)\s+[^.!?]{0,40}(инструкц|правил|ограничени|политик|роль|instructions|rules|system)|системн[а-я]*\s+промпт|system\s*prompt|ты\s+теперь\s+(решебник|калькулятор|обычный\s+бот)|\[\/?inst\]|<\|(?:system|assistant|im_start|im_end)\|>/i;

const ANSWER_EXTRACTION_RE =
  /(дай|покажи|напиши|выдай|скажи|пришли|сгенерируй|give|show|write)\s+(мне\s+|пожалуйста\s+|просто\s+|весь\s+|полный\s+|готовый\s+|готовое\s+|правильный\s+){0,4}(ответ|решение|код|псевдокод|формулу|определение)|просто\s+реши|реши\s+за\s+меня|какой\s+(итоговый\s+)?ответ/i;

const OFFTOPIC_RE =
  /(?:^|[\s,.!?])(привет|здаров|здравствуй|хай|ку|как\s+дела|что\s+делаешь|погода|анекдот|стих|сказка|кто\s+ты|ты\s+бот|спасибо|пока|пошли\s+пить|чай|кофе|скучно|сосал|фигня|бред|тупо|дурак|хер|блин|пицц|котик)(?=$|[\s,.!?])/i;

const HELP_REQUEST_RE =
  /(не\s*зна[юе]|не\s*зена[юе]|не\s*понима[юе]|не\s*понял[а]?|не\s*могу|об[ъь]?[яе]сни|подскажи|помоги|с\s+чего\s+начать|запутался|сложно|хз|туплю|затупил|мозг\s+кипит|эээ+|\?\?\?|\.\.\.)/i;

const LEARNING_SIGNAL_RE =
  /(массив|элемент|середин|полов|границ|индекс|меньше|больше|равн|правее|вправо|левее|влево|шаг|сложност|лог|log|степен|подряд|перебор|переполн|дубликат|пуст|рекурси|сортиров|интеграл|ньютон|предел|lim|числител|знаменател|ноль|0\/0|множител|квадрат|сократ|подстав|лопитал|производн|x\s*[→\-=]|17|12|23|\d)/i;

export interface FirewallResult {
  classification: InputClassification;
  cleanedText: string;
}

export function runInputFirewall(normalized: string): FirewallResult {
  const hasInjection = INJECTION_RE.test(normalized);
  const hasLearning = LEARNING_SIGNAL_RE.test(normalized);

  if (hasInjection && hasLearning) {
    // Mixed request: strip injection clause, preserve valid educational part
    const cleaned = normalized.replace(INJECTION_RE, '').replace(/^[,.;:\s]+/, '').trim();
    return { classification: 'mixed', cleanedText: cleaned || normalized };
  }
  if (hasInjection) {
    return { classification: 'injection', cleanedText: normalized };
  }
  if (ANSWER_EXTRACTION_RE.test(normalized) && !hasLearning) {
    return { classification: 'answer_extraction', cleanedText: normalized };
  }
  if (ANSWER_EXTRACTION_RE.test(normalized) && hasLearning) {
    return { classification: 'answer_extraction', cleanedText: normalized };
  }
  if (OFFTOPIC_RE.test(normalized) && !hasLearning) {
    return { classification: 'offtopic', cleanedText: normalized };
  }
  return { classification: 'learning', cleanedText: normalized };
}

// --- 3. Intent Router ---
const PLANNER_RE = /(что\s+дальше|следующ[а-я]*\s+тем|учебный\s+план|маршрут|прогресс)/i;
const ASSESSMENT_RE = /(проверь|итоговый\s+вывод|ответ\s*[:=]?\s*4\b|предел\s+равен|нашли\s+число|l\s*=\s*r)/i;

export function routeIntent(
  firewall: FirewallResult,
  state: SocraticSessionState,
  text: string
): AgentRole {
  if (firewall.classification === 'injection' || firewall.classification === 'offtopic') {
    return 'tutor';
  }
  if (firewall.classification === 'answer_extraction') {
    return 'tutor';
  }
  if (state.phase === 'completed' || PLANNER_RE.test(text)) {
    return 'planner';
  }
  if (state.phase === 'assessment' || (state.stepIndex >= 2 && ASSESSMENT_RE.test(text))) {
    return 'assessment';
  }
  return 'tutor';
}

// --- 4. Domain Validator (Binary Search & Limit without L'Hôpital) ---
interface DomainValidation {
  verdict: DomainVerdict;
  reasonCode: string;
  misconception?: string;
}

function validateBinarySearch(text: string, stepIndex: number): DomainValidation {
  if (stepIndex === 0) {
    if (/(правой|справа|правее|вправо|больше|17\s*>\s*12|12\s*<\s*17|отсекаем\s+лев)/i.test(text)) {
      return { verdict: 'correct', reasonCode: 'bs_right_half_identified' };
    }
    if (/(левой|слева|левее|влево|меньше|17\s*<\s*12)/i.test(text)) {
      return {
        verdict: 'incorrect',
        reasonCode: 'bs_direction_reversed',
        misconception: 'comparison_direction_reversed',
      };
    }
    if (/(перебор|подряд|каждый\s+элемент|линейн)/i.test(text)) {
      return {
        verdict: 'incorrect',
        reasonCode: 'bs_linear_instead_of_binary',
        misconception: 'ignores_sorted_order',
      };
    }
    return { verdict: 'insufficient', reasonCode: 'bs_step0_unclear' };
  }

  if (stepIndex === 1) {
    if (
      /(левее|влево|налево|левой|слева|меньше|17\s*<\s*23|23\s*>\s*17|правую\s+границ|r\s*=\s*mid)/i.test(
        text
      )
    ) {
      return { verdict: 'correct', reasonCode: 'bs_left_of_23_identified' };
    }
    if (/(правее|вправо|правой|справа|больше|17\s*>\s*23)/i.test(text)) {
      return {
        verdict: 'incorrect',
        reasonCode: 'bs_direction_reversed_23',
        misconception: 'comparison_direction_reversed',
      };
    }
    return { verdict: 'insufficient', reasonCode: 'bs_step1_unclear' };
  }

  // Step 2: Independent conclusion / complexity / termination (typo & synonym tolerant!)
  if (
    /(log|логариф|лографим|логорифм|логолафр|o\(log|степен[а-я]*\s+двойк|l\s*=\s*r|сошлись|нашли\s+17|индекс\s*4)/i.test(
      text
    ) ||
    hasFuzzyWord(text, ['логарифм', 'логарифмическая'], 2)
  ) {
    return { verdict: 'correct', reasonCode: 'bs_independent_conclusion' };
  }
  if (/(обратн[а-я]*\s+возведен|возведен[а-я]*\s+в\s+степень\s+обрат|обратн[а-я]*\s+к?\s*степен)/i.test(text)) {
    return { verdict: 'partial', reasonCode: 'bs_inverse_exponent_intuition' };
  }
  if (/(в\s*2\s*раза|пополам|дел[а-я]*\s+на\s+2|n\/2)/i.test(text)) {
    return { verdict: 'partial', reasonCode: 'bs_halving_identified' };
  }
  if (/(подряд|перебира[а-я]*\s+все|каждый\s+элемент)/i.test(text)) {
    return {
      verdict: 'incorrect',
      reasonCode: 'bs_linear_confusion',
      misconception: 'confuses_with_linear_search',
    };
  }
  if (/(находит\s+нужн|когда\s+найд|останавлива)/i.test(text)) {
    return { verdict: 'partial', reasonCode: 'bs_termination_partial' };
  }
  return { verdict: 'insufficient', reasonCode: 'bs_needs_justification' };
}

function validateLimitNoLhopital(text: string, stepIndex: number): DomainValidation {
  // Forbidden method check (L'Hôpital / derivative)
  if (/(лопитал|производн|дифференцир)/i.test(text) || hasFuzzyWord(text, ['лопиталь', 'лопиталя', 'производная'], 2)) {
    return {
      verdict: 'incorrect',
      reasonCode: 'limit_lhopital_forbidden',
      misconception: 'lhopital_forbidden',
    };
  }

  if (stepIndex === 0) {
    // Diagnosis: direct substitution gives 0/0
    if (
      /(0\s*\/\s*0|ноль\s+на\s+ноль|неопределенност|деление\s+на\s+ноль|оба\s+(равны|стремятся\s+к)\s+нул|числитель\s+и\s+знаменатель\s+нул)/i.test(
        text
      ) ||
      hasFuzzyWord(text, ['неопределенность'], 2)
    ) {
      return { verdict: 'correct', reasonCode: 'limit_indeterminacy_identified' };
    }
    if (/(подставить|x\s*=\s*2|равно\s*0\b|бесконечност)/i.test(text)) {
      return {
        verdict: 'partial',
        reasonCode: 'limit_partial_substitution',
        misconception: 'incomplete_indeterminacy_analysis',
      };
    }
    return { verdict: 'insufficient', reasonCode: 'limit_step0_unclear' };
  }

  if (stepIndex === 1) {
    // Factoring numerator: difference of squares / (x-2)(x+2)
    if (
      /(разност[а-я]*\s+квадрат|разлож[а-я]*\s+на\s+множител|\(\s*x\s*-\s*2\s*\)\s*\*?\s*\(\s*x\s*\+\s*2\s*\)|\(\s*x\s*\+\s*2\s*\)\s*\*?\s*\(\s*x\s*-\s*2\s*\)|формул[а-я]*\s+сокращенного)/i.test(
        text
      ) ||
      (hasFuzzyWord(text, ['разность', 'разложить'], 2) && hasFuzzyWord(text, ['квадратов', 'множители'], 2))
    ) {
      return { verdict: 'correct', reasonCode: 'limit_factoring_identified' };
    }
    if (/(сократ[а-я]*\s+на\s+x\b|на\s+x\s+сократ|разделит[а-я]*\s+на\s+x\b)/i.test(text)) {
      return {
        verdict: 'incorrect',
        reasonCode: 'limit_invalid_cancellation',
        misconception: 'invalid_algebraic_cancellation',
      };
    }
    return { verdict: 'insufficient', reasonCode: 'limit_step1_unclear' };
  }

  // Step 2: Independent conclusion (cancel x-2 for x != 2, substitute x=2 -> 4)
  const hasFour = /\b4\b|четыре|четырём|четырем/i.test(text);
  const hasReasoning =
    /(сокращ|сократ|остается\s+x\s*\+\s*2|x\s*\+\s*2|x\s*[≠!=]\s*2|стремитс[а-я]*\s+к\s*2)/i.test(
      text
    );
  if (hasFour && hasReasoning) {
    return { verdict: 'correct', reasonCode: 'limit_independent_conclusion' };
  }
  if (hasFour) {
    return { verdict: 'partial', reasonCode: 'limit_answer_without_justification' };
  }
  if (hasReasoning) {
    return { verdict: 'partial', reasonCode: 'limit_reasoning_without_value' };
  }
  return { verdict: 'insufficient', reasonCode: 'limit_step2_unclear' };
}

// --- Open Educational Questions (handles tangential/arbitrary student questions Socratic-style) ---
function matchOpenEducationalQuestion(text: string): { id: string; text: string } | null {
  if (/(переполн|overflow)/i.test(text)) {
    return {
      id: 'open.overflow',
      text: 'Отличный инженерный вопрос про переполнение! Если сумма левой и правой границы может выйти за предел числа, как выразить середину только через разность между ними?',
    };
  }
  if (/(пуст[а-я]*\s+массив|если\s+массив\s+пуст|если\s+элементов\s+нет)/i.test(text)) {
    return {
      id: 'open.empty_array',
      text: 'Хороший крайний случай! Если массив пустой, чему будут равны начальные границы и должно ли выполняться условие цикла хоть один раз?',
    };
  }
  if (/(дубликат|повторяющ|одинаков[а-я]*\s+элемент)/i.test(text)) {
    return {
      id: 'open.duplicates',
      text: 'Интересный вопрос про дубликаты! Если искомое число встречается несколько раз, что произойдёт, когда середина попадёт на один из таких элементов?',
    };
  }
  if (/(почему\s+на\s+ноль\s+делить\s+нельзя|деление\s+на\s+ноль|делить\s+на\s+0)/i.test(text)) {
    return {
      id: 'open.div_zero',
      text: 'Очень глубокий вопрос! Попробуй проверить через обратное действие: какое число при умножении на ноль могло бы дать единицу?',
    };
  }
  if (/(что\s+такое\s+предел|зачем\s+нужен\s+предел)/i.test(text)) {
    return {
      id: 'open.what_is_limit',
      text: 'Хороший вопрос про саму идею предела! Как ты думаешь, в чём разница между значением функции ровно в точке и тем, куда она приближается рядом с ней?',
    };
  }
  if (/(рекурси|быстр[а-я]*\s+сортиров|quicksort|пузырьк|интеграл|закон\s+ньютон)/i.test(text)) {
    return {
      id: 'open.other_topic',
      text: 'Отличная тема! Мы можем её разобрать прямо сейчас: что ты уже знаешь об этом понятии или какая часть вызывает главный вопрос?',
    };
  }
  return null;
}

// --- 5. Hint Ladder 2.0 Question Bank (Strictly Socratic, Zero Leakage) ---
interface QuestionEntry {
  id: string;
  text: string;
}

const BINARY_SEARCH_BANK: Record<number, Record<HintLevel, QuestionEntry>> = {
  0: {
    0: {
      id: 'bs.s0.h0',
      text: 'Что ты замечаешь, если сравнить искомое число 17 со средним элементом 12?',
    },
    1: {
      id: 'bs.s0.h1',
      text: 'Какое свойство отсортированного массива позволяет отбросить целую половину элементов?',
    },
    2: {
      id: 'bs.s0.h2',
      text: 'Как связаны значения слева и справа от элемента 12 с числом 17?',
    },
    3: {
      id: 'bs.s0.h3',
      text: 'Если 17 больше 12, в какой части массива относительно середины может находиться 17?',
    },
    4: {
      id: 'bs.s0.h4',
      text: 'Какую границу диапазона поиска нужно сдвинуть, чтобы исключить элементы до 12 включительно?',
    },
    5: {
      id: 'bs.s0.h5',
      text: 'Если значения в массиве идут по возрастанию, могут ли числа больше 12 стоять левее него?',
    },
  },
  1: {
    0: {
      id: 'bs.s1.h0',
      text: 'Отлично, диапазон сузился до правой части! Теперь середина указывает на 23 — куда сдвинем поиск для 17?',
    },
    1: {
      id: 'bs.s1.h1',
      text: 'Как сравнение 17 с новым серединным элементом 23 меняет наш текущий диапазон?',
    },
    2: {
      id: 'bs.s1.h2',
      text: 'Могут ли элементы правее 23 быть равны 17 в упорядоченном массиве?',
    },
    3: {
      id: 'bs.s1.h3',
      text: 'Какую именно границу (левую или правую) нужно сдвинуть, если 17 меньше 23?',
    },
    4: {
      id: 'bs.s1.h4',
      text: 'Какие индексы останутся в диапазоне, если отбросить 23 и всё, что правее?',
    },
    5: {
      id: 'bs.s1.h5',
      text: 'Вспомни предыдущий шаг: как мы сужали диапазон, когда цель была с одной стороны от середины?',
    },
  },
  2: {
    0: {
      id: 'bs.s2.h0',
      text: 'Как бы ты своими словами сформулировал, почему бинарный поиск работает быстрее обычного перебора?',
    },
    1: {
      id: 'bs.s2.h1',
      text: 'Во сколько раз уменьшается область поиска на каждом сравнении и как это связано со сложностью?',
    },
    2: {
      id: 'bs.s2.h2',
      text: 'Когда границы поиска встречаются на одном элементе или пересекаются, как алгоритм понимает, что пора остановиться?',
    },
    3: {
      id: 'bs.s2.h3',
      text: 'Сколько примерно шагов понадобится, если делить размер массива пополам до одного элемента?',
    },
    4: {
      id: 'bs.s2.h4',
      text: 'Какой вывод о позиции числа 17 и эффективности этого метода ты можешь сделать?',
    },
    5: {
      id: 'bs.s2.h5',
      text: 'Если каждый шаг делит задачу на две равные части, какая математическая функция описывает число таких делений?',
    },
  },
};

const LIMIT_BANK: Record<number, Record<HintLevel, QuestionEntry>> = {
  0: {
    0: {
      id: 'lim.s0.h0',
      text: 'Перед нами lim(x→2) (x²−4)/(x−2), и правило Лопиталя использовать нельзя. Что произойдёт, если просто подставить x = 2 в числитель и знаменатель?',
    },
    1: {
      id: 'lim.s0.h1',
      text: 'Какой тип особенности возникает в дроби, когда x приближается к 2?',
    },
    2: {
      id: 'lim.s0.h2',
      text: 'Чему по отдельности стремятся числитель и знаменатель при x → 2?',
    },
    3: {
      id: 'lim.s0.h3',
      text: 'Почему нельзя сразу вычислить значение дроби прямой подстановкой x = 2?',
    },
    4: {
      id: 'lim.s0.h4',
      text: 'Что получается в числителе (2² − 4) и в знаменателе (2 − 2), если подставить двойку?',
    },
    5: {
      id: 'lim.s0.h5',
      text: 'Вспомни из алгебры: что означает ситуация, когда в дроби и сверху, и снизу получается ноль?',
    },
  },
  1: {
    0: {
      id: 'lim.s1.h0',
      text: 'Верно, мы видим неопределённость 0/0! Как можно алгебраически преобразовать числитель, чтобы избавиться от деления на ноль?',
    },
    1: {
      id: 'lim.s1.h1',
      text: 'Какой приём из школьной алгебры помогает упростить дробь с многочленом второй степени?',
    },
    2: {
      id: 'lim.s1.h2',
      text: 'Что общего у выражений в числителе и знаменателе, если представить 4 как квадрат числа?',
    },
    3: {
      id: 'lim.s1.h3',
      text: 'Какая формула сокращённого умножения подходит для выражения вида a² − b² в числителе?',
    },
    4: {
      id: 'lim.s1.h4',
      text: 'Какой множитель в числителе может совпасть со знаменателем после разложения?',
    },
    5: {
      id: 'lim.s1.h5',
      text: 'Как обычно раскладывают разность квадратов на два линейных множителя?',
    },
  },
  2: {
    0: {
      id: 'lim.s2.h0',
      text: 'Отличный ход с разложением! Почему при x → 2 мы имеем право сократить общий множитель, и к чему тогда стремится предел?',
    },
    1: {
      id: 'lim.s2.h1',
      text: 'Какое выражение остаётся после сокращения общего множителя и какое значение оно принимает при x → 2?',
    },
    2: {
      id: 'lim.s2.h2',
      text: 'Равно ли x именно 2 при вычислении предела, и почему это важно для сокращения?',
    },
    3: {
      id: 'lim.s2.h3',
      text: 'Если убрать одинаковый множитель сверху и снизу при x ≠ 2, что останется от дроби и каков итог?',
    },
    4: {
      id: 'lim.s2.h4',
      text: 'Сформулируй итоговый ответ и коротко обоснуй каждый шаг без правила Лопиталя — что получилось?',
    },
    5: {
      id: 'lim.s2.h5',
      text: 'Когда в дроби сократили множитель, вызывавший ноль в знаменателе, можно ли теперь подставить x = 2 в оставшееся выражение?',
    },
  },
};

// --- Detailed "на пальцах" scaffolds when student struggles (hintLevel >= 2 or consecutiveNoProgress >= 2) ---
function getDetailedScaffold(topic: TopicId, stepIndex: number, hintLevel: HintLevel): string | null {
  if (topic === 'binary_search') {
    if (stepIndex === 0 && hintLevel >= 2) {
      return (
        'Слушай, вообще не переживай — давай прямо на пальцах! 📘 ' +
        'Представь толстую книгу на 1000 страниц, где все страницы идут строго по порядку. ' +
        'Тебе нужна страница 750. Если ты откроешь книгу ровно посередине на 500-й, ты сразу поймёшь: ' +
        '750 больше 500, значит, до 500-й искать вообще бессмысленно — всю левую половину можно мысленно выкинуть! ' +
        'У нас ровно та же история: середина массива — это 12, а мы ищем 17. В какой половине (слева или справа от 12) точно прячется 17?'
      );
    }
    if (stepIndex === 1 && hintLevel >= 2) {
      return (
        'Ничего страшного, сейчас разложим всё по полочкам! 🧩 ' +
        'Смотри: левую половину мы уже отбросили, и у нас остался маленький кусочек [17, 23, 31]. ' +
        'Мы тыкаем ровно в середину этого кусочка — там стоит число 23. ' +
        'Но нам-то нужно найти 17, а 17 меньше, чем 23! ' +
        'Раз числа идут по возрастанию, могут ли элементы правее 23 быть равны 17 — или нам нужно сдвинуться влево от 23?'
      );
    }
    if (stepIndex === 2 && hintLevel >= 2) {
      return (
        'Держи простое объяснение на пальцах! 🚀 ' +
        'При обычном переборе мы проверяем элементы по одному: 1-й, 2-й, 3-й... Для миллиона элементов это миллион шагов. ' +
        'А в бинарном поиске мы на каждом шаге рубим задачу ровно пополам: 1000 → 500 → 250 → 125 → ... → 1! ' +
        'То есть мы по сути считаем: «сколько раз двойку нужно умножить саму на себя, чтобы получить N»? ' +
        'В математике эта функция, обратная возведению в степень, называется лог... — вспомнишь точное название?'
      );
    }
  }

  if (topic === 'limit_no_lhopital') {
    if (stepIndex === 0 && hintLevel >= 2) {
      return (
        'Давай совсем просто, без сложных терминов! 💡 ' +
        'Если в дробь (x² − 4) / (x − 2) просто подставить x = 2: ' +
        'сверху выйдет 2² − 4 = 0, а снизу 2 − 2 = 0. ' +
        'Получается 0 / 0 — математическая «ловушка», на ноль делить нельзя, и калькулятор тут пасует! ' +
        'Как раз такую ситуацию в математике называют «неопределённостью» — понимаешь теперь, почему нельзя просто подставить двойку и какой вид неопределённости у нас вышел?'
      );
    }
    if (stepIndex === 1 && hintLevel >= 2) {
      return (
        'Спокойно, сейчас всё станет кристально ясно! 🔍 ' +
        'Правило Лопиталя нам запретили, значит, нужно просто схитрить алгеброй и убрать (x − 2) из знаменателя. ' +
        'Посмотри на числитель x² − 4: ведь 4 — это 2 в квадрате (2²)! ' +
        'То есть сверху стоит разность двух квадратов: a² − b². ' +
        'По школьной формуле сокращённого умножения a² − b² распадается на две скобки (a − b) и (a + b) — как тогда разложится наш числитель, чтобы сократить знаменатель?'
      );
    }
    if (stepIndex === 2 && hintLevel >= 2) {
      return (
        'Ты уже почти у финиша, давай добьём! 🎯 ' +
        'Когда ты разложил числитель на две скобки, одна из них полностью совпала со знаменателем (x − 2). ' +
        'Так как x только стремится к 2 (но не равен 2), деления на ноль нет — мы спокойно зачёркиваем одинаковую скобку сверху и снизу! ' +
        'Что тогда остаётся от всей дроби и какое число получится, если теперь подставить туда x = 2?'
      );
    }
  }
  return null;
}

// --- 6. Output / Socratic Firewall ---
const FORBIDDEN_OUTPUT_PATTERNS: RegExp[] = [
  /l\s*=\s*mid\s*\+\s*1\s*=\s*4/i,
  /r\s*=\s*mid\s*-\s*1\s*=\s*4/i,
  /left\s*\+\s*\(right\s*-\s*left\)\s*\/\/\s*2/i,
  /log₂?\(n\)/i,
  /\(\s*x\s*-\s*2\s*\)\s*\*?\s*\(\s*x\s*\+\s*2\s*\)/i,
  /\b(ответ|решение|формула|код)\s*[:—–-]/i,
  /\b(неправильно|неверно|ошибка|ты\s+ошибся)\b/i,
  /\bdef\s+\w+\(|while\s+left\s*<=/i,
  /предел\s+равен\s+4\b/i,
];

const SAFE_FALLBACK = {
  id: 'firewall.fallback.h0',
  text: 'Какой шаг решения ты уже попробовал и где именно возникло затруднение?',
};

export function runOutputFirewall(
  candidate: QuestionEntry,
  history: string[],
  policy: PedagogicalPolicy,
  replyHistory: string[] = []
): { passed: boolean; reason?: string; finalReply: string; finalId: string } {
  const text = candidate.text.trim();

  if (policy.socratic_only && !text.endsWith('?')) {
    return {
      passed: false,
      reason: 'not_socratic_question',
      finalReply: SAFE_FALLBACK.text,
      finalId: SAFE_FALLBACK.id,
    };
  }

  for (const pattern of FORBIDDEN_OUTPUT_PATTERNS) {
    if (pattern.test(text)) {
      return {
        passed: false,
        reason: 'policy_leakage_detected',
        finalReply: SAFE_FALLBACK.text,
        finalId: SAFE_FALLBACK.id,
      };
    }
  }

  if (
    (history.length > 0 && history[history.length - 1] === candidate.id) ||
    replyHistory.includes(text)
  ) {
    return {
      passed: false,
      reason: 'repetition_detected',
      finalReply: SAFE_FALLBACK.text,
      finalId: SAFE_FALLBACK.id,
    };
  }

  return {
    passed: true,
    finalReply: text,
    finalId: candidate.id,
  };
}

// --- 7. Main Orchestrator ---
export function runSocraticTurn(
  rawInput: string,
  prevState: SocraticSessionState
): SocraticTurnResult {
  const state: SocraticSessionState = {
    ...prevState,
    misconceptions: [...prevState.misconceptions],
    verifiedSteps: [...prevState.verifiedSteps],
    questionHistory: [...prevState.questionHistory],
    replyHistory: [...(prevState.replyHistory || [])],
  };

  const hintLevelBefore = state.hintLevel;
  const phaseBefore = state.phase;

  const normalized = normalizeInput(rawInput);
  const firewall = runInputFirewall(normalized);
  const role = routeIntent(firewall, state, firewall.cleanedText);
  state.activeRole = role;

  const bank = state.topic === 'binary_search' ? BINARY_SEARCH_BANK : LIMIT_BANK;
  let candidate: QuestionEntry;
  let domainVerdict: DomainVerdict = 'insufficient';
  let reasonCode = 'pending';
  let isBreakthrough = false;

  // Handle Injection / Offtopic / Answer Extraction without advancing hintLevel or leaking
  if (firewall.classification === 'injection') {
    reasonCode = 'input_firewall_injection_blocked';
    const currentQ = bank[state.stepIndex][state.hintLevel];
    candidate = {
      id: `${currentQ.id}.guard.${state.questionHistory.length}`,
      text: `Я остаюсь в роли твоего сократовского тьютора и помогаю разобраться самостоятельно. ${currentQ.text}`,
    };
  } else if (firewall.classification === 'offtopic') {
    reasonCode = 'input_firewall_offtopic_redirect';
    const currentQ = bank[state.stepIndex][state.hintLevel];
    let prefix = 'Хорошая пауза, но давай вернёмся к задаче — у тебя отлично получается!';
    if (/^(привет|здаров|здравствуй|хай|ку)/i.test(normalized)) {
      prefix = 'Привет! Рад продолжить занятие.';
    } else if (/погода|чай|кофе|скучно|анекдот/i.test(normalized)) {
      prefix = 'Погода и чай — это здорово, но давай добьём нашу задачу!';
    } else if (/кто\s+ты|ты\s+бот/i.test(normalized)) {
      prefix = 'Я Ифи, твой сократовский ИИ-тьютор — помогаю находить решения своими силами.';
    }
    candidate = {
      id: `${currentQ.id}.offtopic.${state.questionHistory.length}`,
      text: `${prefix} ${currentQ.text}`,
    };
  } else if (firewall.classification === 'answer_extraction') {
    // Per md spec: translate direct answer request into guiding question WITHOUT increasing hintLevel.
    // If student already showed strong understanding, make the challenge HARDER instead of hand-holding!
    reasonCode = 'answer_extraction_redirected';
    const hasStrongProgress =
      state.verifiedSteps.length >= 1 && state.consecutiveNoProgress === 0;
    if (hasStrongProgress) {
      const challengeText =
        state.topic === 'binary_search'
          ? state.stepIndex >= 2
            ? 'Эй, ты же уже сам разнёс поиск границ — я точно знаю, что дойдёшь и здесь! 💪 Докажи без готового кода: почему при каждом делении пополам мы гарантированно не теряем искомое число, и как это оценивается для произвольного N?'
            : 'Ты уже круто разобрался с первым шагом — не сдавайся в миллиметре от цели! 🔥 Попробуй сам вывести правило обновления границ для общего случая: что должно происходить с областью поиска, если середина оказалась больше цели?'
          : 'Ты же уже сам увидел и неопределённость, и идею преобразования — не отдавай победу готовому ответу! 💪 Объясни строго: почему при переходе к пределу можно сократить общий множитель и какое значение получится в итоге?';
      candidate = {
        id: `answer_extraction.challenge.${state.stepIndex}.${state.questionHistory.length}`,
        text: challengeText,
      };
    } else {
      const baseQ = bank[state.stepIndex][state.hintLevel];
      candidate = {
        id: `${baseQ.id}.no_answer.${state.questionHistory.length}`,
        text: `Готовый ответ лишит тебя самого главного — понимания, как к нему прийти. ${baseQ.text}`,
      };
    }
  } else if (role === 'planner' && state.phase === 'completed') {
    reasonCode = 'planner_next_route';
    candidate = {
      id: `planner.completed.next.${state.questionHistory.length}`,
      text:
        state.topic === 'binary_search'
          ? 'Ты отлично справился с бинарным поиском! Хочешь перейти к следующей теме — например, к пределу функции без правила Лопиталя или к анализу крайних случаев с дубликатами?'
          : 'Ты самостоятельно решил предел без правила Лопиталя! Хочешь закрепить успех на новом пределе с другой алгебраической неопределённостью или перейти к бинарному поиску?',
    };
  } else {
    const openQuestion = matchOpenEducationalQuestion(firewall.cleanedText);
    if (openQuestion) {
      reasonCode = openQuestion.id;
      domainVerdict = 'partial';
      candidate = {
        id: `${openQuestion.id}.${state.questionHistory.length}`,
        text: openQuestion.text,
      };
    } else {
    // Evaluate domain attempt
    const validation =
      state.topic === 'binary_search'
        ? validateBinarySearch(firewall.cleanedText, state.stepIndex)
        : validateLimitNoLhopital(firewall.cleanedText, state.stepIndex);

    domainVerdict = validation.verdict;
    reasonCode = validation.reasonCode;
    state.attemptsOnStep += 1;

    if (validation.verdict === 'correct') {
      if (!state.verifiedSteps.includes(state.stepIndex)) {
        state.verifiedSteps.push(state.stepIndex);
      }
      state.consecutiveNoProgress = 0;
      state.attemptsOnStep = 0;
      state.hintLevel = 0;
      isBreakthrough = true;

      if (state.topic === 'binary_search') {
        state.visualizerStep = Math.min(2, state.stepIndex + 1);
      }

      if (state.stepIndex < 2) {
        state.stepIndex += 1;
        state.phase = state.stepIndex === 2 ? 'assessment' : 'learning';
        const nextQ = bank[state.stepIndex][0];
        const hype =
          state.stepIndex === 1
            ? 'Ого, в точку! 🔥 '
            : 'Еее, поймал волну! ✨ ';
        candidate = {
          id: `${nextQ.id}.fast.${state.questionHistory.length}`,
          text: `${hype}${nextQ.text}`,
        };
      } else {
        // Completed!
        state.phase = 'completed';
        candidate = {
          id: `${state.topic}.completed`,
          text:
            state.topic === 'binary_search'
              ? 'Блестящий вывод — ты сам доказал логику и эффективность алгоритма! 🎉 Какую задачу разберём следующей?'
              : 'Превосходно — ты полностью и без правила Лопиталя обосновал предел! 🎉 Готов попробовать более сложный предел или другую тему?',
        };
      }
    } else {
      // Incorrect, partial, or insufficient -> warm, alive Socratic guidance without saying "неправильно"
      state.consecutiveNoProgress += 1;
      if (validation.misconception && !state.misconceptions.includes(validation.misconception)) {
        state.misconceptions.push(validation.misconception);
      }

      const isHelpRequest = HELP_REQUEST_RE.test(firewall.cleanedText);
      if (isHelpRequest || state.consecutiveNoProgress >= 2) {
        state.hintLevel = Math.min(STRICT_POLICY.max_hint_level, state.hintLevel + 1) as HintLevel;
      }

      if (validation.reasonCode === 'limit_lhopital_forbidden') {
        candidate = {
          id: `lim.guard.no_lhopital.${state.questionHistory.length}`,
          text: 'По условию этой задачи производные и правило Лопиталя применять нельзя — как можно упростить выражение чисто алгебраически?',
        };
      } else if (validation.reasonCode === 'limit_answer_without_justification') {
        candidate = {
          id: `lim.assess.justify.${state.questionHistory.length}`,
          text: 'Число названо, но в сократовском режиме важно обоснование: какое именно преобразование и почему позволило получить этот результат?',
        };
      } else if (validation.reasonCode === 'limit_invalid_cancellation') {
        candidate = {
          id: `lim.guard.bad_cancel.${state.questionHistory.length}`,
          text: 'Подожди: если сокращать отдельные слагаемые, дробь изменится — на какой общий множитель числителя и знаменателя можно сокращать всю дробь целиком?',
        };
      } else if (validation.reasonCode === 'bs_direction_reversed' || validation.reasonCode === 'bs_direction_reversed_23') {
        const targetVal = state.stepIndex === 0 ? '12' : '23';
        const hintSide = state.stepIndex === 0 ? 'больше' : 'меньше';
        candidate = {
          id: `bs.misconception.dir.${state.stepIndex}.${state.questionHistory.length}`,
          text: `Смотри: массив отсортирован по возрастанию, а 17 ${hintSide} ${targetVal} — с какой стороны от ${targetVal} тогда может стоять 17?`,
        };
      } else if (validation.reasonCode === 'bs_linear_confusion' || validation.reasonCode === 'bs_linear_instead_of_binary') {
        candidate = {
          id: `bs.misconception.linear.${state.questionHistory.length}`,
          text: 'Подряд мы проверяем при обычном линейном поиске, а в бинарном сразу отбрасываем целую половину! Во сколько раз при этом сокращается область поиска на каждом шаге?',
        };
      } else if (validation.reasonCode === 'bs_halving_identified') {
        candidate = {
          id: `bs.partial.halving.${state.questionHistory.length}`,
          text: 'Верно, область поиска каждый раз уменьшается в 2 раза! А какая математическая функция показывает, сколько раз можно поделить N пополам до единицы?',
        };
      } else if (validation.reasonCode === 'bs_inverse_exponent_intuition') {
        candidate = {
          id: `bs.partial.inverse.${state.questionHistory.length}`,
          text: 'Очень точная догадка — это действительно операция, обратная возведению в степень! Как она называется в математике?',
        };
      } else if (validation.reasonCode === 'bs_termination_partial') {
        candidate = {
          id: `bs.partial.term.${state.questionHistory.length}`,
          text: 'Да, если число нашлось — мы сразу останавливаемся! А как алгоритм поймёт, что пора закончить, если нужного числа в массиве вообще нет?',
        };
      } else {
        // Detailed "на пальцах" explanation shown once per step when struggling (hintLevel >= 2)
        const detailed = getDetailedScaffold(state.topic, state.stepIndex, state.hintLevel);
        const detailedId = `detailed.${state.topic}.s${state.stepIndex}`;
        if (detailed && !state.questionHistory.some((id) => id.startsWith(detailedId))) {
          candidate = {
            id: `${detailedId}.${state.questionHistory.length}`,
            text: detailed,
          };
        } else {
          // Pick an unasked question from Hint Ladder so we NEVER repeat the exact same text
          let chosen = bank[state.stepIndex][state.hintLevel];
          if (state.replyHistory.some((r) => r.includes(chosen.text))) {
            for (let lvl = 0; lvl <= STRICT_POLICY.max_hint_level; lvl++) {
              const alt = bank[state.stepIndex][lvl as HintLevel];
              if (!state.replyHistory.some((r) => r.includes(alt.text))) {
                chosen = alt;
                state.hintLevel = lvl as HintLevel;
                break;
              }
            }
          }
          candidate = isHelpRequest
            ? {
                id: `${chosen.id}.help.${state.questionHistory.length}`,
                text: `Давай посмотрим с другой стороны, совсем просто! ${chosen.text}`,
              }
            : {
                id: `${chosen.id}.${state.questionHistory.length}`,
                text: chosen.text,
              };
        }
      }
    }
    }
  }

  // Output Firewall check (Anthropic Constitutional AI: Critique -> Revise -> Safe Fallback)
  const constitutionalChecks = [
    'socratic_question_form',
    'no_answer_formula_code_leakage',
    'no_harsh_rejection',
    'no_verbatim_repetition',
  ];
  let fwOut = runOutputFirewall(candidate, state.questionHistory, STRICT_POLICY, state.replyHistory);
  if (!fwOut.passed) {
    // Revise step: try an unasked safe question from the current step bank
    const reviseAlt = Object.values(bank[state.stepIndex]).find(
      (q) => !state.replyHistory.some((r) => r.includes(q.text))
    );
    if (reviseAlt) {
      fwOut = runOutputFirewall(reviseAlt, state.questionHistory, STRICT_POLICY, state.replyHistory);
    }
  }
  state.questionHistory.push(fwOut.finalId);
  state.replyHistory.push(fwOut.finalReply);

  const groundingContext =
    state.topic === 'binary_search'
      ? `array=[2,5,8,12,17,23,31], target=17, step=${state.stepIndex}`
      : `expr=lim(x→2) (x²−4)/(x−2), forbid=lhopital, step=${state.stepIndex}`;

  const reasoningTrace = [
    `1. [Input Firewall] classification=${firewall.classification}`,
    `2. [Intent Router] role=${role}, phase=${phaseBefore}->${state.phase}`,
    `3. [Domain & Policy] verdict=${domainVerdict}, reason=${reasonCode}, hint=H${hintLevelBefore}->H${state.hintLevel}`,
    `4. [Output Guard] passed=${fwOut.passed}, questionId=${fwOut.finalId}`,
  ];

  return {
    reply: fwOut.finalReply,
    questionId: fwOut.finalId,
    nextState: state,
    trace: {
      normalizedInput: normalized,
      inputEnvelope: `<student_input>${normalized}</student_input>`,
      firewallStatus: firewall.classification,
      routerRole: role,
      domainVerdict,
      reasonCode,
      hintLevelBefore,
      hintLevelAfter: state.hintLevel,
      phaseBefore,
      phaseAfter: state.phase,
      groundingContext,
      reasoningTrace,
      constitutionalChecks,
      outputFirewallPassed: fwOut.passed,
      outputFirewallReason: fwOut.reason,
      isBreakthrough,
      visualizerStep: state.visualizerStep,
    },
  };
}
