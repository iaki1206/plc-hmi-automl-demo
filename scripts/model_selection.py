"""Simple Ollama model selection helper for task-specific prompt generation."""

from pathlib import Path

import ollama


def select_model(context: str | None = None) -> str:
    """Select the most suitable Ollama model based on context."""
    models = {
        "general": "qwen3.6:35b",
        "text-generation": "qwen3.6:35b",
        "analysis": "deepseek-r1:32b",
        "problem-solving": "deepseek-r1:32b",
        "python": "qwopus3.5-27Bv3",
        "coding": "qwopus3.5-27Bv3",
    }

    if any(Path(".").glob("*.py")):
        return models["coding"]

    if context:
        normalized = context.lower().strip()
        if "problem-solving" in normalized:
            return models["analysis"]
        if normalized in models:
            return models[normalized]

    return models["general"]


def generate_response(prompt: str, context: str | None = None) -> str | None:
    """Generate a response using the selected Ollama model."""
    model = select_model(context)
    try:
        ollama_response = ollama.generate(model=model, prompt=prompt, stream=False)
        return ollama_response.get("response")
    except (ollama.RequestError, ollama.ResponseError) as error:
        print(f"Ollama error: {error}")
        return None


if __name__ == "__main__":
    user_prompt = input("Enter your prompt: ")
    user_context = input("Enter context (leave blank for default): ") or "general"
    result = generate_response(user_prompt, user_context)
    if result is not None:
        print("\nResponse:")
        print(result[:500])
