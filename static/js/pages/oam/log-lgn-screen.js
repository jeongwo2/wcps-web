/**
 * @fileName log-lgn-screen.js
 * @description 로그인 성공·실패·로그아웃 기록을 조회한다(읽기 전용). 설계서 OAM_LOG_LGN 기준 화면.
 * @see 운영감사 관리 > 사용자 접속 이력 (OAM_LOG_LGN), docs/03_Screen_Design/admin/OAM_LOG_LGN_LoginAccessHistory.md
 * @중요기능 탭(접속 이력·연속 실패 계정·실패 IP 상위), 기간 빠른 선택, 이벤트 칩, 접속 상세·계정 정보, 의심 등급 계산
 * @dependencies ../../components/kit/log-screen-kit.js, ../../features/admin/preview-store.js
 *               ../../features/admin/api-store.js, ../../features/admin/log-helpers.js
 * @연계API operation/login-histories (최신 100건: 로그인 ID·결과·기간 검색, IP 는 서버가 마스킹)
 * @history 2026.11.14 화면 신규 구현
 * @history 2026.12.27 설계서 기준 개선: 탭·칩·상세·도움말·의심 등급
 */
import { mountLogScreen } from '../../components/kit/log-screen-kit.js'
import { createLogPreviewStore, sampleDateTime } from '../../features/admin/preview-store.js'
import { createApiStore, formatDateTime } from '../../features/admin/api-store.js'
import { EMPTY, clip, goPage, orDash, timeOf as parseTime } from '../../features/admin/log-helpers.js'
import { element } from '../../common/dom.js'
import { getSession } from '../../core/auth/session.js'
import { actionButton } from '../../components/form/button.js'

const LOGIN_FAIL_MAX = 5 // 설계서 1.2: 잠금 기준(tb_sys_conf SEC LOGIN_FAIL_MAX)
const SUSPECT_HIGH = { minutes: 10, ids: 5 } // 같은 IP 10분 안 서로 다른 아이디 5개 이상 → 높음
const SUSPECT_WARN = { minutes: 60, fails: 20 } // 같은 IP 1시간 20건 이상 실패 → 주의
const MINUTE_MS = 60000
const TOP_IP_LIMIT = 20
const EVENT = Object.freeze({ LOGIN: 'LOGIN', FAIL: 'FAIL', LOGOUT: 'LOGOUT' })
const EVENT_ITEMS = [{ value: EVENT.LOGIN, label: '로그인' }, { value: EVENT.FAIL, label: '실패' }, { value: EVENT.LOGOUT, label: '로그아웃' }]
const RESULT_ITEMS = [{ value: 'SUCCESS', label: '성공' }, { value: 'FAIL', label: '실패' }]
const DEVICE_ITEMS = [{ value: 'PC', label: 'PC' }, { value: '모바일', label: '모바일' }, { value: '태블릿', label: '태블릿' }]
const IP_PATTERN = /^\d{1,3}(\.(\d{1,3}|\*)){0,3}$/
const SEED = Array.from({ length: 26 }, (_, index) => ({
  id: index + 1, loggedAt: sampleDateTime(index), loginId: `user${(index % 6) + 1}`, ip: `10.0.${index % 4}.*`,
  agent: index % 2 ? 'Mozilla/5.0 (Windows NT 10.0) Chrome/131.0' : 'Mozilla/5.0 (iPhone; CPU iPhone OS 17) Safari/604.1',
  loginType: 'LOGIN', result: index % 6 === 5 ? 'FAIL' : 'SUCCESS',
}))

/** 이벤트 구분(LOGIN/FAIL/LOGOUT)을 로그인 구분·결과에서 계산한다. */
const eventOf = (row) => (row.loginType === 'LOGOUT' ? EVENT.LOGOUT : row.result === 'FAIL' ? EVENT.FAIL : EVENT.LOGIN)

/** User-Agent 원문에서 기기·OS·브라우저를 추정한다(참고용, 위조 가능). */
function parseAgent(agent = '') {
  const device = /iPad|Tablet/i.test(agent) ? '태블릿' : /Mobile|iPhone|Android/i.test(agent) ? '모바일' : agent ? 'PC' : EMPTY
  const browser = [['Whale', 'Whale'], ['Edg', 'Edge'], ['Chrome', 'Chrome'], ['Firefox', 'Firefox'], ['Safari', 'Safari']]
    .map(([key, name]) => { const hit = new RegExp(`${key}/(\\d+)`).exec(agent); return hit ? `${name} ${hit[1]}` : '' }).find(Boolean) || '알수없음'
  const os = /Windows/.test(agent) ? 'Windows' : /iPhone|iPad|Mac OS/.test(agent) ? 'Apple' : /Android/.test(agent) ? 'Android' : /Linux/.test(agent) ? 'Linux' : EMPTY
  return { device, browser, os }
}

/** 'YYYY-MM-DD HH:mm:ss' 를 밀리초로 바꾼다. */
const timeOf = (row) => parseTime(row.loggedAt)
const userLabel = (row) => (row.loginId ? row.loginId : '미확인')

/** 같은 IP 의 실패 기록을 보고 의심 등급(높음/주의/'')을 계산한다. */
function suspectOf(failRows) {
  const sorted = [...failRows].sort((a, b) => timeOf(a) - timeOf(b))
  let level = ''
  sorted.forEach((row, index) => {
    const start = timeOf(row)
    const inTen = sorted.filter((item) => timeOf(item) >= start && timeOf(item) < start + SUSPECT_HIGH.minutes * MINUTE_MS)
    if (new Set(inTen.map((item) => item.loginId)).size >= SUSPECT_HIGH.ids) level = '높음'
    const inHour = sorted.slice(index).filter((item) => timeOf(item) < start + SUSPECT_WARN.minutes * MINUTE_MS)
    if (!level && inHour.length >= SUSPECT_WARN.fails) level = '주의'
  })
  return level
}

/** 사용자별 최신순 기록에서 마지막 성공 이후 연달아 실패한 횟수를 센다. */
function consecutiveFails(userRows) {
  const ordered = [...userRows].sort((a, b) => timeOf(b) - timeOf(a)).filter((row) => row.loginType !== 'LOGOUT')
  const stop = ordered.findIndex((row) => row.result !== 'FAIL')
  return stop < 0 ? ordered.length : stop
}

/** 탭 ⑧ 연속 실패 계정: 조회된 기록에서 연속 실패가 기준 이상인 사용자를 집계한다. */
function buildFailAccounts(rows, values, ctx) {
  const min = Number(values.minFail || 3)
  const byUser = new Map()
  rows.filter((row) => row.loginId).forEach((row) => byUser.set(row.loginId, [...(byUser.get(row.loginId) || []), row]))
  const accounts = [...byUser].map(([loginId, list]) => {
    const fails = list.filter((row) => row.result === 'FAIL' && row.loginType !== 'LOGOUT').sort((a, b) => timeOf(b) - timeOf(a))
    const lastOk = list.filter((row) => row.result === 'SUCCESS' && row.loginType !== 'LOGOUT').sort((a, b) => timeOf(b) - timeOf(a))[0]
    return { loginId, streak: consecutiveFails(list), periodFails: fails.length, lastFail: fails[0], lastOk }
  }).filter((item) => item.streak >= min).sort((a, b) => b.streak - a.streak || timeOf(b.lastFail) - timeOf(a.lastFail))
  const locked = accounts.filter((item) => item.streak >= LOGIN_FAIL_MAX).length
  return {
    summary: `연속 실패 계정 ${accounts.length}명 (잠금 ${locked} / 경고 ${accounts.length - locked})  기준: 잠금 ${LOGIN_FAIL_MAX}회, 경고 ${min}회 이상`,
    columns: [
      { title: '사용자', render: (item) => item.loginId },
      { title: '연속실패', render: (item) => `${item.streak}/${LOGIN_FAIL_MAX}` },
      { title: '기간 실패', render: (item) => String(item.periodFails) },
      { title: '마지막 실패', render: (item) => clip(item.lastFail?.loggedAt) },
      { title: '마지막 IP', render: (item) => item.lastFail?.ip || EMPTY },
      { title: '최근 성공', render: (item) => clip(item.lastOk?.loggedAt) },
      { title: '관리', render: (item) => element('span', { className: 'toolbar-group' }, [
        actionButton('관리', () => goPage('UAM_USER_MGT'), { className: 'text-button' }),
        actionButton('이력', () => ctx.openMain({ loginId: item.loginId, event: EVENT.FAIL }), { className: 'text-button' }),
      ]) },
    ],
    rows: accounts,
  }
}

/** 탭 ⑨ 실패 IP 상위: 실패 기록을 IP 로 묶어 건수·대상 아이디 수·의심 등급을 계산한다. */
function buildFailIps(rows, values, ctx, openDenials) {
  const min = Number(values.minFail || 5)
  const byIp = new Map()
  rows.filter((row) => row.result === 'FAIL' && row.loginType !== 'LOGOUT' && row.ip).forEach((row) => byIp.set(row.ip, [...(byIp.get(row.ip) || []), row]))
  const list = [...byIp].map(([ip, fails]) => {
    const ordered = [...fails].sort((a, b) => timeOf(a) - timeOf(b))
    return { ip, count: fails.length, ids: new Set(fails.map((row) => row.loginId)).size, first: ordered[0], last: ordered.at(-1), level: suspectOf(fails) }
  }).filter((item) => item.count >= min && (!values.level || item.level === values.level)).sort((a, b) => b.count - a.count).slice(0, TOP_IP_LIMIT)
  return {
    summary: `실패 IP 상위 ${list.length}개 (높음 ${list.filter((i) => i.level === '높음').length} / 주의 ${list.filter((i) => i.level === '주의').length})  기준: 10분 안 서로 다른 아이디 5개 = 높음, 1시간 20건 = 주의`,
    columns: [
      { title: '접속IP', render: (item) => item.ip }, { title: '실패', render: (item) => String(item.count) },
      { title: '대상ID수', render: (item) => String(item.ids) }, { title: '첫 실패', render: (item) => clip(item.first.loggedAt) },
      { title: '마지막 실패', render: (item) => clip(item.last.loggedAt) }, { title: '의심등급', render: (item) => item.level || EMPTY },
      { title: '관리', render: (item) => element('span', { className: 'toolbar-group' }, [
        actionButton('이력', () => ctx.openMain({ ip: item.ip, result: 'FAIL' }), { className: 'text-button' }),
        ...(openDenials ? [actionButton('차단이력', openDenials, { className: 'text-button' })] : []),
      ]) },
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
  const canViewDenials = context.preview || getSession().permissions.includes('OAM_LOG_DENY')
  const openDenials = canViewDenials ? () => context.navigate('/admin/oam/log-lgn?tab=access-denials') : null
  const store = context.preview
    ? createLogPreviewStore('OAM_LOG_LGN', SEED, 'loggedAt')
    : createApiStore({
      request: context.request, signal: context.signal, path: 'operation/login-histories',
      /** @description 화면 검색 필드를 서버 목록 API 파라미터로 변환한다. @사용처 createApiStore() queryOf */
      queryOf: (filters) => ({ keyword: filters.loginId, code: filters.result, fromDate: filters.fromDate, toDate: filters.toDate }),
      /** @description 서버 응답 행을 화면 행 형식으로 변환한다(부서·실패사유·인증은 서버가 주면 표시). @사용처 createApiStore() rowOf */
      rowOf: (row) => ({
        id: row.id, loggedAt: formatDateTime(row.loggedAt), loginId: row.loginId || '', ip: row.ip, agent: row.userAgent || '',
        loginType: row.loginType, result: row.result, deptName: row.deptName, failReason: row.failReason, authType: row.authType, traceId: row.traceId,
      }),
    })
  return mountLogScreen({ ...context, config: {
    description: '로그인 성공·실패·로그아웃 기록을 조회합니다. 이력은 수정하거나 삭제할 수 없습니다. (최신 100건)',
    entityName: '접속 이력', exportName: 'login-log', store,
    notice: '* 조회만 가능한 화면입니다. 이력은 수정하거나 삭제할 수 없습니다. 기기 정보는 참고용입니다.',
    retentionNote: '보존 기간은 로그 정책을 따릅니다.',
    period: { defaultDays: 7, maxDaysOf: (v) => (v.loginId ? 366 : v.ip ? 92 : 31), limitMessage: '조회 기간은 최대 31일입니다. 사용자 지정 시 1년, IP 지정 시 3개월까지 됩니다.' },
    help: {
      overview: ['사용자의 로그인 성공과 실패, 로그아웃 기록을 접속 IP와 기기 정보와 함께 조회합니다.', '이력은 고치거나 지울 수 없습니다. 조회와 내려받기만 할 수 있습니다.', '잠금 해제는 [사용자 관리], 권한 없는 메뉴 접근 기록은 [접근 차단] 탭에서 봅니다.'],
      steps: ['[1단계] 기간을 고르고, 필요하면 사용자나 IP를 넣은 뒤 [조회]를 누릅니다.', '[2단계] 목록에서 행을 누르면 아래에 접속 상세와 계정 정보가 나옵니다.', '[3단계] 실패가 많은 계정은 [연속 실패 계정] 탭, 공격이 의심되는 IP는 [실패 IP 상위] 탭에서 봅니다.', '[4단계] 잠긴 계정은 [사용자 관리]에서 풉니다.'],
      terms: ['이벤트: 로그인(성공), 실패, 로그아웃.', '연속 실패: 마지막 성공 이후 연달아 틀린 횟수입니다. 5회가 되면 계정이 잠깁니다.', '의심 등급: 같은 IP에서 여러 아이디로 짧은 시간에 실패하면 [높음]으로 표시합니다.', '기기 정보: 브라우저가 보낸 정보로 추정한 값입니다. 바꿀 수 있으므로 참고용입니다.'],
    },
    filters: [
      { name: 'loginId', label: '사용자', max: 50, placeholder: '로그인 ID' },
      { name: 'ip', label: 'IP', max: 15, placeholder: '예: 10.20.31.*', match: (row, value) => String(row.ip).startsWith(value.replace(/\*+$/, '').split('.').slice(0, 3).join('.')),
        validate: (value) => (value && !IP_PATTERN.test(value) ? 'IP 주소 형식을 확인해 주세요. 예: 10.20.31.77, 10.20.31.*' : '') },
      { name: 'event', label: '이벤트', type: 'select', options: EVENT_ITEMS, match: (row, value) => eventOf(row) === value },
      { name: 'result', label: '결과', type: 'select', options: RESULT_ITEMS },
      { name: 'device', label: '기기', type: 'select', options: DEVICE_ITEMS, match: (row, value) => parseAgent(row.agent).device === value },
    ],
    chip: { label: '이벤트', of: eventOf, items: EVENT_ITEMS },
    sorts: [{ value: 'desc', label: '발생일시 최신순', compare: (a, b) => timeOf(b) - timeOf(a) }, { value: 'asc', label: '발생일시 오래된순', compare: (a, b) => timeOf(a) - timeOf(b) }],
    rowKey: (row) => row.id,
    rowTone: (row) => (eventOf(row) === EVENT.FAIL ? 'is-fail' : ''),
    columns: [
      { title: '이력ID', render: (row) => String(row.id) }, { title: '발생일시', render: (row) => row.loggedAt },
      { title: '사용자', render: (row) => userLabel(row) }, { title: '부서', render: (row) => orDash(row.deptName) },
      { title: '이벤트', render: (row) => EVENT_ITEMS.find((item) => item.value === eventOf(row))?.label }, { title: '결과', render: (row) => (row.result === 'FAIL' ? '실패' : '성공') },
      { title: '실패사유', render: (row) => orDash(row.failReason) }, { title: '인증', render: (row) => orDash(row.authType) },
      { title: '접속IP', render: (row) => row.ip }, { title: '기기/브라우저', render: (row) => { const a = parseAgent(row.agent); return `${a.device}/${a.browser}` } },
    ],
    detail: {
      title: (row) => `이력ID ${row.id}  ${row.result === 'FAIL' ? '실패' : '성공'}`,
      items: (row) => { const a = parseAgent(row.agent); return [['발생일시', row.loggedAt], ['입력 아이디', userLabel(row)], ['인증 방식', orDash(row.authType)], ['접속 IP', row.ip], ['기기(참고용)', `${a.device} / ${a.os} / ${a.browser}`], ['추적ID', orDash(row.traceId)]] },
      note: 'User-Agent 원문은 화면에 표시하지 않습니다. 접속 IP 는 서버가 마스킹해서 내려 줍니다.',
      side: (row, ctx) => {
        const all = ctx.rows()
        const mine = row.loginId ? all.filter((item) => item.loginId === row.loginId) : []
        const lastOk = mine.filter((item) => item.result === 'SUCCESS' && item.loginType !== 'LOGOUT').sort((a, b) => timeOf(b) - timeOf(a))[0]
        const sameIpFails = all.filter((item) => item.ip === row.ip && item.result === 'FAIL')
        return {
          title: '세션 / 계정 정보',
          items: [
            ['계정', `${userLabel(row)} / ${orDash(row.deptName)}`],
            ['연속실패', row.loginId ? `${consecutiveFails(mine)} / ${LOGIN_FAIL_MAX}회` : EMPTY],
            ['최근성공', lastOk ? `${lastOk.loggedAt} (${lastOk.ip})` : EMPTY],
            ['같은 IP 실패(조회 범위)', `${sameIpFails.length}건, 다른 아이디 ${new Set(sameIpFails.map((item) => item.loginId)).size}개`],
            ['의심등급', suspectOf(sameIpFails) || EMPTY],
            ['세션', '서버에서 세션 정보를 제공하지 않습니다.'],
          ],
          actions: [
            { label: '마스킹 해제', run: () => {}, disabledReason: '마스킹 해제 API 가 연결되지 않았습니다(사유 기록 필요).' },
            { label: '같은 IP 보기', run: () => ctx.openMain({ ip: row.ip }) },
            { label: '사용자 관리', run: () => goPage('UAM_USER_MGT') }, { label: '변경 이력', run: () => goPage('UAM_USER_HIST') },
          ],
        }
      },
    },
    footerLinks: openDenials ? [{ label: '접근 차단 탭으로 이동', run: openDenials }] : [],
    extraTabs: [
      { key: 'fail-accounts', title: '연속 실패 계정', showCount: true, build: buildFailAccounts, emptyText: '연속 실패 기준을 넘은 계정이 없습니다.',
        filters: [{ name: 'minFail', label: '기준 연속 실패', type: 'select', options: [{ value: '1', label: '1회 이상' }, { value: '3', label: '3회 이상' }, { value: '5', label: '5회 이상' }], defaultValue: '3' }],
        note: '연속 실패는 조회된 기록 기준 현재값이고, 기간 실패는 선택한 기간의 실패 건수입니다. [관리]에서 잠금 해제·비밀번호 초기화를 합니다.' },
      { key: 'fail-ips', title: '실패 IP 상위', showCount: true, build: (rows, values, ctx) => buildFailIps(rows, values, ctx, openDenials), emptyText: '기준을 넘은 IP 가 없습니다.',
        filters: [{ name: 'minFail', label: '최소 실패', type: 'select', options: [{ value: '1', label: '1건 이상' }, { value: '5', label: '5건 이상' }, { value: '20', label: '20건 이상' }], defaultValue: '5' },
          { name: 'level', label: '의심등급', type: 'select', options: [{ value: '높음', label: '높음' }, { value: '주의', label: '주의' }] }],
        note: 'IP 는 서버가 마스킹한 값 기준으로 묶습니다. 자동 IP 차단은 이 화면에서 하지 않습니다.' },
    ],
  } })
}

/*
 * [코드 리뷰]
 * - 기능: 로그인 성공·실패·로그아웃 기록을 설계서 구성(탭·칩·상세·도움말)으로 조회한다. 화면 파일은 설정과 집계 규칙만 가진다.
 * - 데이터 흐름: 검색 → store.list(서버 조건) → 클라이언트 필터·칩 → 목록/상세. 탭은 같은 조회 결과를 연속 실패·IP 단위로 집계한다.
 * - 연계: 부서·실패사유·인증·추적ID·세션·마스킹 해제·엑셀 사유 기록은 서버 API 확장 후 연결한다(현재 '-' 또는 비활성).
 * [초보자 핵심 개념]
 * 1) 연속 로그인 실패는 계정 탈취 시도의 신호이므로 실패 사유를 함께 본다.
 * 2) 로그에는 비밀번호·토큰을 남기지 않는다.
 */
