/**
 * @fileName portal-service.js
 * @description 일반사용자 업무 화면의 검증·응답 변환·운영 API 연결과 별도 미리보기 상태를 관리한다.
 * @see pages/myw, pages/apr, pages/cmn, pages/doc 화면
 * @중요기능 일정·결재·공지·게시판·공유문서 운영 연결, 그 밖의 기능은 미리보기 또는 준비 안내
 * @dependencies ../../common/validate.js, ../../core/auth/session.js, ../../common/date.js
 *               ../../config/constants.js
 * @연계API platform/approvals, portal/notices, portal/boards, portal/schedules, portal/documents, portal/library
 * @history 2026.11.16 전자결재 운영 API 어댑터 연결
 * @history 2026.11.18 사용자 공지 서버 페이징 추가, 기존 대시보드 목록 계약 유지
 * @history 2026.11.21 업무별 운영 API 구성을 내부 함수로 분리, 외부 서비스 계약 유지
 */
import { hasMaxLength, isRequired } from '../../common/validate.js'
import { getSession } from '../../core/auth/session.js'
import { formatDate, todayKey } from '../../common/date.js'
import { SERVICE_UNAVAILABLE_MESSAGE } from '../../config/constants.js'
import { previewMeetingEvents } from '../calendar/meeting-service.js'
import { createApiCall } from '../../common/api-response.js'

export const NOT_CONNECTED = SERVICE_UNAVAILABLE_MESSAGE

export const APPROVAL_TYPES = Object.freeze([
  { value: 'AUTH', label: '권한 신청' },
  { value: 'WORK', label: '업무 요청' },
  { value: 'ETC', label: '기타' },
])
// [변경 2026.12.23] 서버 문서 유형 중 기안 작성 목록(APPROVAL_TYPES)에 없는 값의 표시 이름. 결재 현황·신청 이력 화면이 코드값 대신 한글을 보여 준다.
export const APPROVAL_EXTRA_TYPE_LABELS = Object.freeze({ EXPENSE: '지출', GENERAL: '일반', NOTICE: '공지' })
export const APPROVAL_STATUSES = Object.freeze([
  { value: 'DRAFT', label: '임시저장' },
  { value: 'PROGRESS', label: '진행중' },
  { value: 'APPROVED', label: '승인완료' },
  { value: 'REJECTED', label: '반려' },
  { value: 'CANCEL', label: '회수' },
])
const NOTICE_AUTHOR = '관리자'
const NOTICE_FETCH_SIZE = 100 // 대시보드 등 기존 목록 호출의 조회 상한
export const NOTICE_CATEGORIES = Object.freeze(['전체 공지', '시스템', '인사', '보안'])
export const MESSAGE_TYPES = Object.freeze([
  { value: 'APPROVAL', label: '결재' },
  { value: 'NOTICE', label: '공지' },
  { value: 'BOARD', label: '게시판' },
  { value: 'LEAVE', label: '근태·휴가' },
  { value: 'SERVICE', label: '서비스 요청' },
  { value: 'SYSTEM', label: '시스템', configurable: false }, // 시스템 알림은 수신 설정 대상이 아니다(서버 설정 코드와 동일)
])
export const MESSAGE_CHANNELS = Object.freeze([
  { value: 'web', label: '화면 알림' },
  { value: 'mail', label: '이메일' },
])
// 화면의 사전 검증 기준이다. MIME·저장 경로·최종 업로드 허용 여부는 서버에서 검증해야 한다.
export const ALLOWED_EXTENSIONS = Object.freeze(['pdf', 'docx', 'xlsx', 'pptx', 'hwp', 'txt', 'png', 'jpg'])
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z\d]).{9,20}$/
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_PATTERN = /^01[016789]-\d{3,4}-\d{4}$/

const DIRECTORY = Object.freeze([
  { id: 1001, name: '김민준', dept: '개발팀', position: '팀장' },
  { id: 1002, name: '이서연', dept: '운영팀', position: '과장' },
  { id: 1003, name: '박지훈', dept: '개발팀', position: '대리' },
  { id: 1004, name: '최유진', dept: '보안팀', position: '부장' },
  { id: 1005, name: '정하늘', dept: '인사팀', position: '차장' },
])

/**
 * @name validatePassword
 * @param {Object} input - 현재·새 비밀번호와 확인값
 * @param {string} [loginId] - 로그인 ID(포함 금지)
 * @returns {void}
 * @throws {Error} 비밀번호 정책을 만족하지 않는 경우
 */
export function validatePassword({ current, next, confirm }, loginId = '') {
  if (!isRequired(current)) throw new Error('현재 비밀번호를 입력해 주세요.')
  if (!PASSWORD_PATTERN.test(next || '')) throw new Error('새 비밀번호는 영문·숫자·특수문자를 포함해 9~20자로 입력해 주세요.')
  if (next === current) throw new Error('새 비밀번호는 현재 비밀번호와 달라야 합니다.')
  if (loginId && next.toLowerCase().includes(String(loginId).toLowerCase())) {
    throw new Error('새 비밀번호에 로그인 ID를 포함할 수 없습니다.')
  }
  if (next !== confirm) throw new Error('새 비밀번호 확인이 일치하지 않습니다.')
}

/**
 * @name validateUpload
 * @param {{name: string, size: number}} file - 업로드 대상 파일 정보
 * @returns {string} 소문자 확장자
 * @throws {Error} 허용되지 않은 확장자·크기이거나 경로 문자가 포함된 경우
 */
export function validateUpload(file) {
  const name = String(file?.name || '')
  if (!name || /[\\/\r\n]/.test(name) || name.length > 100) throw new Error('파일명이 올바르지 않습니다.')
  const extension = name.includes('.') ? name.split('.').pop().toLowerCase() : ''
  if (!ALLOWED_EXTENSIONS.includes(extension)) throw new Error(`허용 확장자: ${ALLOWED_EXTENSIONS.join(', ')}`)
  if (!(file.size > 0) || file.size > MAX_UPLOAD_BYTES) throw new Error('파일 크기는 1B 이상 10MB 이하여야 합니다.')
  return extension
}

// 로그인 ID 별 예제 (업무 대시보드·일정/할 일 화면 공용). 아래에 없는 계정은 기본 예제를 쓴다.
//  - admin(어드민), developer(개발자), dev.m3(일반사용자). 날짜는 오늘·이번 달 기준으로 만든다.
const waitStep = (name = '__ME__', id = 0) => ({ id, name, decision: null, comment: '', at: null })
/**
 * @description 처리 완료된 미리보기 결재 단계의 결재자·의견·시각을 만든다.
 * @사용처 같은 파일의 personaOverlay().
 */
const doneStep = (id, name, decision, comment, at) => ({ id, name, decision, comment, at })
/**
 * @description 로그인 ID에 맞는 일정·결재 미리보기 데이터를 만들어 기본 예제를 보완한다.
 * @사용처 같은 파일의 seed().
 */
const personaOverlay = (loginId, today, month) => {
  /**
   * @description 현재 미리보기 월에 지정 일자를 결합해 날짜 문자열을 만든다.
   * @사용처 같은 파일의 personaOverlay().
   */
  const day = (n) => `${month}-${String(n).padStart(2, '0')}`
  /**
   * @description 미리보기 할일의 제목·날짜·메모·완료 상태를 가진 항목을 만든다.
   * @사용처 같은 파일의 personaOverlay().
   */
  const task = (id, title, date, memo = '', done = false) => ({ id, kind: 'TODO', title, date, time: '', memo, done })
  /**
   * @description 미리보기 일정의 제목·날짜·시간·메모를 가진 항목을 만든다.
   * @사용처 같은 파일의 personaOverlay().
   */
  const event = (id, title, date, time, memo = '') => ({ id, kind: 'EVENT', title, date, time, memo, done: false })
  /**
   * @description 미리보기 본인 기안 문서를 결재선·처리 상태와 함께 만든다.
   * @사용처 같은 파일의 personaOverlay().
   */
  const mine = (id, type, title, content, status, createdAt, line) =>
    ({ id, type, title, content, urgent: false, status, drafter: 0, drafterName: '__ME__', createdAt, line })
  const personas = {
    admin: {
      items: [
        event(1, '운영 현황 보고', today, '09:30', '회의실 A'), task(2, '결재 대기 문서 검토', today, '긴급 문서 우선'),
        task(3, '권한 신청 결과 확인', today, '', true), event(4, '임원 보고 준비', today, '16:00'),
        event(5, '보안 정책 점검 회의', day(19), '14:00', '보안팀 합동'), task(6, '분기 접근권한 재검토', day(21)),
        event(7, '정기 시스템 점검', day(22), '02:00', '02:00~05:00 접속 제한'), task(8, '휴면 계정 정리', day(24), '90일 미접속'),
        task(9, '월간 감사 로그 점검', day(28)),
      ],
      approvals: [
        { id: 1, type: 'AUTH', title: '운영 로그 조회 권한 신청', content: '장애 분석을 위해 운영 로그 조회 권한을 신청합니다.', urgent: false, status: 'PROGRESS', drafter: 1003, drafterName: '박지훈', createdAt: '2026-11-17', line: [waitStep(), waitStep('최유진', 1004)] },
        { id: 2, type: 'WORK', title: '배포 일정 변경 요청', content: '11월 3주차 배포를 4주차로 변경 요청드립니다.', urgent: true, status: 'PROGRESS', drafter: 1002, drafterName: '이서연', createdAt: '2026-11-18', line: [waitStep()] },
        { id: 3, type: 'ETC', title: '보안 교육 참석 신청', content: '12월 보안 교육 참석을 신청합니다.', urgent: false, status: 'PROGRESS', drafter: 1004, drafterName: '최유진', createdAt: '2026-11-16', line: [waitStep()] },
        { id: 4, type: 'AUTH', title: '공통코드 수정 권한 신청', content: '공통코드 관리 화면의 수정 권한을 신청합니다.', urgent: false, status: 'PROGRESS', drafter: 1005, drafterName: '정하늘', createdAt: '2026-11-15', line: [waitStep()] },
        mine(5, 'WORK', '월간 업무 보고 결재', '11월 월간 업무 보고서를 결재 요청드립니다.', 'PROGRESS', '2026-11-17', [waitStep('최유진', 1004)]),
        mine(6, 'AUTH', '사용자 관리 권한 재신청', '반려 사유를 보완해 다시 신청합니다.', 'PROGRESS', '2026-11-18', [waitStep('정하늘', 1005)]),
        mine(7, 'ETC', '교육 참석 신청', '정보보안 교육 참석을 신청합니다.', 'APPROVED', '2026-11-05', [doneStep(1004, '최유진', 'APPROVE', '승인합니다.', '2026-11-06')]),
        mine(8, 'AUTH', '사용자 관리 권한 신청', '업무 필요로 신청합니다.', 'REJECTED', '2026-11-03', [doneStep(1004, '최유진', 'REJECT', '필요 사유를 구체화해 주세요.', '2026-11-04')]),
      ],
    },
    developer: {
      items: [
        event(1, '스프린트 데일리 스크럼', today, '09:30', '화상 회의'), task(2, '장애 분석 보고서 작성', today, '원인·재발 방지안'),
        task(3, '코드 리뷰 3건 확인', today), event(4, '배포 리허설', today, '16:00', '스테이징'),
        task(5, '핫픽스 브랜치 병합', today, '', true), event(6, '아키텍처 리뷰', day(18), '11:00'),
        task(7, '운영 배포 체크리스트 작성', day(20)), event(8, '스프린트 회고', day(25), '15:00'), task(9, '기술 부채 정리', day(27), '백로그 등록'),
      ],
      approvals: [
        { id: 1, type: 'WORK', title: '코드 리뷰 요청 결재', content: '결제 모듈 개선 PR 검토 후 승인을 요청드립니다.', urgent: false, status: 'PROGRESS', drafter: 1003, drafterName: '박지훈', createdAt: '2026-11-17', line: [waitStep()] },
        { id: 2, type: 'WORK', title: '운영 배포 승인 요청', content: '11월 4주차 정기 배포 승인을 요청드립니다.', urgent: true, status: 'PROGRESS', drafter: 1003, drafterName: '박지훈', createdAt: '2026-11-18', line: [waitStep()] },
        mine(3, 'AUTH', '운영 DB 조회 권한 신청', '장애 분석을 위해 운영 DB 조회 권한을 신청합니다.', 'PROGRESS', '2026-11-17', [waitStep('최유진', 1004)]),
        mine(4, 'WORK', '서버 점검 일정 협의', '12월 서버 점검 일정 협의를 요청드립니다.', 'PROGRESS', '2026-11-18', [waitStep('이서연', 1002)]),
        mine(5, 'ETC', '교육 참석 신청', '클라우드 아키텍처 교육 참석을 신청합니다.', 'APPROVED', '2026-11-05', [doneStep(1004, '최유진', 'APPROVE', '승인합니다.', '2026-11-06')]),
      ],
      messages: [
        { id: 1, type: 'SYSTEM', title: '배포 파이프라인 실행이 실패했습니다.', body: '', read: false, at: '2026-11-18 08:50' },
        { id: 2, type: 'APPROVAL', title: '결재 요청이 도착했습니다.', body: '운영 배포 승인 요청', read: false, at: '2026-11-18 08:20' },
        { id: 3, type: 'APPROVAL', title: '결재 요청이 도착했습니다.', body: '코드 리뷰 요청 결재', read: false, at: '2026-11-17 15:10' },
        { id: 4, type: 'NOTICE', title: '새 공지: 11월 정기 점검 안내', body: '', read: true, at: '2026-11-10 08:30' },
      ],
    },
    'dev.m3': {
      items: [
        event(1, '팀 주간 회의', today, '10:00', '3층 회의실'), task(2, '일일 업무 일지 작성', today), task(3, '교육 수강 후기 제출', today, '교육 담당자에게 제출'),
        event(4, '1:1 면담', today, '17:00'), task(5, '출장 경비 정산', today, '', true), event(6, '신입 온보딩 교육', day(19), '13:00'),
        task(7, '월간 업무 보고서 작성', day(21)), event(8, '팀 회식', day(26), '18:30'), task(9, '연차 사용 계획 제출', day(28)),
      ],
      approvals: [
        { id: 5, type: 'WORK', title: '팀 비품 구매 요청', content: '팀 공용 모니터 2대 구매를 요청드립니다.', urgent: false, status: 'PROGRESS', drafter: 1003, drafterName: '박지훈', createdAt: '2026-11-17', line: [waitStep()] },
        { id: 6, type: 'ETC', title: '연차 휴가 신청', content: '12월 연차 휴가를 신청합니다.', urgent: true, status: 'PROGRESS', drafter: 1002, drafterName: '이서연', createdAt: '2026-11-18', line: [waitStep()] },
        mine(1, 'ETC', '연차 휴가 신청', '12월 연차 휴가를 신청합니다.', 'PROGRESS', '2026-11-17', [waitStep('김민준', 1001)]),
        mine(2, 'WORK', '업무용 소프트웨어 설치 요청', '개발 도구 설치를 요청드립니다.', 'PROGRESS', '2026-11-18', [waitStep('김민준', 1001)]),
        mine(3, 'ETC', '교육 수강 신청', '정보보안 교육 수강을 신청합니다.', 'APPROVED', '2026-11-05', [doneStep(1001, '김민준', 'APPROVE', '승인합니다.', '2026-11-06')]),
        mine(4, 'AUTH', 'VPN 권한 신청', '재택 근무용 VPN 권한을 신청합니다.', 'REJECTED', '2026-11-03', [doneStep(1004, '최유진', 'REJECT', '필요 사유를 구체화해 주세요.', '2026-11-04')]),
      ],
      messages: [
        { id: 1, type: 'APPROVAL', title: '교육 수강 신청이 승인되었습니다.', body: '', read: false, at: '2026-11-17 10:05' },
        { id: 2, type: 'APPROVAL', title: 'VPN 권한 신청이 반려되었습니다.', body: '필요 사유를 구체화해 주세요.', read: false, at: '2026-11-16 15:30' },
        { id: 3, type: 'NOTICE', title: '새 공지: 비밀번호 변경 주기 안내', body: '', read: false, at: '2026-11-08 09:00' },
        { id: 4, type: 'SYSTEM', title: '비밀번호 변경 후 90일이 지났습니다.', body: '', read: true, at: '2026-11-01 08:00' },
      ],
    },
  }
  // 공지사항: 모든 계정에 고정 공지 2건(점검·비밀번호)을 두고, 계정 성격에 맞는 공지를 더한다 (분류는 NOTICE_CATEGORIES 안에서만 사용).
  const notice = (id, category, title, body, createdAt, author, views, pinned = false) =>
    ({ id, category, title, body, pinned, views, createdAt, author })
  const pinnedNotices = [
    notice(1, '시스템', '11월 정기 점검 안내', '11월 22일(토) 02:00~05:00 정기 점검이 진행됩니다.\n점검 중에는 접속이 제한됩니다.', '2026-11-10', '시스템 관리자', 128, true),
    notice(2, '보안', '비밀번호 변경 주기 안내', '비밀번호는 90일마다 변경해 주세요.\n내 정보 화면에서 변경할 수 있습니다.', '2026-11-08', '보안팀', 96, true),
  ]
  const notices = {
    admin: [
      notice(3, '보안', '4분기 접근권한 재검토 일정 안내', '12월 5일까지 부서별 접근권한 재검토 결과를 제출해 주세요.\n미제출 부서는 권한이 일시 중지될 수 있습니다.', '2026-11-17', '보안팀', 41),
      notice(4, '시스템', '감사 로그 보관 기간 변경 안내', '감사 로그 보관 기간이 1년에서 3년으로 변경됩니다. 12월 1일부터 적용됩니다.', '2026-11-15', '시스템 관리자', 37),
      notice(5, '인사', '인사 발령 반영 일정 안내', '12월 1일자 인사 발령은 11월 28일까지 사용자·조직 정보에 반영해 주세요.', '2026-11-14', '인사팀', 52),
      notice(6, '시스템', '메뉴·권한 변경 요청 처리 기준', '권한그룹 변경 요청은 결재 승인 후 영업일 기준 2일 이내 처리합니다.', '2026-11-12', '시스템 관리자', 29),
      notice(7, '보안', '개인정보 접근 이력 점검 결과', '10월 개인정보 접근 이력 점검 결과 이상 징후 2건이 확인되어 조치했습니다.', '2026-11-11', '보안팀', 64),
      notice(8, '시스템', '배치 작업 실패 알림 수신 설정 안내', '운영 배치 실패 시 담당자 메일로 알림이 발송됩니다. 수신자를 최신으로 유지해 주세요.', '2026-11-09', '운영팀', 22),
      notice(9, '시스템', '라이선스 갱신 예정 안내', '일부 상용 솔루션 라이선스가 12월 말 만료됩니다. 갱신 일정을 확인해 주세요.', '2026-11-07', '운영팀', 18),
      notice(10, '보안', '관리자 계정 비밀번호 점검 안내', '관리자 계정은 분기마다 비밀번호를 변경하고 접속 IP를 점검해야 합니다.', '2026-11-05', '보안팀', 33),
      notice(11, '인사', '신규 입사자 계정 발급 절차 안내', '신규 입사자 계정은 입사일 하루 전까지 발급 요청을 등록해 주세요.', '2026-11-04', '인사팀', 27),
      notice(12, '시스템', '운영 서버 백업 점검 결과', '10월 운영 서버 백업 점검 결과 모든 대상이 정상 백업되었습니다.', '2026-11-03', '운영팀', 15),
    ],
    developer: [
      notice(3, '시스템', '11월 4주차 정기 배포 일정 안내', '11월 27일(목) 20:00 정기 배포가 진행됩니다.\n배포 전 체크리스트를 확인해 주세요.', '2026-11-18', '개발팀', 58),
      notice(4, '시스템', '공통 API 응답 규격 변경 안내', '목록 응답이 PageResponse 로 통일됩니다. 12월 1일 이후 구 규격은 제거됩니다.', '2026-11-16', '플랫폼팀', 73),
      notice(5, '보안', '시큐어코딩 점검(Sparrow) 결과 공유', '10월 점검 결과 입력값 검증 미흡 3건이 발견되었습니다. 해당 모듈 담당자는 조치해 주세요.', '2026-11-14', '보안팀', 61),
      notice(6, '시스템', '개발 서버 점검 안내', '11월 21일 22:00~24:00 개발 서버 점검으로 접속이 제한됩니다.', '2026-11-13', '인프라팀', 35),
      notice(7, '시스템', 'CI 파이프라인 변경 안내', '빌드 파이프라인에 정적 분석 단계가 추가됩니다. 실패 시 배포가 중단됩니다.', '2026-11-11', '플랫폼팀', 44),
      notice(8, '보안', '폐쇄망 라이브러리 반입 절차 안내', '외부 라이브러리는 보안팀 검토 후 사내 저장소에 등록한 뒤 사용해 주세요.', '2026-11-10', '보안팀', 39),
      notice(9, '시스템', 'DB 스키마 변경 이력 관리 기준', 'DDL 변경은 변경 스크립트와 변경 이력 문서를 함께 등록해 주세요.', '2026-11-08', '플랫폼팀', 26),
      notice(10, '시스템', '로그 마스킹 가이드 배포', '개인정보가 로그에 남지 않도록 마스킹 유틸 사용 가이드를 확인해 주세요.', '2026-11-06', '플랫폼팀', 31),
      notice(11, '시스템', '코드 리뷰 규칙 개정 안내', '모든 변경은 1인 이상 리뷰 승인 후 병합합니다.', '2026-11-04', '개발팀', 24),
      notice(12, '시스템', '장애 대응 훈련 일정 안내', '12월 3일 장애 대응 모의 훈련이 진행됩니다. 담당자는 참여해 주세요.', '2026-11-03', '운영팀', 19),
    ],
    'dev.m3': [
      notice(3, '전체 공지', '연말 휴가 사용 계획 제출 안내', '12월 5일까지 연차 사용 계획을 팀장에게 제출해 주세요.', '2026-11-17', '인사팀', 80),
      notice(4, '인사', '4대 보험·복지포인트 정산 안내', '복지포인트는 12월 20일까지 사용해야 이월되지 않고 소멸됩니다.', '2026-11-16', '인사팀', 112),
      notice(5, '전체 공지', '사내 송년 행사 일정 안내', '12월 18일(목) 18:30 사내 송년 행사가 열립니다. 참석 여부를 회신해 주세요.', '2026-11-14', '총무팀', 95),
      notice(6, '보안', '정보보안 교육 수강 안내', '전 직원 대상 정보보안 교육을 11월 30일까지 수강해 주세요.', '2026-11-13', '보안팀', 70),
      notice(7, '전체 공지', '사무실 층별 공사 안내', '11월 24일~26일 3층 사무공간 조명 교체 공사로 소음이 발생할 수 있습니다.', '2026-11-12', '총무팀', 36),
      notice(8, '인사', '교육비 지원 제도 안내', '직무 교육비는 연 100만원까지 지원됩니다. 결재 상신 후 신청해 주세요.', '2026-11-10', '인사팀', 66),
      notice(9, '전체 공지', '구내식당 운영 시간 변경', '11월 20일부터 점심 운영 시간이 11:30~13:30 으로 변경됩니다.', '2026-11-08', '총무팀', 48),
      notice(10, '보안', '이메일 피싱 주의 안내', '출처가 불분명한 첨부파일과 링크는 열지 말고 보안팀에 신고해 주세요.', '2026-11-06', '보안팀', 57),
      notice(11, '인사', '근태 입력 마감 안내', '월 근태는 매월 말일 18시까지 입력해 주세요.', '2026-11-04', '인사팀', 43),
      notice(12, '전체 공지', '분실물 보관 안내', '1층 안내데스크에서 분실물을 보관하고 있습니다.', '2026-11-03', '총무팀', 14),
    ],
  }
  const key = loginId === 'general' ? 'dev.m3' : loginId // general(일반사용자) 계정은 일반사용자 예제(dev.m3)와 같은 데이터를 쓴다
  const found = personas[key]
  return found ? { ...found, notices: [...pinnedNotices, ...notices[key]] } : null
}

/**
 * @description 현재 날짜와 로그인 ID를 기준으로 일반사용자 업무 미리보기의 초기값을 만든다.
 * @사용처 같은 파일의 getState().
 */
const seed = (loginId = '') => {
  const today = todayKey()
  const month = today.slice(0, 7)
  const base = {
    nextId: 100,
    items: [
      { id: 1, kind: 'EVENT', title: '주간 업무 회의', date: `${month}-16`, time: '10:00', memo: '3층 회의실', done: false },
      { id: 2, kind: 'TODO', title: '분기 보안 점검표 제출', date: `${month}-20`, time: '', memo: '', done: false },
      { id: 3, kind: 'TODO', title: '권한 신청 결과 확인', date: today, time: '', memo: '', done: true },
      { id: 4, kind: 'EVENT', title: '신규 기능 시연', date: `${month}-25`, time: '14:00', memo: '', done: false },
      // 업무 대시보드 '오늘 일정·할 일' 예시 (오늘 날짜 기준)
      { id: 5, kind: 'EVENT', title: '팀 스탠드업 미팅', date: today, time: '09:30', memo: '화상 회의', done: false },
      { id: 6, kind: 'TODO', title: '월간 업무 보고서 작성', date: today, time: '', memo: '11월분', done: false },
      { id: 7, kind: 'TODO', title: '결재 대기 문서 검토', date: today, time: '', memo: '긴급 문서 우선', done: false },
      { id: 8, kind: 'EVENT', title: '주간 업무 회의', date: today, time: '15:00', memo: '3층 회의실', done: false },
    ],
    profile: { email: 'preview@wcps.example', phone: '010-1234-5678', dept: '개발팀', position: '대리' },
    history: Array.from({ length: 23 }, (_, index) => ({
      id: index + 1,
      at: `2026-11-${String(14 - Math.floor(index / 3)).padStart(2, '0')} ${String(9 + (index % 9)).padStart(2, '0')}:${String((index * 7) % 60).padStart(2, '0')}`,
      ip: `10.0.${index % 4}.${20 + index}`,
      agent: index % 2 ? 'Chrome / Windows' : 'Edge / Windows',
      result: index % 11 === 5 ? '실패' : '성공',
    })),
    approvals: [
      { id: 7106, type: 'WORK', title: '월간 업무 보고 결재', content: '2026년 12월 월간 업무 보고서를 결재 요청드립니다.', urgent: false, status: 'PROGRESS', drafter: 0, drafterName: '__ME__', createdAt: '2026-12-21', line: [{ id: 1, name: '박민준', decision: null, comment: '', at: null }] },
      { id: 7105, type: 'EXPENSE', title: '하반기 복지포인트 사용 품의', content: '복지포인트를 활용한 임직원 복지 항목 집행 품의입니다.', urgent: true, status: 'PROGRESS', drafter: 0, drafterName: '__ME__', createdAt: '2026-12-21', line: [{ id: 1, name: '박민준', decision: 'APPROVE', comment: '', at: '2026-12-21' }, { id: 2, name: '이도윤', decision: null, comment: '', at: null }] },
      { id: 7107, type: 'WORK', title: '11월 기술미팅 중식비 정산', content: '고객사 기술미팅 중식비 정산 품의입니다.', urgent: false, status: 'PROGRESS', drafter: 0, drafterName: '__ME__', createdAt: '2026-12-04', delayed: true, line: [{ id: 1, name: '김재무', decision: 'APPROVE', comment: '합의 처리했습니다.', at: '2026-12-07' }, { id: 2, name: '박팀장', decision: null, comment: '', at: null }] },
      { id: 7104, type: 'GENERAL', title: '디지털혁신팀 개발장비 구매 요청', content: '개발장비 교체 및 추가 구매 요청입니다.', urgent: false, status: 'APPROVED', drafter: 0, drafterName: '__ME__', createdAt: '2026-12-18', line: [{ id: 1, name: '박민준', decision: 'APPROVE', comment: '', at: '2026-12-18' }, { id: 2, name: '이도윤', decision: 'APPROVE', comment: '', at: '2026-12-19' }] },
      { id: 7103, type: 'EXPENSE', title: '해외 교육 과정 참가 신청', content: '해외 교육 과정 참가 신청입니다.', urgent: false, status: 'REJECTED', drafter: 0, drafterName: '__ME__', createdAt: '2026-12-15', line: [{ id: 1, name: '이도윤', decision: 'REJECT', comment: '예산 구분을 재확인해 주세요.', at: '2026-12-15' }] },
      { id: 7102, type: 'WORK', title: '부서 워크숍 장소 대관', content: '부서 워크숍 장소 대관 품의입니다.', urgent: false, status: 'WITHDRAWN', drafter: 0, drafterName: '__ME__', createdAt: '2026-12-14', line: [{ id: 1, name: '박민준', decision: null, comment: '', at: null }] },
      ...Array.from({ length: 27 }, (_, index) => ({
        id: 7001 + index,
        type: index % 3 === 0 ? 'EXPENSE' : index % 3 === 1 ? 'WORK' : 'AUTH',
        title: `결재 완료 이력 ${index + 1}`,
        content: '완료된 결재 문서 미리보기 샘플입니다.',
        urgent: index === 5,
        status: 'APPROVED',
        drafter: 0,
        drafterName: '__ME__',
        createdAt: `2026-${String(12 - Math.floor(index / 15)).padStart(2, '0')}-${String(20 - (index % 15)).padStart(2, '0')}`,
        line: [{ id: 1, name: '박팀장', decision: 'APPROVE', comment: '', at: '2026-12-10' }, { id: 2, name: '이본부장', decision: 'APPROVE', comment: '', at: '2026-12-11' }],
      })),
      { id: 1, type: 'WORK', title: '[긴급] WCPS 클라우드 인프라 증설', content: '목적: 포털 오픈 대비 DB/WAS 이중화\n예산: 월 2,400,000원\n세부: 별첨 견적서/구성도 참조', urgent: true, status: 'PROGRESS', drafter: 1001, drafterName: '홍길동 책임', department: '디지털혁신팀', formName: '품의서', arrivedAt: '12-11(금) 당일', delayed: false, proxy: false, lineRole: 'APPROVAL', line: [{ id: 0, name: '__ME__', decision: null, comment: '', at: null }] },
      { id: 2, type: 'WORK', title: '[연차] 하계 잔여연차 사용', content: '12-21(월)~12-22(화) 2.0일 연차 신청입니다.', urgent: false, status: 'PROGRESS', drafter: 1007, drafterName: '이개발 선임', department: '디지털혁신팀', formName: '휴가', arrivedAt: '12-10(목) 2일째', delayed: false, lineRole: 'APPROVAL', line: [{ id: 0, name: '__ME__', decision: null, comment: '', at: null }] },
      { id: 3, type: 'WORK', title: '12월 2주차 주말 서버 점검 연장근무', content: '주말 서버 점검 연장근무 4시간입니다.', urgent: false, status: 'PROGRESS', drafter: 1008, drafterName: '김운영 사원', department: '클라우드팀', formName: '연장근무', arrivedAt: '12-10(목) 2일째', delayed: false, lineRole: 'APPROVAL', line: [{ id: 0, name: '__ME__', decision: null, comment: '', at: null }] },
      { id: 4, type: 'AUTH', title: '2027년 정보보안 모의훈련 계획 수립', content: '정보보안 모의훈련 계획 수립을 합의 요청합니다.', urgent: false, status: 'PROGRESS', drafter: 1009, drafterName: '최보안 책임', department: '정보보안', formName: '품의서', arrivedAt: '12-08(화) 4일째', delayed: true, lineRole: 'AGREE', line: [{ id: 0, name: '__ME__', decision: null, comment: '', at: null }] },
      { id: 5, type: 'WORK', title: '11월 고객사 기술미팅 중식비 정산', content: '중식비 85,000원 정산 요청입니다.', urgent: false, status: 'PROGRESS', drafter: 1010, drafterName: '김영업 과장', department: '전략영업', formName: '지출', arrivedAt: '12-09(수) 3일째', delayed: false, proxy: true, proxyOwnerId: 4, lineRole: 'PROXY', line: [{ id: 0, name: '__ME__', decision: null, comment: '', at: null }] },
    ],
    notices: [
      { id: 1, category: '시스템', title: '11월 정기 점검 안내', body: '11월 22일(토) 02:00~05:00 정기 점검이 진행됩니다.\n점검 중에는 접속이 제한됩니다.', pinned: true, views: 128, createdAt: '2026-11-10', author: '시스템 관리자' },
      { id: 2, category: '보안', title: '비밀번호 변경 주기 안내', body: '비밀번호는 90일마다 변경해 주세요.\n내 정보 화면에서 변경할 수 있습니다.', pinned: true, views: 96, createdAt: '2026-11-08', author: '보안팀' },
      ...Array.from({ length: 14 }, (_, index) => ({
        id: index + 3, category: NOTICE_CATEGORIES[1 + (index % 3)], title: `업무 공지 ${index + 1}`, body: `공지 본문 ${index + 1}입니다.`,
        pinned: false, views: 10 + index, createdAt: `2026-11-${String(7 - Math.min(index, 6)).padStart(2, '0')}`, author: '운영팀',
      })),
    ],
    boards: [{ id: 1, name: '자유게시판' }, { id: 2, name: '업무공유' }, { id: 3, name: '부서게시판' }],
    posts: [
      { id: 128, boardId: 1, title: '사내 게시판 이용 에티켓 및 보안 주의사항 안내', body: '게시판 이용 시 개인정보와 보안 주의사항을 준수해 주세요.', category: '공지', author: 1001, authorName: '경영지원팀', department: '경영지원팀', views: 412, likeCount: 28, fixed: true, hasFile: false, isNew: false, createdAt: '2026-11-01', comments: [] },
      { id: 127, boardId: 1, title: '오늘 구내식당 점심 특선 돈가스 퀄리티 최고네요!', body: '점심 특선이 특히 맛있었습니다.', category: '잡담', author: 0, authorName: '__ME__', department: '영업1팀', views: 89, likeCount: 15, hasFile: false, isNew: true, createdAt: '2026-12-21', comments: [{ id: 1, author: 1003, authorName: '박지훈', body: '저도 먹었습니다.', createdAt: '2026-12-21' }, { id: 2, author: 1002, authorName: '이서연', body: '다음 주에도 나왔으면 좋겠습니다.', createdAt: '2026-12-21' }] },
      { id: 126, boardId: 1, title: '연말정산 간소화 자료 제출 일정 아시는 분 계신가요?', body: '제출 일정과 준비 서류를 확인하고 싶습니다.', category: '질문', author: 1002, authorName: '홍길동', department: '디지털혁신팀', views: 45, likeCount: 3, hasFile: true, isNew: true, createdAt: '2026-12-21', comments: [{ id: 3, author: 1003, authorName: '박지훈', body: '인사공지에 안내되어 있습니다.', createdAt: '2026-12-21' }] },
      { id: 125, boardId: 1, title: '(비공개 글입니다.)', body: '작성자와 게시판 관리자만 확인할 수 있습니다.', category: '질문', author: 1003, authorName: '박지훈', department: '인사총무', views: 0, likeCount: 0, private: true, mine: false, createdAt: '2026-12-20', comments: [] },
      { id: 124, boardId: 1, title: '긴급 서버 장애 복구 도와주신 인프라팀 감사드립니다!', body: '복구 수고해 주신 분들께 감사드립니다.', category: '칭찬', author: 1004, authorName: '이철수', department: '고객지원', views: 132, likeCount: 19, hasFile: false, isNew: false, createdAt: '2026-12-19', comments: [{ id: 4, author: 1001, authorName: '김민준', body: '수고 많으셨습니다.', createdAt: '2026-12-19' }] },
      ...Array.from({ length: 123 }, (_, index) => {
        const id = 123 - index
        const categories = ['잡담', '질문', '정보공유', '칭찬']
        return { id, boardId: id % 4 === 0 ? 2 : 1, title: `게시글 예시 ${id}`, body: `게시판 본문 예시 ${id}입니다.`, category: categories[index % categories.length], author: 1001 + (index % 5), authorName: ['김민수', '이서연', '박지훈', '홍길동', '이철수'][index % 5], department: ['영업1팀', '인사총무', '디지털혁신팀', '운영팀', '고객지원'][index % 5], views: 20 + index, likeCount: index % 24, hasFile: index % 9 === 0, isNew: index < 3, createdAt: `2026-12-${String(18 - (index % 18)).padStart(2, '0')}`, comments: [] }
      }),
      { id: 200, boardId: 2, title: '판교역 인근 제휴 카페 임직원 할인 리스트 공유', body: '업무 중 방문 가능한 제휴 카페 목록입니다.', category: '정보공유', author: 1003, authorName: '박지영', department: '인사총무', views: 164, likeCount: 22, hasFile: true, isNew: false, createdAt: '2026-12-18', comments: [] },
      { id: 201, boardId: 3, title: '11월 주간 스프린트 회고 및 배포 일정', body: '팀원 여러분 안녕하세요. 금주 회고 결과를 공유드립니다.', category: '업무공유', author: 1002, authorName: '홍길동', department: '디지털혁신팀', views: 49, likeCount: 12, hasFile: true, isNew: false, createdAt: '2026-11-23', comments: [] },
    ],
    messages: [
      { id: 1, type: 'APPROVAL', title: '결재 요청이 도착했습니다.', body: '운영 로그 조회 권한 신청', read: false, at: '2026-11-14 09:10' },
      { id: 2, type: 'NOTICE', title: '새 공지: 11월 정기 점검 안내', body: '', read: false, at: '2026-11-10 08:30' },
      { id: 3, type: 'SYSTEM', title: '비밀번호 변경 후 90일이 지났습니다.', body: '', read: true, at: '2026-11-01 08:00' },
      { id: 4, type: 'APPROVAL', title: '결재 요청이 도착했습니다.', body: '배포 일정 변경 요청', read: false, at: '2026-11-14 11:25' },
      { id: 5, type: 'SYSTEM', title: '정기 점검 사전 안내가 등록되었습니다.', body: '', read: false, at: '2026-11-13 17:00' },
    ],
    settings: { APPROVAL: { web: true, mail: true }, NOTICE: { web: true, mail: false }, SYSTEM: { web: true, mail: false } },
    library: [
      {
        id: 64, category: '서식', name: '출장 여비 정산 신청서', file: '출장_여비_정산_신청서_v3.1.xlsx', size: 291840,
        updatedAt: '2026-11-01', documentNo: 'DOC-FIN-2026-014', ownerDept: '재무회계팀',
        version: '3.1', effectiveAt: '2026-11-01', required: true, revised: true, downloadCount: 842,
        ownerName: '박경리 선임', ownerExtension: '5312',
        description: '국내·해외 출장 여비를 정산할 때 사용하는 표준 양식입니다. v3.1부터 숙박비 상한이 조정되었습니다.',
        tags: ['출장', '여비', '정산', '재무'],
        versions: [
          { version: '3.1', effectiveAt: '2026-11-01', status: 'current', note: '숙박비 상한 조정' },
          { version: '3.0', effectiveAt: '2026-01-02', status: 'previous', note: '해외 출장 항목 추가' },
          { version: '2.4', effectiveAt: '2025-05-10', status: 'previous', note: '결재란 변경' },
        ],
      },
      {
        id: 63, category: '규정', name: '복무규정', file: '복무규정_v4.0.pdf', size: 614400,
        updatedAt: '2026-10-15', documentNo: 'DOC-HR-2026-010', ownerDept: '인사팀',
        version: '4.0', effectiveAt: '2026-10-15', required: true, downloadCount: 1205,
        description: '근무 시간·휴가·출장 등 복무 전반의 사내 기준을 안내합니다.',
        tags: ['복무', '휴가', '근태'],
        versions: [{ version: '4.0', effectiveAt: '2026-10-15', status: 'current', note: '재택근무 기준 반영' }],
      },
      {
        id: 62, category: '서식', name: 'IT 사업계획서', file: 'IT_사업계획서_v2.2.hwp', size: 470000,
        updatedAt: '2026-12-01', documentNo: 'DOC-DX-2026-018', ownerDept: '디지털혁신팀',
        version: '2.2', effectiveAt: '2026-12-01', required: true, scheduled: true, downloadCount: 316,
        description: 'IT 사업의 목표·예산·일정과 기대효과를 수립하는 표준 양식입니다.',
        tags: ['IT', '사업계획', '프로젝트'],
        versions: [{ version: '2.2', effectiveAt: '2026-12-01', status: 'scheduled', note: 'v2.3 시행 예정 양식 반영' }],
      },
      {
        id: 61, category: '매뉴얼', name: 'WCPS 포털 사용자 매뉴얼', file: 'WCPS_포털_사용자_매뉴얼_v1.2.pdf', size: 2621440,
        updatedAt: '2026-11-20', documentNo: 'DOC-DX-2026-021', ownerDept: '디지털혁신팀',
        version: '1.2', effectiveAt: '2026-11-20', required: false, downloadCount: 1532,
        description: 'WCPS 포털 메뉴와 자주 사용하는 업무 화면 사용법을 안내합니다.',
        tags: ['WCPS', '포털', '사용법'],
        versions: [{ version: '1.2', effectiveAt: '2026-11-20', status: 'current', note: '마이페이지 화면 안내 추가' }],
      },
      {
        id: 60, category: '매뉴얼', name: '전자결재 상신 가이드', file: '전자결재_상신_가이드_v2.0.pdf', size: 921600,
        updatedAt: '2026-11-12', documentNo: 'DOC-GW-2026-007', ownerDept: '경영지원팀',
        version: '2.0', effectiveAt: '2026-11-12', required: false, downloadCount: 654,
        description: '전자결재 기안, 결재선 지정, 상신 및 회수 절차를 안내합니다.',
        tags: ['전자결재', '상신', '결재'],
        versions: [{ version: '2.0', effectiveAt: '2026-11-12', status: 'current', note: '대결자 알림 절차 추가' }],
      },
      {
        id: 59, category: '규정', name: '정보보안 지침', file: '정보보안_지침_v5.3.pdf', size: 786432,
        updatedAt: '2026-09-30', documentNo: 'DOC-SEC-2026-014', ownerDept: '정보보안팀',
        version: '5.3', effectiveAt: '2026-09-30', required: true, revised: true, downloadCount: 978,
        description: '사내 정보자산의 보호와 보안 사고 예방을 위한 필수 지침입니다.',
        tags: ['정보보안', '보안', '지침'],
        versions: [
          { version: '5.3', effectiveAt: '2026-09-30', status: 'current', note: '외부 메일 반출 기준 강화' },
          { version: '5.2', effectiveAt: '2026-08-04', status: 'previous', note: '모바일 보안 기준 추가' },
        ],
      },
      {
        id: 1, category: '서식', name: '휴가 신청서', file: 'leave-form.docx', size: 24576,
        updatedAt: '2026-10-30', documentNo: 'DOC-HR-2026-008', ownerDept: '인사총무팀',
        version: '2.1', effectiveAt: '2026-10-30', required: true,
        description: '연차·반차·공가 신청 시 사용하는 인사 표준 서식입니다.',
        tags: ['휴가', '연차', '인사'],
        versions: [
          { version: '2.1', effectiveAt: '2026-10-30', note: '휴가 유형 및 결재 안내를 개정했습니다.' },
          { version: '2.0', effectiveAt: '2026-01-02', note: '2026년도 휴가 신청 항목을 반영했습니다.' },
        ],
      },
      {
        id: 2, category: '서식', name: '지출 결의서', file: 'expense-form.xlsx', size: 38912,
        updatedAt: '2026-10-28', documentNo: 'DOC-FIN-2026-003', ownerDept: '재무회계팀',
        version: '1.4', effectiveAt: '2026-10-28', required: true,
        description: '업무 경비 지출과 증빙 내역을 등록하는 표준 엑셀 양식입니다.',
        tags: ['지출', '회계', '경비'],
        versions: [{ version: '1.4', effectiveAt: '2026-10-28', note: '증빙 분류 항목을 추가했습니다.' }],
      },
      {
        id: 3, category: '매뉴얼', name: '전자결재 사용 매뉴얼', file: 'approval-manual.pdf', size: 1048576,
        updatedAt: '2026-11-02', documentNo: 'DOC-IT-2026-011', ownerDept: '디지털혁신팀',
        version: '3.0', effectiveAt: '2026-11-02', required: false,
        description: '전자결재 문서 작성, 결재선 지정 및 진행 현황 확인 방법을 안내합니다.',
        tags: ['전자결재', '매뉴얼', '기안'],
        versions: [{ version: '3.0', effectiveAt: '2026-11-02', note: '개편된 결재 화면과 신청 절차를 반영했습니다.' }],
      },
      {
        id: 4, category: '규정', name: '정보보안 및 개인정보 보호 지침', file: 'security-guide.pdf', size: 2097152,
        updatedAt: '2026-09-15', documentNo: 'DOC-SEC-2026-002', ownerDept: '정보보안팀',
        version: '5.3', effectiveAt: '2026-09-15', required: true,
        description: '정보자산 보호와 개인정보 취급 시 준수할 사내 기준을 안내합니다.',
        tags: ['보안', '개인정보', '규정'],
        versions: [{ version: '5.3', effectiveAt: '2026-09-15', note: '개인정보 처리 및 보관 기준을 개정했습니다.' }],
      },
    ],
    myDocs: [
      { id: 1, name: '2026-4분기 업무계획.docx', size: 51200, createdAt: '2026-11-01', shares: [{ userId: 1001, name: '김민준', permission: 'READ', expires: '2026-12-31' }] },
      { id: 2, name: '장애분석보고서.pdf', size: 307200, createdAt: '2026-11-09', shares: [] },
    ],
    sharedDocs: [
      { id: 101, name: '프로젝트 일정표.xlsx', size: 81920, owner: '김민준', permission: 'READ', expires: '2026-12-31' },
      { id: 102, name: '보안 점검 결과.pdf', size: 204800, owner: '최유진', permission: 'EDIT', expires: '' },
    ],
  }
  // 계정별 예제가 있으면 일정·결재·알림을 그 계정용으로 바꾼다 (공지·게시판 등은 공통)
  const overlay = personaOverlay(loginId, today, month)
  return overlay ? { ...base, ...overlay } : base
}

// 미리보기 상태는 화면 이동 후에도 새로고침 전까지 유지되도록 모듈 단위로, 로그인 ID 별로 보관한다.
const states = new Map()
/**
 * @description 현재 저장된 메모리 상태를 반환한다.
 * @사용처 같은 파일의 createImplementation().
 */
const getState = () => {
  const loginId = getSession().user?.loginId || ''
  if (!states.has(loginId)) states.set(loginId, seed(loginId))
  return states.get(loginId)
}

/**
 * @name resetPortalPreview
 * @description 테스트에서 미리보기 상태를 초기화한다.
 * @returns {void}
 */
export function resetPortalPreview() {
  states.clear()
}

/**
 * @description 메모리 데이터의 복사본을 만들어 호출자가 원본 상태를 직접 바꾸지 못하게 한다.
 * @사용처 같은 파일의 view(), listItems(), addItem().
 */
const clone = (value) => globalThis.structuredClone(value)

/**
 * @description 현재 세션의 사용자를 조회하거나 미리보기 기본 사용자를 제공한다.
 * @사용처 같은 파일의 meName(), getProfile(), changePassword().
 */
function currentUser() {
  const user = getSession().user
  return {
    id: 0,
    name: user?.name || '미리보기 사용자',
    loginId: user?.loginId || 'preview',
    roles: Array.isArray(user?.roles) ? user.roles : [],
  }
}

/**
 * @description 현재 사용자의 표시 이름을 반환한다.
 * @사용처 같은 파일의 view(), 이벤트·목록 콜백, getPost().
 */
const meName = (value) => (value === '__ME__' ? currentUser().name : value)
/**
 * @description 미리보기 결재 문서를 복사하고 본인 표시용 이름을 현재 사용자 이름으로 바꾼다.
 * @사용처 같은 파일의 listWaiting(), listMyApprovals()에서 참조.
 */
const view = (row) => ({ ...clone(row), drafterName: meName(row.drafterName), line: row.line.map((step) => ({ ...step, name: meName(step.name) })) })
/**
 * @description 지정 식별자에 해당하는 항목을 찾고 없는 항목 요청은 오류로 알린다.
 * @사용처 같은 파일의 toggleItem(), moveItem(), removeItem().
 */
const find = (rows, id, label) => {
  const row = rows.find((item) => item.id === Number(id))
  if (!row) throw new Error(`${label}을(를) 찾을 수 없습니다.`)
  return row
}
/**
 * @description 검색어가 대상 텍스트에 포함되는지 비교한다.
 * @사용처 같은 파일의 이벤트·목록 콜백.
 */
const matches = (text, keyword) => !keyword || String(text).toLocaleLowerCase().includes(keyword.trim().toLocaleLowerCase())

/**
 * @description 일정 날짜와 선택적 시간이 저장 가능한 입력 형식인지 검사한다.
 * @사용처 같은 파일의 validateSchedule(), moveItem().
 */
function validateScheduleDate(input) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date || '')) throw new Error('날짜를 선택해 주세요.')
  if (input.date.startsWith('0000-')) throw new Error('올바른 날짜를 선택해 주세요.')
  formatDate(input.date)
  if (input.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time)) throw new Error('시간 형식이 올바르지 않습니다.')
}

/**
 * @description 일정 구분·제목·날짜·시간·메모의 입력 조건을 검사한다.
 * @사용처 같은 파일의 addItem().
 */
function validateSchedule(input) {
  if (!['EVENT', 'TODO'].includes(input.kind)) throw new Error('구분을 선택해 주세요.')
  if (!isRequired(input.title) || !hasMaxLength(input.title, 100)) throw new Error('제목은 1~100자로 입력해 주세요.')
  validateScheduleDate(input)
  if (!hasMaxLength(input.memo || '', 500)) throw new Error('메모는 500자 이내로 입력해 주세요.')
}

/**
 * @description 메모리 상태를 사용하는 일반사용자 업무의 미리보기 동작들을 구성한다.
 * @사용처 같은 파일의 createPortalService().
 */
function createImplementation() {
  const s = getState()
  /**
   * @description 메모리 상태의 다음 식별자를 발급한다.
   * @사용처 같은 파일의 addItem(), submitApproval(), savePost().
   */
  const id = () => s.nextId++
  /**
   * @description 현재 미리보기 사용자가 작성한 항목인지 판정한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, withdrawApproval().
   */
  const mine = (row) => row.drafter === 0
  return {
    // ---- 일정·할일 ----
    async listItems(month) {
      return clone([...s.items.filter((item) => item.date.startsWith(month)), ...previewMeetingEvents(month)].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)))
    },
    /**
     * @description 일정·할일 등록 입력을 검증하고 저장한다.
     * @사용처 pages/myw/todo-cal-screen.js의 이벤트·목록 콜백 → 반환 객체의 addItem().
     */
    async addItem(input) {
      validateSchedule(input)
      const item = { id: id(), kind: input.kind, title: input.title.trim(), date: input.date, time: input.time || '', memo: (input.memo || '').trim(), done: false }
      s.items.push(item)
      return clone(item)
    },
    /**
     * @description 선택한 할일의 완료 상태를 전환한다.
     * @사용처 pages/myw/dash-main-screen.js의 이벤트·목록 콜백, pages/myw/todo-cal-screen.js의 이벤트·목록 콜백 → 반환
     * 객체의 toggleItem().
     */
    async toggleItem(itemId) {
      const item = find(s.items, itemId, '항목')
      if (item.kind !== 'TODO') throw new Error('할일만 완료 처리할 수 있습니다.')
      item.done = !item.done
      return clone(item)
    },
    /**
     * @description 기존 일정의 날짜·시간만 변경하고 변경 결과를 반환한다.
     * @사용처 pages/myw/todo-cal-screen.js의 moveItem() → 반환 객체의 moveItem().
     */
    async moveItem(itemId, input) {
      validateScheduleDate(input)
      const item = find(s.items, itemId, '항목')
      item.date = input.date
      item.time = input.time || ''
      return clone(item)
    },
    /**
     * @description 선택한 일정·할일을 삭제한다.
     * @사용처 pages/myw/todo-cal-screen.js의 이벤트·목록 콜백 → 반환 객체의 removeItem().
     */
    async removeItem(itemId) {
      find(s.items, itemId, '항목')
      s.items = s.items.filter((item) => item.id !== Number(itemId))
    },
    // ---- 내 정보 ----
    async getProfile() {
      const user = currentUser()
      return { name: user.name, loginId: user.loginId, ...clone(s.profile) }
    },
    async getDraftProfile() {
      return { hr: { main_dept_id: 'preview', main_dept_nm: s.profile.dept } }
    },
    /**
     * @description 미리보기 사용자 연락처를 갱신한다.
     * @사용처 pages/myw/prof-mgt-screen.js의 이벤트·목록 콜백 → 반환 객체의 saveProfile().
     */
    async saveProfile(input) {
      if (!EMAIL_PATTERN.test(input.email || '') || !hasMaxLength(input.email, 100)) throw new Error('이메일 형식이 올바르지 않습니다.')
      if (!PHONE_PATTERN.test(input.phone || '')) throw new Error('휴대폰 번호는 010-1234-5678 형식으로 입력해 주세요.')
      s.profile = { ...s.profile, email: input.email.trim(), phone: input.phone }
    },
    /**
     * @description 미리보기 비밀번호 입력 정책을 검사하고 변경 결과를 반환한다.
     * @사용처 pages/myw/prof-mgt-screen.js의 이벤트·목록 콜백 → 반환 객체의 changePassword().
     */
    async changePassword(input) {
      validatePassword(input, currentUser().loginId)
      // [주의] 비밀번호 값은 저장·로그 출력하지 않는다. 운영에서는 서버가 현재 비밀번호를 검증한다.
    },
    /**
     * @description 미리보기 사용자의 보유 권한 목록을 반환한다.
     * @사용처 pages/myw/prof-auth-screen.js의 load() → 반환 객체의 listAuthorities().
     */
    async listAuthorities() {
      const user = currentUser()
      const session = getSession()
      const roles = user.roles.length ? user.roles : ['일반사용자']
      const permissions = session.permissions?.length ? session.permissions : ['MYW_READ', 'APR_REQUEST', 'CMN_READ', 'DOC_READ']
      return { roles: roles.map((role) => (typeof role === 'string' ? role : role.name || role.roleName || String(role.code || ''))), permissions: [...permissions] }
    },
    /**
     * @description 미리보기 사용자의 접속 이력을 페이지 형태로 반환한다.
     * @사용처 pages/myw/prof-auth-screen.js의 loadHistory() → 반환 객체의 listAccessHistory().
     */
    async listAccessHistory({ page = 1, size = 10 } = {}) {
      const rows = s.history
      return { content: rows.slice((page - 1) * size, page * size).map((row) => ({ ...row })), totalCount: rows.length, page, size }
    },
    // ---- 전자결재 ----
    defaultApprovalLine: async () => [],
    async listApprovers() {
      return clone(DIRECTORY)
    },
    /**
     * @description 기안 입력과 결재선을 검증해 문서를 임시 저장하거나 상신한다.
     * @사용처 pages/apr/req-sub-screen.js의 submit() → 반환 객체의 submitApproval().
     */
    async submitApproval(input, draft = false) {
      if (!APPROVAL_TYPES.some(({ value }) => value === input.type)) throw new Error('결재 유형을 선택해 주세요.')
      if (!isRequired(input.title) || !hasMaxLength(input.title, 100)) throw new Error('제목은 1~100자로 입력해 주세요.')
      if (!isRequired(input.content) || !hasMaxLength(input.content, 2000)) throw new Error('내용은 1~2000자로 입력해 주세요.')
      if (!draft) {
        if (!Array.isArray(input.line) || !input.line.length) throw new Error('결재선을 한 명 이상 지정해 주세요.')
        if (input.line.length > 5) throw new Error('결재선은 최대 5명까지 지정할 수 있습니다.')
        if (new Set(input.line).size !== input.line.length) throw new Error('같은 결재자를 중복 지정할 수 없습니다.')
      }
      const line = (input.line || []).map((userId) => {
        const user = DIRECTORY.find((item) => item.id === Number(userId))
        if (!user) throw new Error('결재자를 확인해 주세요.')
        return { id: user.id, name: user.name, decision: null, comment: '', at: null }
      })
      const row = {
        id: id(), type: input.type, title: input.title.trim(), content: input.content.trim(), urgent: input.urgent === true,
        status: draft ? 'DRAFT' : 'PROGRESS', drafter: 0, drafterName: '__ME__', createdAt: todayKey(), line,
      }
      s.approvals.unshift(row)
      return { id: row.id, status: row.status }
    },
    /**
     * @description 현재 사용자가 처리할 결재 대기 문서를 조회한다.
     * @사용처 pages/apr/box-wait-screen.js의 load(), pages/myw/dash-main-screen.js의 waiting() → 반환 객체의
     * listWaiting().
     */
    async listWaiting() {
      return s.approvals.filter((row) => row.status === 'PROGRESS' && !mine(row) && row.line.some((step) => step.id === 0 && !step.decision)).map(view)
    },
    /**
     * @description 선택 문서에 승인·반려 결과와 결재 의견을 반영한다.
     * @사용처 pages/apr/box-wait-screen.js의 decide() → 반환 객체의 decide().
     */
    async decide(approvalId, decision, comment = '') {
      const row = find(s.approvals, approvalId, '결재 문서')
      const step = row.line.find((item) => item.id === 0 && !item.decision)
      if (row.status !== 'PROGRESS' || !step) throw new Error('처리할 수 있는 결재 문서가 아닙니다.')
      if (!['APPROVE', 'REJECT'].includes(decision)) throw new Error('처리 구분이 올바르지 않습니다.')
      if (decision === 'REJECT' && !isRequired(comment)) throw new Error('반려 사유를 입력해 주세요.')
      if (!hasMaxLength(comment, 500)) throw new Error('의견은 500자 이내로 입력해 주세요.')
      Object.assign(step, { decision, comment: comment.trim(), at: todayKey() })
      if (decision === 'REJECT') row.status = 'REJECTED'
      else if (row.line.every((item) => item.decision === 'APPROVE')) row.status = 'APPROVED'
      return { id: row.id, status: row.status }
    },
    /**
     * @description 현재 사용자의 기안 문서를 상태·검색 조건으로 조회한다.
     * @사용처 pages/apr/box-done-screen.js의 load(), pages/myw/dash-main-screen.js의 progress() → 반환 객체의
     * listMyApprovals().
     */
    async listMyApprovals({ status = '', keyword = '' } = {}) {
      return s.approvals.filter((row) => mine(row) && (!status || row.status === status) && matches(row.title, keyword)).map(view)
    },
    /**
     * @description 진행 중인 본인 기안 문서의 회수를 처리한다.
     * @사용처 pages/apr/box-done-screen.js의 withdraw() → 반환 객체의 withdrawApproval().
     */
    async withdrawApproval(approvalId) {
      const row = find(s.approvals, approvalId, '결재 문서')
      if (!mine(row) || !['DRAFT', 'PROGRESS'].includes(row.status)) throw new Error('회수할 수 없는 문서입니다.')
      if (row.line.some((step) => step.decision)) throw new Error('이미 결재가 진행된 문서는 회수할 수 없습니다.')
      row.status = 'CANCEL'
    },
    // ---- 공지·게시판 ----
    async listNotices({ category = '', keyword = '' } = {}) {
      return clone(s.notices.filter((n) => (!category || n.category === category) && matches(`${n.title} ${n.body}`, keyword))
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt) || b.id - a.id))
    },
    /**
     * @description 공지 목록을 서버 페이지 또는 미리보기 페이지 형식으로 조회한다.
     * @사용처 pages/cmn/noti-view-screen.js의 load() → 반환 객체의 listNoticePage().
     */
    async listNoticePage({ category = '', keyword = '', searchType = 'titleBody', scope = 'ALL', sort = 'latest', from = '', to = '', page = 1, size = 10, separatePinned = false } = {}) {
      let rows = (await this.listNotices({ category }))
      if (scope === 'ENTERPRISE') rows = rows.filter((notice) => !notice.department || notice.department === '전사')
      if (scope === 'MY_DEPT') rows = rows.filter((notice) => notice.department && notice.department !== '전사')
      if (scope === 'UNREAD') rows = rows.filter((notice) => !notice.read)
      if (from) rows = rows.filter((notice) => notice.createdAt >= from)
      if (to) rows = rows.filter((notice) => notice.createdAt <= to)
      if (keyword) {
        rows = rows.filter((notice) => {
          if (searchType === 'title') return matches(notice.title, keyword)
          if (searchType === 'dept') return matches(notice.department, keyword)
          return matches(`${notice.title} ${notice.body}`, keyword)
        })
      }
      if (sort === 'views') rows.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.views - a.views || b.id - a.id)
      rows = rows.map((notice) => ({ ...notice, read: Boolean(notice.read) }))
      const pinned = separatePinned ? rows.filter((notice) => notice.pinned) : []
      if (separatePinned) rows = rows.filter((notice) => !notice.pinned)
      return {
        content: rows.slice((page - 1) * size, page * size),
        totalCount: rows.length, page, size, totalPages: Math.ceil(rows.length / size),
        pinned,
      }
    },
    async noticeSummary(filters) {
      const stats = await Promise.all(['ALL', 'ENTERPRISE', 'MY_DEPT', 'UNREAD'].map((scope) =>
        this.listNoticePage({ ...filters, scope, page: 1, separatePinned: false })))
      const [allCount, companyCount, myDeptCount, unreadCount] = stats.map((stat) => stat.totalCount)
      return { allCount, companyCount, myDeptCount, unreadCount, myDepts: [] }
    },
    /**
     * @description 선택 공지의 상세 내용과 조회수를 읽는다.
     * @사용처 pages/cmn/noti-view-screen.js의 open() → 반환 객체의 getNotice().
     */
    async getNotice(noticeId) {
      const notice = find(s.notices, noticeId, '공지')
      notice.views += 1
      notice.read = true
      return clone(notice)
    },
    /**
     * @description 조회 가능한 게시판 목록을 반환한다.
     * @사용처 pages/cmn/brd-post-screen.js의 init() → 반환 객체의 listBoards().
     */
    async listBoards() {
      return clone(s.boards)
    },
    /**
     * @description 선택 게시판과 검색 조건에 맞는 게시글을 조회한다.
     * @사용처 createImplementation()에서 반환하는 객체의 listPosts() 호출부.
     */
    async listPosts({ boardId, keyword = '' } = {}) {
      return s.posts.filter((p) => (!boardId || p.boardId === Number(boardId)) && matches(`${p.title} ${p.body}`, keyword))
        .sort((a, b) => b.id - a.id).map((p) => ({ ...clone(p), authorName: meName(p.authorName), commentCount: p.comments.length }))
    },
    /**
     * @description 게시판·제목 조건의 게시글을 페이지 형식으로 조회한다.
     * @사용처 pages/cmn/brd-post-screen.js의 load() → 반환 객체의 listPostPage().
     */
    async listPostPage({ boardId = '', keyword = '', searchType = 'titleBody', mineOnly, hasFile, category, sort = 'latest', page = 1, size = 10 } = {}) {
      const rows = (await this.listPosts({ boardId })).filter((post) => {
        if (mineOnly && post.author !== 0) return false
        if (hasFile && !post.hasFile) return false
        if (category && post.category !== category) return false
        if (!keyword) return true
        if (post.private && post.author !== 0) return false
        switch (searchType) {
          case 'title': return matches(post.title, keyword)
          case 'author': return matches(post.authorName, keyword)
          case 'comment': return post.comments.some((comment) => matches(comment.body, keyword))
          default: return matches(`${post.title} ${post.body}`, keyword)
        }
      }).sort((a, b) => Number(Boolean(b.fixed)) - Number(Boolean(a.fixed))
        || (sort === 'views' ? b.views - a.views : 0)
        || (sort === 'likes' ? (b.likeCount || 0) - (a.likeCount || 0) : 0)
        || b.createdAt.localeCompare(a.createdAt) || b.id - a.id)
      return { content: rows.slice((page - 1) * size, page * size), totalCount: rows.length, page, size, totalPages: Math.ceil(rows.length / size) }
    },
    /**
     * @description 선택 게시글의 내용과 댓글을 조회한다.
     * @사용처 pages/cmn/brd-post-screen.js의 open() → 반환 객체의 getPost().
     */
    async getPost(postId) {
      const post = find(s.posts, postId, '게시글')
      if (post.private && post.author !== 0) throw new Error('비공개 글은 작성자만 확인할 수 있습니다.')
      post.views += 1
      return { ...clone(post), authorName: meName(post.authorName), comments: post.comments.map((c) => ({ ...c, authorName: meName(c.authorName) })) }
    },
    async togglePostLike(postId) {
      const post = find(s.posts, postId, '게시글')
      if (post.author === 0 || post.private) throw new Error('이 게시글에는 추천할 수 없습니다.')
      post.liked = !post.liked
      post.likeCount = Math.max(0, (post.likeCount || 0) + (post.liked ? 1 : -1))
      return { liked: post.liked, likeCount: post.likeCount }
    },
    /**
     * @description 게시글 입력을 검증하고 등록·수정 결과를 반환한다.
     * @사용처 pages/cmn/brd-post-screen.js의 이벤트·목록 콜백 → 반환 객체의 savePost().
     */
    async savePost(postId, input) {
      if (!s.boards.some((b) => b.id === Number(input.boardId))) throw new Error('게시판을 선택해 주세요.')
      if (!isRequired(input.title) || !hasMaxLength(input.title, 250)) throw new Error('제목은 1~250자로 입력해 주세요.')
      if (!isRequired(input.body) || new TextEncoder().encode(input.body).length > 500000) throw new Error('내용은 500,000 byte 이하로 입력해 주세요.')
      if (postId) {
        const post = find(s.posts, postId, '게시글')
        if (post.author !== 0) throw new Error('본인이 작성한 글만 수정할 수 있습니다.')
        Object.assign(post, { boardId: Number(input.boardId), title: input.title.trim(), body: input.body.trim() })
        return post.id
      }
      let newPostId = id()
      while (s.posts.some((item) => item.id === newPostId)) newPostId = id()
      const post = { id: newPostId, boardId: Number(input.boardId), title: input.title.trim(), body: input.body.trim(), author: 0, authorName: '__ME__', views: 0, createdAt: todayKey(), comments: [] }
      s.posts.push(post)
      return post.id
    },
    /**
     * @description 선택한 게시글의 삭제를 처리한다.
     * @사용처 pages/cmn/brd-post-screen.js의 이벤트·목록 콜백 → 반환 객체의 deletePost().
     */
    async deletePost(postId) {
      const post = find(s.posts, postId, '게시글')
      if (post.author !== 0) throw new Error('본인이 작성한 글만 삭제할 수 있습니다.')
      s.posts = s.posts.filter((item) => item.id !== post.id)
    },
    /**
     * @description 선택 게시글에 댓글을 등록한다.
     * @사용처 pages/cmn/brd-post-screen.js의 이벤트·목록 콜백 → 반환 객체의 addComment().
     */
    async addComment(postId, body) {
      const post = find(s.posts, postId, '게시글')
      if (!isRequired(body) || !hasMaxLength(body, 1000)) throw new Error('댓글은 1~1,000자로 입력해 주세요.')
      post.comments.push({ id: id(), author: 0, authorName: '__ME__', body: body.trim(), createdAt: todayKey() })
    },
    /**
     * @description 선택 댓글의 삭제를 처리한다.
     * @사용처 pages/cmn/brd-post-screen.js의 이벤트·목록 콜백 → 반환 객체의 deleteComment().
     */
    async deleteComment(postId, commentId) {
      const post = find(s.posts, postId, '게시글')
      const comment = find(post.comments, commentId, '댓글')
      if (comment.author !== 0) throw new Error('본인이 작성한 댓글만 삭제할 수 있습니다.')
      post.comments = post.comments.filter((item) => item.id !== comment.id)
    },
    // ---- 알림 ----
    async listMessages({ type = '', unreadOnly = false } = {}) {
      return clone(s.messages.filter((m) => (!type || m.type === type) && (!unreadOnly || !m.read)).sort((a, b) => b.at.localeCompare(a.at)))
    },
    /**
     * @description 미리보기 알림의 읽음 상태를 변경한다.
     * @사용처 pages/cmn/msg-box-screen.js의 이벤트·목록 콜백 → 반환 객체의 markRead().
     */
    async markRead(ids) {
      const targets = new Set(ids.map(Number))
      s.messages.forEach((m) => { if (targets.has(m.id)) m.read = true })
    },
    /**
     * @description 선택한 미리보기 알림들을 제거한다.
     * @사용처 pages/cmn/msg-box-screen.js의 이벤트·목록 콜백 → 반환 객체의 removeMessages().
     */
    async removeMessages(ids) {
      if (!ids.length) throw new Error('삭제할 알림을 선택해 주세요.')
      const targets = new Set(ids.map(Number))
      s.messages = s.messages.filter((m) => !targets.has(m.id))
    },
    /**
     * @description 미리보기 알림 수신 설정을 반환한다.
     * @사용처 pages/cmn/msg-box-screen.js의 renderSettings() → 반환 객체의 getSettings().
     */
    async getSettings() {
      return clone(s.settings)
    },
    /**
     * @description 미리보기 알림 수신 설정을 갱신한다.
     * @사용처 pages/cmn/msg-box-screen.js의 이벤트·목록 콜백 → 반환 객체의 saveSettings().
     */
    async saveSettings(settings) {
      const next = {}
      MESSAGE_TYPES.filter(item => item.configurable !== false).forEach(({ value }) => {
        next[value] = {}
        MESSAGE_CHANNELS.forEach((channel) => { next[value][channel.value] = settings?.[value]?.[channel.value] === true })
      })
      s.settings = next
    },
    // ---- 자료실·문서 ----
    async listLibrary({ category = '', keyword = '' } = {}) {
      return clone(s.library.filter((f) => (!category || f.category === category) && matches(f.name, keyword)))
    },
    /**
     * @description 미리보기 자료 파일의 이름과 내용을 다운로드용으로 반환한다.
     * @사용처 pages/doc/file-lib-screen.js의 download() → 반환 객체의 downloadLibrary().
     */
    async downloadLibrary(fileId) {
      const file = find(s.library, fileId, '자료')
      // 미리보기에서는 실제 파일 대신 안내 텍스트 Blob 을 내려준다.
      return { filename: file.file, blob: new Blob([`미리보기 자료입니다: ${file.name}`], { type: 'text/plain;charset=utf-8' }) }
    },
    /**
     * @description 본인 소유 문서 목록을 조회한다.
     * @사용처 pages/doc/shr-mgt-screen.js의 update(), pages/doc/shr-mgt-screen.js의 query() → 반환 객체의
     * listMyDocs().
     */
    async listMyDocs() {
      return clone(s.myDocs)
    },
    /**
     * @description 문서 공유 대상으로 선택할 사용자 후보를 조회한다.
     * @사용처 pages/doc/shr-mgt-screen.js의 openShare() → 반환 객체의 listDocumentUsers().
     */
    async listDocumentUsers() { return clone(DIRECTORY) },
    /**
     * @description 선택 문서를 Blob과 파일명 형태로 내려받는다.
     * @사용처 pages/doc/shr-mgt-screen.js의 download() → 반환 객체의 downloadDoc().
     */
    async downloadDoc(docId, filename) {
      if (![...s.myDocs, ...s.sharedDocs].some((doc) => doc.id === Number(docId))) throw new Error('문서를 찾을 수 없습니다.')
      return { filename, blob: new Blob(['미리보기 문서입니다.'], { type: 'application/octet-stream' }) }
    },
    /**
     * @description 선택 문서의 파일 내용을 교체한다.
     * @사용처 pages/doc/shr-mgt-screen.js의 이벤트·목록 콜백 → 반환 객체의 replaceDoc().
     */
    async replaceDoc(docId, file) {
      validateUpload(file)
      const doc = find([...s.myDocs, ...s.sharedDocs], docId, '문서')
      if (doc.permission && doc.permission !== 'EDIT') throw new Error('편집 권한이 없습니다.')
      if (file.name.split('.').pop().toLowerCase() !== doc.name.split('.').pop().toLowerCase()) throw new Error('문서와 같은 확장자의 파일을 선택해 주세요.')
      doc.size = file.size
    },
    /**
     * @description 선택한 파일을 문서로 등록한다.
     * @사용처 pages/doc/shr-mgt-screen.js의 이벤트·목록 콜백 → 반환 객체의 addDoc().
     */
    async addDoc(file) {
      validateUpload(file)
      if (s.myDocs.some((d) => d.name === file.name)) throw new Error('같은 이름의 문서가 이미 있습니다.')
      const doc = { id: id(), name: file.name, size: file.size, createdAt: todayKey(), shares: [] }
      s.myDocs.unshift(doc)
      return clone(doc)
    },
    /**
     * @description 본인 소유 문서를 삭제한다.
     * @사용처 pages/doc/shr-mgt-screen.js의 이벤트·목록 콜백 → 반환 객체의 removeDoc().
     */
    async removeDoc(docId) {
      find(s.myDocs, docId, '문서')
      s.myDocs = s.myDocs.filter((d) => d.id !== Number(docId))
    },
    /**
     * @description 문서를 선택 사용자에게 지정 권한·만료일로 공유한다.
     * @사용처 pages/doc/shr-mgt-screen.js의 이벤트·목록 콜백 → 반환 객체의 shareDoc().
     */
    async shareDoc(docId, { userId, permission, expires }) {
      const doc = find(s.myDocs, docId, '문서')
      const user = DIRECTORY.find((item) => item.id === Number(userId))
      if (!user) throw new Error('공유 대상을 선택해 주세요.')
      if (!['READ', 'EDIT'].includes(permission)) throw new Error('공유 권한을 선택해 주세요.')
      if (expires && (!/^\d{4}-\d{2}-\d{2}$/.test(expires) || expires < todayKey())) throw new Error('공유 만료일은 오늘 이후여야 합니다.')
      if (doc.shares.some((share) => share.userId === user.id)) throw new Error('이미 공유한 사용자입니다.')
      doc.shares.push({ userId: user.id, name: user.name, permission, expires: expires || '' })
    },
    /**
     * @description 선택 사용자의 문서 공유 연결을 해제한다.
     * @사용처 pages/doc/shr-mgt-screen.js의 이벤트·목록 콜백 → 반환 객체의 unshareDoc().
     */
    async unshareDoc(docId, userId) {
      const doc = find(s.myDocs, docId, '문서')
      doc.shares = doc.shares.filter((share) => share.userId !== Number(userId))
    },
    /**
     * @description 현재 사용자에게 공유된 문서 목록을 조회한다.
     * @사용처 pages/doc/shr-mgt-screen.js의 query() → 반환 객체의 listSharedDocs().
     */
    async listSharedDocs() {
      return clone(s.sharedDocs)
    },
  }
}

/**
 * @description 일정 조회·등록·이동 API를 구성한다. 미리보기 메모리 상태는 참조하지 않는다.
 * @param {Function} call - 성공 응답을 해제하는 공통 요청 함수
 * @returns {Object} 기존 일정 서비스 메서드
 * @사용처 같은 파일의 createPortalService().
 */
function createScheduleApi(call) {
  return {
    /**
     * @description 지정한 월에 속한 일정·할일 목록을 조회한다.
     * @사용처 createScheduleApi() 내부 listItems 호출부.
     */
    listItems: async (month) => {
      const data = await call(`portal/schedules?${new URLSearchParams({ month })}`)
      if (!Array.isArray(data)) throw new Error('일정 목록 응답을 확인할 수 없습니다.')
      return data
    },
    /**
     * @description 일정·할일 등록 입력을 검증하고 저장한다.
     * @사용처 createScheduleApi() 내부 addItem 호출부.
     */
    addItem: (input) => {
      validateSchedule(input)
      return call('portal/schedules', { method: 'POST', body: input })
    },
    /**
     * @description 선택한 할일의 완료 상태를 전환한다.
     * @사용처 createScheduleApi() 내부 toggleItem 호출부.
     */
    toggleItem: (id) => call(`portal/schedules/${encodeURIComponent(id)}/completion`, { method: 'PATCH' }),
    /**
     * @description 기존 일정의 날짜·시간만 변경하고 변경 결과를 반환한다.
     * @사용처 createScheduleApi() 내부 moveItem 호출부.
     */
    moveItem: (id, input) => {
      validateScheduleDate(input)
      return call(`portal/schedules/${encodeURIComponent(id)}/date`, {
        method: 'PATCH', body: { date: input.date, time: input.time || '' },
      }).then((data) => {
        if (!data || String(data.id) !== String(id) || data.date !== input.date || data.time !== (input.time || '')) {
          throw new Error('일정 변경 결과를 확인할 수 없습니다. 다시 조회해 주세요.')
        }
        return data
      })
    },
    /**
     * @description 선택한 일정·할일을 삭제한다.
     * @사용처 createScheduleApi() 내부 removeItem 호출부.
     */
    removeItem: (id) => call(`portal/schedules/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  }
}

/**
 * @description 알림함 운영 API(portal/messages)를 구성한다. 목록·읽음·삭제·수신 설정을 서버 본인 기준으로 처리한다.
 * @param {Function} call - 성공 응답을 해제하는 공통 요청 함수
 * @returns {Object} 알림 서비스 메서드(listMessages, markRead, removeMessages, getSettings, saveSettings)
 * @사용처 같은 파일의 createPortalService(), pages/cmn/msg-box-screen.js.
 */
function createMessageApi(call) {
  return {
    /**
     * @description 본인 알림 목록을 유형·읽음 조건으로 조회한다.
     * @사용처 pages/cmn/msg-box-screen.js 의 load().
     */
    listMessages: async ({ type = '', unreadOnly = false } = {}) => {
      const query = new URLSearchParams({ unread_only: String(Boolean(unreadOnly)) })
      if (type) query.set('type', type)
      const data = await call(`portal/messages?${query}`)
      if (!Array.isArray(data)) throw new Error('알림 목록 응답을 확인할 수 없습니다.')
      return data
    },
    /**
     * @description 선택한 알림을 읽음 처리한다. 대상이 없으면 요청하지 않는다.
     * @사용처 pages/cmn/msg-box-screen.js 의 선택 읽음·전체 읽음·상세 열기.
     */
    markRead: async (ids) => {
      if (!ids.length) return
      await call('portal/messages/read', { method: 'POST', body: { ids: ids.map(Number) } })
    },
    /**
     * @description 선택한 알림을 삭제한다.
     * @사용처 pages/cmn/msg-box-screen.js 의 선택 삭제.
     */
    removeMessages: async (ids) => {
      if (!ids.length) throw new Error('삭제할 알림을 선택해 주세요.')
      await call('portal/messages/delete', { method: 'POST', body: { ids: ids.map(Number) } })
    },
    /**
     * @description 유형별 수신 설정을 조회한다.
     * @사용처 pages/cmn/msg-box-screen.js 의 renderSettings().
     */
    getSettings: async () => {
      const data = await call('portal/messages/settings')
      if (!data || typeof data !== 'object') throw new Error('알림 수신 설정 응답을 확인할 수 없습니다.')
      return data
    },
    /**
     * @description 유형별 수신 설정을 저장한다(설정 대상이 아닌 유형은 보내지 않는다).
     * @사용처 pages/cmn/msg-box-screen.js 의 설정 저장 버튼.
     */
    saveSettings: async (settings) => {
      const body = {}
      MESSAGE_TYPES.filter(item => item.configurable !== false).forEach(({ value }) => {
        body[value] = {}
        MESSAGE_CHANNELS.forEach((channel) => { body[value][channel.value] = settings?.[value]?.[channel.value] === true })
      })
      await call('portal/messages/settings', { method: 'PUT', body: { settings: body } })
    },
  }
}

/**
 * @description 결재 요청 어댑터를 구성하며 결재선·결정·버전 값의 기존 전달 규격을 유지한다.
 * @param {Function} call - 성공 응답을 해제하는 공통 요청 함수
 * @returns {Object} 기존 결재 서비스 메서드
 * @사용처 같은 파일의 createPortalService().
 */
function createApprovalApi(call, request, signal) {
  return {
    canExportMyApprovals: () => call('portal/approvals/export-permission'),
    exportMyApprovals: ({ box, ids, sort }) => request('portal/approvals/export', {
      method: 'POST', body: { box, ids, sort }, signal, responseType: 'blob',
      expectedContentType: 'spreadsheetml.sheet', useResponseMessage: true,
    }),
    getDraftProfile: () => call('portal/me/profile'),
    /**
     * @description 결재선에 지정할 수 있는 결재자 후보를 조회한다.
     * @사용처 createApprovalApi() 내부 listApprovers 호출부.
     */
    listApprovers: () => call('platform/approvals/approvers'),
    defaultApprovalLine: () => call('platform/approvals/default-line'),
    listApprovalForms: () => call('platform/approvals/forms'),
    /**
     * @description 양식별 즐겨찾기 여부와 양식 ID를 조회한다(all=Y: 전체 양식 포함). 응답 키는 snake_case 다.
     * @사용처 pages/apr/req-sub-screen.js 의 loadFavorites().
     */
    listFormFavorites: () => call('portal/approvals/forms?all=Y'),
    /**
     * @description 결재 양식 즐겨찾기를 추가·해제한다(서버가 사용자별 최대 개수와 중복을 검증).
     * @사용처 pages/apr/req-sub-screen.js 의 toggleFavorite().
     */
    setFormFavorite: (formId, favorite) => call(`portal/approvals/forms/${encodeURIComponent(formId)}/favorite`, {
      method: 'PUT', body: { fav_yn: favorite ? 'Y' : 'N' },
    }),
    getApproval: id => call(`platform/approvals/${encodeURIComponent(id)}`),
    updateApprovalDraft: (id, version, input, draft = true) => call(`platform/approvals/${encodeURIComponent(id)}?version=${encodeURIComponent(version)}`, { method: 'PUT', body: { ...input, draft } }),
    /**
     * @description 기안 입력과 결재선을 검증해 문서를 임시 저장하거나 상신한다.
     * @사용처 createApprovalApi() 내부 submitApproval 호출부.
     */
    submitApproval: (input, draft = false) => call('platform/approvals', {
      method: 'POST', body: { ...input, draft },
    }),
    /**
     * @description 현재 사용자가 처리할 결재 대기 문서를 조회한다.
     * @사용처 createApprovalApi() 내부 listWaiting 호출부.
     */
    listWaiting: () => call('platform/approvals/waiting'),
    /**
     * @description 선택 문서에 승인·반려 결과와 결재 의견을 반영한다.
     * @사용처 createApprovalApi() 내부 decide 호출부.
     */
    decide: (approvalId, decision, comment = '', version = 0) => call(
      `platform/approvals/${encodeURIComponent(approvalId)}/decision`,
      { method: 'PATCH', body: { decision, comment, version } },
    ),
    /**
     * @description 현재 사용자의 기안 문서를 상태·검색 조건으로 조회한다.
     * @사용처 createApprovalApi() 내부 listMyApprovals 호출부.
     */
    listMyApprovals: ({ status = '', keyword = '' } = {}) => {
      const query = new URLSearchParams()
      if (status) query.set('status', status)
      if (keyword) query.set('keyword', keyword)
      const suffix = query.size ? `?${query}` : ''
      return call(`platform/approvals/mine${suffix}`)
    },
    /**
     * @description 진행 중인 본인 기안 문서의 회수를 처리한다.
     * @사용처 createApprovalApi() 내부 withdrawApproval 호출부.
     */
    withdrawApproval: (approvalId, version = 0) => call(
      `platform/approvals/${encodeURIComponent(approvalId)}/withdraw?version=${encodeURIComponent(version)}`,
      { method: 'PATCH' },
    ),
  }
}

/**
 * @description 공지 목록·페이지·상세 조회의 응답 변환을 같은 업무 안에서 관리한다.
 * @param {Function} call - 성공 응답을 해제하는 공통 요청 함수
 * @returns {Object} 기존 공지 서비스 메서드
 * @사용처 같은 파일의 createPortalService().
 */
function createNoticeApi(call, request, signal) {
  // 공지사항: 로그인한 사용자가 게시 중인 공지만 조회한다(서버 /api/portal/notices). 작성자는 서버가 내려 주지 않아 고정 표기한다.
  const toNotice = (row) => ({
    id: row.noticeId,
    category: row.category,
    title: row.title,
    body: row.body ?? '',
    pinned: row.pinned === 'Y',
    read: row.read,
    department: row.postDeptName ?? row.department,
    fileCount: row.fileCount,
    files: row.files ?? [],
    firstReadNow: row.firstReadNow,
    prevNotice: row.prevNotice,
    nextNotice: row.nextNotice,
    views: row.views ?? 0,
    createdAt: String(row.createdAt || '').slice(0, 10),
    author: row.author ?? (row.postDeptName ? undefined : NOTICE_AUTHOR),
  })
  /**
   * @description 공지 조회의 페이지·분류·제목 조건을 쿼리 문자열로 만든다.
   * @사용처 같은 파일의 listNoticePage().
   */
  const noticeQuery = ({ category = '', keyword = '', searchType = 'titleBody', scope = 'ALL', sort = 'latest', from = '', to = '', deptId, page = 1, size = 10, separatePinned } = {}) => {
    const query = new URLSearchParams({ page: String(page), size: String(size) })
    if (category) query.set('category', category)
    if (keyword.trim()) {
      query.set('keyword', keyword.trim())
      query.set('searchType', { title: 'TITLE', titleBody: 'TITLE_BODY', dept: 'DEPT' }[searchType] || 'TITLE_BODY')
    }
    if (scope !== 'ALL') query.set('scope', scope === 'ENTERPRISE' ? 'COMPANY' : scope)
    if (sort === 'views') query.set('sort', 'VIEWS')
    if (from) query.set('from', from)
    if (to) query.set('to', to)
    if (scope === 'MY_DEPT' && deptId) query.set('deptId', deptId)
    if (separatePinned) query.set('separatePinned', 'true')
    return query
  }
  return {
    /**
     * @description 분류·제목 검색 조건에 맞는 공지 목록을 조회한다.
     * @사용처 createNoticeApi() 내부 listNotices 호출부.
     */
    listNotices: async ({ category = '', keyword = '' } = {}) => {
      const query = new URLSearchParams({ size: String(NOTICE_FETCH_SIZE) })
      if (category) query.set('category', category)
      if (keyword) query.set('title', keyword.trim())
      const data = await call(`portal/notices?${query}`)
      const rows = Array.isArray(data) ? data : data?.content
      if (!Array.isArray(rows)) throw new Error('요청을 처리하지 못했습니다.')
      return rows.map(toNotice)
    },
    /**
     * @description 공지 목록을 서버 페이지 또는 미리보기 페이지 형식으로 조회한다.
     * @사용처 createNoticeApi() 내부 listNoticePage 호출부.
     */
    listNoticePage: async (filters) => {
      const data = await call(`portal/notices?${noticeQuery(filters)}`)
      if (!Array.isArray(data?.content) || !Number.isInteger(data.totalCount) ||
          data.totalCount < 0 || !Number.isInteger(data.page) || data.page < 1 ||
          !Number.isInteger(data.size) || data.size < 1 || !Number.isInteger(data.totalPages) || data.totalPages < 0) {
        throw new Error('공지 목록 응답을 확인할 수 없습니다.')
      }
      return { ...data, content: data.content.map(toNotice), pinned: (data.pinned || []).map(toNotice) }
    },
    noticeSummary: (filters) => call(`portal/notices/summary?${noticeQuery(filters)}`),
    /**
     * @description 선택 공지의 상세 내용과 조회수를 읽는다.
     * @사용처 createNoticeApi() 내부 getNotice 호출부.
     */
    getNotice: async (noticeId, filters) => toNotice(await call(`portal/notices/${encodeURIComponent(noticeId)}?${noticeQuery(filters)}`)),
    downloadNoticeArchive: (id) => request(`portal/notices/${encodeURIComponent(id)}/files/archive`, { signal, responseType: 'blob', useResponseMessage: true }),
  }
}

/**
 * @description 게시판·게시글·댓글 요청과 페이지 응답 검증을 구성한다.
 * @param {Function} call - 성공 응답을 해제하는 공통 요청 함수
 * @returns {Object} 기존 게시판 서비스 메서드
 * @사용처 같은 파일의 createPortalService().
 */
function createBoardApi(call) {
  /**
   * @description 게시글 식별자를 인코딩해 게시글 API 상대 경로를 만든다.
   * @사용처 같은 파일의 getPost(), savePost(), deletePost().
   */
  const postPath = (id) => `portal/boards/posts/${encodeURIComponent(id)}`
  const detailPath = (id) => `portal/posts/${encodeURIComponent(id)}`
  const toPost = (row) => ({
    ...row,
    category: row.categoryName ?? row.category,
    hasFile: row.fileCount === undefined ? Boolean(row.hasFile) : row.fileCount > 0,
    comments: row.comments ?? [],
  })
  const searchTypes = { titleBody: 'TITLE_BODY', title: 'TITLE', author: 'AUTHOR', comment: 'COMMENT' }
  const sortTypes = { latest: 'LATEST', views: 'VIEWS', likes: 'LIKES' }
  return {
    /**
     * @description 조회 가능한 게시판 목록을 반환한다.
     * @사용처 createBoardApi() 내부 listBoards 호출부.
     */
    listBoards: () => call('portal/boards'),
    getBoardInfo: (id) => call(`portal/boards/${encodeURIComponent(id)}`),
    /**
     * @description 게시판·제목 조건의 게시글을 페이지 형식으로 조회한다.
     * @사용처 createBoardApi() 내부 listPostPage 호출부.
     */
    listPostPage: async ({ boardId = '', keyword = '', searchType = 'titleBody', category, mineOnly, hasFile, sort = 'latest', page = 1, size = 10 } = {}) => {
      const query = new URLSearchParams({ page: String(page), size: String(size) })
      if (boardId) query.set('boardId', boardId)
      if (keyword.trim()) query.set('keyword', keyword.trim())
      if (searchType !== 'titleBody' && searchTypes[searchType]) query.set('searchType', searchTypes[searchType])
      if (category) query.set('categoryName', category)
      if (mineOnly) query.set('mine', 'true')
      if (hasFile) query.set('hasFile', 'true')
      if (sort !== 'latest' && sortTypes[sort]) query.set('sort', sortTypes[sort])
      const data = await call(`portal/boards/posts?${query}`)
      if (!Array.isArray(data?.content) || !Number.isInteger(data.totalCount) || data.totalCount < 0 ||
          !Number.isInteger(data.page) || data.page < 1 || !Number.isInteger(data.totalPages) || data.totalPages < 0) {
        throw new Error('게시글 목록 응답을 확인할 수 없습니다.')
      }
      return { ...data, content: data.content.map(toPost) }
    },
    /**
     * @description 선택 게시글의 내용과 댓글을 조회한다.
     * @사용처 createBoardApi() 내부 getPost 호출부.
     */
    getPost: async (id) => toPost(await call(postPath(id))),
    togglePostLike: (id, liked) => call(`${detailPath(id)}/like`, { method: liked ? 'DELETE' : 'POST' }),
    listPostComments: (id, cursor) => call(`${detailPath(id)}/comments?size=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`),
    listPostDrafts: () => call('portal/posts/drafts'),
    savePostDraft: (id, input) => call(id ? detailPath(id) : `portal/boards/${encodeURIComponent(input.boardId)}/posts`, {
      method: id ? 'PUT' : 'POST',
      body: { ...input, boardId: Number(input.boardId), action: 'DRAFT' },
    }),
    /**
     * @description 게시글 입력을 검증하고 등록·수정 결과를 반환한다.
     * @사용처 createBoardApi() 내부 savePost 호출부.
     */
    savePost: async (id, input) => {
      const result = await call(id ? postPath(id) : 'portal/boards/posts', {
        method: id ? 'PUT' : 'POST',
        body: { ...input, boardId: Number(input.boardId) },
      })
      return result.id
    },
    /**
     * @description 선택한 게시글의 삭제를 처리한다.
     * @사용처 createBoardApi() 내부 deletePost 호출부.
     */
    deletePost: (id, version) => call(version ? `${detailPath(id)}?version=${encodeURIComponent(version)}` : postPath(id), { method: 'DELETE' }),
    /**
     * @description 선택 게시글에 댓글을 등록한다.
     * @사용처 createBoardApi() 내부 addComment 호출부.
     */
    addComment: (id, body, parentCommentId) => call(`${parentCommentId ? detailPath(id) : postPath(id)}/comments`, { method: 'POST', body: { body, parentCommentId } }),
    updateComment: (_id, commentId, body, version) => call(`portal/comments/${encodeURIComponent(commentId)}`, { method: 'PUT', body: { body, version } }),
    /**
     * @description 선택 댓글의 삭제를 처리한다.
     * @사용처 createBoardApi() 내부 deleteComment 호출부.
     */
    deleteComment: (id, commentId, version) => call(version
      ? `portal/comments/${encodeURIComponent(commentId)}?version=${encodeURIComponent(version)}`
      : `${postPath(id)}/comments/${encodeURIComponent(commentId)}`, { method: 'DELETE' }),
  }
}

/**
 * @description 문서 요청을 구성한다. JSON은 call, 파일 다운로드는 기존 Blob 요청 경로를 사용한다.
 * @param {Function} call - 성공 응답을 해제하는 공통 요청 함수
 * @param {Function} request - 호출자가 주입한 ApiClient 요청 함수
 * @param {AbortSignal} signal - 기존 화면 요청의 취소 신호
 * @returns {Object} 기존 문서 서비스 메서드
 * @사용처 같은 파일의 createPortalService(). 파일·공유 검증 기준은 변경하지 않는다.
 */
function createDocumentsApi(call, request, signal) {
  /**
   * @description 문서 식별자를 인코딩해 문서 API 상대 경로를 만든다.
   * @사용처 같은 파일의 removeDoc(), shareDoc(), unshareDoc().
   */
  const docPath = (id) => `portal/documents/${encodeURIComponent(id)}`
  /**
   * @description 업로드 파일을 FormData 본문으로 구성한다.
   * @사용처 같은 파일의 addDoc(), replaceDoc().
   */
  const uploadBody = (file) => {
    validateUpload(file)
    const body = new FormData()
    body.append('file', file)
    return body
  }
  return {
    /**
     * @description 본인 소유 문서 목록을 조회한다.
     * @사용처 createDocumentsApi() 내부 listMyDocs 호출부.
     */
    listMyDocs: () => call('portal/documents/mine'),
    /**
     * @description 현재 사용자에게 공유된 문서 목록을 조회한다.
     * @사용처 createDocumentsApi() 내부 listSharedDocs 호출부.
     */
    listSharedDocs: () => call('portal/documents/shared'),
    /**
     * @description 문서 공유 대상으로 선택할 사용자 후보를 조회한다.
     * @사용처 createDocumentsApi() 내부 listDocumentUsers 호출부.
     */
    listDocumentUsers: () => call('portal/documents/users'),
    /**
     * @description 선택한 파일을 문서로 등록한다.
     * @사용처 createDocumentsApi() 내부 addDoc 호출부.
     */
    addDoc: (file) => call('portal/documents', { method: 'POST', body: uploadBody(file) }),
    /**
     * @description 본인 소유 문서를 삭제한다.
     * @사용처 createDocumentsApi() 내부 removeDoc 호출부.
     */
    removeDoc: (id) => call(docPath(id), { method: 'DELETE' }),
    /**
     * @description 문서를 선택 사용자에게 지정 권한·만료일로 공유한다.
     * @사용처 createDocumentsApi() 내부 shareDoc 호출부.
     */
    shareDoc: (id, input) => {
      const userId = Number(input.userId)
      if (!Number.isSafeInteger(userId) || userId <= 0) throw new Error('공유 대상을 선택해 주세요.')
      if (!['READ', 'EDIT'].includes(input.permission)) throw new Error('공유 권한을 선택해 주세요.')
      if (input.expires && (!/^\d{4}-\d{2}-\d{2}$/.test(input.expires) || input.expires < todayKey())) throw new Error('공유 만료일은 오늘 이후로 선택해 주세요.')
      return call(`${docPath(id)}/shares`, {
        method: 'PUT', body: { userId, permission: input.permission, expires: input.expires || null },
      })
    },
    /**
     * @description 선택 사용자의 문서 공유 연결을 해제한다.
     * @사용처 createDocumentsApi() 내부 unshareDoc 호출부.
     */
    unshareDoc: (id, userId) => call(`${docPath(id)}/shares/${encodeURIComponent(userId)}`, { method: 'DELETE' }),
    /**
     * @description 선택 문서의 파일 내용을 교체한다.
     * @사용처 createDocumentsApi() 내부 replaceDoc 호출부.
     */
    replaceDoc: (id, file) => call(`${docPath(id)}/content`, { method: 'PUT', body: uploadBody(file) }),
    /**
     * @description 선택 문서를 Blob과 파일명 형태로 내려받는다.
     * @사용처 createDocumentsApi() 내부 downloadDoc 호출부.
     */
    downloadDoc: async (id, filename) => ({ filename, blob: await request(`${docPath(id)}/download`, { signal, responseType: 'blob' }) }),
  }
}

/**
 * @description 사내 자료실 요청을 구성한다. 목록은 서버가 내려주고, 다운로드는 자료 ID 로만 요청한다(경로 입력 금지).
 * @param {Function} call - 성공 응답을 해제하는 공통 요청 함수
 * @param {Function} request - 호출자가 주입한 ApiClient 요청 함수
 * @param {AbortSignal} signal - 화면 요청의 취소 신호
 * @returns {Object} listLibrary, downloadLibrary
 * @사용처 같은 파일의 createPortalService(), pages/doc/file-lib-screen.js
 */
function createLibraryApi(call, request, signal) {
  const files = new Map() // 목록 조회 때 받은 ID → 파일명(다운로드 저장명)
  return {
    /**
     * @description 게시 중인 사내 자료 목록을 조회한다. 분류·검색은 화면에서 필터한다.
     * @사용처 createLibraryApi() 내부 listLibrary 호출부.
     */
    listLibrary: async () => {
      const rows = await call('portal/library')
      rows.forEach((row) => files.set(row.id, row.file))
      return rows
    },
    /**
     * @description 자료 파일을 Blob과 파일명 형태로 내려받는다.
     * @사용처 createLibraryApi() 내부 downloadLibrary 호출부.
     */
    downloadLibrary: async (id) => ({
      filename: files.get(id) || 'download',
      blob: await request(`portal/library/${encodeURIComponent(id)}/download`, { signal, responseType: 'blob', useResponseMessage: true }),
    }),
  }
}

/**
 * @name createPortalService
 * @description 미리보기는 메모리 상태를 사용하고 운영은 연결된 API만 호출한다.
 * @param {Object} [options] - preview, 공통 request, 화면 종료 시 취소할 signal
 * @returns {Object} 비동기 업무 함수 모음. 운영 미연결 기능은 NOT_CONNECTED 오류로 거부한다.
 */
export function createPortalService({ preview = false, request, signal } = {}) {
  const implementation = createImplementation()
  if (preview) return implementation
  // 운영 미연결 기능에 샘플 데이터가 노출되지 않도록 기본 구현을 모두 차단한 뒤 API별로 덮어쓴다.
  const unavailable = Object.fromEntries(Object.keys(implementation).map((name) => [name, async () => { throw new Error(NOT_CONNECTED) }]))
  if (typeof request !== 'function') return unavailable

  /**
   * @description 주입된 공통 요청 함수에 업무 경로·옵션을 전달하고 응답 데이터를 해제한다.
   * @사용처 같은 파일의 listItems(), addItem(), toggleItem().
   */
  const call = createApiCall(request, '요청을 처리하지 못했습니다.', { signal, useResponseMessage: true })
  return { ...unavailable, ...createScheduleApi(call), ...createApprovalApi(call, request, signal),
    ...createNoticeApi(call, request, signal), ...createMessageApi(call), ...createBoardApi(call), ...createDocumentsApi(call, request, signal), ...createLibraryApi(call, request, signal),
    downloadAttachment: (id) => request(`com/files/${encodeURIComponent(id)}/download`, { signal, responseType: 'blob', useResponseMessage: true }),
    previewAttachment: (id) => request(`com/files/${encodeURIComponent(id)}/preview`, { signal, responseType: 'blob', useResponseMessage: true }),
    uploadAttachment: (file, fileGrpId) => {
      const body = new window.FormData()
      body.set('file', file)
      if (fileGrpId) body.set('fileGrpId', String(fileGrpId))
      return call('com/files', { method: 'POST', body })
    },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 미리보기는 복제한 메모리 데이터를 사용하고, 연결된 운영 기능은 공통 request로 서버를 호출한다.
 * - 구성: createPortalService는 모드 선택·공통 요청·업무별 어댑터 조립만 담당한다. 업무 어댑터는 파일 내부에서만 사용한다.
 * - 경계: 연결하지 않은 기능만 안내 오류를 반환한다. 화면 검증과 별개로 서버 권한·입력 검증이 필요하다.
 * [초보자 핵심 개념]
 * 1) 서비스에 규칙을 모으면 화면이 바뀌어도 업무 규칙은 한곳에서 유지된다.
 * 2) structuredClone 으로 복사본을 반환해 화면이 원본 상태를 직접 바꾸지 못하게 한다.
 */
