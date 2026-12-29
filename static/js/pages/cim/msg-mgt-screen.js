/**
 * @fileName msg-mgt-screen.js
 * @description 메시지 관리(CIM_MSG_MGT): 왼쪽 메시지 목록 + 오른쪽 언어별 문구 편집·미리보기·하단 저장 바.
 * @see 화면설계서 CIM_MSG_MGT ①~⑥ (docs/03_Screen_Design/admin/CIM_MSG_MGT_MessageManagement.md)
 * @중요기능 문구 검색·선택, 한/영/일 문구 편집, {0} 자리 검사, 미리보기, 사용중지/다시 사용, 저장 전 변경 확인
 * @dependencies ../../features/admin/preview-store.js, ../../features/admin/api-store.js, components/*, pages/amm/menu-tree/dialogs.js
 * @연계API com/messages (한·영·일 문구 조회/저장, 엑셀 다운로드)
 * @history 2026.12.27 설계서 기준(목록+편집+미리보기)으로 재구성 / 2026.11.15 운영 모드를 서버 API 에 연결 / 2026.11.14 최초 구현
 */
import { element } from '../../common/dom.js'
import { createButtonFactory } from '../../components/form/button.js'
import { formInput, selectControl, withAllOption, wrappedFormField } from '../../components/form/form-field.js'
import { createModal } from '../../components/ui/modal.js'
import { downloadBlob } from '../../components/widgets/download.js'
import { badge, createFeedback, paginate } from '../../components/kit/screen-kit.js'
import { createPreviewStore, withUnique } from '../../features/admin/preview-store.js'
import { createApiStore } from '../../features/admin/api-store.js'
import { openReasonDialog, openUnsavedDialog } from '../amm/menu-tree/dialogs.js'

/** 편집과 엑셀 조회에 동일한 메시지 유형 코드를 사용한다. */
const TYPES = [{ value: 'INFO', label: '안내' }, { value: 'CONFIRM', label: '확인' }, { value: 'WARN', label: '경고' }, { value: 'ERROR', label: '오류' }, { value: 'VALID', label: '검증' }]
const LANGS = Object.freeze([{ key: 'msgKo', label: '한국어' }, { key: 'msgEn', label: '영어' }, { key: 'msgJa', label: '일본어' }])
const MAX_TEXT = 200
const CODE_PATTERN = /^[A-Z][A-Z0-9_-]{1,49}$/
const PLACEHOLDER = /\{\d+\}/g
const SAMPLE = '3'
const SEED = [
  { id: 1, msgCode: 'COM-I-SAVE_OK', msgType: 'INFO', msgKo: '저장되었습니다.', msgEn: 'Saved.', msgJa: '保存しました。', useYn: 'Y' },
  { id: 2, msgCode: 'COM-C-DELETE', msgType: 'CONFIRM', msgKo: '선택한 {0}건을 삭제하시겠습니까?', msgEn: 'Delete the {0} selected item(s)?', msgJa: '選択した{0}件を削除しますか?', useYn: 'Y' },
  { id: 3, msgCode: 'COM-V-REQUIRED', msgType: 'VALID', msgKo: '{0}은(는) 필수 입력입니다.', msgEn: '', msgJa: '', useYn: 'Y' },
  { id: 4, msgCode: 'CODE-E409-DUP', msgType: 'ERROR', msgKo: '이미 등록된 코드입니다.', msgEn: 'Already registered.', msgJa: '', useYn: 'Y' },
  { id: 5, msgCode: 'APPR-W-OLD_LINE', msgType: 'WARN', msgKo: '예전 결재선입니다.', msgEn: '', msgJa: '', useYn: 'N' },
]

/** 미리보기/서버 저장소를 만든다. 같은 모양(list/save)이라 화면은 어느 쪽인지 모른다. */
function createMessageStore(context) {
  if (context.preview) return withUnique(createPreviewStore('CIM_MSG_MGT', SEED), 'msgCode', '이미 등록된 메시지 코드입니다.')
  return createApiStore({
    request: context.request, signal: context.signal, path: 'com/messages',
    queryOf: (filters) => ({ msgCode: filters.msgCode, text: filters.msgKo, msgTypeCode: filters.msgType }),
    rowOf: (row) => ({ id: row.msgCode, msgCode: row.msgCode, msgType: row.msgTypeCode, msgKo: row.msgKo || '', msgEn: row.msgEn || '', msgJa: row.msgJa || '', useYn: row.useYn, version: row.updatedAt }),
    bodyOf: (input, id) => ({ msgCode: id || input.msgCode, msgTypeCode: input.msgType, msgKo: input.msgKo, msgEn: input.msgEn || '', msgJa: input.msgJa || '', useYn: input.useYn, version: input.version }),
  })
}

const placeholdersOf = (text) => [...new Set((text || '').match(PLACEHOLDER) ?? [])].sort().join(',')
const typeLabel = (value) => TYPES.find((type) => type.value === value)?.label ?? value
const shorten = (text, length = 22) => (text.length > length ? `${text.slice(0, length)}..` : text)


/**
 * @name mount
 * @param {Object} context - 라우터가 전달한 컨테이너·요청 함수·미리보기 여부·취소 신호
 * @returns {Function} 정리 함수
 */
export function mount(context) {
  const { container, signal, preview } = context
  const store = createMessageStore(context)
  const modal = createModal()
  const feedback = createFeedback()
  const state = { rows: [], filters: { keyword: '', useYn: 'Y', onlyUntranslated: false, type: '' }, checked: new Set(), selectedId: null, isNew: false, draft: null, page: 1, size: 20, sample: SAMPLE, moreOpen: false }
  const root = element('div', { className: 'portal-page msg-mgt-page' })
  const footerBox = element('div', { className: 'role-detail-actions sys-mgt-footer' })
  const btn = createButtonFactory(signal)
  const rowOf = (id) => state.rows.find((row) => row.id === id) ?? null
  const isChanged = () => Boolean(state.draft) && (state.isNew || JSON.stringify(state.draft) !== JSON.stringify(rowOf(state.selectedId)))
  const untranslated = (row) => !row.msgEn || !row.msgJa
  const langsOf = (row) => LANGS.filter((lang) => row[lang.key]).map((lang) => lang.label[0]).join(' ')

  /** 저장하지 않은 변경이 있으면 팝업으로 묻고, 없으면 바로 실행한다. */
  function guardUnsaved(go) {
    if (isChanged()) openUnsavedDialog(modal, 1, go)
    else go()
  }

  async function load() {
    try { state.rows = await store.list({}); if (!state.selectedId && !state.isNew && state.rows.length) pick(state.rows[0].id); else draw() } catch (error) { feedback.show(error.message || '메시지를 불러오지 못했습니다.', true) }
  }

  function pick(id) {
    const row = rowOf(id)
    state.selectedId = id
    state.isNew = false
    state.draft = row ? { ...row } : null
    draw()
  }

  async function exportMessages() {
    if (preview) { feedback.show('운영 모드에서 엑셀을 내려받을 수 있습니다.'); return }
    const { keyword, type, useYn, onlyUntranslated } = state.filters
    const query = new URLSearchParams()
    if (keyword) query.set('text', keyword)
    if (type) query.set('msgTypeCode', type)
    if (useYn) query.set('useYn', useYn)
    if (onlyUntranslated) query.set('untranslatedYn', 'Y')
    try {
      const file = await context.request(`com/messages/excel?${query}`, { signal, responseType: 'blob', expectedContentType: 'spreadsheetml.sheet' })
      downloadBlob(file, 'messages.xlsx')
    } catch (error) { feedback.show(error.message || '엑셀을 내려받지 못했습니다.', true) }
  }

  function filtered() {
    const { keyword, useYn, onlyUntranslated, type } = state.filters
    return state.rows.filter((row) => (!useYn || row.useYn === useYn) && (!type || row.msgType === type)
      && (!onlyUntranslated || untranslated(row))
      && (!keyword || `${row.msgCode} ${row.msgKo} ${row.msgEn} ${row.msgJa}`.toLowerCase().includes(keyword.toLowerCase())))
  }

  // ---------------- ② 조회조건 ----------------
  function buildSearch() {
    const keyword = formInput('search', { id: 'msg-keyword', value: state.filters.keyword, attrs: { maxlength: '100', placeholder: '코드 또는 문구' } })
    const use = selectControl('msg-use', withAllOption([{ value: 'Y', label: '사용' }, { value: 'N', label: '중지' }]), { value: state.filters.useYn })
    const untranslatedBox = formInput('checkbox', { id: 'msg-untranslated', label: '미번역만' })
    untranslatedBox.checked = state.filters.onlyUntranslated
    const type = selectControl('msg-type', withAllOption(TYPES), { value: state.filters.type })
    const more = element('div', { className: 'code-mgt-more', attrs: state.moreOpen ? {} : { hidden: '' } }, [wrappedFormField('유형', type)])
    const moreButton = btn(state.moreOpen ? '상세조건 ^' : `상세조건${state.filters.type ? ' 1' : ''} v`, () => { state.moreOpen = !state.moreOpen; draw() })
    const form = element('form', { className: 'role-search-form sys-mgt-search-form', attrs: { role: 'search' } }, [
      wrappedFormField('코드/문구', keyword), wrappedFormField('사용여부', use), element('label', {}, [untranslatedBox, ' 미번역만']),
      element('div', { className: 'search-actions search-actions-row' }, [moreButton, btn('초기화', () => guardUnsaved(() => { state.filters = { keyword: '', useYn: 'Y', onlyUntranslated: false, type: '' }; state.page = 1; draw() })), element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } })]),
      more,
    ])
    form.addEventListener('submit', (event) => { event.preventDefault(); guardUnsaved(() => { state.filters = { keyword: keyword.value.trim(), useYn: use.value, onlyUntranslated: untranslatedBox.checked, type: type.value }; state.page = 1; draw() }) }, { signal })
    return element('section', { className: 'search-box' }, [form])
  }

  // ---------------- ③ 목록 ----------------
  function buildList() {
    const rows = filtered()
    const using = state.rows.filter((row) => row.useYn === 'Y').length
    const paged = paginate(rows, state.page, state.size)
    state.page = paged.page
    const body = paged.items.map((row) => {
      const box = element('input', { attrs: { type: 'checkbox', 'aria-label': `${row.msgCode} 선택` } })
      box.checked = state.checked.has(row.id)
      box.addEventListener('change', () => { if (box.checked) state.checked.add(row.id); else state.checked.delete(row.id); draw() }, { signal })
      const open = btn('', () => guardUnsaved(() => pick(row.id)), 'text-button sys-mgt-system-name')
      open.title = row.msgKo
      open.append(element('strong', { text: `${row.id === state.selectedId ? '> ' : ''}${shorten(row.msgKo || row.msgCode)}` }), element('small', { className: 'muted', text: row.msgCode }))
      return element('tr', { className: row.id === state.selectedId ? 'is-selected' : '' }, [
        element('td', { className: 'checkbox-cell' }, [box]), element('td', {}, [open]), element('td', { text: typeLabel(row.msgType) }),
        element('td', { text: `${langsOf(row)}${untranslated(row) ? ' 미번역' : ''}` }), element('td', {}, [badge(row.useYn === 'Y' ? '사용' : '중지', row.useYn === 'Y' ? '' : 'is-important')]),
      ])
    })
    const checkedRows = [...state.checked].map(rowOf).filter(Boolean)
    const stop = btn('사용중지', () => openStop(checkedRows.filter((row) => row.useYn === 'Y')), 'button button-danger')
    const reuse = btn('다시 사용', () => changeUse(checkedRows.filter((row) => row.useYn === 'N'), 'Y', ''))
    stop.disabled = !checkedRows.some((row) => row.useYn === 'Y')
    reuse.disabled = !checkedRows.some((row) => row.useYn === 'N')
    const size = selectControl('msg-size', [10, 20, 50].map((value) => ({ value: String(value), label: `${value}건` })), { value: String(state.size) })
    size.addEventListener('change', () => { state.size = Number(size.value); state.page = 1; draw() }, { signal })
    const prev = btn('<', () => { state.page -= 1; draw() }), next = btn('>', () => { state.page += 1; draw() })
    prev.disabled = paged.page <= 1
    next.disabled = paged.page >= paged.totalPages
    return element('section', { className: 'panel msg-mgt-list' }, [
      element('h2', { text: `총 ${state.rows.length}건 (사용 ${using} / 중지 ${state.rows.length - using})  미번역 ${state.rows.filter(untranslated).length}건` }),
      element('div', { className: 'toolbar-group sys-mgt-list-actions' }, [btn('신규등록', () => guardUnsaved(startNew), 'button'), btn('엑셀', () => void exportMessages()), btn('번역 엑셀 올리기', () => feedback.show('번역 엑셀 올리기는 서버 연동 후 제공됩니다. [확인 필요]'))]),
      element('div', { className: 'toolbar-group code-mgt-selection' }, [element('span', { className: 'muted', text: `선택 ${checkedRows.length}건` }), stop, reuse]),
      element('div', { className: 'table-scroll table-frame' }, [element('table', { className: 'simple-table compact-table msg-mgt-table' }, [
        element('thead', {}, [element('tr', {}, ['선택', '문구 / 코드', '유형', '언어', '상태'].map((text) => element('th', { text, attrs: { scope: 'col' } })))]),
        element('tbody', {}, body.length ? body : [element('tr', {}, [element('td', { className: 'empty-cell', text: '조건에 맞는 메시지가 없습니다.', attrs: { colspan: '5' } })])]),
      ])]),
      element('div', { className: 'map-usr-pager' }, [size, prev, element('span', { text: `${paged.page} / ${paged.totalPages}` }), next]),
    ])
  }

  // ---------------- ④ 편집 · ⑤ 미리보기 ----------------
  const fill = (text) => (text || '').replace(PLACEHOLDER, state.sample)

  /** 언어마다 {0} 같은 자리표시가 같은지 검사해 글자로 알려 준다. */
  function placeholderCheck() {
    const filled = LANGS.filter((lang) => state.draft[lang.key])
    const base = placeholdersOf(state.draft.msgKo)
    const bad = filled.filter((lang) => placeholdersOf(state.draft[lang.key]) !== base)
    return bad.length ? { ok: false, text: `${bad.map((lang) => lang.label).join(', ')} 문구의 {0} 같은 자리가 한국어와 다릅니다.` } : { ok: true, text: base ? `모든 언어가 ${base}으로 같습니다.` : '바뀌는 값이 없습니다.' }
  }

  function buildEditor() {
    if (!state.draft) return element('section', { className: 'panel' }, [element('p', { className: 'muted', text: '왼쪽에서 메시지를 고르거나 [신규등록]을 눌러 주세요.' })])
    const draft = state.draft
    const code = formInput('text', { id: 'msg-code', value: draft.msgCode, attrs: { maxlength: '50', placeholder: '예: COM-I-SAVE_OK' } })
    code.readOnly = !state.isNew // 저장한 코드는 바꿀 수 없다.
    code.addEventListener('input', () => { draft.msgCode = code.value.trim().toUpperCase(); refresh() }, { signal })
    const typeRadios = element('div', { className: 'toolbar-group', attrs: { role: 'radiogroup', 'aria-label': '유형' } }, TYPES.map((type) => {
      const input = element('input', { attrs: { type: 'radio', name: 'msg-type-radio', value: type.value } })
      input.checked = draft.msgType === type.value
      input.addEventListener('change', () => { draft.msgType = type.value; refresh() }, { signal })
      return element('label', {}, [input, ` ${type.label}`])
    }))
    const langRows = LANGS.map((lang) => {
      const input = element('input', { className: 'form-control', attrs: { type: 'text', maxlength: String(MAX_TEXT), 'aria-label': `${lang.label} 문구` } })
      input.value = draft[lang.key] || ''
      const count = element('small', { className: 'muted', text: `${input.value.length}/${MAX_TEXT}` })
      input.addEventListener('input', () => { draft[lang.key] = input.value; count.textContent = `${input.value.length}/${MAX_TEXT}`; refresh() }, { signal })
      return element('div', { className: 'sec-pol-row' }, [element('label', { className: 'sec-pol-label' }, [lang.key === 'msgKo' ? element('abbr', { className: 'required-mark', text: '*', attrs: { title: '필수 입력' } }) : '', ` ${lang.label}`]), element('div', { className: 'form-inline-fill' }, [input, count])])
    })
    const sample = formInput('text', { id: 'msg-sample', value: state.sample, attrs: { maxlength: '20' } })
    sample.addEventListener('input', () => { state.sample = sample.value; refresh() }, { signal })
    const check = placeholderCheck()
    const title = element('h2', {}, [state.isNew ? '새 메시지' : draft.msgCode, ' ', badge(typeLabel(draft.msgType)), ' ', ...(state.isNew ? [] : [badge(draft.useYn === 'Y' ? '사용' : '중지')])])
    return element('div', { className: 'msg-mgt-detail' }, [
      element('section', { className: 'panel' }, [
        element('div', { className: 'map-usr-detail-toolbar' }, [title, (() => { const history = btn('변경이력', () => {}); history.disabled = true; history.title = '변경이력 API 연결 전입니다.'; return history })()]),
        element('div', { className: 'role-mgt-form-grid sec-pol-form' }, [
          element('div', { className: 'sec-pol-row' }, [element('label', { className: 'sec-pol-label', attrs: { for: 'msg-code' } }, [element('abbr', { className: 'required-mark', text: '*', attrs: { title: '필수 입력' } }), ' 코드']), code]),
          element('div', { className: 'sec-pol-row' }, [element('span', { className: 'sec-pol-label' }, [element('abbr', { className: 'required-mark', text: '*', attrs: { title: '필수 입력' } }), ' 유형']), typeRadios]),
          element('h3', { text: '언어별 문구' }), ...langRows,
          element('p', { className: check.ok ? 'muted' : 'form-error', attrs: { role: 'status' }, text: `바뀌는 값 검사: ${check.text}` }),
        ]),
      ]),
      element('section', { className: 'panel' }, [
        element('h3', { text: '미리보기 (저장 전 값, 예시값은 저장되지 않습니다)' }),
        element('div', { className: 'form-area' }, [ // [표준] 폼 영역 배경(#F8FAFC)
          wrappedFormField('예시값 {0}', sample),
          ...LANGS.map((lang) => element('p', {}, [element('strong', { text: `${lang.label}  ` }), fill(draft[lang.key]) || '(문구 없음)'])),
        ]),
      ]),
    ])
  }

  // ---------------- ⑥ 하단 바 ----------------
  function updateFooter() {
    const count = isChanged() ? 1 : 0
    const reflect = btn('화면에 바로 반영', () => {})
    reflect.disabled = true
    reflect.title = '화면 반영 API 연결 전입니다. (시스템 관리자 전용)'
    const cancel = btn('취소', () => { if (state.isNew) { state.isNew = false; state.draft = null; state.selectedId = null; load() } else pick(state.selectedId) })
    const save = btn('저장', saveDraft, 'button')
    cancel.disabled = save.disabled = count === 0
    footerBox.replaceChildren(element('div', { className: 'toolbar-group' }, [reflect]), element('div', { className: 'form-actions-end' }, [element('span', { className: 'muted', attrs: { role: 'status' }, text: count ? '변경 1건' : '' }), cancel, save]))
  }

  /** 입력 중에는 편집 영역 전체를 다시 그리지 않고 미리보기·검사 줄·하단 바만 갱신한다. */
  function refresh() {
    const detail = root.querySelector('.msg-mgt-detail')
    if (detail) { const fresh = buildEditor(); const keep = document.activeElement; detail.querySelectorAll('section')[1]?.replaceWith(fresh.querySelectorAll('section')[1]); detail.querySelector('[role=status]')?.replaceWith(fresh.querySelector('[role=status]')); if (keep) keep.focus() }
    updateFooter()
  }

  function startNew() {
    state.selectedId = null
    state.isNew = true
    state.draft = { id: null, msgCode: '', msgType: 'INFO', msgKo: '', msgEn: '', msgJa: '', useYn: 'Y' }
    draw()
  }

  async function saveDraft() {
    const draft = state.draft
    if (state.isNew && !CODE_PATTERN.test(draft.msgCode)) { feedback.show('코드는 영문 대문자로 시작하는 영문 대문자·숫자·밑줄·하이픈 2~50자로 입력해 주세요.', true); return }
    if (!draft.msgKo.trim()) { feedback.show('한국어 문구를 입력해 주세요.', true); return }
    const validation = placeholderCheck()
    if (!validation.ok) { feedback.show(validation.text, true); return }
    try {
      const saved = await store.save(state.isNew ? null : draft.id, { ...draft })
      feedback.show(`${draft.msgCode} 메시지를 저장했습니다.`)
      state.isNew = false
      state.selectedId = saved?.id ?? draft.msgCode
      state.rows = await store.list({})
      pick(rowOf(state.selectedId) ? state.selectedId : (state.rows.find((row) => row.msgCode === draft.msgCode)?.id ?? null))
    } catch (error) { feedback.show(error.message || '메시지를 저장하지 못했습니다.', true) }
  }

  function openStop(rows) {
    openReasonDialog(modal, {
      title: '메시지 사용중지', lines: [`선택한 메시지 ${rows.length}건을 사용중지합니다.`, '중지한 메시지는 화면에 나오지 않습니다. 지우지는 않습니다.'], quick: ['더 이상 쓰지 않음', '문구 교체'],
      reasonLabel: '중지 사유', confirmText: '사용중지', danger: true, onConfirm: (reason) => changeUse(rows, 'N', reason),
    })
  }

  async function changeUse(rows, useYn, reason) {
    try {
      for (const row of rows) await store.save(row.id, { ...row, useYn })
      state.checked.clear()
      feedback.show(`메시지 ${rows.length}건을 ${useYn === 'N' ? '사용중지' : '다시 사용'}했습니다.${reason ? ` (사유: ${reason})` : ''}`)
      state.rows = await store.list({})
      pick(state.selectedId && rowOf(state.selectedId) ? state.selectedId : state.rows[0]?.id)
    } catch (error) { feedback.show(error.message || '상태를 바꾸지 못했습니다.', true) }
  }

  function draw() {
    if (!container.contains(root)) return
    root.replaceChildren(feedback.node, buildSearch(), element('div', { className: 'map-usr-workspace msg-mgt-workspace' }, [buildList(), buildEditor()]), footerBox, modal.element)
    updateFooter()
  }

  container.append(root)
  void load()
  return () => { if (modal.element.open) modal.close(); modal.element.remove() }
}

/*
 * [코드 리뷰]
 * - 기능: 메시지 코드 1건씩 한/영/일 문구를 고치고, {0} 자리 일치 검사와 미리보기를 보면서 저장한다. 삭제 없이 사용중지만 한다.
 * - 데이터 흐름: store.list → state.rows → 선택 시 state.draft 복사 → 입력은 draft 만 변경 → 저장 시 store.save → 다시 조회.
 * - 개선점: TODO:[개선안] 서버가 유형 5종·일본어·변경이력·화면 반영 API 를 제공하면 연결한다. 번역 엑셀 올리기/내려받기도 서버 연계 후 구현.
 * [초보자 핵심 개념]
 * 1) draft(복사본): 원본(rows)을 직접 고치지 않고 복사본만 고치면, 취소·변경 여부 판단이 단순해진다.
 * 2) 자리표시({0}): 문구 속 {0} 은 실행 시 값으로 바뀌는 자리이며, 언어마다 개수가 같아야 한다.
 */
