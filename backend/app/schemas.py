"""Request models. Responses are plain dictionaries built by the services."""

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
UserActivityType = Literal["note", "call", "email"]


def _clean(v):
    if isinstance(v, str):
        v = v.strip()
        return v or None
    return v


class _Base(BaseModel):
    @field_validator("*", mode="before")
    @classmethod
    def strip_text(cls, v):
        return _clean(v)


class OrganizationIn(_Base):
    name: str = Field(min_length=1)
    website: str | None = None
    industry: str | None = None
    notes: str | None = None


class OrganizationPatch(_Base):
    name: str | None = Field(default=None, min_length=1)
    website: str | None = None
    industry: str | None = None
    notes: str | None = None


class ContactIn(_Base):
    name: str = Field(min_length=1)
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    organization_id: int | None = None
    status: Status = "lead"


class ContactPatch(_Base):
    name: str | None = Field(default=None, min_length=1)
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    organization_id: int | None = None
    status: Status | None = None


class DealIn(_Base):
    name: str = Field(min_length=1)
    organization_id: int
    contact_id: int | None = None
    stage: Stage = "new"
    value_cents: int = Field(default=0, ge=0)
    probability: int | None = Field(default=None, ge=0, le=100)
    close_date: date | None = None


class DealPatch(_Base):
    name: str | None = Field(default=None, min_length=1)
    organization_id: int | None = None
    contact_id: int | None = None
    stage: Stage | None = None
    value_cents: int | None = Field(default=None, ge=0)
    probability: int | None = Field(default=None, ge=0, le=100)
    close_date: date | None = None


class MoveIn(BaseModel):
    stage: Stage
    index: int = Field(ge=0)


class ActivityIn(_Base):
    type: UserActivityType
    description: str = Field(min_length=1)
    occurred_at: datetime | None = None
    contact_id: int | None = None
    deal_id: int | None = None
    follow_up_date: date | None = None
    done: bool = False


class ActivityPatch(_Base):
    type: UserActivityType | None = None
    description: str | None = Field(default=None, min_length=1)
    occurred_at: datetime | None = None
    contact_id: int | None = None
    deal_id: int | None = None
    follow_up_date: date | None = None
    done: bool | None = None
