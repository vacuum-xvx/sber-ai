"""Reviewed calculation or observation for each numeric problem and its transfer."""

import re

# Alternatives separated by |. Expressions are compared as text, never executed.
METHODS = {
    "linked-list": ("A,B,X,C,D|4+1", "P,R|3-1"),
    "quicksort": ("2,1|1,2", "3,1,5|1,3,5"),
    "graphs-dfs-bfs": ("A,C,E,F", "A,D,E"),
    "newton-incline": ("10*(0.6-0.25*0.8)", "10*(0.8-0.5*0.6)"),
    "newton-second": ("(20-8)/4", "(18-6)/3"),
    "momentum": ("2*8-3*2", "4*5-2*3"),
    "integration": ("3^2-1^2", "2^3-1^3"),
    "binary-search-intervals": ("9-3+1", "12-4+1"),
    "binary-search-midpoint": ("(2+10)/2", "(6+16)/2"),
    "binary-search-insertion": ("2,4,6", "1,4"),
    "binary-search-duplicates": ("1<4|0+1", "1,4|1+1"),
    "binary-search-upper-bound": ("1,4,4,4", "1,3,3"),
    "binary-search-frequency": ("5,5,5", "2,2"),
    "binary-search-halving": ("32,16,8,4,2,1|2^5", "64,32,16,8,4,2,1|2^6"),
    "limit-direct": ("3^2+1", "4^2-2"),
    "limit-rationalize": ("4/2", "6/2"),
    "limit-infinity": ("3/1", "5/1"),
    "limit-continuity": ("2+3", "2*3+1"),
    "limit-left-limit": ("3*2+1", "2*4-1"),
    "limit-derivative": ("2*3", "2*5"),
    "limit-tangent": ("3*2^2", "3*3^2"),
    "newton-second-same-direction": ("7+4", "8+6"),
    "newton-second-mass": ("24/6", "35/5"),
    "newton-second-friction": ("15-9", "18-11"),
    "newton-second-equilibrium": ("12-12|силы уравновешены", "17-17|силы уравновешены"),
    "newton-second-weight": ("3*10", "7*10"),
    "newton-second-velocity": ("3*4", "2*7"),
    "newton-second-momentum": ("4*5", "3*8"),
    "quicksort-pivot": ("9,2,7", "9,2,7,1"),
    "quicksort-partition-right": ("9,8|8,9", "8,7,6|6,7,8"),
    "quicksort-equal-pivot": ("3,3,3", "4,4"),
    "quicksort-bucket-size": ("11-4-2", "15-5-3"),
    "quicksort-base-case": ("оба уже отсортированы", "только длины 3"),
    "quicksort-balanced": ("(15-1)/2", "(19-1)/2"),
    "quicksort-worst-case": ("7-1", "нет больших элементов"),
    "linked-list-traversal": ("A,B,C,D", "A,B,C,D,E"),
    "linked-list-head": ("4+2", "5+3"),
    "linked-list-delete": ("9-3", "11-4"),
    "linked-list-concat": ("3+5", "6+7"),
    "linked-list-cycle": ("B,C|B,C,B", "B,C,D|B,C,D,B"),
    "linked-list-doubly": ("5-1", "8-1"),
    "linked-list-reverse": ("4-1", "6-1"),
    "integration-constant": ("4*(6-1)", "3*(8-2)"),
    "integration-linearity": ("2*5+3", "7+3*2"),
    "integration-split": ("4+9", "7+2"),
    "integration-oriented": ("-1*9", "-1*(-6)"),
    "integration-symmetry": (
        "нечётная функция на симметричном отрезке",
        "нечётная функция на симметричном отрезке",
    ),
    "integration-substitution": ("3^2-1^2", "5^2-2^2"),
    "integration-parts": ("3^3-0^3", "2^3-1^3"),
}


def normalized(text: str) -> str:
    text = text.casefold().translate(
        str.maketrans(
            {"ё": "е", "−": "-", "·": "*", "×": "*", "²": "^2", "³": "^3", "→": ","}
        )
    )
    return re.sub(r"\s+", "", re.sub(r"\s+и\s+", ",", text))


def supports_method(topic: str, transfer: bool, text: str) -> bool:
    source = normalized(text)
    methods = METHODS[topic.removeprefix("task-")][int(transfer)]
    if re.search(r"неверно|неправильн|не равно|не равен", text.casefold()):
        return False
    return any(
        re.search(
            r"(?<![0-9+*/^\-])" + re.escape(normalized(method)) + r"(?![0-9+*/^\-])",
            source,
        )
        for method in methods.split("|")
    )
