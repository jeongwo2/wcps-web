/**
 * @fileName dialogs.js
 * @description 메뉴 관리(AMM_MENU_TREE) 팝업 모음: 사유 확인창(삭제·사용중지·이동·잠금), 저장 전 변경 확인, 연결 프로그램 찾기, 상위메뉴 변경, 변경이력.
 * @see 화면설계서 AMM_MENU_TREE ⑦-1~⑦-6, ⑧-1~⑧-3
 * @dependencies common/dom.js, components/form/form-field.js
 * @history 2026.12.25 menu-tree-screen.js 에서 팝업을 분리·설계서 형식으로 정리
 */
import { element } from '../../../common/dom.js'

const MIN_REASON = 2
const MAX_REASON = 200

/** 메뉴 ID 로 레벨(1~3)을 계산한다. (AAA000000 / AAABBB000 / AAABBBCCC) */
export const levelOf = (id) => (id % 1000000 === 0 ? 1 : id % 1000 === 0 ? 2 : 3)

const TYPE_LABEL = Object.freeze({ GROUP: '폴더', PAGE: '화면', LINK: '링크' })
export const typeLabel = (type) => TYPE_LABEL[type] ?? '화면'

const closeRow = (modal, confirmButton, cancelText = '취소') => {
  const cancel = element('button', { className: 'button button-secondary', text: cancelText, attrs: { type: 'button' } })
  cancel.addEventListener('click', () => modal.close())
  return element('div', { className: 'modal-actions' }, confirmButton ? [cancel, confirmButton] : [cancel])
}

/**
 * ⑦-1 삭제 / ⑦-2 사용중지 / ⑦-3 이동 / ⑦-5 잠금 변경 공통: 안내 줄 + 자주 쓰는 사유 버튼 + 사유 입력(2~200자).
 * @param {Object} modal - createModal() 결과
 * @param {{title:string, lines:string[], quick:string[], reasonLabel:string, confirmText:string, danger?:boolean, footnote?:string, onConfirm:(reason:string)=>void}} options
 */
export function openReasonDialog(modal, { title, lines, quick, reasonLabel, confirmText, danger = false, footnote = '', onConfirm }) {
  const reason = element('input', { className: 'form-control', attrs: { type: 'text', maxlength: String(MAX_REASON), 'aria-label': reasonLabel } })
  const counter = element('small', { className: 'muted', attrs: { 'aria-live': 'polite' }, text: `(0/${MAX_REASON})` })
  const confirm = element('button', { className: `button${danger ? ' button-danger' : ''}`, text: confirmText, attrs: { type: 'button', disabled: '' } })
  const refresh = () => {
    counter.textContent = `(${reason.value.length}/${MAX_REASON})`
    confirm.disabled = reason.value.trim().length < MIN_REASON
  }
  reason.addEventListener('input', refresh)
  confirm.addEventListener('click', () => {
    const text = reason.value.trim()
    if (text.length < MIN_REASON) return
    modal.close()
    onConfirm(text)
  })
  const quickRow = element('div', { className: 'toolbar-group' }, [
    element('span', { className: 'muted', text: '자주 쓰는 사유' }),
    ...quick.map((text) => {
      const button = element('button', { className: 'button button-secondary', text, attrs: { type: 'button' } })
      button.addEventListener('click', () => { reason.value = text; refresh(); reason.focus() })
      return button
    }),
  ])
  modal.open(title, element('div', { className: 'menu-dialog' }, [
    ...lines.map((text) => element('p', { text })),
    quickRow,
    element('div', { className: 'form-field' }, [element('label', { className: 'form-field-label', text: `* ${reasonLabel}` }), reason, counter]),
    ...(footnote ? [element('p', { className: 'muted', text: `* ${footnote}` })] : []),
    closeRow(modal, confirm),
  ]))
  reason.focus()
}

/** ⑦-6 저장하지 않은 변경: [버리고 이동] / 【계속 편집】 */
export function openUnsavedDialog(modal, count, onDiscard) {
  const discard = element('button', { className: 'button button-secondary', text: '버리고 이동', attrs: { type: 'button' } })
  const keep = element('button', { className: 'button', text: '계속 편집', attrs: { type: 'button' } })
  discard.addEventListener('click', () => { modal.close(); onDiscard() })
  keep.addEventListener('click', () => modal.close())
  modal.open('저장하지 않은 변경', element('div', { className: 'menu-dialog' }, [
    element('p', { text: `저장하지 않은 변경 ${count || ''}${count ? '건이' : '내용이'} 있습니다. 다른 메뉴로 이동하면 변경한 내용이 사라집니다.` }),
    element('div', { className: 'modal-actions' }, [discard, keep]),
  ]))
  keep.focus()
}

/** 한글 초성 추출: "공통코드" → "ㄱㅌㅋㄷ" (검색어가 초성만이면 초성끼리 비교) */
const CHOSEONG = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ']
const HANGUL_START = 0xac00
const HANGUL_END = 0xd7a3
const SYLLABLES_PER_CHOSEONG = 588
export function toChoseong(text) {
  return [...String(text)].map((char) => {
    const code = char.codePointAt(0)
    return code >= HANGUL_START && code <= HANGUL_END ? CHOSEONG[Math.floor((code - HANGUL_START) / SYLLABLES_PER_CHOSEONG)] : char
  }).join('')
}
const isChoseongOnly = (text) => /^[ㄱ-ㅎ]+$/.test(text)
/** 메뉴명·코드에 검색어가 들어 있는지(초성 검색 포함) */
export function matchesKeyword(menu, keyword) {
  if (!keyword) return true
  const target = `${menu.name} ${menu.code} ${menu.url || ''}`.toLocaleLowerCase()
  if (target.includes(keyword)) return true
  return isChoseongOnly(keyword) && toChoseong(menu.name).includes(keyword)
}

/**
 * ⑧-2 상위메뉴 변경: 4단계·순환·시스템 메뉴 아래를 막고 고른 값을 돌려준다.
 * @param {{menu:Object, menus:Object[], currentParentId:(number|null), childDepth:number, isSystem:(m:Object)=>boolean, onPick:(parentId:(number|null))=>void}} options
 */
export function openParentPicker(modal, { menu, menus, currentParentId, childDepth, isSystem, onPick }) {
  const banned = new Set([menu.id])
  const collect = (id) => menus.filter((m) => m.parentId === id).forEach((m) => { banned.add(m.id); collect(m.id) })
  collect(menu.id)
  const rows = []
  const walk = (parentId, depth) => menus.filter((m) => m.parentId === parentId).sort((a, b) => a.sort - b.sort).forEach((m) => {
    rows.push({ m, depth })
    walk(m.id, depth + 1)
  })
  walk(null, 0)
  const keyword = element('input', { className: 'form-control', attrs: { type: 'search', maxlength: '50', placeholder: '메뉴명', 'aria-label': '메뉴명 검색' } })
  const list = element('div', { className: 'menu-picker-list', attrs: { role: 'radiogroup', 'aria-label': '상위메뉴 선택' } })
  let picked = currentParentId
  const reasonOf = (m) => {
    if (banned.has(m.id)) return '자기 자신과 하위 메뉴 아래로는 옮길 수 없습니다'
    if (levelOf(m.id) + 1 + childDepth > 3) return '옮기면 4단계가 되어 선택할 수 없습니다'
    if (m.type !== 'GROUP' && levelOf(m.id) === 1) return '폴더 아래로만 옮길 수 있습니다'
    if (isSystem(m)) return '시스템 메뉴 아래로는 시스템 관리자만 옮길 수 있습니다'
    return ''
  }
  const draw = () => {
    const word = keyword.value.trim().toLocaleLowerCase()
    list.replaceChildren(...rows.filter(({ m }) => !word || m.name.toLocaleLowerCase().includes(word)).map(({ m, depth }) => {
      const blocked = reasonOf(m)
      const current = m.id === currentParentId
      const radio = element('input', { attrs: { type: 'radio', name: 'menuParentPick', value: String(m.id), ...(blocked ? { disabled: '' } : {}) } })
      radio.checked = picked === m.id
      radio.addEventListener('change', () => { picked = m.id })
      return element('label', { className: 'menu-picker-row', attrs: { style: `padding-left:${depth * 1.25}rem` } }, [
        radio, element('span', { text: `${m.name}${current ? ' (현재)' : ''}` }), ...(blocked ? [element('small', { className: 'muted', text: blocked })] : []),
      ])
    }))
  }
  keyword.addEventListener('input', draw)
  draw()
  const ok = element('button', { className: 'button', text: '선택', attrs: { type: 'button' } })
  ok.addEventListener('click', () => { modal.close(); onPick(picked) })
  modal.open(`상위메뉴 변경 [${menu.name} (${menu.id})]`, element('div', { className: 'menu-dialog' }, [
    element('p', { text: '옮길 위치를 고르세요.' }), keyword, list,
    element('p', { className: 'muted', text: '* 선택한 뒤 화면 아래 【저장】을 눌러야 옮겨집니다.' }), closeRow(modal, ok),
  ]))
}

/**
 * ⑧-1 연결 프로그램 찾기
 * @param {{programs:{code:string,title:string,path:string,linked:number}[], currentCode:string, onPick:(program:Object)=>void}} options
 */
export function openProgramPicker(modal, { programs, currentCode, onPick }) {
  const keyword = element('input', { className: 'form-control', attrs: { type: 'search', maxlength: '50', placeholder: '프로그램명/코드', 'aria-label': '프로그램 검색' } })
  const onlyFree = element('input', { attrs: { type: 'checkbox', id: 'menuProgFree' } })
  const body = element('tbody')
  const note = element('p', { className: 'muted' })
  let picked = null
  const draw = () => {
    const word = keyword.value.trim().toLocaleLowerCase()
    const rows = programs.filter((p) => (!word || `${p.title} ${p.code}`.toLocaleLowerCase().includes(word)) && (!onlyFree.checked || !p.linked))
    body.replaceChildren(...rows.map((p) => {
      const radio = element('input', { attrs: { type: 'radio', name: 'menuProgPick', 'aria-label': `${p.title} 선택` } })
      radio.checked = picked?.code === p.code
      radio.addEventListener('change', () => {
        picked = p
        note.textContent = p.linked && p.code !== currentCode ? '! 다른 메뉴에 이미 연결된 프로그램도 고를 수 있습니다. 같은 화면이 메뉴 두 곳에 나타납니다.' : `선택한 화면: ${p.title}`
      })
      const linkedText = p.code === currentCode ? '1개 (현재)' : p.linked ? `${p.linked}개` : '없음'
      return element('tr', {}, [element('td', {}, [radio]), element('td', { text: p.title }), element('td', { text: p.code }), element('td', { text: p.path }), element('td', { text: linkedText })])
    }))
    if (!rows.length) body.append(element('tr', {}, [element('td', { text: '조회된 프로그램이 없습니다.', attrs: { colspan: '5' } })]))
  }
  keyword.addEventListener('input', draw)
  onlyFree.addEventListener('change', draw)
  draw()
  const ok = element('button', { className: 'button', text: '선택', attrs: { type: 'button' } })
  ok.addEventListener('click', () => { if (!picked) { note.textContent = '프로그램을 선택해 주세요.'; return } modal.close(); onPick(picked) })
  modal.open('연결 프로그램 찾기', element('div', { className: 'menu-dialog' }, [
    element('div', { className: 'toolbar-group' }, [keyword, element('label', {}, [onlyFree, ' 연결되지 않은 것만'])]),
    element('div', { className: 'table-scroll' }, [element('table', { className: 'data-table' }, [
      element('thead', {}, [element('tr', {}, ['선택', '프로그램명', '프로그램코드', '화면 주소', '연결된 메뉴'].map((text) => element('th', { text, attrs: { scope: 'col' } })))]),
      body,
    ])]),
    note, closeRow(modal, ok),
  ]))
}

/** ⑧-3 메뉴 변경이력(이력 API 연계 전이라 안내만 보여 준다) */
export function openHistoryDialog(modal, menu, load) {
  const rows = element('tbody')
  const status = element('p', { attrs: { role: 'status' } })
  const previous = element('button', { className: 'button button-secondary', text: '이전', attrs: { type: 'button' } })
  const next = element('button', { className: 'button button-secondary', text: '다음', attrs: { type: 'button' } })
  const label = element('span')
  const panel = element('div', { className: 'menu-dialog' }, [
    status,
    element('div', { className: 'table-scroll' }, [element('table', { className: 'data-table' }, [
      element('thead', {}, [element('tr', {}, ['일시', '처리자', '구분', '변경 전', '변경 후', '사유'].map((text) => element('th', { text, attrs: { scope: 'col' } })))]),
      rows,
    ])]),
    element('div', { className: 'toolbar-group' }, [previous, label, next]),
    closeRow(modal, null, '닫기'),
  ])
  let page = 1
  async function show(targetPage) {
    previous.disabled = next.disabled = true
    rows.replaceChildren()
    if (!load) { status.textContent = '미리보기에서는 저장된 변경이력을 조회할 수 없습니다.'; return }
    status.textContent = '이력을 불러오는 중입니다.'
    try {
      const data = await load({ page: targetPage, size: 20 })
      if (!panel.isConnected) return
      page = targetPage
      const totalPages = Math.max(1, data.totalPages)
      label.textContent = page + ' / ' + totalPages
      previous.disabled = page <= 1
      next.disabled = page >= totalPages
      rows.replaceChildren(...data.content.map((row) => element('tr', {}, [
        row.created_at, row.created_by, row.action_code, row.before_val, row.after_val, row.change_reason,
      ].map((text) => element('td', { text: text ?? '-' })))))
      status.textContent = data.content.length ? '' : '변경이력이 없습니다.'
    } catch (error) {
      if (panel.isConnected) status.textContent = error.message || '변경이력을 불러오지 못했습니다.'
    }
  }
  previous.addEventListener('click', () => void show(page - 1))
  next.addEventListener('click', () => void show(page + 1))
  modal.open('변경이력 [' + menu.name + ' (' + menu.id + ')]', panel)
  void show(1)
}
