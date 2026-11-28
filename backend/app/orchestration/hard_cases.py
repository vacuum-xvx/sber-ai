"""Reviewed demonstration problems and evidence checks. No student code is executed."""

import re
import unicodedata
from collections.abc import Callable
from dataclasses import dataclass
from uuid import UUID

from app.contracts.session import StudentMessage


@dataclass(frozen=True)
class EvidenceCheck:
    pattern: str
    question: str
    claim: str | None = None


@dataclass(frozen=True)
class Stage:
    statement: str
    checks: tuple[EvidenceCheck, ...]
    excluded_method: str | None = None
    code: bool = False
    code_check: Callable[[str], bool] | None = None

    def collect(self, message: StudentMessage, evidence: dict[str, UUID]) -> list[str]:
        """Keep independent checks, replacing evidence when the learner revises it."""
        text = message.message
        missing = self.missing(text)
        questions = [check.question for check in self.checks]
        if any(question not in questions for question in missing):
            evidence.clear()
            return missing
        correction = re.search(r"исправляю|я ошибся|я ошиблась|неверно", text, re.IGNORECASE)
        if correction:
            evidence.clear()
        if self.code:
            evidence.clear()
        for index, check in enumerate(self.checks):
            if check.claim and re.search(check.claim, text, re.IGNORECASE):
                evidence.pop(str(index), None)
        if self.excluded_method and re.search(r"(?:предел\s*(?:равен|=)|ответ\s*[:=])", text, re.IGNORECASE):
            evidence.pop(str(len(questions) - 1), None)
        for index, question in enumerate(questions):
            if question not in missing:
                evidence[str(index)] = message.message_id
        return [question for index, question in enumerate(questions) if str(index) not in evidence]

    def missing(self, text: str) -> list[str]:
        normalized = unicodedata.normalize("NFKC", text.replace("²", "^2")).lower()
        normalized = normalized.translate(
            str.maketrans({"−": "-", "×": "*", "·": "*", "ё": "е"})
        )
        if self.excluded_method and re.search(self.excluded_method, normalized):
            return ["Как преобразовать выражение алгебраически без производных?"]
        if self.code:
            normalized = strip_code_comments(normalized)
        missing = [
            check.question
            for check in self.checks
            if not re.search(check.pattern, normalized, flags=re.DOTALL)
        ]
        if not missing and self.code_check and not self.code_check(normalized):
            return [self.checks[-1].question]
        return missing


def strip_code_comments(text: str) -> str:
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.DOTALL)
    return "\n".join(
        re.split(r"#|//(?![ \t]*2\b)", line, maxsplit=1)[0]
        for line in text.splitlines()
        if not line.lstrip().startswith(("#", "//"))
    )


def binary_control_flow(text: str) -> bool:
    python_loop = re.search(r"(?m)^([ \t]*)while\s+left\s*<=\s*right\s*:", text)
    if python_loop:
        indent = len(python_loop[1].expandtabs())
        for line in text[python_loop.end() :].splitlines():
            if not line.strip():
                continue
            stripped = line.lstrip()
            if len(line.expandtabs()) - len(stripped.expandtabs()) <= indent:
                return bool(re.fullmatch(r"return\s+-1\s*", stripped))
            if re.search(r"\breturn\s+-1\b", stripped):
                return False
        return False
    # Brace-delimited languages place the failure return after the loop closes.
    loop = re.search(r"\bwhile\s*\(\s*left\s*<=\s*right\s*\)\s*\{", text)
    if not loop:
        return False
    depth = 1
    for brace in re.finditer(r"[{}]", text[loop.end() :]):
        depth += 1 if brace[0] == "{" else -1
        if depth == 0:
            return bool(
                re.match(r"\s*return\s+-1\s*;", text[loop.end() + brace.end() :])
            )
    return False


@dataclass(frozen=True)
class ReasoningExercise:
    solution: Stage
    transfer: Stage

    @property
    def statement(self) -> str:
        return self.solution.statement


def limit_stage(point: int) -> Stage:
    left = rf"\(\s*x\s*-\s*{point}\s*\)"
    right = rf"\(\s*x\s*\+\s*{point}\s*\)"
    product = r"\s*\*?\s*"
    return Stage(
        rf"Вычисли без правила Лопиталя $\displaystyle\lim_{{x\to {point}}}\frac{{x^2-{point**2}}}{{x-{point}}}$."
        " Обоснуй преобразование и запиши вывод.",
        (
            EvidenceCheck(
                rf"(?:x\s*\^\s*2\s*-\s*{point**2}\s*=\s*)?(?:{left}{product}{right}|{right}{product}{left})"
                rf"|(?:разност\w*\s+квадрат\w*|разлож\w*\s+числител\w*).{{0,40}}(?:{left}|{right})",
                "Какое алгебраическое преобразование числителя упростит дробь?",
                r"x\s*(?:²|\^2).*?=",
            ),
            EvidenceCheck(
                rf"x\s*(?:≠|!=|\\ne[q]?|не\s+рав(?:ен|но)|не\s+)\s*{point}\b"
                rf"|при\s+x\s*!=\s*{point}\b"
                rf"|(?:стремит\w*\s+к\s*{point}[^.\n]{{0,30}}не\s+рав(?:ен|но))"
                rf"|(?:знаменател\w*|{left})\s*не\s*(?:равен\s*)?(?:0|нул\w*)",
                "При каком условии сокращение не меняет значение дроби?",
                r"при\s+x\s*(?:≠|!=|=|не рав)",
            ),
            EvidenceCheck(
                rf"(?:предел\s*(?:равен|составляет|будет|=|:)|x\s*\+\s*{point}\s*=|ответ\s*(?:равен|=|:)?|получ\w*|выйдет|итог\w*\s*(?:равен|=|:)?)"
                rf"\s*{point * 2}\b(?![.,]\d)(?!.*предел\s*(?:равен|составляет|=|:)\s*[-+]?\d)",
                "К какому значению стремится выражение после упрощения?",
            ),
        ),
        excluded_method=(
            r"(?<!не )(?:примен\w*|использ\w*|реш\w*|вычисл\w*|счита\w*)\s+(?:по\s+|через\s+)?(?:правил\w*\s+)?лопитал"
            r"|(?<!не )(?<!без )\b(?:по|через)\s+(?:правил\w*\s+)?лопитал"
            r"|(?<!не )(?:бер\w*|возьм\w*|найдем|найду|раздел\w*|через)\s+производн|(?<!не )дифференцир\w*"
        ),
    )


def incline_stage(friction: int, acceleration: int, coefficient: str) -> Stage:
    return Stage(
        "Брусок массой 5 кг скользит вниз по наклонной плоскости. "
        rf"Для угла наклона $\sin\alpha=0{{,}}6$, $\cos\alpha=0{{,}}8$. "
        rf"Коэффициент трения скольжения {coefficient}, $g=10\,\text{{м/с}}^2$. "
        "Найди ускорение вдоль плоскости и обоснуй знаки сил.",
        (
            EvidenceCheck(
                r"(?:нормаль\w*\s+(?:реакц\w*|сил\w*)|реакц\w*\s+опор\w*|\bn\s*=)"
                r"\s*(?:равна|=|:)?\s*(?:[^;\n=]{1,35}=\s*)?40\b(?![.,]\d)",
                "Какая составляющая силы тяжести определяет нормальную реакцию?",
                r"(?:нормаль\w*\s+реакц\w*|\bn\s*=)[^.;\n]*\d",
            ),
            EvidenceCheck(
                rf"(?:трени\w*|f_?\s*тр)[^.;\n]{{0,75}}(?:"
                rf"\b{friction}\b(?![.,]\d)[^.;\n]{{0,45}}(?:вверх|против\s+(?:движения|скольжения)|назад)"
                rf"|(?:вверх|против\s+(?:движения|скольжения)|назад)[^.;\n]{{0,45}}\b{friction}\b(?![.,]\d))",
                "Куда направлено трение при скольжении и от чего зависит его величина?",
                r"трени\w*[^.;\n]*(?:вверх|вниз|\d)",
            ),
            EvidenceCheck(
                rf"(?:(?:равнодействующ\w*|результирующ\w*)\s*(?:сила\s*)?(?:равна|=|:)?\s*{30 - friction}\b(?![.,]\d)"
                rf".{{0,65}}(?:[aа]\s*=|ускорени\w*\s*(?:равн\w*|=|:)?)\s*(?:{30 - friction}\s*/\s*5\s*=\s*)?{acceleration}\b(?![.,]\d)"
                rf"|[aа]\s*=\s*\(\s*30\s*-\s*{friction}\s*\)\s*/\s*5\s*=\s*{acceleration}\b(?![.,]\d))",
                "Как второй закон Ньютона связывает результирующую силу вдоль плоскости с ускорением?",
                r"(?:ускорени\w*|\b[aа]\s*=)[^.;\n]*\d",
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
                    r"\bleft\s*=\s*0\b.{0,160}?\bright\s*=\s*(?:len\(\s*arr\s*\)|arr\.(?:length|size\(\)))"
                    r"\s*-\s*1\b.{0,120}?\bwhile\s*\(?\s*left\s*<=\s*right\b",
                    "Какие индексы входят в начальный диапазон и когда в нём ещё есть кандидаты?",
                ),
                EvidenceCheck(
                    r"(?:\bmid\s*=\s*\(?\s*(?:left\s*\+\s*right\s*\)?|left\s*\+\s*\(\s*right\s*-\s*left\s*\))"
                    r"\s*//\s*2\b|(?:\bint\s+mid\s*=|\bmid\s*=\s*math\.floor\s*\()"
                    r"\s*\(\s*left\s*\+\s*right\s*\)\s*/\s*2\b)",
                    "Как выбрать индекс, который делит текущий диапазон на части?",
                ),
                EvidenceCheck(
                    r"\barr\s*\[\s*mid\s*\]\s*={2,3}\s*target\b[^\n]{0,12}\s*(?:\{\s*)?"
                    r"\breturn\s+mid\b",
                    "При каком результате сравнения найденный индекс пора вернуть?",
                ),
                EvidenceCheck(
                    r"\barr\s*\[\s*mid\s*\]\s*<\s*target\b.{0,80}?\bleft\s*=\s*mid\s*\+\s*1\b"
                    r"\s*;?\s*(?:\}\s*)?(?:\belse\b|\bif\s*\(?\s*arr\s*\[\s*mid\s*\]\s*>\s*target)"
                    r"[^;\n]{0,16}\s*\bright\s*=\s*mid\s*-\s*1\b.{0,120}?\breturn\s+-1\b",
                    "Как исключить уже проверенную позицию и показать, что оставшийся диапазон пуст?",
                ),
            ),
            code=True,
            code_check=binary_control_flow,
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
                    r"\(\s*a\s*\+\s*b\s*\)\s*\^\s*2\s*=\s*"
                    r"(?:2\s*\*?\s*a\s*\*?\s*b\s*\+\s*c\s*\^\s*2|c\s*\^\s*2\s*\+\s*2\s*\*?\s*a\s*\*?\s*b)",
                    "Как связаны площадь большого квадрата и площади пяти частей?",
                ),
                EvidenceCheck(
                    r"(?:раскры\w*|сокращ\w*).{0,150}"
                    r"(?:a\s*\^\s*2\s*\+\s*b\s*\^\s*2\s*=\s*c\s*\^\s*2|c\s*\^\s*2\s*=\s*a\s*\^\s*2\s*\+\s*b\s*\^\s*2)",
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
                    r"обратн\w*\s+теорем\w*(?:(?!\bне\b).){0,85}прямоугольн\w*",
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
                    r"node\s*=\s*(?:new\s+)?node\s*\(\s*value\s*\).{0,120}?"
                    r"node\s*(?:\.|->)\s*next\s*=\s*head\b.{0,120}?\bhead\s*=\s*node\b",
                    "Какие ссылки нужно сохранить и в каком порядке изменить голову списка?",
                ),
                EvidenceCheck(
                    r"пуст\w*.{0,55}(?:\bnone\b|\bnull\b|\bnil\b|\bnullptr\b|нет следующего узла).{0,55}\bo\s*\(\s*1\s*\)",
                    "Что меняется для пустого списка и зависит ли число действий от длины списка?",
                ),
            ),
            code=True,
        ),
        Stage(
            "Теперь реализуй удаление первого узла с возвратом его значения. "
            "Покажи порядок операций и отдельно обработай пустой список.",
            (
                EvidenceCheck(
                    r"\bif\s*\(?\s*head\s*(?:is\s+|={2,3}\s*)(?:none|null|nullptr|nil)\b"
                    r".{0,35}\b(?:return|raise|throw)\b",
                    "Что нужно проверить до обращения к полям первого узла?",
                ),
                EvidenceCheck(
                    r"\b(?P<saved>\w+)\s*=\s*head\s*(?:\.|->)\s*(?:value|data)\b"
                    r".{0,120}?\bhead\s*=\s*head\s*(?:\.|->)\s*next\b.{0,120}?\breturn\s+\b(?P=saved)\b",
                    "Как вернуть значение удаляемого узла, если ссылка головы уже изменилась?",
                ),
            ),
            code=True,
        ),
    ),
}
