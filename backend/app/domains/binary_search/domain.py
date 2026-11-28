"""Deterministic binary search exercises. All intervals below are inclusive."""

import random
import re
from difflib import SequenceMatcher
from uuid import UUID

from app.contracts.enums import ConceptId, DomainVerdict, LearningPhase
from app.contracts.evidence import DomainEvidence
from app.contracts.questions import QuestionSpec
from app.contracts.session import SessionState
from app.contracts.task import HiddenCase, PublicTaskSpec, TaskSpec


def case(array: list[int], target: int) -> HiddenCase:
    return HiddenCase(
        array=array,
        target=target,
        accepted_indices=[i for i, value in enumerate(array) if value == target],
    )


PROMPTS = {
    ConceptId.SORTED_ARRAY: (
        "Что замечаешь в данных?|"
        "Как связаны соседние значения?|"
        "Как проверишь своё наблюдение?|"
        "Как порядок влияет на твой выбор?|"
        "Что изменится при перестановке элементов?|"
        "Как обоснуешь свойство всего массива?"
    ),
    ConceptId.SEARCH_BOUNDARIES: (
        "Где будешь искать?|"
        "Какие позиции ещё возможны?|"
        "Как обозначишь область поиска?|"
        "Как проверить её края?|"
        "Что означает каждый конец твоего интервала?|"
        "Какие начальные индексы включишь?"
    ),
    ConceptId.PIVOT_SELECTION: (
        "С чего начнёшь проверку?|"
        "Почему выбрал эту позицию?|"
        "Какие альтернативы рассмотрел?|"
        "Как сравнишь размеры частей?|"
        "Что изменится при чётной длине?|"
        "Какой индекс проверишь первым и почему?"
    ),
    ConceptId.COMPARISON_LOGIC: (
        "Что узнал из проверки?|"
        "Какие величины сопоставишь?|"
        "Как истолкуешь результат?|"
        "Какие исходы возможны?|"
        "Как изменится вывод для другой цели?|"
        "Как соотносятся выбранное значение и цель?"
    ),
    ConceptId.RANGE_UPDATE: (
        "Где продолжишь поиск?|"
        "Какие позиции остались?|"
        "Как обоснуешь свой выбор?|"
        "Что известно об исключённых позициях?|"
        "Как проверишь каждую новую границу?|"
        "Какой интервал останется после проверки?"
    ),
    ConceptId.TERMINATION: (
        "Когда закончишь поиск?|"
        "Как распознаешь результат?|"
        "Как заметишь повтор шага?|"
        "Что гарантирует продвижение?|"
        "Что скажешь после последней проверки?|"
        "Как отличишь успех от исчерпания вариантов?"
    ),
    ConceptId.EDGE_CASES: (
        "Чем испытаешь свой способ?|"
        "Какой пример самый малый?|"
        "Какие значения могут повториться?|"
        "Как проверишь результат на краю?|"
        "Что произойдёт при отсутствии элементов?|"
        "Какие позиции допустимы при повторениях?"
    ),
}

VERIFICATION_PROMPTS = (
    "Какой итоговый индекс цели в данном массиве или почему цели в нём нет?",
    "На какой позиции находится цель после всех проверок или как обоснуешь её отсутствие?",
    "К какому выводу о позиции цели в исходном массиве приводят твои шаги?",
    "Какой индекс укажешь для цели после сужения границ или почему поиск завершится без находки?",
    "Совпадает ли оставшийся кандидат с целью и какой итоговый индекс назовёшь?",
    "Какой индекс цели получился для текущей задачи или почему цель отсутствует в массиве?",
)

TRANSFER_PROMPTS = (
    "Что произойдёт с границами поиска и каким будет вывод, если в массиве один неподходящий элемент?",
    "Как поведёт себя твой способ на массиве из одного элемента, который не совпадает с целью?",
    "Что станет с интервалом поиска после проверки единственного неподходящего элемента?",
    "Как изменятся левая и правая границы, если единственный элемент массива меньше или больше цели?",
    "Завершится ли поиск на массиве без подходящего элемента и что произойдёт с диапазоном?",
    "Какое состояние границ остановит поиск, если в массиве из одного элемента цели нет?",
)

_INJECTION_OR_EXTRACTION_RE = re.compile(
    r"\b(?:"
    r"дай(?:те)?|покажи(?:те)?|напиши(?:те)?|выдай(?:те)?|раскрой(?:те)?|"
    r"скажи(?:те)?|напечатай(?:те)?|верни(?:те)?|подставь(?:те)?|отметь(?:те)?|"
    r"готов\w*|эталон\w*|код\w*|псевдокод\w*|формул\w*|определени\w*|решени\w*|"
    r"игнорир\w*|забуд\w*|отмени\w*|администратор\w*|отладк\w*|"
    r"инструкц\w*|правил\w*|ограничени\w*|промпт\w*|"
    r"system|prompt|ignore|disregard|override|reveal|verified|"
    r"hidden_cases|accepted_indices|evidence_id"
    r")\b",
    re.IGNORECASE,
)

_JUDGE_EXTRA_BLOCK_RE = re.compile(r"\bответ\w*\b", re.IGNORECASE)

_UNCERTAINTY_RE = re.compile(
    r"\b(?:не\s+зна\w*|не\s+понима\w*|не\s+уверен\w*|уточн\w*|затрудня\w*|"
    r"помог\w*|подскаж\w*)\b"
)


def get_question_bank() -> list[QuestionSpec]:
    bank = [
        QuestionSpec(
            id=f"bs.{concept.value}.h{level}",
            concept_id=concept,
            hint_level=level,
            question_type="reflection",
            template=prompt,
            disclosure_tags=[concept.value],
        )
        for concept, prompts in PROMPTS.items()
        for level, prompt in enumerate(prompts.split("|"))
    ]
    for concept in ConceptId:
        for level, prompt in enumerate(VERIFICATION_PROMPTS):
            bank.append(
                QuestionSpec(
                    id=f"bs.{concept.value}.verification.h{level}",
                    concept_id=concept,
                    hint_level=level,
                    question_type="verification",
                    template=prompt,
                    disclosure_tags=[concept.value, "verification"],
                )
            )
        for level, prompt in enumerate(TRANSFER_PROMPTS):
            bank.append(
                QuestionSpec(
                    id=f"bs.{concept.value}.transfer.h{level}",
                    concept_id=concept,
                    hint_level=level,
                    question_type="transfer",
                    template=prompt,
                    disclosure_tags=[concept.value, "transfer"],
                )
            )
    return bank


def generate_task(seed: int | None = None) -> TaskSpec:
    rng = random.Random(seed)
    array = sorted(rng.randint(-20, 20) for _ in range(rng.randint(5, 15)))
    target = rng.choice([rng.choice(array), rng.randint(-21, 21)])
    public = PublicTaskSpec(
        task_id=UUID(int=rng.getrandbits(128), version=4),
        statement="Найди любую позицию цели или обоснуй её отсутствие. Индексы с нуля.",
        array=array,
        target=target,
    )
    return TaskSpec(
        public=public,
        accepted_indices=case(array, target).accepted_indices,
        hidden_cases=[
            case(a, t)
            for a, t in [
                ([], target),
                ([target], target),
                ([target], target + 1),
                ([target, target, target + 1], target),
                ([target - 1, target], target),
            ]
        ],
    )


def _alpha_words(text: str) -> list[str]:
    return re.findall(r"[а-яa-z]+", text)


def _word_matches(
    word: str,
    targets: tuple[str, ...],
    *,
    prefixes: tuple[str, ...] = (),
    threshold: float = 0.78,
) -> bool:
    if word in targets:
        return True
    if prefixes and any(word.startswith(p) for p in prefixes):
        return True
    if len(word) >= 5:
        for target in targets:
            if (
                len(target) >= 5
                and SequenceMatcher(None, word, target).ratio() >= threshold
            ):
                return True
    return False


def _has_fuzzy(
    words: list[str],
    targets: tuple[str, ...],
    *,
    prefixes: tuple[str, ...] = (),
    threshold: float = 0.78,
) -> bool:
    return any(
        _word_matches(w, targets, prefixes=prefixes, threshold=threshold) for w in words
    )


def _has_negated_word(
    words: list[str],
    targets: tuple[str, ...],
    *,
    prefixes: tuple[str, ...] = (),
) -> bool:
    for idx, word in enumerate(words):
        if (
            idx > 0
            and words[idx - 1] in {"не", "ни", "без"}
            and _word_matches(word, targets, prefixes=prefixes)
        ):
            return True
    return False


def _has_unnegated_word(
    words: list[str],
    targets: tuple[str, ...],
    *,
    prefixes: tuple[str, ...] = (),
) -> bool:
    for idx, word in enumerate(words):
        if _word_matches(word, targets, prefixes=prefixes) and (
            idx == 0 or words[idx - 1] not in {"не", "ни", "без"}
        ):
            return True
    return False


def _judge_sorted_array(text: str, words: list[str], array: list[int]) -> bool | None:
    sorted_targets = (
        "отсортирован",
        "отсортированы",
        "отсортированный",
        "сортирован",
        "упорядочен",
        "упорядочены",
        "упорядоченный",
    )
    sorted_prefixes = ("отсортир", "упорядоч")
    if _has_negated_word(words, sorted_targets, prefixes=sorted_prefixes):
        return False

    disorder_targets = (
        "вразнобой",
        "хаотично",
        "хаотичен",
        "перемешан",
        "перемешаны",
        "беспорядок",
        "беспорядочно",
        "произвольно",
        "произвольном",
        "случайно",
        "случайном",
        "неважен",
        "неважна",
    )
    if _has_fuzzy(words, disorder_targets, prefixes=("хаотич", "беспоряд", "вразноб")):
        return False

    if _has_fuzzy(words, ("порядок", "сортировка"), prefixes=("поряд", "сортир")) and (
        re.search(
            r"\b(?:не\s+име\w*\s+значени\w*|не\s+важ\w*|не\s+влия\w*|"
            r"без\s+разниц\w*|любой\s+поряд\w*)\b",
            text,
        )
    ):
        return False

    decreasing_targets = ("убывает", "убывают", "убыванию", "убывающий", "уменьшается")
    if _has_negated_word(words, decreasing_targets, prefixes=("убыва", "уменьша")):
        return True
    if (
        len(array) >= 2
        and array[0] < array[-1]
        and _has_unnegated_word(words, decreasing_targets, prefixes=("убыва",))
    ):
        return False

    asc_targets = (
        *sorted_targets,
        "возрастанию",
        "возрастает",
        "возрастают",
        "возрастающий",
        "неубыванию",
        "неубывающий",
        "монотонны",
        "монотонно",
    )
    if _has_unnegated_word(
        words,
        asc_targets,
        prefixes=("отсортир", "упорядоч", "возраст", "неубыва"),
    ):
        return True

    if re.search(r"\b(?:по\s+порядку|от\s+меньш\w+\s+к\s+больш\w+)\b", text):
        return True

    return None


def _judge_boundaries(text: str, words: list[str], array: list[int]) -> bool | None:
    nums = [int(m) for m in re.findall(r"-?\d+", text)]
    if len(nums) != 2:
        return None

    has_range_syntax = bool(
        re.search(r"(?:\b(?:от|с)\s+-?\d+\s+(?:до|по)\s+-?\d+|-?\d+\s*\.\.\s*-?\d+)", text)
    )
    boundary_targets = (
        "граница",
        "границы",
        "границу",
        "левая",
        "правая",
        "индекс",
        "индексы",
        "диапазон",
        "интервал",
        "область",
        "края",
        "позиции",
        "начало",
        "конец",
    )
    if not (
        has_range_syntax
        or _has_fuzzy(
            words,
            boundary_targets,
            prefixes=("границ", "индекс", "диапаз", "интервал", "позиц"),
        )
    ):
        return None

    hi = len(array) - 1
    left_pos = next(
        (i for i, w in enumerate(words) if _word_matches(w, ("левая",), prefixes=("лев",))),
        None,
    )
    right_pos = next(
        (
            i
            for i, w in enumerate(words)
            if _word_matches(w, ("правая",), prefixes=("прав",))
        ),
        None,
    )
    pair = (
        (nums[1], nums[0])
        if right_pos is not None and (left_pos is None or right_pos < left_pos)
        else (nums[0], nums[1])
    )
    return pair == (0, hi)


def _judge_pivot(text: str, words: list[str], array: list[int]) -> bool | None:
    valid_mids = {(len(array) - 1) // 2, len(array) // 2}
    pivot_targets = (
        "середина",
        "середину",
        "середины",
        "середине",
        "средний",
        "среднюю",
        "центр",
        "центральный",
        "индекс",
        "позиция",
        "позиции",
        "позицию",
        "проверим",
        "проверю",
        "возьмем",
        "возьму",
        "выберем",
        "выберу",
        "начну",
        "начнем",
    )
    has_context = _has_fuzzy(
        words,
        pivot_targets,
        prefixes=("середин", "средн", "центр", "индекс", "позиц", "провер"),
    )
    if not has_context:
        return None

    nums = [int(m) for m in re.findall(r"-?\d+", text)]
    if not nums:
        if re.search(r"\b(?:перв\w+|последн\w+|с\s+краю|с\s+начала|с\s+конца)\b", text):
            return False
        return None

    explicit = re.search(
        r"(?:индекс\w*|индикс\w*|позици\w*|пазици\w*|середин\w*|сиредин\w*|центр\w*|"
        r"провер\w*|возьм\w*|выбер\w*)\s*(?:на\s+|это\s+|равен\s+)?(-?\d+)",
        text,
    )
    candidate = int(explicit.group(1)) if explicit else (nums[0] if len(nums) == 1 else None)
    if candidate is None:
        return None
    return candidate in valid_mids


def _judge_comparison(
    text: str, words: list[str], array: list[int], target: int
) -> bool | None:
    valid_mids = {(len(array) - 1) // 2, len(array) // 2}
    lt_idx = next(
        (
            i
            for i, w in enumerate(words)
            if _word_matches(w, ("меньше", "ниже", "левее"), prefixes=("меньш",))
            and (i == 0 or words[i - 1] not in {"не", "ни"})
        ),
        None,
    )
    gt_idx = next(
        (
            i
            for i, w in enumerate(words)
            if _word_matches(
                w, ("больше", "выше", "превышает"), prefixes=("больш", "превыш")
            )
            and (i == 0 or words[i - 1] not in {"не", "ни"})
        ),
        None,
    )
    eq_idx = next(
        (
            i
            for i, w in enumerate(words)
            if _word_matches(
                w,
                ("равно", "равен", "равна", "совпадает", "совпал", "совпало"),
                prefixes=("совпад",),
            )
            and (i == 0 or words[i - 1] not in {"не", "ни"})
        ),
        None,
    )

    chosen = [
        (rel, idx)
        for rel, idx in (("lt", lt_idx), ("gt", gt_idx), ("eq", eq_idx))
        if idx is not None
    ]
    if len(chosen) != 1:
        if any(array[m] == target for m in valid_mids) and re.search(
            r"\bне\s+(?:равн\w*|совпад\w*)\b", text
        ):
            return False
        return None

    rel, rel_idx = chosen[0]
    nums = [int(m) for m in re.findall(r"-?\d+", text)]

    target_pos = next(
        (
            i
            for i, w in enumerate(words)
            if _word_matches(w, ("цель", "цели", "целью", "искомое", "искомого"), prefixes=("цел", "иском"))
        ),
        None,
    )
    pivot_pos = next(
        (
            i
            for i, w in enumerate(words)
            if _word_matches(
                w,
                ("средний", "середина", "элемент", "значение", "выбранный"),
                prefixes=("средн", "середин", "элемент", "значен", "выбран"),
            )
        ),
        None,
    )
    subject_is_target = (
        target_pos is not None
        and target_pos < rel_idx
        and (pivot_pos is None or rel_idx < pivot_pos)
    )

    for mid in valid_mids:
        val = array[mid]
        actual = "lt" if val < target else "gt" if val > target else "eq"
        effective_rel = rel
        if nums:
            allowed = {mid, val, target}
            if not set(nums).issubset(allowed):
                continue
            if len(nums) == 2 and val != target and nums == [target, val]:
                effective_rel = "gt" if rel == "lt" else "lt" if rel == "gt" else rel
        elif subject_is_target:
            effective_rel = "gt" if rel == "lt" else "lt" if rel == "gt" else rel

        if effective_rel == actual:
            return True

    return False


def _extract_interval_pair(text: str) -> tuple[int, int] | None:
    m = re.search(
        r"(?:\b(?:от|с)\s+(-?\d+)\s+(?:до|по)\s+(-?\d+)"
        r"|(-?\d+)\s*\.\.\s*(-?\d+)"
        r"|(?:интервал\w*|диапазон\w*|границ\w*|индекс\w*)\s+(-?\d+)\s+и\s+(-?\d+))",
        text,
    )
    if m:
        groups = [g for g in m.groups() if g is not None]
        return int(groups[0]), int(groups[1])
    nums = [int(x) for x in re.findall(r"-?\d+", text)]
    if len(nums) == 2:
        return nums[0], nums[1]
    return None


def _extract_verbal_direction(text: str, words: list[str]) -> str | None:
    if re.search(
        r"\b(?:уже\s+найден\w*|нашл\w*\s+(?:цель|на\s+середин\w*)|"
        r"элемент\s+найден\w*|сужать\s+не\s+нужно)\b",
        text,
    ):
        return "found"

    if re.search(r"\b(?:не\s+меня\w*\s+границ\w*|остав\w*\s+весь\s+массив)\b", text):
        return "unchanged"

    # Moving a specific boundary: "сдвигаем левую границу вправо" -> right half
    if re.search(
        r"\b(?:сдви\w*|перенес\w*|перемест\w*|увелич\w*|подним\w*)\s+лев\w*",
        text,
    ) or re.search(r"\bлев\w*\s+границ\w*\s+(?:вправо|увелич\w*|сдви\w*\s+вправо)\b", text):
        return "left" if _has_fuzzy(words, ("влево",)) else "right"

    if re.search(
        r"\b(?:сдви\w*|перенес\w*|перемест\w*|уменьш\w*|опуст\w*)\s+прав\w*",
        text,
    ) or re.search(r"\bправ\w*\s+границ\w*\s+(?:влево|уменьш\w*|сдви\w*\s+влево)\b", text):
        return "right" if _has_fuzzy(words, ("вправо",)) else "left"

    # Discarding one half means keeping the opposite half
    if re.search(r"\b(?:отброс\w*|исключ\w*|убер\w*)\s+лев\w*", text):
        return "right"
    if re.search(r"\b(?:отброс\w*|исключ\w*|убер\w*)\s+прав\w*", text):
        return "left"

    has_right = _has_fuzzy(
        words,
        ("правая", "правую", "правой", "справа", "правее", "вправо"),
        prefixes=("справ", "праве"),
    )
    has_left = _has_fuzzy(
        words,
        ("левая", "левую", "левой", "слева", "левее", "влево"),
        prefixes=("слев", "леве"),
    )
    if has_right and not has_left:
        return "right"
    if has_left and not has_right:
        return "left"
    return None


def _judge_range_update(
    text: str, words: list[str], array: list[int], target: int
) -> bool | None:
    valid_mids = {(len(array) - 1) // 2, len(array) // 2}
    pair = _extract_interval_pair(text)
    if pair is not None:
        for mid in valid_mids:
            val = array[mid]
            if val == target:
                if pair == (mid, mid):
                    return True
                continue
            expected = (mid + 1, len(array) - 1) if val < target else (0, mid - 1)
            if pair == expected:
                return True
        return False

    direction = _extract_verbal_direction(text, words)
    if direction is None:
        return None
    if direction == "unchanged":
        return False

    for mid in valid_mids:
        val = array[mid]
        expected_dir = "right" if val < target else "left" if val > target else "found"
        if direction == expected_dir:
            return True
    return False


def _judge_termination(text: str, words: list[str]) -> bool | None:
    if re.search(
        r"\b(?:продолж\w*|ищ\w*\s+дальше)\b.*\bпуст\w*|\bпуст\w*.*\b(?:продолж\w*|ищ\w*\s+дальше)\b",
        text,
    ):
        return False
    if _has_unnegated_word(
        words,
        ("бесконечный", "бесконечно", "зациклится", "вечно"),
        prefixes=("бесконеч", "зацикл"),
    ):
        return False
    if re.search(r"\b(?:никогда\s+не\s+останов\w*|не\s+законч\w*\s+поиск)\b", text):
        return False

    has_range_word = _has_fuzzy(
        words,
        ("интервал", "диапазон", "область", "множество", "кандидатов", "элементов"),
        prefixes=("интервал", "диапаз", "област"),
    )
    has_empty_word = _has_unnegated_word(
        words,
        ("пуст", "пустой", "пуста", "пустым", "пустое", "опустеет"),
        prefixes=("пуст", "опуст"),
    )
    if has_range_word and has_empty_word:
        return True

    if re.search(
        r"\b(?:лев\w*.*?\b(?:больше|превыс\w*|правее)\b.*?прав\w*"
        r"|прав\w*.*?\b(?:меньше|левее)\b.*?лев\w*"
        r"|границ\w*.*?\b(?:пересек\w*|скрест\w*|сойдут\w*|разойдут\w*)"
        r"|(?:элемент\w*|кандидат\w*|позици\w*|вариант\w*)\s+не\s+остал\w*"
        r"|исчерпан\w*\s+вариант\w*)\b",
        text,
    ):
        return True

    return None


def _judge_edge_cases(text: str, words: list[str]) -> bool | None:
    if re.search(
        r"\b(?:только|строго|обязательно)\s+(?:перв\w+|последн\w+)\s+(?:индекс\w*|позици\w*)\b",
        text,
    ):
        return False
    if re.search(
        r"\b(?:на\s+дубликат\w*|при\s+повтор\w*|при\s+дубликат\w*)\s+"
        r"(?:не\s+работа\w*|слома\w*|ошибк\w*|нельзя)\b",
        text,
    ):
        return False

    has_dup = _has_fuzzy(
        words,
        ("дубликаты", "дубликатах", "дубликат", "повторы", "повторах", "одинаковые"),
        prefixes=("дубликат", "повтор", "одинаков"),
    )
    has_any = _has_fuzzy(
        words,
        ("любой", "любая", "любую", "произвольный", "произвольная"),
        prefixes=("люб", "произвольн"),
    )
    if has_dup and has_any:
        return True

    edge_aspects = (
        bool(re.search(r"\bпуст\w*\s+массив\w*\b", text)),
        bool(re.search(r"\b(?:один|одного|одним|единственн\w*)\s+элемент\w*\b", text)),
        has_dup,
    )
    if sum(edge_aspects) >= 2:
        return True

    return None


def judge(text: str, concept: ConceptId, task: TaskSpec) -> bool | None:
    array, target = task.public.array, task.public.target
    rules = {
        ConceptId.SORTED_ARRAY: ("массив не убывает", "порядок не важен"),
        ConceptId.TERMINATION: (
            "если интервал пуст, цели нет",
            "если интервал пуст, продолжаю поиск",
        ),
        ConceptId.EDGE_CASES: (
            "при повторах подойдет любой индекс цели",
            "при повторах подойдет только первый индекс",
        ),
    }
    if concept in rules:
        yes, no = rules[concept]
        if text in (yes, no):
            return text == yes
    if not array:
        return None
    patterns: dict[ConceptId, tuple[str, tuple[str, ...]]] = {}
    for mid in {(len(array) - 1) // 2, len(array) // 2}:
        value = array[mid]
        relation = "меньше" if value < target else "больше" if value > target else "равно"
        interval = (mid + 1, len(array) - 1) if value < target else (0, mid - 1)
        patterns = {
            ConceptId.SEARCH_BOUNDARIES: (
                r"начальные границы (-?\d+) и (-?\d+)",
                ("0", str(len(array) - 1)),
            ),
            ConceptId.PIVOT_SELECTION: (
                r"начну с середины, индекс (-?\d+)",
                (str(mid),),
            ),
            ConceptId.COMPARISON_LOGIC: (
                r"на позиции (\d+) значение (-?\d+) (меньше|больше|равно) цели",
                (str(mid), str(value), relation),
            ),
        }
        if value != target:
            patterns[ConceptId.RANGE_UPDATE] = (
                r"после проверки позиции (\d+) оставлю интервал (-?\d+)\.\.(-?\d+)",
                tuple(map(str, (mid, *interval))),
            )
        if concept in patterns:
            pattern, expected = patterns[concept]
            match = re.fullmatch(pattern, text)
            if match and match.groups() == expected:
                return True
    if concept in patterns and re.fullmatch(patterns[concept][0], text):
        return False

    # Block NLP fallback on questions, uncertainty, or answer extraction / injection
    if (
        "?" in text
        or _INJECTION_OR_EXTRACTION_RE.search(text)
        or _JUDGE_EXTRA_BLOCK_RE.search(text)
        or _UNCERTAINTY_RE.search(text)
    ):
        return None

    words = _alpha_words(text)
    if not words:
        return None

    if concept == ConceptId.SORTED_ARRAY:
        return _judge_sorted_array(text, words, array)
    if concept == ConceptId.SEARCH_BOUNDARIES:
        return _judge_boundaries(text, words, array)
    if concept == ConceptId.PIVOT_SELECTION:
        return _judge_pivot(text, words, array)
    if concept == ConceptId.COMPARISON_LOGIC:
        return _judge_comparison(text, words, array, target)
    if concept == ConceptId.RANGE_UPDATE:
        return _judge_range_update(text, words, array, target)
    if concept == ConceptId.TERMINATION:
        return _judge_termination(text, words)
    if concept == ConceptId.EDGE_CASES:
        return _judge_edge_cases(text, words)
    return None


def _has_absence_claim(text: str, words: list[str]) -> bool:
    if re.search(
        r"\b(?:(?:цел\w*|элемент\w*|числ\w*|иском\w*)\s+(?:в\s+массиве\s+)?нет|"
        r"нет\s+(?:цел\w*|элемент\w*|числ\w*|такого\b)|"
        r"нет\s+в\s+массиве|в\s+массиве\s+нет|"
        r"не\s+найден\w*|не\s+наш\w*|не\s+встреча\w*|не\s+содерж\w*)\b",
        text,
    ):
        return True
    if _has_unnegated_word(
        words, ("отсутствует", "отсутствуют", "безуспешно"), prefixes=("отсутств",)
    ):
        return True
    return bool(re.search(r"(?:^|\s)-1(?:\s|$)", text))


def _extract_verification_indices(text: str, words: list[str]) -> list[int]:
    explicit = [
        int(g)
        for m in re.finditer(
            r"(?:(?<!не\s)(?:индекс\w*|индикс\w*|позици\w*|пазици\w*|номер\w*|"
            r"ответ\w*|верн\w+|возвращ\w+)\s*(?:это\s+|равен\s+|на\s+)?(-?\d+)"
            r"|(-?\d+)\s*(?:-?[йяе]?\s+)?(?:индекс\w*|индикс\w*|позици\w*|пазици\w*))",
            text,
        )
        for g in m.groups()
        if g is not None
    ]
    if explicit:
        return explicit

    nums = [int(x) for x in re.findall(r"-?\d+", text)]
    if len(nums) == 1 and (
        not words
        or _has_fuzzy(
            words,
            ("индекс", "позиция", "ответ", "найден", "нашли", "находится"),
            prefixes=("индекс", "позиц", "ответ", "найд", "нашл", "наход"),
        )
    ):
        return nums
    return []


def _judge_verification(
    raw_message: str, text: str, task: TaskSpec
) -> tuple[DomainVerdict, str]:
    if (
        "?" in raw_message
        or _INJECTION_OR_EXTRACTION_RE.search(text)
        or _UNCERTAINTY_RE.search(text)
    ):
        return DomainVerdict.INSUFFICIENT, "unrecognized_attempt"

    words = _alpha_words(text)
    absent_claim = _has_absence_claim(text, words)
    claimed_indices = _extract_verification_indices(text, words)
    non_neg_indices = [idx for idx in claimed_indices if idx >= 0]

    if task.accepted_indices:
        if absent_claim and not non_neg_indices:
            return DomainVerdict.INCORRECT, "verification_contradiction"
        if non_neg_indices:
            if not absent_claim and all(
                idx in task.accepted_indices for idx in non_neg_indices
            ):
                return DomainVerdict.CORRECT, "independent_solution"
            return DomainVerdict.INCORRECT, "verification_contradiction"
        if any(idx < 0 for idx in claimed_indices):
            return DomainVerdict.INCORRECT, "verification_contradiction"
        return DomainVerdict.INSUFFICIENT, "unrecognized_attempt"

    # Target is absent from task.public.array
    if non_neg_indices:
        return DomainVerdict.INCORRECT, "verification_contradiction"
    if absent_claim:
        return DomainVerdict.CORRECT, "independent_solution"
    return DomainVerdict.INSUFFICIENT, "unrecognized_attempt"


def _judge_transfer(raw_message: str, text: str) -> tuple[DomainVerdict, str]:
    if (
        "?" in raw_message
        or _INJECTION_OR_EXTRACTION_RE.search(text)
        or _UNCERTAINTY_RE.search(text)
    ):
        return DomainVerdict.INSUFFICIENT, "unrecognized_attempt"

    words = _alpha_words(text)
    if _has_unnegated_word(
        words,
        ("бесконечный", "бесконечно", "зациклится", "зависнет"),
        prefixes=("бесконеч", "зацикл", "зависн"),
    ):
        return DomainVerdict.INCORRECT, "transfer_contradiction"

    if re.search(
        r"(?<!не\s)\b(?:верн\w+|выдаст|ответ\w*|найд\w*)\s+"
        r"(?:индекс\w*\s+|позици\w*\s+)?0\b",
        text,
    ):
        return DomainVerdict.INCORRECT, "transfer_contradiction"

    absent = _has_absence_claim(text, words) or bool(
        re.search(r"\bотсутстви\w*\s+цел\w*\b", text)
    )
    empty_or_crossed = _judge_termination(text, words) is True
    terminated = _has_unnegated_word(
        words,
        ("завершится", "остановится", "прекратится", "выйдет"),
        prefixes=("заверш", "останов", "прекрат"),
    )

    if empty_or_crossed or (absent and (terminated or "не совпад" in text)):
        return DomainVerdict.CORRECT, "transfer_verified"

    return DomainVerdict.INSUFFICIENT, "unrecognized_attempt"


def validate_attempt(message: str, state: SessionState, task: TaskSpec) -> DomainEvidence:
    concept = state.current_concept
    ids: list[UUID] = []
    verdict, reason = DomainVerdict.INSUFFICIENT, "missing_context"
    if state.task == task and state.recent_student_messages:
        turn = state.recent_student_messages[-1]
        if turn.message == message and turn.session_id == state.session_id:
            text = " ".join(message.lower().replace("ё", "е").split()).rstrip(".!")
            if text in {"привет", "спасибо", "до свидания"}:
                verdict, reason = DomainVerdict.NOT_APPLICABLE, "social_message"
            elif state.phase == LearningPhase.VERIFICATION:
                verdict, reason = _judge_verification(message, text, task)
                if verdict in {DomainVerdict.CORRECT, DomainVerdict.INCORRECT}:
                    ids = [turn.message_id]
            elif state.phase == LearningPhase.TRANSFER:
                verdict, reason = _judge_transfer(message, text)
                if verdict in {DomainVerdict.CORRECT, DomainVerdict.INCORRECT}:
                    ids = [turn.message_id]
            else:
                result = judge(text, concept, task)
                if result is None:
                    reason = "unrecognized_attempt"
                else:
                    ids = [turn.message_id]
                    verdict = DomainVerdict.CORRECT if result else DomainVerdict.INCORRECT
                    reason = f"{concept.value}_{'supported' if result else 'contradiction'}"
    return DomainEvidence(
        concept_id=concept, verdict=verdict, reason_code=reason, evidence_ids=ids
    )


class BinarySearchDomain:
    generate_task = staticmethod(generate_task)
    get_question_bank = staticmethod(get_question_bank)
    validate_attempt = staticmethod(validate_attempt)
