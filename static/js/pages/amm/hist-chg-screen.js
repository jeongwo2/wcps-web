/**
 * @fileName hist-chg-screen.js
 * @description 사용자 권한 부여·기간 변경·회수 이력을 감사 관점으로 조회한다(읽기 전용). 설계서 OAM_LOG_AUDIT 기준 화면.
 * @see 운영감사 관리 > 데이터 변경 감사 (OAM_LOG_AUDIT), docs/03_Screen_Design/admin/OAM_LOG_AUDIT_DataChangeAudit.md
 * @중요기능 기간 빠른 선택(3개월), 점검 칩(고위험·시간외·본인, 겹쳐 선택), 변경 전·후, 판정 문장
 * @dependencies ../../components/kit/log-screen-kit.js, ../../features/admin/preview-store.js
 *               ../../features/admin/api-store.js, ../../features/admin/log-helpers.js
 * @연계API operation/authority-histories (최신 100건: 대상 사용자·행위·기간 검색). 권한 변경 영역(UAM)만 제공한다.
 * @history 2026.11.15 화면 신규 구현
 * @history 2026.12.27 설계서 기준 개선: 점검 칩·변경 전후·판정
 */
import { mountLogScreen } from '../../components/kit/log-screen-kit.js'
import { createLogPreviewStore, sampleDateTime } from '../../features/admin/preview-store.js'
import { createApiStore, formatDateTime } from '../../features/admin/api-store.js'
import { EMPTY, goPage, isOffHours, orDash, timeOf } from '../../features/admin/log-helpers.js'

const ACTIONS = [{ value: 'GRANT', label: '부여' }, { value: 'UPDATE_PERIOD', label: '기간 변경' }, { value: 'REVOKE', label: '회수' }]
const HIGH_RISK_ROLES = Object.freeze(['SYS_ADMIN', 'SEC_ADMIN']) // 설계서: 관리자 역할 부여·회수는 고위험
const SYSTEM_ACTOR = 'system' // 시스템 자동 처리로 기록되는 처리자 값
const AREA = 'UAM'
const RESOURCE = 'USER_AUTHOR'
const SEED = Array.from({ length: 20 }, (_, index) => ({
  id: index + 1, changedAt: sampleDateTime(index), target: `user${(index % 5) + 1}`, action: ACTIONS[index % 3].value,
  roleCode: ['SYS_ADMIN', 'USER_ADMIN', 'AUDITOR', 'GENERAL'][index % 4], role: ['SYS_ADMIN', 'USER_ADMIN', 'AUDITOR', 'GENERAL'][index % 4],
  reason: '업무 담당 변경', changedBy: index % 5 === 0 ? 'user1' : 'admin', validFrom: '', validTo: '',
}))

const actionLabel = (row) => ACTIONS.find((item) => item.value === row.action)?.label || row.action
const isHighRisk = (row) => HIGH_RISK_ROLES.includes(row.roleCode) && row.action !== 'UPDATE_PERIOD'
const isSelf = (row) => Boolean(row.changedBy) && row.changedBy === row.target
const isOff = (row) => isOffHours(row.changedAt)

/** 점검 칸에 표시할 우선순위 1개(고위험 > 본인 > 시간외)와 전체 사유 목록을 만든다. */
function checksOf(row) {
  const reasons = []
  if (isHighRisk(row)) reasons.push('관리자 역할 변경')
  if (isSelf(row)) reasons.push('본인 권한 변경')
  if (isOff(row)) reasons.push(`업무시간 외(${String(row.changedAt).slice(11, 16)})`)
  return reasons
}

/**
 * @name mount
 * @param {Object} context - 라우터가 전달한 컨테이너·요청 함수·미리보기·신호·라우트
 * @returns {Function} 정리 함수
 */
export function mount(context) {
  const audit = context.route.code === 'OAM_LOG_AUDIT' && !context.preview
  const auditStore = audit ? createApiStore({
    request: context.request, signal: context.signal, path: 'oam/logs/audit',
    queryOf: (filters) => ({ keyword: filters.target || filters.changedBy, from: filters.fromDate, to: filters.toDate }),
    rowOf: (row) => ({ id: row.id, changedAt: formatDateTime(row.occurredAt), target: row.resourceKey || '',
      changedBy: row.actor || '', action: row.eventType, resource: row.resourceType, role: '' }),
  }) : null
  if (auditStore) return mountLogScreen({ ...context, config: {
    description: '서버에 기록된 데이터 변경 이력을 조회합니다.',
    entityName: '감사 이력', exportName: 'data-change-audit', store: auditStore,
    dateField: 'changedAt', exportLabel: '엑셀',
    async exportRequest(filters) {
      const reason = globalThis.prompt('엑셀 다운로드 사유를 10자 이상 입력해 주세요.')?.trim()
      if (!reason) return null
      if (reason.length < 10 || reason.length > 250) throw new Error('다운로드 사유를 10~250자로 입력해 주세요.')
      const blob = await context.request('oam/logs/audit/export', {
        method: 'POST', signal: context.signal, responseType: 'blob', expectedContentType: 'spreadsheetml.sheet',
        body: { filters: { keyword: filters.target, from: filters.fromDate, to: filters.toDate }, reason },
      })
      return { blob, name: 'data-change-audit.xlsx' }
    },
    period: { defaultDays: 7, maxDays: 93, limitMessage: '조회 기간은 최대 93일입니다.' },
    filters: [{ name: 'target', label: '대상 또는 처리자', max: 100 }],
    columns: [
      { title: '감사ID', render: (row) => String(row.id) }, { title: '발생일시', render: (row) => row.changedAt },
      { title: '자원유형', render: (row) => row.resource }, { title: '대상', render: (row) => row.target },
      { title: '행위', render: (row) => row.action }, { title: '처리자', render: (row) => orDash(row.changedBy) },
    ],
    detail: {
      title: (row) => `감사ID ${row.id} · ${row.resource}`,
      items: (row) => [['대상', row.target], ['행위', row.action], ['처리자', row.changedBy], ['처리일시', row.changedAt]],
    },
  } })
  const store = context.preview
    ? createLogPreviewStore('AMM_HIST_CHG', SEED, 'changedAt')
    : createApiStore({
      request: context.request, signal: context.signal, path: 'operation/authority-histories',
      /** @description 화면 검색 필드를 서버 목록 API 파라미터로 변환한다. @사용처 createApiStore() queryOf */
      queryOf: (filters) => ({ keyword: filters.target, code: filters.action, fromDate: filters.fromDate, toDate: filters.toDate }),
      /** @description 서버 응답 행을 화면 행 형식으로 변환한다. @사용처 createApiStore() rowOf */
      rowOf: (row) => ({
        id: row.id, changedAt: formatDateTime(row.changedAt), target: row.targetLoginId, action: row.actionCode, roleCode: row.roleCode || '',
        role: row.roleName ? `${row.roleName} (${row.roleCode})` : row.roleCode || '', reason: row.reason || '', changedBy: row.changedBy || '',
        validFrom: row.validFrom || '', validTo: row.validTo || '',
      }),
    })
  return mountLogScreen({ ...context, config: {
    description: '사용자 권한 부여·기간 변경·회수 이력을 감사 관점으로 조회합니다. 이력은 수정·삭제할 수 없습니다. (최신 100건)',
    entityName: '감사 이력', exportName: 'data-change-audit', store,
    notice: '* 감사 조회 화면입니다. 이력은 수정하거나 삭제할 수 없습니다. 현재는 권한 변경(UAM) 영역만 제공합니다.',
    retentionNote: '업무시간: 평일 09~18시',
    period: { defaultDays: 7, maxDaysOf: (v) => (v.changedBy || v.target ? 366 : 92), limitMessage: '조회 기간은 최대 3개월입니다. 처리자·대상을 지정하면 1년까지 됩니다.',
      quick: [{ label: '오늘', days: 0 }, { label: '7일', days: 6 }, { label: '30일', days: 29 }, { label: '3개월', days: 89 }] },
    help: {
      overview: ['누가 언제 어떤 권한을 부여·변경·회수했는지 감사 관점으로 확인합니다.', '이력은 수정하거나 삭제할 수 없습니다.'],
      steps: ['[1단계] 기간과 처리자·대상을 정하고 [조회]를 누릅니다.', '[2단계] 점검 칩(고위험·시간외·본인)으로 살펴볼 이력만 좁힙니다. 칩은 겹쳐 선택할 수 있습니다.', '[3단계] 행을 누르면 변경 상세와 판정 사유가 나옵니다.'],
      terms: ['고위험: 관리자 역할을 부여·회수한 변경.', '시간외: 평일 09~18시 밖의 처리.', '본인: 처리자와 대상이 같은 변경.'],
    },
    filters: [
      { name: 'changedBy', label: '처리자', max: 50, placeholder: '로그인 ID', match: (row, value) => String(row.changedBy).includes(value) },
      { name: 'target', label: '대상 사용자', max: 50, placeholder: '로그인 ID' },
      { name: 'action', label: '행위', type: 'select', options: ACTIONS },
      { name: 'targetKey', label: '대상 키', max: 50, placeholder: '대상·역할 코드', match: (row, value) => `${row.target} ${row.role}`.toLowerCase().includes(value.toLowerCase()) },
      { name: 'offOnly', label: '업무시간 외만', type: 'check', match: isOff },
      { name: 'selfOnly', label: '본인 변경만', type: 'check', match: isSelf },
      { name: 'noSystem', label: '시스템 처리 제외', type: 'check', match: (row) => Boolean(row.changedBy) && row.changedBy !== SYSTEM_ACTOR },
    ],
    flags: [{ value: 'high', label: '고위험', of: isHighRisk }, { value: 'off', label: '시간외', of: isOff }, { value: 'self', label: '본인', of: isSelf }],
    sorts: [{ value: 'desc', label: '최신순', compare: (a, b) => timeOf(b.changedAt) - timeOf(a.changedAt) }, { value: 'asc', label: '오래된순', compare: (a, b) => timeOf(a.changedAt) - timeOf(b.changedAt) }],
    rowTone: (row) => (isHighRisk(row) ? 'is-fail' : ''),
    columns: [
      { title: '감사ID', render: (row) => String(row.id) }, { title: '발생일시', render: (row) => row.changedAt }, { title: '영역', render: () => AREA },
      { title: '자원유형', render: () => RESOURCE }, { title: '대상', render: (row) => `${row.target} ${row.role}` }, { title: '행위', render: actionLabel },
      { title: '처리자', render: (row) => orDash(row.changedBy) }, { title: '결과', render: () => '성공' }, { title: '점검', render: (row) => checksOf(row)[0] || EMPTY },
    ],
    detail: {
      title: (row) => `감사ID ${row.id}  ${actionLabel(row)}(${row.action})  ${RESOURCE}${isHighRisk(row) ? '  [고위험]' : ''}`,
      items: (row) => [
        ['대상', row.target],
        ['역할', row.action === 'REVOKE' ? `${row.role} → 없음` : row.action === 'GRANT' ? `없음 → ${row.role}` : row.role],
        ['적용 시작일', orDash(row.validFrom)], ['적용 종료일', row.validTo || '없음(무기한)'], ['판정', checksOf(row).join(' + ') || '해당 없음'],
      ],
      note: '변경 전·후 값은 권한 변경 이력의 행위와 역할로 계산한 값입니다.',
      side: (row, ctx) => ({
        title: '요청 정보',
        items: [['처리자', orDash(row.changedBy)], ['처리일시', row.changedAt], ['행위', actionLabel(row)], ['결과', '성공'], ['사유', orDash(row.reason)], ['추적ID', '서버 응답에 없음']],
        actions: [{ label: '같은 대상 보기', run: () => ctx.openMain({ target: row.target }) }, { label: '사용자 변경 이력', run: () => goPage('UAM_USER_HIST') }],
      }),
    },
  } })
}

/*
 * [코드 리뷰]
 * - 기능: 권한 변경 이력을 감사 점검 칩·변경 전후·판정 문장으로 보여 준다.
 * - 데이터 흐름: 검색 → store.list(서버 조건) → 클라이언트 필터·점검 칩(AND) → 목록/상세.
 * - 연계: 데이터 변경 감사 전체(UAM 외 영역)·결과 실패·추적ID 는 서버 감사 API 확장 후 연결한다.
 * [초보자 핵심 개념]
 * 1) 감사 화면은 "누가 언제 무엇을 바꿨나"를 보는 곳이라 값은 고치지 않고 읽기만 한다.
 * 2) 점검 칩은 AND 조건이라 여러 개를 켤수록 결과가 좁아진다.
 */
