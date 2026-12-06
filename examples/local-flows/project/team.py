from agents import Agent, function_tool


@function_tool
def lookup_policy(topic: str) -> str:
    """문의 주제에 해당하는 고객 안내 규정을 찾습니다."""
    policies = {"환불": "환불을 접수하려면 주문 번호가 필요합니다."}
    return policies.get(topic, "담당자에게 문의해 주세요.")


writer = Agent(
    name="답변 작성 Agent",
    instructions="필요하면 안내 규정을 조회하고 고객이 읽을 답변 초안을 작성하세요.",
    tools=[lookup_policy],
)
reviewer = Agent(
    name="환불 검토 Agent",
    instructions="환불 답변에 주문 번호 안내가 있는지 검토하고 고객에게 전달할 문장을 반환하세요.",
)
