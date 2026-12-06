import asyncio
from support import answer_request

question = input("고객 문의: ")
print(asyncio.run(answer_request(question)))
