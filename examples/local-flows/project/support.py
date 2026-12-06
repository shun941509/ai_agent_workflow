from agents import Runner
from team import reviewer, writer


async def answer_request(question: str) -> str:
    draft = await Runner.run(writer, question)
    if "환불" in question:
        reviewed = await Runner.run(reviewer, str(draft.final_output))
        return str(reviewed.final_output)
    return str(draft.final_output)
