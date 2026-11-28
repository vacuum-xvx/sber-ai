"""Reviewed demonstration problems and evidence checks. No student code is executed."""

import re
import unicodedata
from dataclasses import dataclass


@dataclass(frozen=True)
class EvidenceCheck:
    pattern: str
    question: str


@dataclass(frozen=True)
class Stage:
    statement: str
    checks: tuple[EvidenceCheck, ...]
    excluded_method: str | None = None

    def missing(self, text: str) -> list[str]:
        normalized = unicodedata.normalize("NFKC", text.replace("²", "^2")).lower()
        normalized = normalized.translate(
            str.maketrans({"−": "-", "×": "*", "·": "*", "ё": "е"})
        )
        if self.excluded_method and re.search(self.excluded_method, normalized):
            return ["Как преобразовать выражение алгебраически без производных?"]
        return [
            check.question
            for check in self.checks
            if not re.search(check.pattern, normalized, flags=re.DOTALL)
        ]


@dataclass(frozen=True)
class ReasoningExercise:
    solution: Stage
    transfer: Stage

    @property
    def statement(self) -> str:
        return self.solution.statement


def limit_stage(point: int) -> Stage:
    return Stage(
        rf"Вычисли без правила Лопиталя $\displaystyle\lim_{{x\to {point}}}\frac{{x^2-{point**2}}}{{x-{point}}}$."
        " Обоснуй преобразование и запиши вывод.",
        (
            EvidenceCheck(
                rf"x\s*\^\s*2\s*-\s*{point**2}\s*=\s*\(\s*x\s*-\s*{point}\s*\)"
                rf"\s*\*?\s*\(\s*x\s*\+\s*{point}\s*\)",
                "Какое алгебраическое преобразование числителя упростит дробь?",
            ),
            EvidenceCheck(
                rf"x\s*(?:≠|!=|\\ne[q]?|не\s+равен)\s*{point}\b",
                "При каком условии сокращение не меняет значение дроби?",
            ),
            EvidenceCheck(
                rf"(?:предел\s*(?:равен|составляет|=|:)|x\s*\+\s*{point}\s*=)\s*{point * 2}\b(?![.,]\d)",
                "К какому значению стремится выражение после упрощения?",
            ),
        ),
        excluded_method=r"применяю\s+(?:правило\s+)?лопитал|беру\s+производн|дифференцирую",
    )


def incline_stage(friction: int, acceleration: int, coefficient: str) -> Stage:
    return Stage(
        "Брусок массой 5 кг скользит вниз по наклонной плоскости. "
        rf"Для угла наклона $\sin\alpha=0{{,}}6$, $\cos\alpha=0{{,}}8$. "
        rf"Коэффициент трения скольжения {coefficient}, $g=10\,\text{{м/с}}^2$. "
        "Найди ускорение вдоль плоскости и обоснуй знаки сил.",
        (
            EvidenceCheck(
                r"(?:нормаль\w*\s+(?:реакц\w*|сил\w*)\s*(?:равна|=|:)?|\bn\s*=)\s*40\b",
                "Какая составляющая силы тяжести определяет нормальную реакцию?",
            ),
            EvidenceCheck(
                rf"трени\w*[^.\n]{{0,75}}\b{friction}\b[^.\n]{{0,65}}(?:вверх|против\s+движения)",
                "Куда направлено трение при скольжении и от чего зависит его величина?",
            ),
            EvidenceCheck(
                rf"[aа]\s*=\s*\(\s*30\s*-\s*{friction}\s*\)\s*/\s*5\s*=\s*{acceleration}\b(?![.,]\d)",
                "Как второй закон Ньютона связывает результирующую силу вдоль плоскости с ускорением?",
            ),
        ),
    )


HARD_CASES = {
    "task-binary-search-implementation": ReasoningExercise(
        Stage(
            "Напиши итеративный бинарный поиск для неубывающего массива arr. Используй имена "
            "left, right, mid и target. Границы включены, индексы с нуля. Пришли код "
            "или псевдокод: верни любой индекс цели, а при её отсутствии верни −1.",
            (
                EvidenceCheck(
                    r"\bleft\s*=\s*0\b.*?\bright\s*=\s*(?:len\(\s*arr\s*\)|arr\.(?:length|size\(\)))"
                    r"\s*-\s*1\b.*?\bwhile\s*\(?\s*left\s*<=\s*right\b",
                    "Какие индексы входят в начальный диапазон и когда в нём ещё есть кандидаты?",
                ),
                EvidenceCheck(
                    r"\bmid\s*=\s*(?:math\.floor\s*\(\s*)?\(?\s*"
                    r"(?:left\s*\+\s*right\s*\)?\s*//?\s*2|left\s*\+\s*\(\s*right\s*-\s*left\s*\)\s*//?\s*2)",
                    "Как выбрать индекс, который делит текущий диапазон на части?",
                ),
                EvidenceCheck(
                    r"\barr\s*\[\s*mid\s*\]\s*={2,3}\s*target\b[^\n]{0,12}\s*(?:\{\s*)?"
                    r"\breturn\s+mid\b",
                    "При каком результате сравнения найденный индекс пора вернуть?",
                ),
                EvidenceCheck(
                    r"\barr\s*\[\s*mid\s*\]\s*<\s*target\b.*?\bleft\s*=\s*mid\s*\+\s*1\b"
                    r".*?\bright\s*=\s*mid\s*-\s*1\b.*?\breturn\s+-1\b",
                    "Как исключить уже проверенную позицию и показать, что оставшийся диапазон пуст?",
                ),
            ),
        ),
        Stage(
            "Прогони свой алгоритм на массиве [2, 4, 6, 8] с целью 5. "
            "Какие индексы проверишь по порядку, где остановишься и что вернёшь?",
            (
                EvidenceCheck(
                    r"(?:индекс\w*|позиц\w*)\s*:?\s*1\s*(?:,|и|затем|потом)\s*2\b",
                    "Каким будет первый средний индекс и какую часть массива проверишь следующей?",
                ),
                EvidenceCheck(
                    r"диапазон\s+пуст\w*.{0,75}возвращ\w*\s+-1\b",
                    "Как понять, что больше не осталось позиций для проверки?",
                ),
            ),
        ),
    ),
    "task-limit-no-lhopital": ReasoningExercise(limit_stage(2), limit_stage(3)),
    "task-newton-incline-reasoning": ReasoningExercise(
        incline_stage(10, 4, "0,25"),
        incline_stage(20, 2, "0,5"),
    ),
    "task-pythagoras-proof": ReasoningExercise(
        Stage(
            "Докажи теорему Пифагора сравнением площадей. Четыре одинаковых прямоугольных "
            "треугольника с катетами a и b составляют квадрат со стороной a+b. "
            "Их гипотенузы длины c ограничивают центральный квадрат. Сравни площади.",
            (
                EvidenceCheck(
                    r"\(\s*a\s*\+\s*b\s*\)\s*\^\s*2\s*=\s*2\s*\*?\s*a\s*\*?\s*b\s*\+\s*c\s*\^\s*2",
                    "Как связаны площадь большого квадрата и площади пяти частей?",
                ),
                EvidenceCheck(
                    r"(?:раскры\w*|сокращ\w*).{0,150}a\s*\^\s*2\s*\+\s*b\s*\^\s*2\s*=\s*c\s*\^\s*2",
                    "Что остаётся после раскрытия скобок и сравнения одинаковых слагаемых?",
                ),
            ),
        ),
        Stage(
            "Стороны другого треугольника имеют длины 6, 8 и 10. "
            "Можно ли заключить, что у него есть прямой угол? Обоснуй, какую теорему применяешь.",
            (
                EvidenceCheck(
                    r"6\s*\^\s*2\s*\+\s*8\s*\^\s*2\s*=\s*10\s*\^\s*2",
                    "Какое равенство надо проверить для этих длин?",
                ),
                EvidenceCheck(
                    r"обратн\w*\s+теорем\w*.{0,70}(?<!не\s)прямоугольн\w*",
                    "Почему проверка равенства позволяет сделать вывод о прямом угле?",
                ),
            ),
        ),
    ),
    "task-linked-list-implementation": ReasoningExercise(
        Stage(
            "Реализуй вставку в начало односвязного списка. Используй имена head для головы "
            "списка и next для следующего узла. Пришли код или псевдокод и объясни, что происходит "
            "в пустом списке и какова сложность операции.",
            (
                EvidenceCheck(
                    r"node\s*=\s*(?:new\s+)?node\s*\(\s*value\s*\).*?"
                    r"node\s*(?:\.|->)\s*next\s*=\s*head\b.*?\bhead\s*=\s*node\b",
                    "Какие ссылки нужно сохранить и в каком порядке изменить голову списка?",
                ),
                EvidenceCheck(
                    r"пуст\w*.{0,55}(?:\bnone\b|\bnull\b|\bnil\b|\bnullptr\b|нет следующего узла).{0,55}\bo\s*\(\s*1\s*\)",
                    "Что меняется для пустого списка и зависит ли число действий от длины списка?",
                ),
            ),
        ),
        Stage(
            "Теперь реализуй удаление первого узла с возвратом его значения. "
            "Покажи порядок операций и отдельно обработай пустой список.",
            (
                EvidenceCheck(
                    r"\bif\b[^\n:]{0,45}\bhead\b[^\n:]{0,22}\b(?:none|null|nullptr|nil)\b"
                    r".{0,35}\b(?:return|raise|throw)\b",
                    "Что нужно проверить до обращения к полям первого узла?",
                ),
                EvidenceCheck(
                    r"\b(?P<saved>\w+)\s*=\s*head\s*(?:\.|->)\s*(?:value|data)\b"
                    r".*?\bhead\s*=\s*head\s*(?:\.|->)\s*next\b.*?\breturn\s+\b(?P=saved)\b",
                    "Как вернуть значение удаляемого узла, если ссылка головы уже изменилась?",
                ),
            ),
        ),
    ),
}
