from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

CONTRACT_VERSION = "contracts-v1"
HintLevel = Annotated[int, Field(ge=0, le=5)]
Revision = Annotated[int, Field(ge=0)]
MessageText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)]


class ContractModel(BaseModel):
    model_config = ConfigDict(extra="forbid")
