/**
 * @fileName effective-tab.js
 * @description [2 최종 권한 확인] 탭: ⑤-2 가진 역할(그룹+개인 예외)과 ⑥-2 쓸 수 있는 메뉴·작업. 확인만 하는 조회 전용 탭.
 * @see 화면설계서 AMM_MAP_USR ⑤-2 ⑥-2
 * @history 2026.12.25 신규 작성
 */
import { element } from '../../../common/dom.js'
import { env } from '../../../config/env.js'
import { pagePaths } from '../../../config/page-paths.js'
import { formInput, selectControl, wrappedFormField } from '../../../components/form/form-field.js'
import { dataGrid } from '../../../components/kit/screen-kit.js'

const SCOPE_LABEL = Object.freeze({ ALL: '전사', DIV: '본부', DEPT: '부서', SELF: '본인' })
const SOURCE_LABEL = Object.freeze({ GROUP: '그룹', PERSONAL: '개인' })
const flag = (value) => (value === 'Y' ? ALLOW : DENY)

/** 서버 메뉴 목록(parentMenuId 로 연결)을 화면 표 행으로 바꾼다. 하위 메뉴가 있는 줄은 일부만 가능하면 [~]. */
function menuRowsOf(menus) {
  const children = Map.groupBy(menus, (menu) => menu.parentMenuId ?? 0)
  const marksOf = (menu) => [menu.inquireYn, menu.createYn, menu.updateYn, menu.deleteYn, menu.exportYn, 'N'].map(flag)
  const walk = (parentId, depth) => (children.get(parentId) ?? []).flatMap((menu) => {
    const sub = walk(menu.menuId, depth + 1)
    const isGroup = sub.length > 0
    const marks = isGroup
      ? [0, 1, 2, 3, 4, 5].map((index) => { const kids = sub.map((row) => row.marks[index]); return kids.every((mark) => mark === ALLOW) ? ALLOW : kids.some((mark) => mark === ALLOW || mark === PARTIAL) ? PARTIAL : DENY })
      : marksOf(menu)
    const from = String(menu.sources ?? '').split(',').map((token) => SOURCE_LABEL[token.trim()] ?? token.trim()).filter(Boolean).join('+')
    return [{ menu: `${'  '.repeat(depth)}${menu.menuNm}`, marks, from: isGroup ? '' : from, group: isGroup }, ...sub]
  })
  const roots = menus.filter((menu) => !menus.some((other) => other.menuId === menu.parentMenuId)).map((menu) => menu.parentMenuId ?? 0)
  return [...new Set(roots)].flatMap((rootId) => walk(rootId, 0))
}

const ALLOW = '[v]'
const DENY = '[ ]'
const PARTIAL = '[~]'
const NOT_APPLICABLE = '-'
// 메뉴 권한 예시 표(메뉴 권한 API 연계 전). 열: 조회·등록·수정·삭제·엑셀·민감정보
const MENU_SAMPLE = Object.freeze([
  { menu: '물류/재고관리', marks: [PARTIAL, PARTIAL, PARTIAL, DENY, PARTIAL, DENY], from: '', group: true },
  { menu: '  출고지시서 등록', marks: [ALLOW, ALLOW, ALLOW, DENY, NOT_APPLICABLE, NOT_APPLICABLE], from: '개인' },
  { menu: '  출고현황 조회', marks: [ALLOW, NOT_APPLICABLE, NOT_APPLICABLE, NOT_APPLICABLE, ALLOW, NOT_APPLICABLE], from: '그룹+개인' },
])
const MENU_COLUMNS = ['조회', '등록', '수정', '삭제', '엑셀', '민감정보']

/** @returns {HTMLElement} 탭 2 내용 */
export function renderEffectiveTab(ctx, view) {
  const baseDate = formInput('date', { id: 'map-usr-base-date', value: ctx.state.baseDate ?? ctx.service.today })
  const server = ctx.service.loadEffective ? serverView(ctx, view.person.empNo) : null
  if (server?.loading) return element('div', { className: 'map-usr-tab-body' }, [element('p', { className: 'muted', text: '최종 권한을 불러오는 중입니다.', attrs: { role: 'status' } })])
  const roleRows = server ? server.roleRows : [
    ...view.inherited.map((item) => ({ role: item.desc || item.kind, source: item.group ? `그룹: ${item.group}` : '그룹: 기본 권한', scope: item.scope || '부서', period: item.period ?? '2024-03-01~계속' })),
    ...view.exceptions.map((item) => ({ role: item.roleName, source: '개인 예외', scope: '본부', period: `${item.from}~${item.to}` })),
  ]
  const menuRows = server ? server.menuRows : MENU_SAMPLE
  const system = selectControl('map-usr-system', [{ value: 'ADM', label: 'WCP · 웹 공통관리 플랫폼' }, { value: 'USR', label: 'USR · 사용자 포털' }], { value: ctx.state.system })
  system.addEventListener('change', () => { ctx.state.system = system.value })
  const onlyAllowed = element('input', { attrs: { type: 'checkbox', id: 'map-usr-only-allowed' } })
  const menuBox = element('div')
  const expanded = { value: true }
  const drawMenus = () => {
    const rows = menuRows.filter((row) => (expanded.value || row.group) && (!onlyAllowed.checked || row.marks.some((mark) => mark !== DENY && mark !== NOT_APPLICABLE)))
    menuBox.replaceChildren(menuTableOf(rows))
  }
  const menuTableOf = (rows) => dataGrid([
    { title: '메뉴', render: (row) => row.menu },
    ...MENU_COLUMNS.map((title, index) => ({ title, render: (row) => row.marks[index] })),
    { title: '받은 곳', render: (row) => row.from },
  ], rows, { caption: '쓸 수 있는 메뉴와 작업', emptyText: '쓸 수 있는 메뉴가 없습니다.' })
  onlyAllowed.checked = true
  onlyAllowed.addEventListener('change', drawMenus)
  drawMenus()

  const menuAuthUrl = `${env.basePath}${pagePaths.AMM_MENU_AUTH.replace(/^\//, '')}`
  return element('div', { className: 'map-usr-tab-body' }, [
    element('div', { className: 'toolbar-group' }, [element('label', {}, ['대상 시스템 ', system])]),
    ...(ctx.pending.count() ? [element('p', { className: 'notice', text: `저장 전 변경 ${ctx.pending.count()}건은 반영되지 않은 결과입니다.` })] : []),
    element('section', {}, [
      element('div', { className: 'map-usr-detail-toolbar' }, [
        element('h3', { text: `가진 권한그룹 (${roleRows.length}건)` }),
        element('div', { className: 'toolbar-group' }, [wrappedFormField('기준일', baseDate), ctx.btn('확인', () => { ctx.state.baseDate = baseDate.value; if (server) ctx.state.effectiveKey = ''; ctx.rerender(); ctx.feedback.show(`${baseDate.value} 기준으로 다시 계산했습니다.`) })]),
      ]),
      dataGrid([
        { title: '권한그룹', render: (row) => row.role }, { title: '받은 곳', render: (row) => row.source },
        { title: '범위', render: (row) => row.scope }, { title: '적용기간', render: (row) => row.period },
      ], roleRows, { caption: '가진 권한그룹', emptyText: '가진 권한그룹이 없습니다.' }),
      element('p', { className: 'muted', text: server ? server.scopeText : '최종 열람범위: 본부 (그룹과 개인 예외 중 가장 넓은 범위)' }),
    ]),
    element('section', {}, [
      element('div', { className: 'map-usr-detail-toolbar' }, [
        element('h3', { text: '쓸 수 있는 메뉴와 작업' }),
        ctx.btn('메뉴 화면 미리보기', () => globalThis.open(menuAuthUrl, '_blank', 'noopener')),
      ]),
      element('div', { className: 'map-usr-detail-toolbar' }, [element('label', {}, [onlyAllowed, ' 쓸 수 있는 메뉴만']), element('div', { className: 'toolbar-group' }, [ctx.btn('전체펼침', () => { expanded.value = true; drawMenus() }), ctx.btn('전체접기', () => { expanded.value = false; drawMenus() })])]),
      menuBox,
      element('p', { className: 'muted', text: `${ALLOW} 가능   ${DENY} 불가   ${PARTIAL} 하위 메뉴 중 일부 가능   ${NOT_APPLICABLE} 화면에 없는 작업${server ? '' : ' (예시 데이터)'}` }),
    ]),
  ])
}

/**
 * 운영 모드: 서버의 최종 권한 결과를 읽어 화면용 행으로 바꾼다. 아직 안 읽었으면 읽기를 시작하고 loading 을 돌려준다.
 * ctx.state.effectiveKey 로 같은 사용자·기준일을 중복 요청하지 않는다.
 */
function serverView(ctx, empNo) {
  const base = ctx.state.baseDate ?? ''
  const key = `${empNo}|${base}`
  const data = ctx.service.effectiveDetail(empNo)
  if (!data || data.requestedBase !== base) {
    if (ctx.state.effectiveKey !== key) {
      ctx.state.effectiveKey = key
      ctx.service.loadEffective(empNo, base).then(() => ctx.rerender()).catch((error) => { ctx.state.effectiveKey = ''; ctx.feedback.show(error.message, true) })
    }
    return { loading: true }
  }
  const roleRows = data.roles.map((role) => ({
    role: role.authorGrpNm, source: role.sourceType === 'PERSONAL' ? '개인 예외' : '그룹', scope: SCOPE_LABEL[role.dataScopeCode] ?? '',
    period: `${role.validFrom ?? ''}~${role.validTo ?? '계속'}`,
  }))
  const depts = data.allowedDepts.map((dept) => dept.deptNm).join(', ')
  return { roleRows, menuRows: menuRowsOf(data.menus), scopeText: `최종 열람범위: ${SCOPE_LABEL[data.effectiveDataScope] ?? data.effectiveDataScope ?? '-'}${depts ? ` (${depts})` : ''}` }
}
