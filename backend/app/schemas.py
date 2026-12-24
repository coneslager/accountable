"""Request models. Responses are plain dictionaries built by the services."""
from datetime import date, datetime
from typing import Literal, Optional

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
    website: Optional[str] = None
    industry: Optional[str] = None
    notes: Optional[str] = None


class OrganizationPatch(_Base):
    name: Optional[str] = Field(default=None, min_length=1)
    website: Optional[str] = None
    industry: Optional[str] = None
    notes: Optional[str] = None


class ContactIn(_Base):
    name: str = Field(min_length=1)
    email: Optional[str] = None
    phone: Optional[str] = None
    job_title: Optional[str] = None
    organization_id: Optional[int] = None
    status: Status = "lead"


class ContactPatch(_Base):
    name: Optional[str] = Field(default=None, min_length=1)
    email: Optional[str] = None
    phone: Optional[str] = None
    job_title: Optional[str] = None
    organization_id: Optional[int] = None
    status: Optional[Status] = None


class DealIn(_Base):
    name: str = Field(min_length=1)
    organization_id: int
    contact_id: Optional[int] = None
    stage: Stage = "new"
    value_cents: int = Field(default=0, ge=0)
    probability: Optional[int] = Field(default=None, ge=0, le=100)
    close_date: Optional[date] = None


class DealPatch(_Base):
    name: Optional[str] = Field(default=None, min_length=1)
    organization_id: Optional[int] = None
    contact_id: Optional[int] = None
    stage: Optional[Stage] = None
    value_cents: Optional[int] = Field(default=None, ge=0)
    probability: Optional[int] = Field(default=None, ge=0, le=100)
    close_date: Optional[date] = None


class MoveIn(BaseModel):
    stage: Stage
    index: int = Field(ge=0)


class ActivityIn(_Base):
    type: UserActivityType
    description: str = Field(min_length=1)
    occurred_at: Optional[datetime] = None
    contact_id: Optional[int] = None
    deal_id: Optional[int] = None
    follow_up_date: Optional[date] = None
    done: bool = False


class ActivityPatch(_Base):
    type: Optional[UserActivityType] = None
    description: Optional[str] = Field(default=None, min_length=1)
    occurred_at: Optional[datetime] = None
    contact_id: Optional[int] = None
    deal_id: Optional[int] = None
    follow_up_date: Optional[date] = None
    done: Optional[bool] = None
