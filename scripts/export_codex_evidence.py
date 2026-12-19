"""Export observed CommitmentOS Codex telemetry without publishing chat text."""

import csv
import hashlib
import io
import json
import subprocess
import zipfile
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SESSIONS = Path.home() / ".codex" / "sessions"
PUBLIC = ROOT / "evidence" / "codex-pack"
PRIVATE = ROOT / "evidence-local" / "codex-pack"
MAIN_THREAD = "01a278ec-8872-7d13-8649-148adb668e18"


def iso(value):
    if isinstance(value, (int, float)):
        return datetime.fromtimestamp(value, timezone.utc).isoformat()
    return value or "not available"


def write_csv(path, rows, columns):
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=columns, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def read_rollout(path):
    raw = path.read_bytes()
    records = [json.loads(line) for line in raw.splitlines() if line.strip()]
    meta = next((r["payload"] for r in records if r.get("type") == "session_meta"), None)
    return raw, records, meta


def main():
    PUBLIC.mkdir(parents=True, exist_ok=True)
    PRIVATE.mkdir(parents=True, exist_ok=True)
    source_files = []
    for path in SESSIONS.rglob("*.jsonl"):
        try:
            raw, records, meta = read_rollout(path)
        except (OSError, ValueError, KeyError):
            continue
        if meta and meta.get("cwd") == str(ROOT):
            source_files.append((path, raw, records, meta))
    source_files.sort(key=lambda item: item[0].name)
    primary = next((item for item in source_files if item[3].get("id") == MAIN_THREAD), None)
    if not primary:
        raise SystemExit("Primary CommitmentOS rollout was not found")

    captured_at = datetime.now(timezone.utc).isoformat()
    sessions = []
    guardian_totals = Counter()
    guardian_messages = []
    guardian_response_usage = []
    for path, raw, records, meta in source_files:
        usage_ids = set()
        totals = Counter()
        models = set()
        efforts = set()
        for record in records:
            if record.get("type") == "turn_context":
                context = record.get("payload") or {}
                if context.get("model"):
                    models.add(context["model"])
                if context.get("effort"):
                    efforts.add(context["effort"])
            if record.get("type") != "token_usage_record":
                continue
            payload = record.get("payload") or {}
            response_id = payload.get("response_id")
            if not response_id or response_id in usage_ids:
                continue
            usage_ids.add(response_id)
            usage = payload.get("usage") or {}
            totals.update(usage)
            if meta.get("id") != MAIN_THREAD:
                guardian_response_usage.append({
                    "session_id": meta.get("id"),
                    "timestamp_utc": record.get("timestamp"),
                    "response_id": response_id,
                    "model": payload.get("model") or "not available",
                    **{key: usage.get(key, 0) for key in (
                        "input_tokens", "cached_input_tokens", "cache_write_input_tokens",
                        "output_tokens", "reasoning_output_tokens", "total_tokens")},
                })
        is_primary = meta.get("id") == MAIN_THREAD
        if not is_primary:
            guardian_totals.update(totals)
            for record in records:
                payload = record.get("payload") or {}
                if record.get("type") != "response_item" or payload.get("type") != "message":
                    continue
                if payload.get("role") not in ("user", "assistant"):
                    continue
                detail = payload.get("internal_chat_message_metadata_passthrough") or {}
                content = payload.get("content") or []
                guardian_messages.append({
                    "session_id": meta.get("id"),
                    "timestamp_utc": iso(detail.get("create_time")) if detail.get("create_time") else record.get("timestamp"),
                    "turn_id": detail.get("turn_id") or "not available",
                    "role": payload.get("role"),
                    "text": "\n".join(part.get("text", "") for part in content
                                      if part.get("type") in ("input_text", "output_text")),
                })
        sessions.append({
            "session_id": meta.get("id"),
            "kind": "primary_chat" if is_primary else "internal_guardian_review",
            "source_file": path.name,
            "source_sha256": hashlib.sha256(raw).hexdigest(),
            "source_bytes": len(raw),
            "first_record_utc": records[0].get("timestamp") if records else None,
            "last_record_utc": records[-1].get("timestamp") if records else None,
            "record_count": len(records),
            "response_usage_records": len(usage_ids),
            "models_observed": "; ".join(sorted(models)) or "not available",
            "efforts_observed": "; ".join(sorted(efforts)) or "not available",
            "input_tokens": totals["input_tokens"],
            "cached_input_tokens": totals["cached_input_tokens"],
            "output_tokens": totals["output_tokens"],
            "reasoning_output_tokens": totals["reasoning_output_tokens"],
        })

    _, _, primary_records, _ = primary
    turn_context = {}
    starts = {}
    finishes = {}
    usage_by_turn = defaultdict(Counter)
    response_usage = []
    seen_usage = set()
    messages = []
    tool_counts = Counter()
    tool_events = []
    for record in primary_records:
        kind = record.get("type")
        payload = record.get("payload") or {}
        if kind == "turn_context":
            turn_context[payload.get("turn_id")] = payload
        elif kind == "event_msg":
            if payload.get("type") == "task_started":
                starts[payload.get("turn_id")] = payload
            elif payload.get("type") == "task_complete":
                finishes[payload.get("turn_id")] = payload
        elif kind == "token_usage_record":
            response_id = payload.get("response_id")
            if not response_id or response_id in seen_usage:
                continue
            seen_usage.add(response_id)
            turn_id = payload.get("turn_id")
            usage = payload.get("usage") or {}
            usage_by_turn[turn_id].update(usage)
            response_usage.append({
                "timestamp_utc": record.get("timestamp"),
                "turn_id": turn_id,
                "response_id": response_id,
                "model": payload.get("model") or "not available",
                **{key: usage.get(key, 0) for key in (
                    "input_tokens", "cached_input_tokens", "cache_write_input_tokens",
                    "output_tokens", "reasoning_output_tokens", "total_tokens")},
            })
        elif kind == "response_item":
            if payload.get("type") in ("custom_tool_call", "function_call"):
                tool_name = payload.get("name") or "unknown"
                tool_counts[tool_name] += 1
                detail = payload.get("internal_chat_message_metadata_passthrough") or {}
                tool_events.append({
                    "timestamp_utc": record.get("timestamp"),
                    "turn_id": detail.get("turn_id") or "not available",
                    "tool_name": tool_name,
                    "call_id": payload.get("call_id") or "not available",
                })
            if payload.get("type") != "message" or payload.get("role") not in ("user", "assistant"):
                continue
            detail = payload.get("internal_chat_message_metadata_passthrough") or {}
            content = payload.get("content") or []
            text = "\n".join(part.get("text", "") for part in content
                             if part.get("type") in ("input_text", "output_text"))
            messages.append({
                "sequence": len(messages) + 1,
                "timestamp_utc": iso(detail.get("create_time")) if detail.get("create_time") else record.get("timestamp"),
                "turn_id": detail.get("turn_id") or "not available",
                "role": payload.get("role"),
                "text": text,
            })

    turn_ids = set(turn_context) | set(starts) | set(finishes) | set(usage_by_turn)
    turns = []
    for turn_id in turn_ids:
        context = turn_context.get(turn_id) or {}
        started = starts.get(turn_id) or {}
        finished = finishes.get(turn_id) or {}
        usage = usage_by_turn[turn_id]
        turns.append({
            "turn_id": turn_id,
            "started_utc": iso(started.get("started_at")),
            "completed_utc": iso(finished.get("completed_at")),
            "status": "complete" if finished else "not recorded complete",
            "model": context.get("model") or "not available",
            "reasoning_effort": context.get("effort") or "not available",
            "duration_ms": finished.get("duration_ms", "not available"),
            "time_to_first_token_ms": finished.get("time_to_first_token_ms", "not available"),
            "user_messages": sum(m["turn_id"] == turn_id and m["role"] == "user" for m in messages),
            "assistant_messages": sum(m["turn_id"] == turn_id and m["role"] == "assistant" for m in messages),
            "response_usage_records": sum(r["turn_id"] == turn_id for r in response_usage),
            **{key: usage[key] for key in (
                "input_tokens", "cached_input_tokens", "cache_write_input_tokens",
                "output_tokens", "reasoning_output_tokens", "total_tokens")},
        })
    turns.sort(key=lambda row: row["started_utc"])

    columns = list(turns[0]) if turns else []
    write_csv(PUBLIC / "turns.csv", turns, columns)
    write_csv(PUBLIC / "response-usage.csv", response_usage, list(response_usage[0]) if response_usage else [])
    write_csv(PUBLIC / "tool-calls.csv",
              [{"tool_name": name, "observed_calls": count} for name, count in sorted(tool_counts.items())],
              ["tool_name", "observed_calls"])
    write_csv(PUBLIC / "tool-events.csv", tool_events,
              ["timestamp_utc", "turn_id", "tool_name", "call_id"])
    write_csv(PUBLIC / "sessions.csv", sessions, list(sessions[0]))
    write_csv(PUBLIC / "guardian-response-usage.csv", guardian_response_usage,
              list(guardian_response_usage[0]) if guardian_response_usage else [])
    write_csv(PUBLIC / "guardian-message-index.csv",
              [{key: message[key] for key in ("session_id", "timestamp_utc", "turn_id", "role")}
               | {"characters": len(message["text"])} for message in guardian_messages],
              ["session_id", "timestamp_utc", "turn_id", "role", "characters"])
    write_csv(PUBLIC / "message-index.csv",
              [{key: message[key] for key in ("sequence", "timestamp_utc", "turn_id", "role")}
               | {"characters": len(message["text"])} for message in messages],
              ["sequence", "timestamp_utc", "turn_id", "role", "characters"])

    log = subprocess.run(["git", "log", "--reverse", "--format=%H%x09%aI%x09%s"],
                         cwd=ROOT, check=True, capture_output=True, text=True).stdout
    commits = [dict(zip(("commit", "author_time", "subject"), line.split("\t", 2)))
               for line in log.splitlines()]
    write_csv(PUBLIC / "commits.csv", commits, ["commit", "author_time", "subject"])

    with (PRIVATE / "transcript.jsonl").open("w", encoding="utf-8") as handle:
        for message in messages:
            handle.write(json.dumps(message, ensure_ascii=False) + "\n")
    with (PRIVATE / "guardian-transcript.jsonl").open("w", encoding="utf-8") as handle:
        for message in guardian_messages:
            handle.write(json.dumps(message, ensure_ascii=False) + "\n")
    (PRIVATE / "transcript.md").unlink(missing_ok=True)
    with (PRIVATE / "transcript.txt").open("w", encoding="utf-8") as handle:
        handle.write("CommitmentOS Codex chat transcript (private)\n\n")
        handle.write("Contains user and assistant message text. Do not commit or publish without review.\n\n")
        for message in messages:
            handle.write(f"MESSAGE {message['sequence']:03d} · {message['role']} · {message['timestamp_utc']}\n\n")
            handle.write(f"Turn: {message['turn_id']}\n\n{message['text']}\n\n")

    primary_totals = Counter()
    for usage in usage_by_turn.values():
        primary_totals.update(usage)
    manifest = {
        "captured_at_utc": captured_at,
        "scope": "uncompressed local Codex rollout files whose session cwd equals the CommitmentOS repository",
        "primary_thread_id": MAIN_THREAD,
        "sessions": len(sessions),
        "guardian_sessions": len(sessions) - 1,
        "guardian_messages": len(guardian_messages),
        "guardian_response_usage_records": len(guardian_response_usage),
        "primary_messages": len(messages),
        "user_messages": sum(m["role"] == "user" for m in messages),
        "assistant_messages": sum(m["role"] == "assistant" for m in messages),
        "turns": len(turns),
        "complete_turns": sum(t["status"] == "complete" for t in turns),
        "response_usage_records": len(response_usage),
        "primary_token_totals": dict(primary_totals),
        "guardian_token_totals": dict(guardian_totals),
        "commits": len(commits),
        "excluded_from_public_pack": ["chat message text", "system/developer instructions", "tool arguments and outputs", "hidden reasoning"],
    }
    (PUBLIC / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    (PRIVATE / "README.md").write_text(
        "# Private transcript\n\nThis folder is ignored by Git. It contains the original user and assistant "
        "message text extracted from the local primary Codex rollout. It may contain personal information, "
        "private discussion, and credential references. Review and redact it before sharing. Tool outputs, "
        "system/developer messages and hidden reasoning are excluded. Guardian review messages are in a "
        "separate private JSONL file and should not be presented as direct user chat.\n",
        encoding="utf-8")
    with zipfile.ZipFile(PRIVATE / "private-transcript.zip", "w", zipfile.ZIP_DEFLATED) as archive:
        for name in ("README.md", "transcript.txt", "transcript.jsonl", "guardian-transcript.jsonl"):
            archive.write(PRIVATE / name, arcname=name)
    with zipfile.ZipFile(PRIVATE / "public-codex-evidence.zip", "w", zipfile.ZIP_DEFLATED) as archive:
        for path in sorted(PUBLIC.iterdir()):
            if path.is_file():
                archive.write(path, arcname=path.name)
    print(json.dumps(manifest, indent=2))


if __name__ == "__main__":
    main()
