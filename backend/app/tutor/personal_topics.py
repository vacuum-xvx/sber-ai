from app.contracts.personal_learning import Subject
from app.security.learning_output import TopicOutput

# Each subject example asks for a prediction without stating its result.
_SUBJECT_EXAMPLES = {
    "math": {
        "charts": "Как ты сравнишь значения на диаграмме, если шкала начинается выше нуля?",
        "limits": "Если брать точки всё ближе к выбранной точке, что ты будешь отслеживать у значений функции?",
        "probability": "Если повторять один случайный опыт много раз, какие наблюдения стоит записывать?",
        "functions": "Если менять входное значение небольшими шагами, как можно сравнить полученные результаты?",
    },
    "physics": {
        "motion": "Если наблюдать за двумя тележками, что нужно измерить, чтобы сравнить их движение?",
        "energy": "Когда шар катится вниз по наклонной поверхности, какие изменения можно наблюдать?",
        "electricity": "Если изменить один элемент цепи, что можно измерить до и после изменения?",
    },
    "cs": {
        "search": "Если нужное имя ищут в алфавитном списке, какие сведения даёт сравнение с именем в середине?",
        "graphs": "Если представить города и дороги между ними, что ты отметил бы на схеме для сравнения маршрутов?",
        "data_structures": "Если записи часто добавляют и читают, какие операции ты сравнил бы у двух способов хранения?",
    },
}
_MOVES = {
    "observe": "Что ты уже знаешь об этой теме и какое наблюдение можешь привести?",
    "compare": "Какие два случая можно сравнить, чтобы увидеть, что меняется?",
    "predict": "Что, по твоему предположению, изменится, если поменять одно условие?",
    "justify": "На каком наблюдении основан твой вывод?",
    "transfer": "Как бы ты проверил свою идею на другом примере?",
    "clarify": "Какой шаг или фрагмент вызывает затруднение?",
}
REDIRECT_QUESTION = "Какой первый шаг ты можешь обосновать самостоятельно?"


def available_focus(subject: Subject) -> list[str]:
    return [*_SUBJECT_EXAMPLES[subject], "general"]


def available_moves() -> list[str]:
    return ["example", *_MOVES]


def render_material_question(subject: Subject, focus: str) -> str:
    return _SUBJECT_EXAMPLES[subject].get(
        focus, "Какие величины или понятия ты можешь выделить в материале?"
    )


def render_topic_question(subject: Subject, choice: TopicOutput) -> str:
    if choice.intent != "learning":
        return REDIRECT_QUESTION
    if choice.move == "example":
        return _SUBJECT_EXAMPLES[subject].get(choice.focus, _MOVES["observe"])
    return _MOVES.get(choice.move, _MOVES["clarify"])
