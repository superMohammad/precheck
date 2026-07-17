"""Pure domain layer: contract models, money math, rulebook, engine, snapshot.

No I/O, no LLM, no framework imports beyond Pydantic. Everything here is
deterministic and mirrors the TypeScript contract in
`loan-assistant/src/domain/types.ts`.
"""
