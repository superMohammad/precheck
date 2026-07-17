"""The SSE event protocol shared by the P2 stub and the P3 agent.

The frontend consumes exactly these events over one POST+SSE stream. The `card`
event is emitted only by the assessment service (from engine output) — never
parsed from agent text — which is the structural guarantee that the card can
never disagree with the engine.

`sse()` renders an event to the `{event, data}` shape `EventSourceResponse`
accepts; `data` is camelCase JSON so the TS side consumes it directly.
"""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

from loan_server.domain.models import ChatMessage, Product, Verdict

StatusKey = Literal["salary", "balances", "rules", "docReassess"]
ChatStage = Literal["product", "amount", "tenor", "assessing", "assessed", "submitted"]


class EventModel(BaseModel):
    model_config = ConfigDict(populate_by_name=True, alias_generator=to_camel)

    event_name: str = Field(exclude=True)

    def sse(self) -> dict[str, str]:
        return {
            "event": self.event_name,
            "data": self.model_dump_json(by_alias=True, exclude={"event_name"}),
        }


class SlotsDTO(EventModel):
    event_name: str = Field(default="", exclude=True)
    product: Product | None
    amount: int | None
    tenor: int | None


class StatusEvent(EventModel):
    event_name: str = Field(default="status", exclude=True)
    key: StatusKey


class StageEvent(EventModel):
    event_name: str = Field(default="stage", exclude=True)
    stage: ChatStage
    slots: SlotsDTO


class TokenEvent(EventModel):
    event_name: str = Field(default="token", exclude=True)
    text: str


class MessageEvent(EventModel):
    event_name: str = Field(default="message", exclude=True)
    message: ChatMessage


class CardEvent(EventModel):
    event_name: str = Field(default="card", exclude=True)
    verdict: Verdict
    snapshot_hash: str
    message_id: str


class DoneEvent(EventModel):
    event_name: str = Field(default="done", exclude=True)


class ErrorEvent(EventModel):
    event_name: str = Field(default="error", exclude=True)
    code: str
    message: str
