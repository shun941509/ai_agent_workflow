import json
from openai import OpenAI
from guides import search_guides

client = OpenAI()
search_tool = {
    "type": "function",
    "function": {
        "name": "search_guides",
        "description": "도서관 이용 안내에서 질문과 관련된 내용을 찾습니다.",
        "parameters": {
            "type": "object",
            "properties": {"query": {"type": "string"}},
            "required": ["query"],
        },
    },
}


def answer_question(question):
    messages = [{"role": "user", "content": question}]
    first = client.chat.completions.create(
        model="gpt-4.1-mini", messages=messages, tools=[search_tool], parallel_tool_calls=False
    )
    reply = first.choices[0].message
    if reply.tool_calls:
        call = reply.tool_calls[0]
        arguments = json.loads(call.function.arguments)
        guide = search_guides(arguments["query"])
        messages.extend([
            reply,
            {"role": "tool", "tool_call_id": call.id, "content": guide},
        ])
        final = client.chat.completions.create(model="gpt-4.1-mini", messages=messages)
        return final.choices[0].message.content
    return reply.content


def summarize_notice(notice):
    summary = client.responses.create(model="gpt-4.1-mini", input="한 문장으로 요약하세요.\n" + notice)
    return summary.output_text
