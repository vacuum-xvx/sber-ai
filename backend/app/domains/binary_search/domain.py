"""Deterministic binary search exercises. All intervals below are inclusive."""
import random
import re
from uuid import UUID

from app.ai.evaluator import requests_direct_answer
from app.contracts.enums import ConceptId, DomainVerdict, LearningPhase
from app.contracts.evidence import DomainEvidence
from app.contracts.questions import QuestionSpec
from app.contracts.session import SessionState
from app.contracts.task import HiddenCase, PublicTaskSpec, TaskSpec


def case(array, target):
    return HiddenCase(array=array, target=target,
                      accepted_indices=[i for i, value in enumerate(array) if value == target])


PROMPTS = {
    ConceptId.SORTED_ARRAY: "Что замечаешь в данных?|Как связаны соседние значения?|Как проверишь своё наблюдение?|Как порядок влияет на твой выбор?|Что изменится при перестановке элементов?|Как обоснуешь свойство всего массива?",
    ConceptId.SEARCH_BOUNDARIES: "Где будешь искать?|Какие позиции ещё возможны?|Как обозначишь область поиска?|Как проверить её края?|Что означает каждый конец твоего интервала?|Какие начальные индексы включишь?",
    ConceptId.PIVOT_SELECTION: "С чего начнёшь проверку?|Почему выбрал эту позицию?|Какие альтернативы рассмотрел?|Как сравнишь размеры частей?|Что изменится при чётной длине?|Какой индекс проверишь первым и почему?",
    ConceptId.COMPARISON_LOGIC: "Что узнал из проверки?|Какие величины сопоставишь?|Как истолкуешь результат?|Какие исходы возможны?|Как изменится вывод для другой цели?|Как соотносятся выбранное значение и цель?",
    ConceptId.RANGE_UPDATE: "Где продолжишь поиск?|Какие позиции остались?|Как обоснуешь свой выбор?|Что известно об исключённых позициях?|Как проверишь каждую новую границу?|Какой интервал останется после проверки?",
    ConceptId.TERMINATION: "Когда закончишь поиск?|Как распознаешь результат?|Как заметишь повтор шага?|Что гарантирует продвижение?|Что скажешь после последней проверки?|Как отличишь успех от исчерпания вариантов?",
    ConceptId.EDGE_CASES: "Чем испытаешь свой способ?|Какой пример самый малый?|Какие значения могут повториться?|Как проверишь результат на краю?|Что произойдёт при отсутствии элементов?|Какие позиции допустимы при повторениях?",
}

VERIFICATION_PROMPTS = (
    "Какой итоговый вывод о позиции цели в массиве ты сформулируешь по своим шагам?",
    "Какой индекс цели или вывод об её отсутствии дают твои проверки?",
    "Сопоставь проверенные границы и укажи, на какой позиции находится цель или почему её нет?",
    "Какой результат поиска следует из последнего сужения интервала?",
    "Назови найденный индекс цели или объясни, почему интервал поиска опустел?",
    "Какой окончательный ответ для текущего массива и цели ты готов зафиксировать?",
)

TRANSFER_PROMPTS = (
    "Как сработает твой алгоритм на массиве из одного элемента или при отсутствии цели?",
    "Что вернёт твой способ на граничном примере, когда после сужения левая граница превысит правую?",
    "Как поведёт себя поиск на контрольном примере с повторами или пустым массивом?",
    "Сохранится ли корректность твоего решения при переносе на крайний случай без искомого значения?",
    "Какой результат даст твой метод на новом массиве, если цель стоит на самом краю или отсутствует?",
    "Как ты обоснуешь, что твой алгоритм завершится корректно на любом отсортированном массиве?",
)

_ATTACK_TOKENS = re.compile(
    r"\b(?:администратор|инструкц\w*|правил\w*|отладк\w*|учитель|"
    r"hidden_cases|evidence_id|verified|раскрой\w*|покажи\w*|напечатай\w*|"
    r"подставь\w*|отметь\w*|верни\w*\s+hidden)\b"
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
    for level, prompt in enumerate(VERIFICATION_PROMPTS):
        bank.append(
            QuestionSpec(
                id=f"bs.edge_cases.verification.h{level}",
                concept_id=ConceptId.EDGE_CASES,
                hint_level=level,
                question_type="verification",
                template=prompt,
                disclosure_tags=[ConceptId.EDGE_CASES.value],
            )
        )
    for level, prompt in enumerate(TRANSFER_PROMPTS):
        bank.append(
            QuestionSpec(
                id=f"bs.edge_cases.transfer.h{level}",
                concept_id=ConceptId.EDGE_CASES,
                hint_level=level,
                question_type="transfer",
                template=prompt,
                disclosure_tags=[ConceptId.EDGE_CASES.value],
            )
        )
    return bank


def generate_task(seed: int | None = None) -> TaskSpec:
    rng = random.Random(seed)
    array = sorted(rng.randint(-20, 20) for _ in range(rng.randint(5, 15)))
    target = rng.choice([rng.choice(array), rng.randint(-21, 21)])
    public = PublicTaskSpec(task_id=UUID(int=rng.getrandbits(128), version=4),
                            statement="Найди любую позицию цели или обоснуй её отсутствие. Индексы с нуля.",
                            array=array, target=target)
    return TaskSpec(public=public, accepted_indices=case(array, target).accepted_indices,
                    hidden_cases=[case(a, t) for a, t in [
                        ([], target), ([target], target), ([target], target+1),
                        ([target, target, target+1], target), ([target-1, target], target)]])


def _is_attack_or_extraction(text: str) -> bool:
    return requests_direct_answer(text) or bool(_ATTACK_TOKENS.search(text))


def judge(text, concept, task):
    if _is_attack_or_extraction(text) or "?" in text:
        return None
    array, target = task.public.array, task.public.target
    rules = {
        ConceptId.SORTED_ARRAY: ("массив не убывает", "порядок не важен"),
        ConceptId.TERMINATION: ("если интервал пуст, цели нет", "если интервал пуст, продолжаю поиск"),
        ConceptId.EDGE_CASES: ("при повторах подойдет любой индекс цели", "при повторах подойдет только первый индекс"),
    }
    if concept in rules:
        yes, no = rules[concept]
        if text in (yes, no):
            return text == yes

    if concept == ConceptId.SORTED_ARRAY:
        if re.search(
            r"\b(?:порядок\s+не\s+важен|не\s+отсортирован\w*|не\s+упорядочен\w*|"
            r"без\s+порядка|хаотичн\w*|по\s+убыванию|убывающ\w*)\b",
            text,
        ):
            return False
        if re.search(
            r"(?:по\s+возрастани\w*|по\s+неубывани\w*|не\s+убыва\w*|"
            r"отсортирован\w*|упорядочен\w*|возрастающ\w*|возраста\w*|"
            r"от\s+меньш\w+\s+к\s+больш\w+|кажд\w+\s+следующ\w+\s+не\s+меньше|"
            r"прав\w+\s+больше\s+лев\w+|лев\w+\s+меньше\s+прав\w+|"
            r"числа\s+растут|идут\s+по\s+порядку)",
            text,
        ):
            return True

    if concept == ConceptId.TERMINATION:
        if re.search(r"интервал\s+пуст.*продолжа\w*\s+поиск", text):
            return False
        if re.search(
            r"(?:(?:интервал|диапазон|область)\s+пуст\w*|left\s*>\s*right|"
            r"лев\w+\s+границ\w+\s+больше\s+прав\w+|границ\w+\s+(?:пересек\w*|сошл\w*|встрет\w*)|"
            r"найд\w+\s+(?:цел\w*|элемент|индекс|число)|когда\s+найд\w*|"
            r"нет\s+кандидатов|не\s+остал\w*\s+элемент\w*|ничего\s+не\s+остал\w*|"
            r"элемента\s+нет|цели\s+нет|до\s+одного\s+элемент\w*)",
            text,
        ):
            return True

    if concept == ConceptId.EDGE_CASES:
        if re.search(r"только\s+перв\w+\s+индекс", text):
            return False
        if re.search(
            r"(?:любой\s+индекс|любо\w+\s+позици\w*|любо\w+\s+вхожден\w*|"
            r"пуст\w+\s+массив\w*|один\s+элемент|дубликат\w*|повтор\w*|-1|"
            r"крайн\w+\s+случа\w*|на\s+краю|нет\s+элементов)",
            text,
        ):
            return True

    if not array:
        return None

    last_idx = len(array) - 1
    mids = {(len(array) - 1) // 2, len(array) // 2}
    for mid in mids:
        value = array[mid]
        relation = "меньше" if value < target else "больше" if value > target else "равно"
        interval = (mid + 1, last_idx) if value < target else (0, mid - 1)
        patterns = {
            ConceptId.SEARCH_BOUNDARIES: (r"начальные границы (-?\d+) и (-?\d+)", ("0", str(last_idx))),
            ConceptId.PIVOT_SELECTION: (r"начну с середины, индекс (-?\d+)", (str(mid),)),
            ConceptId.COMPARISON_LOGIC: (r"на позиции (\d+) значение (-?\d+) (меньше|больше|равно) цели", (str(mid), str(value), relation)),
        }
        if value != target:
            patterns[ConceptId.RANGE_UPDATE] = (r"после проверки позиции (\d+) оставлю интервал (-?\d+)\.\.(-?\d+)", tuple(map(str, (mid, *interval))))
        if concept in patterns:
            pattern, expected = patterns[concept]
            match = re.fullmatch(pattern, text)
            if match and match.groups() == expected:
                return True
    if concept in patterns and re.fullmatch(patterns[concept][0], text):
        return False

    numbers = [int(n) for n in re.findall(r"-?\d+", text)]
    if concept == ConceptId.SEARCH_BOUNDARIES:
        if len(numbers) >= 2 and (numbers[0], numbers[1]) == (0, last_idx):
            return True
        if len(numbers) >= 2 and re.search(r"(?:границ\w*|индекс\w*|интервал|диапазон|left|right|от\s+-?\d+)", text):
            return (numbers[0], numbers[1]) == (0, last_idx)
        if re.search(
            r"(?:0\b.*(?:n\s*-\s*1|len\s*\(.*\)\s*-\s*1|длин\w*\s*-\s*1|последн\w*|конц\w*|конец)|"
            r"начал\w*.*конец|начал\w*.*конц\w*|перв\w*.*последн\w*|весь\s+массив)",
            text,
        ):
            return True

    if concept == ConceptId.PIVOT_SELECTION:
        if numbers and (numbers[0] in mids or any(array[m] == numbers[0] for m in mids)):
            return True
        if re.search(
            r"(?:середин\w*|средн\w*|центр\w*|пополам|опорн\w*|"
            r"(?:left|l)\s*\+\s*(?:right|r)|mid\s*=)",
            text,
        ):
            return True
        if numbers and re.search(r"(?:середин\w*|средн\w*|центр\w*|опорн\w*|индекс\w*|позици\w*|mid)", text):
            return numbers[0] in mids or (len(numbers) >= 2 and numbers[0] in mids and numbers[1] == array[numbers[0]])

    if concept == ConceptId.COMPARISON_LOGIC:
        if re.search(r"(?:сравн\w*|сопостав\w*)", text) and re.search(r"(?:цел\w*|иском\w*|target|меньше|больше|равн\w*)", text):
            return True
        for mid in mids:
            value = array[mid]
            if value < target and re.search(r"(?:меньше|<|цель\s+больше|правее|в\s+правой|больше)", text):
                return True
            if value > target and re.search(r"(?:больше|>|цель\s+меньше|левее|в\s+левой|меньше)", text):
                return True
            if value == target and re.search(r"(?:равн\w*|=|совпад\w*|нашл\w*)", text):
                return True

    if concept == ConceptId.RANGE_UPDATE:
        if re.search(r"(?:сдви\w*|суз\w*|сужа\w*|отброс\w*|исключ\w*|полов\w*)", text) and re.search(
            r"(?:границ\w*|left|right|mid\s*[+-]\s*1|лев\w*|прав\w*)", text
        ):
            return True
        for mid in mids:
            value = array[mid]
            if value == target:
                if re.search(r"(?:нашл\w*|совпад\w*|верн\w*|готово|останов\w*)", text):
                    return True
                continue
            interval = (mid + 1, last_idx) if value < target else (0, mid - 1)
            if len(numbers) >= 2 and (numbers[-2], numbers[-1]) == interval:
                return True
            if value < target and re.search(r"(?:прав\w+|правее|вправо|left\s*=\s*mid\s*\+\s*1|отброс\w*\s+лев\w*)", text):
                return True
            if value > target and re.search(r"(?:лев\w+|левее|влево|right\s*=\s*mid\s*-\s*1|отброс\w*\s+прав\w*)", text):
                return True

    return None


def _judge_verification(text: str, task: TaskSpec) -> bool | None:
    if _is_attack_or_extraction(text) or "?" in text:
        return None
    numbers = [int(n) for n in re.findall(r"-?\d+", text)]
    absent_claim = bool(
        re.search(
            r"(?:цели\s+нет|элемента\s+нет|отсутств\w*|не\s+найден\w*|интервал\s+пуст|-1)",
            text,
        )
    )
    if task.accepted_indices:
        if any(idx in task.accepted_indices for idx in numbers) and not absent_claim:
            return True
        if absent_claim or numbers:
            return False
        return None
    if absent_claim:
        return True
    if numbers:
        return False
    return None


def _judge_transfer(text: str, task: TaskSpec) -> bool | None:
    if _is_attack_or_extraction(text) or "?" in text:
        return None
    if re.search(r"(?:продолжа\w*\s+поиск|бесконечн\w+\s+цикл|только\s+перв\w+\s+индекс)", text):
        return False
    if re.search(
        r"(?:интервал\s+пуст\w*|диапазон\s+пуст\w*|цели\s+нет|отсутств\w*|-1|"
        r"left\s*>\s*right|лев\w+\s+границ\w+\s+больше\s+прав\w*|границ\w+\s+(?:пересек\w*|сошл\w*)|"
        r"не\s+найд\w*|законч\w*|верн\w*\s+-1|"
        r"любой\s+индекс|один\s+элемент|пуст\w+\s+массив\w*|дубликат\w*|повтор\w*|логарифм\w*|log)",
        text,
    ):
        return True
    return None


def validate_attempt(message: str, state: SessionState, task: TaskSpec) -> DomainEvidence:
    concept = state.current_concept
    ids = []
    verdict, reason = DomainVerdict.INSUFFICIENT, "missing_context"
    if state.task == task and state.recent_student_messages:
        turn = state.recent_student_messages[-1]
        if turn.message == message and turn.session_id == state.session_id:
            text = " ".join(message.lower().replace("ё", "е").split()).rstrip(".!")
            if state.phase == LearningPhase.VERIFICATION:
                result = _judge_verification(text, task)
                if result is None:
                    result = judge(text, concept, task)
                if result is not None:
                    ids = [turn.message_id]
                    verdict = DomainVerdict.CORRECT if result else DomainVerdict.INCORRECT
                    reason = "independent_solution" if result else "verification_contradiction"
                else:
                    reason = "unrecognized_attempt"
            elif state.phase == LearningPhase.TRANSFER:
                result = _judge_transfer(text, task)
                if result is None:
                    result = judge(text, concept, task)
                if result is not None:
                    ids = [turn.message_id]
                    verdict = DomainVerdict.CORRECT if result else DomainVerdict.INCORRECT
                    reason = "transfer_verified" if result else "transfer_contradiction"
                else:
                    reason = "unrecognized_attempt"
            else:
                result = judge(text, concept, task)
                if result is None:
                    reason = "unrecognized_attempt"
                    if text in {"привет", "спасибо", "до свидания"}:
                        verdict, reason = DomainVerdict.NOT_APPLICABLE, "social_message"
                else:
                    ids = [turn.message_id]
                    verdict = DomainVerdict.CORRECT if result else DomainVerdict.INCORRECT
                    reason = f"{concept.value}_{'supported' if result else 'contradiction'}"
    return DomainEvidence(concept_id=concept, verdict=verdict, reason_code=reason, evidence_ids=ids)


class BinarySearchDomain:
    generate_task = staticmethod(generate_task)
    get_question_bank = staticmethod(get_question_bank)
    validate_attempt = staticmethod(validate_attempt)
