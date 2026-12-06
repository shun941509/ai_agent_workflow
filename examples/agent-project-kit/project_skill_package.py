"""Add the pinned OpenCode runner, command and Agent to a project distribution."""

import json
from pathlib import Path

KIT = Path(__file__).resolve().parent


def utf8_config(data):
    return (json.dumps(data, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


def agent_entries(name, output):
    """Return immutable distribution defaults, including when rebuilt from an extracted ZIP."""
    action = KIT / "skill-action.mjs"
    if not action.is_file():
        action = KIT.parent / "opencode-workflow-map" / "skill-action.mjs"
    provider = "workflow-local"
    model = "qwen3:8b"
    config = {
        "enabled_providers": [provider],
        "provider": {provider: {
            "npm": "@ai-sdk/openai-compatible",
            "name": "이 PC의 모델",
            "options": {"baseURL": "http://127.0.0.1:11434/v1", "apiKey": "local"},
            "models": {model: {"name": model, "tool_call": True, "limit": {"context": 32768, "output": 4096}}},
        }},
        "model": f"{provider}/{model}",
        "small_model": f"{provider}/{model}",
        "default_agent": "project-builder",
        "plugin": ["./project-skill-runner.mjs"],
        "share": "disabled",
        "autoupdate": False,
    }
    agent = f"""---
description: {name} Skill을 사용해 로컬 프로젝트 ZIP을 만드는 Agent
mode: primary
permission:
  "*": deny
  skill:
    "*": deny
    {name}: allow
---
/{name} 요청에서 skill 도구로 {name} Skill을 불러오세요. Skill이 반환한 실제 output 경로 또는 실패 이유를 한국어로 안내하세요.
"""
    # With no positional placeholder, OpenCode appends the raw command arguments.
    # This slot exceeds the maximum array length and expands to empty. The hook
    # alone reads the input path after command expansion.
    command = f"""---
description: {name} Skill로 프로젝트 ZIP을 만듭니다.
agent: project-builder
subtask: false
---
skill 도구로 {name} Skill을 불러오고 결과를 알려 주세요. $4294967296
"""
    return {
        ".opencode/agents/project-builder.md": agent.encode("utf-8"),
        f".opencode/commands/{name}.md": command.encode("utf-8"),
        "opencode.json": utf8_config(config),
        "project-skill.json": utf8_config({"name": name, "output": "output/" + output}),
        "project-skill-runner.mjs": (KIT / "project-skill-runner.mjs").read_bytes(),
        "project_skill_package.py": Path(__file__).read_bytes(),
        "skill-action.mjs": action.read_bytes(),
    }
