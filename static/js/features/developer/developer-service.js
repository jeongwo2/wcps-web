/**
 * @fileName developer-service.js
 * @description 개발자 카탈로그의 저장소 기준 자료와 검색 조건을 제공한다. DOM을 조작하지 않는다.
 * @사용처 developer-screen.js. 문서 경로는 서버 다운로드 URL이 아닌 저장소 내 위치다.
 */
import { routes } from '../../config/menu-routes.js'
import { unwrapApiResponse } from '../../common/api-response.js'

/** 공통 ApiClient를 통해 개발 업무의 성공 응답을 해제한다. */
async function requestData(request, signal, path, options = {}) {
  if (typeof request !== 'function') throw new Error('개발 업무 서비스가 연결되지 않았습니다.')
  const response = await request(path, { signal, ...options })
  return unwrapApiResponse(response, '개발 업무 요청을 처리하지 못했습니다.', { strict: true })
}

/** 원본의 식별자와 소스 위치를 읽기 전용 카탈로그 행으로 구성한다. */
const record = (id, title, category, source, description, detail = '') => ({ id, title, category, source, description, detail })
// 사용자 제공 ERD는 목표 설계이며 현재 DB 조회 결과·배포 완료 상태와 구분한다.
const targetTables = [
  ['TB_DEPT', '조직·부서', '조직·사용자', 'DEPT_CD / UPPER_DEPT_CD / MGR_USER_ID / SRC_TYPE_CD / SORT_ORD / USE_YN'],
  ['TB_USER', '사용자·개인설정', '조직·사용자', 'USER_ID / EMP_NO / USER_NM / ACCT_STAT_CD / PREF_JSON / PWD_CHG_DT / FAIL_CNT'],
  ['TB_USER_DEPT_MAP', '원소속·겸직 통합', '조직·사용자', 'USER_ID + DEPT_CD / MAIN_YN / POS_CD / DUTY_CD / VALID_START_DT / END_DT'],
  ['TB_ROLE', '역할·데이터범위', '권한·메뉴·프로그램', 'ROLE_CD / PRIO_ORD / DATA_SCOPE_CD(ALL·DIV·DEPT·SELF) / ACT_READ~UNMASK_YN'],
  ['TB_USER_GRP', '사용자그룹', '권한·메뉴·프로그램', 'GRP_CD / GRP_NM / GRP_TYPE_CD / MEMBER_JSON / USE_YN'],
  ['TB_AUTH_GRANT', '개인·그룹·예외 권한', '권한·메뉴·프로그램', 'GRANT_SEQ / TARGET_TYPE(USER·GRP) / TARGET_ID / GRANT_TYPE(ROLE·MENU) / GRANT_ID / VALID_START_DT / END_DT'],
  ['TB_PROG', '화면·API·배치', '권한·메뉴·프로그램', 'PROG_CD / PROG_TYPE(SCR·API·BAT) / MENU_URL / API_JSON / SUPP_READ~EXCEL_YN'],
  ['TB_MENU', '포털 메뉴 트리', '권한·메뉴·프로그램', 'MENU_CD / UPPER_MENU_CD / PROG_CD / PORTAL_TYPE(ADM·USR·DVP)'],
  ['TB_ROLE_MENU_AUTH', '역할별 메뉴·버튼', '권한·메뉴·프로그램', 'ROLE_CD + MENU_CD / AUTH_ACCESS~EXCEL_YN'],
  ['TB_CODE_GRP', '공통코드 그룹', '기준정보·설정·알림·파일', 'GRP_CD / SYS_TYPE_CD(SYS·HR·GEN) / ATTR1~3_DESC'],
  ['TB_CODE_DTL', '상세코드·직급·메시지', '기준정보·설정·알림·파일', 'GRP_CD + DTL_CD / DTL_NM / DTL_EN_NM / ATTR_1~3 / VALID_DT'],
  ['TB_SYS_CONF', '보안정책·공휴일', '기준정보·설정·알림·파일', 'CONF_TYPE(SEC·HOLI) + CONF_KEY / CONF_VAL / WORK_YN'],
  ['TB_NOTIF_TPL', '알림 템플릿', '기준정보·설정·알림·파일', 'TPL_CD / URGENT_YN / USE_CHNL / CHNL_BODY_JSON'],
  ['TB_NOTIF_SEND_LOG', '알림 발송·수신함', '기준정보·설정·알림·파일', 'SEND_SEQ / TPL_CD / CHNL_CD / RCVR_USER_ID / SEND_STAT_CD / READ_DT'],
  ['TB_FILE_MST', '첨부파일·검사·반출', '기준정보·설정·알림·파일', 'FILE_ID / FILE_GRP_ID / SCAN_STAT_CD / VER_NO / DWN_HIST_JSON'],
  ['TB_APPR_FORM', '결재 양식', '결재·근태·업무·일정', 'FORM_ID / FORM_HTML_TPL / DEFAULT_LINE_JSON'],
  ['TB_APPR_DOC', '기안 문서', '결재·근태·업무·일정', 'DOC_ID / FORM_ID / DOC_NO / DOC_STAT_CD / REF_BIZ_TYPE / REF_ID / FILE_GRP_ID'],
  ['TB_APPR_LINE', '결재·합의·참조·대결', '결재·근태·업무·일정', 'DOC_ID + LINE_SEQ / APPR_USER_ID / ACT_USER / APPR_TYPE_CD / APPR_STAT_CD / PROC_DT'],
  ['TB_ATT_DAILY', '일일 출퇴근', '결재·근태·업무·일정', 'USER_ID + WORK_DT / IN_DT / OUT_DT / IP / WORK_MIN / ATT_STAT_CD'],
  ['TB_LEAVE_MGT', '연차잔여·휴가신청', '결재·근태·업무·일정', 'LEAVE_ID / USER_ID / REC_TYPE(BAL·REQ) / LEAVE_TYPE_CD / DAYS / APPR_DOC_ID / STAT_CD'],
  ['TB_SVC_WORK_DOC', '업무문서함·서비스신청', '결재·근태·업무·일정', 'DOC_SVC_ID / BIZ_TYPE(DOC·SVC) / SCOPE_CD(MY·DEPT·SHARE) / FILE_GRP_ID / STAT_CD'],
  ['TB_CAL_RSV', '일정·회의실 예약', '결재·근태·업무·일정', 'CAL_RSV_ID / REC_TYPE(EVENT·ROOM_MST·ROOM_RSV) / USER_ID / DEPT_CD / REF_ROOM_ID / START_DT'],
  ['TB_BOARD_MST', '게시판 설정', '소통·참여·운영·개발', 'BRD_ID / BRD_TYPE_CD / READ_ROLE / WRITE_ROLE'],
  ['TB_BOARD_POST', '게시글·답변·배너', '소통·참여·운영·개발', 'POST_ID / BRD_ID / TITLE / BODY / ANS_TXT / TOP_YN / POST_START / END'],
  ['TB_BOARD_CMT', '게시글 댓글', '소통·참여·운영·개발', 'CMT_SEQ / POST_ID / REG_USER_ID / CMT_TXT. 게시글과 댓글을 개별 수정한다.'],
  ['TB_PARTICIPATE', '설문·행사·교육 모집', '소통·참여·운영·개발', 'PART_ID / PART_TYPE(SURV·EVT·EDU) / MAX_CNT / ITEM_JSON'],
  ['TB_PARTICIPATE_DTL', '개인 응답·신청', '소통·참여·운영·개발', 'DTL_SEQ / PART_ID / USER_ID / RSP_JSON / STAT_CD. 중복 방지 키는 모집과 사용자 조합으로 서버 계약 확정 필요.'],
  ['TB_SYS_LOG', '접속·감사·연계·배치 로그', '소통·참여·운영·개발', 'LOG_SEQ / LOG_CAT_CD / TRACE_ID / TARGET_ID / LOG_PAYLOAD_JSON'],
  ['TB_DEV_SPEC_CATALOG', '개발자 명세·표준사전', '소통·참여·운영·개발', 'SPEC_ID / SPEC_TYPE(FUNC·DB·IF·STD·MOCK) / STAT_CD(REQ·SUPP·APPR) / SPEC_JSON / REV_OPINION'],
]
const catalogs = {
  DVP_API_DOC: [
    record('GET auth/me', '로그인 사용자 조회', '인증', 'static/js/core/auth/auth-service.js', '현재 세션 복원과 로그인 사용자 확인', '공통 ApiClient 경유. 세션 만료 시 재로그인 안내. 응답과 권한은 서버 계약을 확인하세요.'),
    record('GET portal/schedules', '월별 일정·할 일 조회', '포털', 'static/js/features/portal/portal-service.js', 'month=YYYY-MM 조건으로 개인 일정 조회', '응답의 success·data를 공통 Service에서 해제합니다. 날짜·소유자 검증은 서버에서 수행합니다.'),
    record('GET portal/notices', '공지 목록 조회', '포털', 'static/js/features/portal/portal-service.js', '분류·제목·페이지 조건 조회', '목록 응답 content를 화면 항목으로 변환합니다. API 상세 계약은 Controller와 관련 DTO를 확인하세요.'),
    record('CMN_HELP', '문의 API 설계', '문의', 'docs/05_Interface_Specification/11-cmn-help-api-design.md', '문의 등록·내 문의 조회·답변 업무 계약', '설계 문서와 현재 구현의 차이는 관련 InquiryController·Service·Mapper에서 확인하세요.'),
  ],
  DVP_DB_DOC: [
    ...targetTables.map(([id, title, domain, fields]) => record(`TARGET:${id}`, title, `목표 ERD · ${domain}`,
      '사용자 제공 통합 ERD', `${id} · 목표 설계`, `핵심 항목: ${fields}\n현재 DB의 실제 테이블·컬럼·제약조건은 서버 명세 조회에서 별도로 확인합니다. 이 항목은 마이그레이션 또는 API 연결 완료를 의미하지 않습니다.`)),
    ...[['tb_user', '사용자'], ['tb_menu', '메뉴'], ['tb_author_menu', '권한별 메뉴'], ['tb_cmmn_code_grp', '공통코드 그룹'], ['tb_cmmn_code', '공통코드']]
      .map(([id, title]) => record(id, title, '테이블', 'database/migration/V001__create_tables.sql', 'DDL·키·제약조건의 기준 소스', '상세 정의: docs/05-database-design.md. 변경 적용은 환경별 설정을 확인하고 승인된 마이그레이션 절차를 따르세요.')),
    record('DB-DESIGN', 'ERD·테이블 정의서', '설계', 'docs/05-database-design.md', '테이블·컬럼·인덱스·명명 기준', '승인된 표준만 컬럼 정의에 반영합니다. 이 화면의 참조 목록은 표준 승인 결과를 의미하지 않습니다.'),
  ],
  DVP_IF_DOC: [
    record('IF-CONTRACT', '업무 연계 공통 규격', '연계 설계', 'docs/01-Web Common Management Platform System.md', '5장 업무연계 기능 및 인터페이스 설계', '인사·조직, 결재, 문서, 근태·휴가의 원천 시스템 책임과 동기화·재시도 기준을 확인하세요.'),
    record('IF-TRACE', '연계 이력 메뉴 정의', '운영 참고', 'static/js/config/menu-routes.js', '연계 이력 메뉴의 경로·권한·구현 상태', '현재 OAM_LOG_IF는 준비 안내에 연결됩니다. 운영 이력은 개발·검증 환경의 로그 API와 별개이며 운영 로그 권한을 자동 부여하지 않습니다.'),
  ],
  DVP_STD_INQ: [
    record('STD-RULE', '테이블·컬럼 명명 기준', '명명 규칙', 'docs/05-database-design.md', '표준 용어와 공통 컬럼 정의의 문서 위치', '참고 문서입니다. 승인된 용어·단어·도메인 검색과 등록 신청은 표준 관리 API 연결 후 제공합니다.'),
    record('STD-CODE', '공통코드 적용 기준', '코드', 'static/js/pages/cim/code-mgt-screen.js', '공통코드 그룹·상세코드의 기존 화면 소스', '코드 등록·수정은 공통코드 관리 권한으로 처리합니다. 이 카탈로그에서 승인된 표준으로 간주하지 않습니다.'),
  ],
  DVP_UI_KIT: [
    record('UI-DOM', '안전한 DOM 생성', 'UI', 'static/js/common/dom.js', 'element(tag, options, children)', "element('span', { text: serverValue })\n서버 문자열은 textContent로 표시합니다. 인라인 이벤트와 HTML 문자열 삽입은 사용하지 않습니다."),
    record('UI-API', '공통 ApiClient', '통신', 'static/js/core/api-client.js', 'createHttpClient로 인증·CSRF·오류 공통 처리', 'Page → Service → ApiClient 순서를 유지합니다. Page에서 직접 fetch를 호출하지 않습니다.'),
    record('UI-PANEL', '제목·동작이 있는 패널', 'UI', 'static/js/components/ui/panel.js', 'panel(title, children, { action })', "panel('검색 결과', [list], { action: refreshButton })"),
    record('UI-MODAL', '대화상자', 'UI', 'static/js/components/ui/modal.js', 'createModal / open / close', '대화상자 내부로 초점을 이동하고 닫힐 때 호출 버튼으로 복귀하는지 키보드로 검증합니다.'),
    record('UI-FILE', '파일 내려받기', '파일', 'static/js/components/widgets/download.js', 'downloadBlob 사용', '서버에서 접근 권한을 검증한 파일만 내려받습니다.'),
    record('UI-AUTH', '화면 접근 검사', '권한', 'static/js/core/auth/route-guard.js', 'checkRouteAccess', '화면 표시 검사는 서버 인가를 대체하지 않습니다. API·데이터 범위는 서버에서 다시 검증합니다.'),
    record('UI-NOTIFY', '알림 화면 적용 예제', '알림', 'static/js/pages/cmn/msg-box-screen.js', '목록·읽음·수신 설정 UI', '운영 연결 여부를 확인하세요. 미리보기 성공을 실제 알림 전송 성공으로 처리하지 않습니다.'),
  ],
  DVP_GUIDE: [
    record('GUIDE-LOCAL', '개발환경·로컬 실행', '시작하기', 'docs/06-environment-setup.md', '설정·실행·테스트 계정의 기준 문서', '백엔드 프로필과 DB 초기화 방식을 확인하세요. 비밀번호·토큰을 소스나 화면 예제에 노출하지 않습니다.'),
    record('GUIDE-SOURCE', '프로젝트 구조', '소스 탐색', 'docs/01_System_Architecture/07-project-structure.md', '프런트엔드·백엔드 모듈별 위치', 'WCPS는 Vite 없이 HTML·CSS·ES Modules를 직접 제공합니다.'),
    record('GUIDE-TEST', '프런트엔드 검증 명령', '검증', 'wcps-web/package.json', '린트·단위·브라우저 테스트', 'npm run lint\nnpm test\nnpm run test:e2e\n이 화면에서는 명령을 실행하지 않습니다. 로컬 터미널에서 실행하세요.'),
    record('GUIDE-COMMENT', '주석·구현 표준', '표준', 'docs/claude/comment-rules.md', '함수 목적·사용처·예외·리뷰 기준', '기존 공통 모듈을 먼저 검색하고 화면별로 같은 기능을 복제하지 않습니다.'),
  ],
}

/** 화면 코드·제목·소스 경로를 검색 가능한 카탈로그 항목으로 반환한다. */
export function catalogFor(code) {
  if (code === 'DVP_FUNC_DOC') return routes.filter((route) => route.group && !route.hidden).map((route) =>
    record(route.code, route.title, route.group, `wcps-web${route.htmlPath || route.path}`, `화면 ID: ${route.userScreenId || route.code} · 화면 권한: ${route.permission || '없음'}`,
      `화면 경로: ${route.path}\n화면 명세: docs/03_Screen_Design/02-screen-functional-spec.md\n메뉴 목록: docs/02_Information_Architecture/08-menu-screen-list.md\n기능 ID·API·테이블의 상세 추적은 해당 정의서를 확인하세요.`))
  return (catalogs[code] || []).map((row) => ({ ...row }))
}

/** 카탈로그의 명칭·코드·소스·설명을 검색하고 분류 조건을 함께 적용한다. */
export function searchCatalog(rows, keyword = '', category = '') {
  const terms = keyword.trim().toLocaleLowerCase('ko-KR').split(/\s+/).filter(Boolean)
  return rows.filter((row) => (!category || row.category === category) &&
    terms.every((term) => `${row.id} ${row.title} ${row.source} ${row.description}`.toLocaleLowerCase('ko-KR').includes(term)))
}

/** 개발·검증 환경의 기존 명세 API를 공통 ApiClient 요청 함수로 호출한다. */
export function createDeveloperCatalogService({ request, signal }) {
  /** 성공 응답만 해제하며 오류 응답을 빈 목록으로 바꾸지 않는다. */
  async function call(path) {
    return requestData(request, signal, `dev/catalog/${path}`)
  }
  return {
    /** 등록된 API 또는 현재 DB 테이블을 화면의 카탈로그 행으로 변환한다. */
    async list(code) {
      const docType = { DVP_FUNC_DOC: 'FUNC', DVP_IF_DOC: 'IF', DVP_UI_KIT: 'UI_KIT', DVP_GUIDE: 'GUIDE' }[code]
      if (docType) {
        const data = await requestData(request, signal, `dev/docs?${new URLSearchParams({ type: docType, size: '100', page: '1' })}`)
        if (!Array.isArray(data?.content)) throw new Error('개발 문서 응답을 확인할 수 없습니다.')
        return data.content.map((row) => ({ ...record(row.code, row.title, '서버 문서', row.sourcePath || '', row.summary || '',
          `화면: ${row.screenCode || '—'}\nAPI: ${row.apiPath || '—'}\n테이블: ${row.tableNames || '—'}`), live: true, docId: row.id }))
      }
      if (!['DVP_API_DOC', 'DVP_DB_DOC'].includes(code)) throw new TypeError('지원하지 않는 명세 유형입니다.')
      const rows = await call(code === 'DVP_API_DOC' ? 'apis' : 'tables')
      if (!Array.isArray(rows)) throw new Error('명세 목록 응답을 확인할 수 없습니다.')
      return rows.map((row) => code === 'DVP_API_DOC'
        ? { ...record(`${(row.methods || []).join(', ')} ${row.path}`, row.summary || row.path, '등록 API', `${row.controller}.${row.handler}`, row.path,
          `입력: ${(row.parameters || []).join('\n') || '없음'}\n반환 타입: ${row.returnType || ''}`), live: true }
        : { ...record(row.name, row.comment || row.name, 'DB 테이블', '현재 연결된 개발·검증 DB', `컬럼 ${row.columnCount}개`), live: true })
    },
    /** 테이블 상세의 컬럼·키·인덱스 정의를 읽는다. */
    table: (name) => call(`tables/${encodeURIComponent(name)}`),
    /** 등록된 개발 문서의 본문과 연계 정보를 읽는다. */
    doc: (id) => requestData(request, signal, `dev/docs/${encodeURIComponent(id)}`),
  }
}

/** 개발 업무(tb_dev_task)와 일정관리에 등록한 개인 할 일을 한 목록 형식으로 합친다. */
export function toWorkRows(tasks, todos = []) {
  return [
    ...tasks.map((row) => ({ ...row, kind: 'TODO', date: row.dueDate || '', memo: row.refNote || '', done: row.status === 'DONE' })),
    ...todos.map((row) => ({ ...row, kind: 'TODO', date: row.date || '', personal: true })),
  ]
}

/** 오늘 마감·기한 초과 건수. 서버 홈 요약은 개발 업무만 세므로 개인 할 일을 더한다. */
export function countDue(rows, today, home) {
  const open = rows.filter((row) => row.kind === 'TODO' && !row.done && row.date && (!home || row.personal))
  return {
    dueToday: (home?.dueToday ?? 0) + open.filter((row) => row.date === today).length,
    overdue: (home?.overdue ?? 0) + open.filter((row) => row.date < today).length,
  }
}

/** 개발 홈·담당 업무·표준 신청을 기존 개발자 포털 API에 연결한다. */
export function createDeveloperWorkService({ request, signal }) {
  const call = (path, options) => requestData(request, signal, `dev/${path}`, options)
  return {
    /** 개발 홈의 마감·PR·빌드 요약을 읽는다. */
    home: () => call('home'),
    /** 로그인 사용자의 개발 작업·결함·PR 검토 목록을 읽는다. */
    tasks: () => call('tasks'),
    /** 일정관리(todo-cal)에 등록한 본인 할 일. 월과 무관하게 최근 기한 순 100건을 읽는다. */
    todos: async () => {
      const page = await requestData(request, signal, 'portal/schedules/todos?status=ALL&size=100&sort=due_date,desc')
      if (!Array.isArray(page?.content)) throw new Error('할 일 목록 응답을 확인할 수 없습니다.')
      return page.content
    },
    /** 프로젝트 마일스톤과 본인 작업 마감일을 읽는다. */
    schedule: (month) => call(`schedule?${new URLSearchParams({ month })}`),
    /** 표준 유형별 페이지를 검색한다. */
    standards: (type, keyword = '', page = 1) => call(`standards/${type}?${new URLSearchParams({ keyword, page: String(page), size: '20' })}`),
    /** 본인 신청 또는 업무 담당자 검토 목록을 읽는다. */
    requests: (review = false, status = '') => call(`standards/${review ? 'reviews' : 'requests'}${status ? '?' + new URLSearchParams({ status }) : ''}`),
    /** 신규 신청 또는 보완·반려된 본인 신청의 재신청을 처리한다. */
    submit: (body, id) => call(`standards/requests${id ? '/' + encodeURIComponent(id) : ''}`, { method: id ? 'PUT' : 'POST', body }),
    /** 검토 의견·업무 정의·결정을 서버로 전달하며 권한·상태 판단은 서버에 맡긴다. */
    review: (id, decision, comment, description) => call(`standards/requests/${encodeURIComponent(id)}/review`, { method: 'PATCH', body: { decision, comment, description } }),
    /** 승인 표준 용어의 실제 테이블 사용처를 읽는다. */
    usages: (id) => call(`standards/terms/${encodeURIComponent(id)}/usages`),
    termWords: (id) => call(`standards/terms/${encodeURIComponent(id)}/words`),
  }
}
