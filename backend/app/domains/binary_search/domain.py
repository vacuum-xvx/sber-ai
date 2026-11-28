"""Deterministic binary search exercises. All intervals below are inclusive."""
import random
import re
from uuid import UUID

from app.contracts.enums import ConceptId, DomainVerdict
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


def get_question_bank() -> list[QuestionSpec]:
    return [QuestionSpec(id=f"bs.{concept.value}.h{level}", concept_id=concept,
                         hint_level=level, question_type="reflection", template=prompt,
                         disclosure_tags=[concept.value])
            for concept, prompts in PROMPTS.items()
            for level, prompt in enumerate(prompts.split("|"))]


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


def judge(text, concept, task):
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
    if not array:
        return None
    for mid in {(len(array)-1)//2, len(array)//2}:
        value = array[mid]
        relation = "меньше" if value < target else "больше" if value > target else "равно"
        interval = (mid+1, len(array)-1) if value < target else (0, mid-1)
        patterns = {
            ConceptId.SEARCH_BOUNDARIES: (r"начальные границы (-?\d+) и (-?\d+)", ("0", str(len(array)-1))),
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
    return None


def validate_attempt(message: str, state: SessionState, task: TaskSpec) -> DomainEvidence:
    concept = state.current_concept
    ids = []
    verdict, reason = DomainVerdict.INSUFFICIENT, "missing_context"
    if state.task == task and state.recent_student_messages:
        turn = state.recent_student_messages[-1]
        if turn.message == message and turn.session_id == state.session_id:
            text = " ".join(message.lower().replace("ё", "е").split()).rstrip(".!")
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
