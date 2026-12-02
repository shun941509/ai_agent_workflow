import { ExternalLink } from 'lucide-react';
import { inspectionStarterPage } from '../../domain/inspection-starter-page';

export function LessonExerciseLink({lessonId}: {lessonId:string}) {
  let page = inspectionStarterPage(lessonId);
  let label = '장비 반납 기초 실습 열기';
  if (lessonId === 'equipment-inspection-web') {
    page = 'equipment-inspection.html';
    label = '검수 알림 실습 열기';
  } else if (lessonId === 'equipment-inspection-recovery') {
    page = 'equipment-inspection-recovery.html';
    label = '검수 알림 복구 실습 열기';
  } else if (lessonId === 'release-review-cycle') {
    page = 'booking-memo.html';
    label = '예약 메모 검증 실습 열기';
  } else if (lessonId === 'management-report') {
    page = 'management-report';
    label = '경영 보고·발표 생성기 열기';
  } else if (lessonId === 'data-presentation') {
    page = 'data-presentation';
    label = '발표 자료 만들기 열기';
  }
  if (!page) return null;
  return <p><a className="btn" href={'/examples/' + page} target="_blank" rel="noopener">
    <ExternalLink size={16} aria-hidden="true" />{label} (새 창)
  </a></p>;
}
