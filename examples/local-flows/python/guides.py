def search_guides(query):
    guides = {"대출": "회원은 최대 5권까지 대출할 수 있습니다.", "운영": "평일 오전 9시에 엽니다."}
    return next((text for word, text in guides.items() if word in query), "관련 안내가 없습니다.")
