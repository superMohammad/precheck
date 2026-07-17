"""ChatOllama model factory and the minimal model protocol the loop needs.

Kept tiny and injectable: the agent loop depends only on `ChatModel.invoke`, so
tests pass a fake model with scripted tool calls and no Ollama is required.
"""

from typing import Protocol, cast

from langchain_core.messages import BaseMessage
from langchain_ollama import ChatOllama

from loan_server.agent.tools import TOOL_SCHEMAS
from loan_server.config import Settings

TEMPERATURE = 0.2

# Ollama unloads an idle model after 5 minutes by default; the reload costs tens
# of seconds and lands on whoever sends the next chat message. Pin it resident.
# Seconds as an int: a str is parsed as a Go duration and needs a unit.
KEEP_ALIVE = -1

# The transcript is one short loan request plus five tool schemas; the model's
# 32k default only inflates the KV cache.
NUM_CTX = 8192


class ChatModel(Protocol):
    def invoke(self, messages: list[BaseMessage]) -> BaseMessage: ...


def build_model(settings: Settings) -> ChatModel:
    model = ChatOllama(
        model=settings.ollama_model,
        base_url=settings.ollama_base_url,
        temperature=TEMPERATURE,
        keep_alive=KEEP_ALIVE,
        num_ctx=NUM_CTX,
    )
    return cast(ChatModel, model.bind_tools(TOOL_SCHEMAS))
