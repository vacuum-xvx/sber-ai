from typing import Literal
from uuid import UUID

from pydantic import BaseModel

AuthProvider = Literal["sber", "telegram"]


class CurrentUserResponse(BaseModel):
    user_id: UUID
    provider: AuthProvider
