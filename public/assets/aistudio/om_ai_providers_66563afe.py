"""
OM - AI Action Assistant
Shared multi-provider AI layer (Anthropic Claude, Google Gemini, OpenAI).

Used by both server.py (local / self-hosted) and api/index.py (Vercel).
Pure standard library: no extra dependencies required.

Design goals
  * Claude (Anthropic) is a first-class provider next to Gemini and OpenAI.
  * Never fail silently: every provider error is collected (with secrets
    stripped) and returned so the UI can show the real reason.
  * Model IDs are configurable via environment variables and fall back through
    a chain, so a retired model returns a clear error instead of a dead agent.
"""

import json
import os
import re
import urllib.error
import urllib.request

# --------------------------------------------------------------------------
# Defaults (override with environment variables)
# --------------------------------------------------------------------------
ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages"
ANTHROPIC_VERSION = "2023-06-01"
DEFAULT_CLAUDE_MODELS = ["claude-sonnet-5-5", "claude-haiku-5-5"]

GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models"
DEFAULT_GEMINI_MODELS = ["gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3-flash-preview"]

OPENAI_API_URL = "https://api.openai.com/v1/chat/completions"
DEFAULT_OPENAI_MODELS = ["gpt-4o-mini"]

# Retired Gemini models that older settings / env files may still reference.
LEGACY_GEMINI_MODELS = {
    "gemini-1.5-flash", "gemini-1.5-flash-8b", "gemini-1.5-pro",
    "gemini-2.0-flash", "gemini-2.0-flash-001", "gemini-2.0-flash-lite",
    "gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.5-pro",
}

MAX_OUTPUT_TOKENS = 4096
HISTORY_LIMIT = 8
REQUEST_TIMEOUT = int(os.environ.get("AI_TIMEOUT_SECONDS", "25") or 25)

_SECRET_PATTERNS = [
    (re.compile(r"sk-ant-[A-Za-z0-9_\-]{10,}"), "[REDACTED_KEY]"),
    (re.compile(r"sk-[A-Za-z0-9_\-]{16,}"), "[REDACTED_KEY]"),
    (re.compile(r"AIzaSy[A-Za-z0-9_\-]{20,}"), "[REDACTED_KEY]"),
    (re.compile(r"(key=)[^&\s\"']+"), r"\1[REDACTED_KEY]"),
]


def redact(text):
    """Strip anything that looks like an API key from a string."""
    text = str(text or "")
    for pattern, repl in _SECRET_PATTERNS:
        text = pattern.sub(repl, text)
    return text


# --------------------------------------------------------------------------
# Response style contract (appended LAST to every system prompt so it wins)
# --------------------------------------------------------------------------
def direct_answer_rules(voice=False):
    rules = (
        "RESPONSE RULES (highest priority, override everything above):\n"
        "1. Do exactly what the user asked, immediately. Asked for code -> output the complete, working code first "
        "in a fenced block with a language tag. Asked for content (story, email, essay, resume, plan, caption, poem...) "
        "-> write the finished content itself.\n"
        "2. NO meta-analysis. Never describe your approach, never restate the request, never write 'Intent Recognition', "
        "'Think/Plan/Act', 'Here is what I will do', or closing lines like 'Let me know if you need anything else'.\n"
        "3. NEVER ask clarifying questions. If something is ambiguous pick the most reasonable interpretation, complete "
        "the task, and add at most ONE short last line starting with 'Assumed:'.\n"
        "4. Simple or casual questions get short, natural answers (1-3 sentences). Long output only for code, documents and stories.\n"
        "5. Reply in the user's language (English, Hindi, or Hinglish).\n"
        "6. Use clean Markdown. Never claim to have performed actions you cannot perform (calls, device settings, browsing)."
    )
    if voice:
        rules += "\n7. VOICE CONVERSATION: answer in 1-3 short spoken sentences (max ~40 words), plain text, no markdown, no code unless explicitly asked."
    return rules


# --------------------------------------------------------------------------
# Key / provider resolution
# --------------------------------------------------------------------------
def detect_provider_from_key(key):
    """Return 'claude', 'gemini', 'openai' or '' based on the key prefix."""
    key = (key or "").strip()
    if key.startswith("sk-ant-"):
        return "claude"
    if key.startswith("AIzaSy"):
        return "gemini"
    if key.startswith("sk-"):
        return "openai"
    return ""


def _first_env(*names):
    for name in names:
        value = (os.environ.get(name) or "").strip()
        if value:
            return value
    return ""


def resolve_provider_keys(client_key="", provider_hint=""):
    """
    Collect every usable key. Returns a dict {'claude': key, 'gemini': key, 'openai': key}
    containing only the providers that have a key.

    Priority per provider: key sent by the browser (Settings) > server env vars.
    The generic AI_API_KEY is routed by AI_PROVIDER or by its prefix.
    """
    keys = {}

    env_claude = _first_env("ANTHROPIC_API_KEY", "CLAUDE_API_KEY")
    env_gemini = _first_env("GEMINI_API_KEY", "NEXUS_API_KEY")
    env_openai = _first_env("OPENAI_API_KEY")

    generic = _first_env("AI_API_KEY")
    if generic:
        target = (os.environ.get("AI_PROVIDER") or "").strip().lower() or detect_provider_from_key(generic)
        if target in ("claude", "anthropic") and not env_claude:
            env_claude = generic
        elif target == "gemini" and not env_gemini:
            env_gemini = generic
        elif target == "openai" and not env_openai:
            env_openai = generic

    if env_claude:
        keys["claude"] = env_claude
    if env_gemini:
        keys["gemini"] = env_gemini
    if env_openai:
        keys["openai"] = env_openai

    client_key = (client_key or "").strip()
    if client_key and client_key != "om_web":
        detected = detect_provider_from_key(client_key)
        if not detected and len(client_key) > 25:
            # Unknown prefix: assume the provider named by the caller / Gemini (legacy behaviour).
            detected = {"anthropic": "claude"}.get((provider_hint or "").lower(), (provider_hint or "").lower())
            if detected not in ("claude", "gemini", "openai"):
                detected = "gemini"
        if detected:
            keys[detected] = client_key

    return keys


def provider_order(keys, preferred=""):
    """Order in which configured providers are tried."""
    preferred = (preferred or os.environ.get("AI_PROVIDER") or "").strip().lower()
    if preferred == "anthropic":
        preferred = "claude"
    default_order = ["claude", "gemini", "openai"]
    order = []
    if preferred in default_order:
        order.append(preferred)
    order.extend(p for p in default_order if p not in order)
    return [p for p in order if p in keys]


def configured_providers():
    """Which providers have a server-side key (for /api/health)."""
    keys = resolve_provider_keys("")
    return {
        "claude": "claude" in keys,
        "gemini": "gemini" in keys,
        "openai": "openai" in keys,
    }


# --------------------------------------------------------------------------
# Conversation helpers
# --------------------------------------------------------------------------
def normalize_history(history, current_prompt, limit=HISTORY_LIMIT):
    """
    Clean the client-supplied history:
      * keep only dict items with non-empty text
      * map roles to 'user' / 'assistant'
      * drop a trailing user turn that duplicates the current prompt
      * merge consecutive same-role turns (Claude & Gemini both prefer alternation)
      * guarantee the list starts with a user turn
    Returns a list of {'role': 'user'|'assistant', 'text': str}.
    """
    cleaned = []
    if isinstance(history, list):
        for item in history[-(limit + 2):]:
            if not isinstance(item, dict):
                continue
            text = item.get("text")
            if not isinstance(text, str) or not text.strip():
                continue
            role = "assistant" if item.get("role") in ("model", "assistant") else "user"
            cleaned.append({"role": role, "text": text.strip()})

    cur = (current_prompt or "").strip()
    if cleaned and cleaned[-1]["role"] == "user" and cleaned[-1]["text"] == cur:
        cleaned.pop()

    merged = []
    for turn in cleaned:
        if merged and merged[-1]["role"] == turn["role"]:
            merged[-1]["text"] += "\n\n" + turn["text"]
        else:
            merged.append(dict(turn))

    while merged and merged[0]["role"] != "user":
        merged.pop(0)
    # The current prompt is appended as a user turn, so history must end on assistant.
    while merged and merged[-1]["role"] == "user":
        merged.pop()

    return merged[-limit:]


def _post_json(url, payload, headers, timeout=REQUEST_TIMEOUT):
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        try:
            body = exc.read().decode("utf-8", "replace")
        except Exception:
            body = ""
        raise ProviderError(exc.code, _extract_error_message(body) or exc.reason)
    except urllib.error.URLError as exc:
        raise ProviderError(0, f"Network error: {exc.reason}")
    except TimeoutError:
        raise ProviderError(0, "Request timed out")
    except Exception as exc:  # JSON decode errors etc.
        raise ProviderError(0, str(exc))


def _extract_error_message(body):
    try:
        data = json.loads(body)
        err = data.get("error", data)
        if isinstance(err, dict):
            return str(err.get("message") or err)[:300]
        return str(err)[:300]
    except Exception:
        return (body or "")[:300]


class ProviderError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status
        self.message = message

    def __str__(self):
        return f"HTTP {self.status}: {self.message}" if self.status else self.message


# --------------------------------------------------------------------------
# Provider calls
# --------------------------------------------------------------------------
def _claude_models():
    custom = _first_env("CLAUDE_MODEL", "ANTHROPIC_MODEL")
    models = [custom] if custom else []
    models.extend(m for m in DEFAULT_CLAUDE_MODELS if m not in models)
    return models


def call_claude(key, system_prompt, history, user_text, image_parts=None, model_override=""):
    """Anthropic Messages API. image_parts: [{'mime': 'image/png', 'data': '<base64>'}]"""
    messages = [
        {"role": t["role"], "content": t["text"]} for t in history
    ]
    content = [{"type": "text", "text": user_text}]
    for img in image_parts or []:
        if img.get("data"):
            content.insert(0, {
                "type": "image",
                "source": {"type": "base64", "media_type": img.get("mime") or "image/png", "data": img["data"]},
            })
    messages.append({"role": "user", "content": content if len(content) > 1 else user_text})

    models = [model_override] if model_override else []
    models.extend(m for m in _claude_models() if m not in models)

    last_err = None
    for model in models:
        payload = {
            "model": model,
            "max_tokens": MAX_OUTPUT_TOKENS,
            "system": system_prompt,
            "messages": messages,
        }
        headers = {
            "Content-Type": "application/json",
            "x-api-key": key,
            "anthropic-version": ANTHROPIC_VERSION,
        }
        try:
            _, data = _post_json(ANTHROPIC_API_URL, payload, headers)
            text = "".join(
                b.get("text", "") for b in data.get("content", []) if b.get("type") == "text"
            ).strip()
            if not text:
                raise ProviderError(0, f"Empty response (stop_reason={data.get('stop_reason')})")
            return text, f"Anthropic Claude ({model})"
        except ProviderError as exc:
            last_err = exc
            # Bad key / quota / permission: trying another model will not help.
            if exc.status in (401, 403, 429):
                break
            continue
    raise last_err or ProviderError(0, "Claude request failed")


def _gemini_models(model_override=""):
    custom = model_override or _first_env("GEMINI_MODEL", "AI_MODEL" if (os.environ.get("AI_PROVIDER") or "gemini").lower() == "gemini" else "")
    models = []
    if custom and custom not in LEGACY_GEMINI_MODELS and custom.startswith("gemini-"):
        models.append(custom)
    models.extend(m for m in DEFAULT_GEMINI_MODELS if m not in models)
    return models


def call_gemini(key, system_prompt, history, user_text, image_parts=None, model_override=""):
    contents = [
        {"role": "model" if t["role"] == "assistant" else "user", "parts": [{"text": t["text"]}]}
        for t in history
    ]
    parts = [{"text": user_text}]
    for img in image_parts or []:
        if img.get("data"):
            parts.append({"inline_data": {"mime_type": img.get("mime") or "image/png", "data": img["data"]}})
    contents.append({"role": "user", "parts": parts})

    last_err = None
    for model in _gemini_models(model_override):
        payload = {
            "contents": contents,
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "generationConfig": {"maxOutputTokens": MAX_OUTPUT_TOKENS},
        }
        headers = {"Content-Type": "application/json", "x-goog-api-key": key}
        try:
            _, data = _post_json(f"{GEMINI_API_BASE}/{model}:generateContent", payload, headers)
            candidates = data.get("candidates") or []
            if not candidates:
                block = (data.get("promptFeedback") or {}).get("blockReason")
                raise ProviderError(0, f"No candidates returned{' (blocked: ' + block + ')' if block else ''}")
            parts_out = (candidates[0].get("content") or {}).get("parts") or []
            text = "".join(p.get("text", "") for p in parts_out if not p.get("thought")).strip()
            if not text:
                raise ProviderError(0, f"Empty response (finishReason={candidates[0].get('finishReason')})")
            return text, f"Google Gemini ({model})"
        except ProviderError as exc:
            last_err = exc
            if exc.status in (401, 403, 429):
                break
            continue  # 404 retired model / 400 / 5xx: try the next model in the chain
    raise last_err or ProviderError(0, "Gemini request failed")


def call_openai(key, system_prompt, history, user_text, image_parts=None, model_override=""):
    messages = [{"role": "system", "content": system_prompt}]
    messages.extend({"role": t["role"], "content": t["text"]} for t in history)
    if image_parts:
        content = [{"type": "text", "text": user_text}]
        for img in image_parts:
            if img.get("data"):
                content.append({
                    "type": "image_url",
                    "image_url": {"url": f"data:{img.get('mime') or 'image/png'};base64,{img['data']}"},
                })
        messages.append({"role": "user", "content": content})
    else:
        messages.append({"role": "user", "content": user_text})

    custom = model_override or _first_env("OPENAI_MODEL", "AI_MODEL" if (os.environ.get("AI_PROVIDER") or "").lower() == "openai" else "")
    models = [custom] if custom else []
    models.extend(m for m in DEFAULT_OPENAI_MODELS if m not in models)

    last_err = None
    for model in models:
        headers = {"Content-Type": "application/json", "Authorization": f"Bearer {key}"}
        try:
            _, data = _post_json(OPENAI_API_URL, {"model": model, "messages": messages}, headers)
            text = ((data.get("choices") or [{}])[0].get("message") or {}).get("content") or ""
            if not text.strip():
                raise ProviderError(0, "Empty response")
            return text.strip(), f"OpenAI ({model})"
        except ProviderError as exc:
            last_err = exc
            if exc.status in (401, 403, 429):
                break
            continue
    raise last_err or ProviderError(0, "OpenAI request failed")


_CALLERS = {"claude": call_claude, "gemini": call_gemini, "openai": call_openai}
PROVIDER_LABELS = {"claude": "Claude", "gemini": "Gemini", "openai": "OpenAI"}


def generate(system_prompt, history, user_text, client_key="", preferred="",
             image_parts=None, model_override=""):
    """
    Try every configured provider in order.

    Returns a dict:
      {'text': str|None, 'provider': 'claude'|..|None, 'label': str,
       'errors': [{'provider', 'message'}], 'configured': [providers tried]}
    """
    keys = resolve_provider_keys(client_key, preferred)
    order = provider_order(keys, preferred)
    errors = []
    for provider in order:
        try:
            text, label = _CALLERS[provider](
                keys[provider], system_prompt, history, user_text, image_parts,
                model_override if provider == detect_override_provider(model_override) else "",
            )
            return {"text": text, "provider": provider, "label": label, "errors": errors, "configured": order}
        except ProviderError as exc:
            errors.append({"provider": provider, "message": redact(str(exc))})
        except Exception as exc:  # never let a provider bug crash the request
            errors.append({"provider": provider, "message": redact(f"Unexpected error: {exc}")})
    return {"text": None, "provider": None, "label": "", "errors": errors, "configured": order}


def detect_override_provider(model_name):
    name = (model_name or "").lower()
    if name.startswith("claude"):
        return "claude"
    if name.startswith("gemini"):
        return "gemini"
    if name.startswith(("gpt", "o1", "o3", "o4")):
        return "openai"
    return ""


def format_provider_errors(errors):
    """Human readable bullet list for the chat UI."""
    if not errors:
        return ""
    lines = [f"* **{PROVIDER_LABELS.get(e['provider'], e['provider'])}**: {e['message']}" for e in errors]
    return "\n".join(lines)
