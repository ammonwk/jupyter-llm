# Satellyte's prompts, for when this notebook is somewhere else. It only needs Python and an
# OpenRouter key (openrouter.ai/keys), in OPENROUTER_API_KEY or typed in when it asks.
import json, os, re, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
from getpass import getpass


def fill(prompt, names):
    def value(match):
        here = names[re.match(r"\w+", match[1].strip())[0]]
        for dot, index, key in re.findall(r"\.\s*(\w+)|\[\s*(-?\d+)\s*\]|\[\s*[\"']([^\"']*)[\"']\s*\]", match[1]):
            here = here[int(index)] if index else here[dot or key]
        if hasattr(here, "to_csv"):
            return here.to_csv(index=False).strip()
        return here if isinstance(here, str) else json.dumps(here, indent=2, ensure_ascii=False)

    return re.sub(r"\{\{([^{}]*)\}\}", value, prompt).strip()


def schema(kind):
    if isinstance(kind, dict):
        fields = {name: schema(k) for name, k in kind.items()}
        return {"type": "object", "properties": fields, "required": list(fields), "additionalProperties": False}
    if isinstance(kind, list):
        return {"type": "array", "items": schema(kind[0])}
    if isinstance(kind, tuple):
        return {"type": "string", "enum": list(kind)}
    if isinstance(kind, range):
        return {"type": "integer", "enum": list(kind)}
    return {"type": {str: "string", int: "integer", float: "number", bool: "boolean"}[kind]}


def ask(prompt, fields=None, model="anthropic/claude-haiku-5.5", think=False, **names):
    """One prompt, one answer. `fields` makes the answer a dict, like {"mood": ("good", "bad"), "stars": int}."""
    if not os.environ.get("OPENROUTER_API_KEY"):
        os.environ["OPENROUTER_API_KEY"] = getpass("OpenRouter key: ")
    body = {"model": model, "max_tokens": 16000 if think else 4000, "messages": [{"role": "user", "content": fill(prompt, names)}]}
    body["reasoning"] = {"enabled": think}
    if fields:
        body["response_format"] = {"type": "json_schema", "json_schema": {"name": "answer", "strict": True, "schema": schema(fields)}}
        body["provider"] = {"require_parameters": True}
    for wait in (2, 6, 18, None):
        headers = {"Authorization": "Bearer " + os.environ["OPENROUTER_API_KEY"], "Content-Type": "application/json"}
        url = os.environ.get("OPENROUTER_URL", "https://openrouter.ai/api/v1") + "/chat/completions"
        try:
            with urllib.request.urlopen(urllib.request.Request(url, json.dumps(body).encode(), headers)) as reply:
                text = json.load(reply)["choices"][0]["message"]["content"].strip()
                return json.loads(text[text.index("{") : text.rindex("}") + 1]) if fields else text
        except urllib.error.HTTPError as error:
            said = error.read().decode()
            if error.code == 400 and "mandatory" in said:
                body["reasoning"] = {"effort": "low"}
            elif wait is None or error.code not in (408, 429, 500, 502, 503):
                raise RuntimeError(said) from None
            else:
                time.sleep(wait)


def ask_each(items, name, prompt, **options):
    """The same prompt for each one of a list, a few at a time. `name` is what the prompt calls it."""
    items = items.to_dict("records") if hasattr(items, "to_dict") else items
    with ThreadPoolExecutor(6) as pool:
        return list(pool.map(lambda item: ask(prompt, **options, **{name: item}), items))
