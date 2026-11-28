from uuid import UUID

from . import ContractModel


class PublicTaskSpec(ContractModel):
    task_id: UUID
    statement: str
    array: list[int]
    target: int


class HiddenCase(ContractModel):
    array: list[int]
    target: int
    accepted_indices: list[int]


class TaskSpec(ContractModel):
    public: PublicTaskSpec
    accepted_indices: list[int]
    hidden_cases: list[HiddenCase]

    @property
    def task_id(self) -> UUID:
        return self.public.task_id
