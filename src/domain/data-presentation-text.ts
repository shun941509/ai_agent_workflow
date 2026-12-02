export type SlideTextField = 'title' | 'message';

export function assertPresentationOutline(title:string,cards:readonly {title:string}[]):void {
  if (!title.trim() || cards.length===0) throw Error('표지 제목과 발표할 장을 확인하세요.');
  const missingTitle = cards.findIndex(card => !card.title.trim());
  if (missingTitle>=0) throw Error(`${missingTitle+2}장의 제목을 입력하세요.`);
}

