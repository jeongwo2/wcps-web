/**
 * @fileName hist-acc-screen.js
 * @description 인증 실패(401)·권한 없음(403)·요청 제한(429)으로 차단된 요청을 조회한다(읽기 전용). 접속 이력 조회의 접근 차단 탭에서 제공한다.
 * @see 운영감사 관리 > 접속 이력 조회 (OAM_LOG_LGN) > 접근 차단
 * @중요기능 차단 유형 칩, 반복 횟수 계산, 반복 시도 탐지 탭, 요청·권한 판정 패널
 * @dependencies ../../components/kit/log-screen-kit.js, ../../features/admin/preview-store.js
 *               ../../features/admin/api-store.js, ../../features/admin/log-helpers.js, ../../components/form/button.js
 * @연계API operation/access-denials (최신 100건: 로그인 ID·기간 검색, IP 는 서버가 마스킹)
 * @history 2026.11.15 화면 신규 구현
 * @history 2026.12.28 접속 이력 조회의 접근 차단 탭으로 통합
 * @history 2026.12.27 설계서 기준 개선: 유형 칩·반복 횟수·반복 시도 탐지·상세
 */
import { mountLogScreen } from '../../components/kit/log-screen-kit.js'
import { createLogPreviewStore, sampleDateTime } from '../../features/admin/preview-store.js'
import { createApiStore, formatDateTime } from '../../features/admin/api-store.js'
import { clip, goPage, timeOf } from '../../features/admin/log-helpers.js'
import { actionButton } from '../../components/form/button.js'

const STATUS_UNAUTHORIZED = '401'
const STATUS_FORBIDDEN = '403'
const STATUS_TOO_MANY = '429'
const TYPES = [{ value: 'AUTH', label: '인증실패' }, { value: 'API', label: 'API권한' }, { value: 'LIMIT', label: '요청제한' }, { value: 'ETC', label: '기타' }]
const REPEAT_MIN = 2
const PRE_LOGIN = '(로그인 전)'
const SEED = Array.from({ length: 22 }, (_, index) => ({
  id: index + 1, accessedAt: sampleDateTime(index), loginId: `user${(index % 6) + 1}`, resource: ['/api/users', '/api/access/roles', '/api/master/code-groups'][index % 3],
  method: ['GET', 'POST', 'DELETE'][index % 3], httpStatus: index % 4 === 0 ? STATUS_UNAUTHORIZED : STATUS_FORBIDDEN, ip: `10.0.${index % 4}.*`,
}))

/** 응답 상태로 차단 유형을 계산한다. 서버가 유형 코드를 주면 그 값을 쓰도록 확장한다. */
function typeOf(row) {
  if (row.httpStatus === STATUS_UNAUTHORIZED) return 'AUTH'
  if (row.httpStatus === STATUS_FORBIDDEN) return 'API'
  return row.httpStatus === STATUS_TOO_MANY ? 'LIMIT' : 'ETC'
}
const typeLabel = (row) => TYPES.find((item) => item.value === typeOf(row))?.label
const requestOf = (row) => `${row.method} ${row.resource}`
const keyOf = (row) => `${row.loginId}|${row.ip}|${requestOf(row)}`

/** 조회된 기록에서 같은 사용자·IP·요청의 반복 횟수를 센다. */
const repeatCount = (row, all) => all.filter((item) => keyOf(item) === keyOf(row)).length

/** 탭 ⑧ 반복 시도 탐지: 같은 사용자·IP·요청이 기준 횟수 이상 차단된 묶음을 보인다. */
function buildRepeats(rows, values, ctx) {
  const min = Number(values.minRepeat || REPEAT_MIN)
  const groups = new Map()
  rows.forEach((row) => groups.set(keyOf(row), [...(groups.get(keyOf(row)) || []), row]))
  const list = [...groups.values()].filter((items) => items.length >= min).map((items) => {
    const ordered = [...items].sort((a, b) => timeOf(b.accessedAt) - timeOf(a.accessedAt))
    return { row: ordered[0], count: items.length, first: ordered.at(-1).accessedAt }
  }).sort((a, b) => b.count - a.count)
  return {
    summary: `반복 시도 ${list.length}건  기준: 같은 사용자·IP·요청이 ${min}회 이상 차단`,
    columns: [
      { title: '사용자', render: (item) => item.row.loginId }, { title: '요청', render: (item) => requestOf(item.row) }, { title: '접속IP', render: (item) => item.row.ip },
      { title: '차단유형', render: (item) => typeLabel(item.row) }, { title: '반복', render: (item) => String(item.count) },
      { title: '첫 시도', render: (item) => clip(item.first) }, { title: '마지막 시도', render: (item) => clip(item.row.accessedAt) },
      { title: '관리', render: (item) => actionButton('이력', () => ctx.openMain({ loginId: item.row.loginId }), { className: 'text-button' }) },
    ],
    rows: list,
  }
}

/**
 * @name mount
 * @param {Object} context - 라우터가 전달한 컨테이너·요청 함수·미리보기·신호·라우트
 * @returns {Function} 정리 함수
 */
export function mount(context) {
  const store = context.preview
    ? createLogPreviewStore('AMM_HIST_ACC', SEED, 'accessedAt')
    : createApiStore({
      request: context.request, signal: context.signal, path: 'operation/access-denials',
      /** @description 화면 검색 필드를 서버 목록 API 파라미터로 변환한다. @사용처 createApiStore() queryOf */
      queryOf: (filters) => ({ keyword: filters.loginId, fromDate: filters.fromDate, toDate: filters.toDate }),
      /** @description 서버 응답 행을 화면 행 형식으로 변환한다. @사용처 createApiStore() rowOf */
      rowOf: (row) => ({ id: row.id, accessedAt: formatDateTime(row.accessedAt), loginId: row.loginId || PRE_LOGIN, resource: row.uri || '', method: row.httpMethod || '', httpStatus: String(row.httpStatus ?? ''), ip: row.ip }),
    })
  return mountLogScreen({ ...context, config: {
    description: '인증 실패(401)·권한 없음(403)·요청 제한(429)으로 차단된 요청을 조회합니다. 권한 변경은 권한 화면에서 합니다. (최신 100건)',
    entityName: '차단 이력', mainTabTitle: '차단 이력', exportName: 'access-denied-history', store,
    notice: '* 조회만 가능한 화면입니다. 권한 변경은 권한 화면에서 합니다.',
    retentionNote: '기록 지연 최대 1초',
    period: { defaultDays: 7, maxDays: 31, limitMessage: '조회 기간은 최대 31일입니다.' },
    help: {
      overview: ['권한이 없거나 인증이 안 되어 차단된 요청을 확인합니다.', '이력은 수정하거나 삭제할 수 없습니다.'],
      steps: ['[1단계] 기간과 사용자·IP·차단유형을 정하고 [조회]를 누릅니다.', '[2단계] 행을 누르면 요청 정보와 권한 판정이 아래에 나옵니다.', '[3단계] 같은 요청이 반복되면 [반복 시도 탐지] 탭에서 봅니다.'],
      terms: ['401: 로그인 정보가 없거나 틀린 요청.', '403: 로그인했지만 권한이 없는 요청.', '429: 짧은 시간에 너무 많이 호출한 요청.', '반복: 조회 범위 안에서 같은 사용자·IP·요청이 차단된 횟수.'],
    },
    filters: [
      { name: 'loginId', label: '사용자', max: 50, placeholder: '로그인 ID' },
      { name: 'blockType', label: '차단유형', type: 'select', options: TYPES, match: (row, value) => typeOf(row) === value },
      { name: 'ip', label: 'IP', max: 15, placeholder: '예: 10.20.31.*', match: (row, value) => String(row.ip).startsWith(value.replace(/\*+$/, '').split('.').slice(0, 3).join('.')) },
      { name: 'status', label: '상태', type: 'select', options: [{ value: STATUS_UNAUTHORIZED, label: '401' }, { value: STATUS_FORBIDDEN, label: '403' }, { value: STATUS_TOO_MANY, label: '429' }], match: (row, value) => row.httpStatus === value },
      { name: 'path', label: '요청 경로', max: 100, placeholder: '/api/amm/', match: (row, value) => row.resource.startsWith(value) },
      { name: 'repeat', label: '반복 2회 이상만', type: 'check', match: (row) => row.repeat >= REPEAT_MIN },
    ],
    enrich: (rows) => rows.map((row) => ({ ...row, repeat: repeatCount(row, rows) })),
    chip: { label: '차단유형', of: typeOf, items: TYPES },
    sorts: [{ value: 'desc', label: '발생일시 최신순', compare: (a, b) => timeOf(b.accessedAt) - timeOf(a.accessedAt) }, { value: 'asc', label: '발생일시 오래된순', compare: (a, b) => timeOf(a.accessedAt) - timeOf(b.accessedAt) }],
    columns: [
      { title: '이력ID', render: (row) => String(row.id) }, { title: '발생일시', render: (row) => row.accessedAt }, { title: '사용자', render: (row) => row.loginId },
      { title: '차단유형', render: typeLabel }, { title: '상태', render: (row) => row.httpStatus }, { title: '요청', render: requestOf }, { title: '접속IP', render: (row) => row.ip },
      { title: '반복', render: (row) => String(row.repeat) },
    ],
    detail: {
      title: (row) => `이력ID ${row.id}  ${typeLabel(row)}(${row.httpStatus})`,
      items: (row) => [['발생일시', row.accessedAt], ['요청', requestOf(row)], ['응답 상태', row.httpStatus], ['접속 IP', row.ip]],
      note: '매칭 패턴·오류코드·호출 화면·추적ID 는 서버 응답에 없어 표시하지 않습니다. 접속 IP 는 서버가 마스킹해서 내려 줍니다.',
      side: (row, ctx) => {
        const count = row.repeat
        return {
          title: '권한 판정',
          items: [['사용자', row.loginId], ['유형', typeLabel(row)], ['조회 범위 내 반복', `${count}회`], ['반복탐지', count >= REPEAT_MIN ? '반복 시도' : '단발']],
          actions: [{ label: '같은 사용자 보기', run: () => ctx.openMain({ loginId: row.loginId }) }, { label: '접속 이력', run: () => goPage('OAM_LOG_LGN') }, { label: '메뉴 권한', run: () => goPage('AMM_MENU_AUTH') }],
        }
      },
    },
    footerLinks: [{ label: '접속 이력으로 이동', run: () => goPage('OAM_LOG_LGN') }],
    extraTabs: [{ key: 'repeat', title: '반복 시도 탐지', showCount: true, build: buildRepeats, emptyText: '반복 시도가 없습니다.',
      filters: [{ name: 'minRepeat', label: '기준 횟수', type: 'select', options: [{ value: '2', label: '2회 이상' }, { value: '5', label: '5회 이상' }, { value: '10', label: '10회 이상' }], defaultValue: '2' }],
      note: '조회된 기록 안에서 같은 사용자·IP·요청을 묶어 셉니다. 자동 IP 차단은 이 화면에서 하지 않습니다.' }],
  } })
}

/*
 * [코드 리뷰]
 * - 기능: 차단된 요청을 유형 칩·반복 횟수·상세 판정으로 보여 준다.
 * - 데이터 흐름: 검색 → store.list(서버 조건) → 클라이언트 필터·칩 → 목록/상세. 반복 탭은 같은 결과를 묶어 센다.
 * - 연계: 차단 유형 코드·대상 메뉴·매칭 패턴·오류코드·추적ID 는 서버 API 확장 후 연결한다.
 * [초보자 핵심 개념]
 * 1) 403(차단) 기록은 권한 설정 오류나 침해 시도를 찾는 단서가 된다.
 * 2) 접속 IP는 일부만 보여 개인정보 노출을 줄인다.
 */
