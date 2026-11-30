// 후보 C의 예약 메모 제출 처리. sendSave는 저장 요청을 보냅니다.
export async function submitBooking(rawMemo, sendSave) {
  const memo = rawMemo.trim();
  const error = memo.length === 0 ? '메모를 입력해 주세요' : '';
  await sendSave(memo);
  return {error};
}
