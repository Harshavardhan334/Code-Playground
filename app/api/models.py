from pydantic import BaseModel, field_validator
from typing import Any, List, Literal

Language = Literal["python", "cpp", "java"]

class Call(BaseModel):
    function: str
    args: Any  # list/tuple or primitive(s)

class TestCase(BaseModel):
    calls: List[Call]

class RunRequest(BaseModel):
    language: Language
    code: str
    tests: List[TestCase]

    @field_validator("tests")
    @classmethod
    def non_empty_tests(cls, v):
        if not v:
            raise ValueError("tests must be non-empty")
        return v
