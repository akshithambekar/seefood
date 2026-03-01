"""
Shared browser and LLM factory used by all agents.

Browser: loads auth_state.json cookies when present, otherwise guest session.
LLM:     reads BROWSER_USE_MODEL from .env — defaults to "bu-1-0".

Supported model values
----------------------
BrowserUse credits (uses BROWSER_USE_API_KEY):
  bu-1-0            fast, cost-effective (default)
  bu-2-0            premium

Groq (uses GROQ_API_KEY):
  meta-llama/llama-4-maverick-17b-128e-instruct   fast, free tier available

Other providers (requires their own API key in .env):
  claude-sonnet-4-6         → set ANTHROPIC_API_KEY, pip install langchain-anthropic
  gpt-4o                    → set OPENAI_API_KEY,    pip install langchain-openai
  gemini-flash-lite-latest  → set GOOGLE_API_KEY
"""

import os
import sys
from pathlib import Path
from browser_use import BrowserProfile, ChatBrowserUse, ChatGroq, ChatGoogle

# Auto-detect: run headless on Linux servers that have no display (Railway/Docker).
# Can be overridden explicitly via HEADLESS=true or HEADLESS=false env var.
_headless_env = os.environ.get("HEADLESS", "").lower()
if _headless_env in ("1", "true", "yes"):
    _DEFAULT_HEADLESS = True
elif _headless_env in ("0", "false", "no"):
    _DEFAULT_HEADLESS = False
else:
    # Auto: headless when on Linux without a display server
    _DEFAULT_HEADLESS = sys.platform.startswith("linux") and not os.environ.get("DISPLAY")

AUTH_STATE_PATH = Path(__file__).parent / "auth_state.json"

_ANTHROPIC_MODELS = {"claude"}
_OPENAI_MODELS    = {"gpt", "o1", "o3"}
_GOOGLE_MODELS    = {"gemini"}
_GROQ_MODELS      = {"meta-llama", "mixtral", "llama"}


def make_llm():
    """
    Return an LLM instance based on BROWSER_USE_MODEL in .env.
    Defaults to ChatBrowserUse(model="bu-1-0").
    """
    model = os.environ.get("BROWSER_USE_MODEL", "bu-1-0").strip()

    if model.startswith("bu-"):
        print(f"[model] ChatBrowserUse — {model}")
        return ChatBrowserUse(model=model)

    if any(model.startswith(prefix) for prefix in _GROQ_MODELS):
        print(f"[model] Groq — {model}")
        return ChatGroq(model=model, temperature=0.0)

    if any(model.startswith(prefix) for prefix in _ANTHROPIC_MODELS):
        from langchain_anthropic import ChatAnthropic
        print(f"[model] Anthropic — {model}")
        return ChatAnthropic(model=model)

    if any(model.startswith(prefix) for prefix in _OPENAI_MODELS):
        from langchain_openai import ChatOpenAI
        print(f"[model] OpenAI — {model}")
        return ChatOpenAI(model=model)

    if any(model.startswith(prefix) for prefix in _GOOGLE_MODELS):
        print(f"[model] Google — {model}")
        return ChatGoogle(model=model)

    # unknown — try passing straight to ChatBrowserUse and let it error clearly
    print(f"[model] Unknown model '{model}' — passing to ChatBrowserUse")
    return ChatBrowserUse(model=model)


def make_browser_profile() -> BrowserProfile:
    """
    Return a BrowserProfile configured with speed settings and saved auth state
    when available.
    """
    kwargs = dict(
        minimum_wait_page_load_time=2,
        wait_between_actions=0.1,
        headless=_DEFAULT_HEADLESS,
    )
    if AUTH_STATE_PATH.exists():
        print(f"[auth] Loading session from {AUTH_STATE_PATH}")
        kwargs["storage_state"] = str(AUTH_STATE_PATH)
    else:
        print("[auth] No auth_state.json found — running as guest.")
        print("[auth] Run agents/auth/setup_auth.py to enable authenticated sessions.")
    return BrowserProfile(**kwargs)
