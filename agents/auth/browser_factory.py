"""
Shared browser and LLM factory used by all agents.

Browser: loads auth_state.json cookies when present, otherwise guest session.
LLM:     reads BROWSER_USE_MODEL from .env — defaults to "bu-1-0".

Supported model values
----------------------
BrowserUse credits (uses BROWSER_USE_API_KEY):
  bu-1-0            fast, cost-effective (default)
  bu-2-0            premium

Other providers (requires their own API key in .env):
  claude-sonnet-4-6         → set ANTHROPIC_API_KEY, pip install langchain-anthropic
  gpt-4o                    → set OPENAI_API_KEY,    pip install langchain-openai
  gemini-flash-latest       → set GOOGLE_API_KEY,    pip install langchain-google-genai
"""

import os
from pathlib import Path
from browser_use import Browser, ChatBrowserUse

AUTH_STATE_PATH = Path(__file__).parent / "auth_state.json"

_ANTHROPIC_MODELS = {"claude"}
_OPENAI_MODELS    = {"gpt", "o1", "o3"}
_GOOGLE_MODELS    = {"gemini"}


def make_llm():
    """
    Return an LLM instance based on BROWSER_USE_MODEL in .env.
    Defaults to ChatBrowserUse(model="bu-1-0").
    """
    model = os.environ.get("BROWSER_USE_MODEL", "bu-1-0").strip()

    if model.startswith("bu-"):
        print(f"[model] ChatBrowserUse — {model}")
        return ChatBrowserUse(model=model)

    if any(model.startswith(prefix) for prefix in _ANTHROPIC_MODELS):
        from langchain_anthropic import ChatAnthropic
        print(f"[model] Anthropic — {model}")
        return ChatAnthropic(model=model)

    if any(model.startswith(prefix) for prefix in _OPENAI_MODELS):
        from langchain_openai import ChatOpenAI
        print(f"[model] OpenAI — {model}")
        return ChatOpenAI(model=model)

    if any(model.startswith(prefix) for prefix in _GOOGLE_MODELS):
        from langchain_google_genai import ChatGoogleGenerativeAI
        print(f"[model] Google — {model}")
        return ChatGoogleGenerativeAI(model=model)

    # unknown — try passing straight to ChatBrowserUse and let it error clearly
    print(f"[model] Unknown model '{model}' — passing to ChatBrowserUse")
    return ChatBrowserUse(model=model)


def make_browser(headless: bool = True) -> Browser:
    """
    Return a Browser configured with saved auth state when available.

    Args:
        headless: Run without a visible window. Default True for server/CI runs.
                  Set False locally if you want to watch the agent work.
    """
    if AUTH_STATE_PATH.exists():
        print(f"[auth] Loading session from {AUTH_STATE_PATH}")
        return Browser(headless=headless, storage_state=str(AUTH_STATE_PATH))

    print("[auth] No auth_state.json found — running as guest.")
    print("[auth] Run agents/auth/setup_auth.py to enable authenticated sessions.")
    return Browser(headless=headless)
