/**
 * @fileName org-hist-screen.js
 * @description 부서 신설·명칭변경·이동·폐지 등 부서변경 이력을 조회한다(읽기 전용).
 * @see 인사관리 > 부서변경 이력 (UOM_ORG_HIST)
 * @중요기능 부서·구분 검색, 변경 전후 값 확인, CSV 다운로드
 * @dependencies ../../components/kit/admin-kit.js, ../../features/admin/preview-store.js
 *               ../../features/admin/api-store.js
 * @연계API operation/dept-histories (조직 신설·명칭변경·이동·폐지, 최신 100건)
 * @history 2026.11.14 화면 신규 구현
 * @history 2026.11.15 운영 모드를 서버 API 에 연결
 */
import { col, mountRecordScreen, optionLabel } from '../../components/kit/admin-kit.js'
import { createPreviewStore, sampleDateTime } from '../../features/admin/preview-store.js'
import { createApiStore, formatDateTime } from '../../features/admin/api-store.js'
import { goPage } from '../../features/admin/log-helpers.js'

const ACTIONS = [{ value: 'CREATE', label: '신설' }, { value: 'RENAME', label: '명칭변경' }, { value: 'MOVE', label: '이동' }, { value: 'CLOSE', label: '폐지' }]
const DEPTS = [['D0002', '개발팀'], ['D0003', '운영팀'], ['D0041', '보안팀'], ['D0020', '인사팀']]
const SEED = Array.from({ length: 16 }, (_, index) => {
  const action = ACTIONS[index % ACTIONS.length]
  const [code, name] = DEPTS[index % DEPTS.length]
  return { id: index + 1, changedAt: sampleDateTime(index), deptCode: code, deptName: name, action: action.value,
    before: action.value === 'CREATE' ? '-' : `${name} (본사)`, after: action.value === 'CLOSE' ? '폐지' : `${name} (${action.label})`, reason: '조직 개편', changedBy: 'admin' }
})

/**
 * @name mount
 * @param {Object} context - 라우터가 전달한 컨테이너·미리보기·신호·라우트
 * @returns {Function} 정리 함수
 */
export function mount(context) {
  const store = context.preview
    ? createPreviewStore('UOM_ORG_HIST', SEED)
    : createApiStore({
      request: context.request, signal: context.signal, path: 'operation/dept-histories',
      /**
       * @description 화면 검색 필드를 서버 목록 API의 검색 파라미터로 변환한다.
       * @사용처 mount() 내부 createApiStore()의 queryOf 옵션.
       */
      queryOf: (filters) => ({ keyword: filters.deptName, code: filters.action }),
      /**
       * @description 서버 응답의 필드와 표시값을 화면 목록 행 형식으로 변환한다.
       * @사용처 mount() 내부 createApiStore()의 rowOf 옵션.
       */
      rowOf: (row) => ({ id: row.deptHisId, changedAt: formatDateTime(row.changedAt), deptCode: row.deptCode, deptName: row.deptNm, action: row.actionCode, before: row.beforeVal || '-', after: row.afterVal || '-', reason: row.reason || '-', changedBy: row.changedBy || '' }),
    })
  return mountRecordScreen({ ...context, config: {
    description: '부서변경 이력을 조회합니다. 이력은 수정·삭제할 수 없습니다.', entityName: '이력', exportName: 'org-history', store, searchTitle: '',
    headerLinks: [{ label: '부서 관리로 이동', run: () => goPage('UOM_DEPT_MGT') }],
    filters: [{ name: 'deptName', label: '부서명' }, { name: 'action', label: '구분', type: 'select', options: ACTIONS }],
    columns: [col('일시', 'changedAt'), col('부서 코드', 'deptCode'), col('부서명', 'deptName'), { title: '구분', /**
       * @description 「구분」 열의 표시값 또는 DOM 요소를 만든다.
       * @사용처 mount() 내부 mountRecordScreen()의 render 옵션.
       */
      
       render: (row) => optionLabel(ACTIONS, row.action) },
      col('변경 전', 'before'), col('변경 후', 'after'), col('변경자', 'changedBy')],
    detailColumns: [col('일시', 'changedAt'), col('부서명', 'deptName'), col('변경 전', 'before'), col('변경 후', 'after'), col('사유', 'reason'), col('변경자', 'changedBy')],
  } })
}

/*
 * [코드 리뷰]
 * - 기능: 조직 개편 전후 값을 이력으로 조회한다.
 * - 데이터 흐름: 검색 → store.list → 목록(admin-kit) → 행 상세/동작. 화면 파일은 설정과 샘플 데이터만 가진다.
 * - 연계: 운영은 요청 저장소, 미리보기는 메모리 저장소를 사용한다. 조회 상한과 페이징은 각 저장소 계약을 따른다.
 * [초보자 핵심 개념]
 * 1) 변경 전·후 값을 함께 남기면 되돌리기와 감사가 쉬워진다.
 * 2) 이력 화면은 조회 전용으로 두어 증적 훼손을 막는다.
 */
