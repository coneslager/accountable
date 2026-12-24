from fastapi import APIRouter

from .. import clock
from ..services.deals import STAGES

router = APIRouter()


@router.get("/meta")
def meta() -> dict:
    return {
        "stages": STAGES,
        "statuses": [
            {"key": "lead", "label": "Lead"},
            {"key": "qualified", "label": "Qualified"},
            {"key": "customer", "label": "Customer"},
        ],
        "activity_types": [
            {"key": "note", "label": "Note", "user": True},
            {"key": "call", "label": "Call", "user": True},
            {"key": "email", "label": "Email", "user": True},
            {"key": "stage_change", "label": "Stage change", "user": False},
        ],
        "today": clock.today().isoformat(),
    }
