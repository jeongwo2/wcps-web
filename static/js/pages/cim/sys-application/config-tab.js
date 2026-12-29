/**
 * @fileName config-tab.js
 * @description [2 환경설정] 탭: ⑥ 분류·검색 줄, 건수 줄, [설정등록]/[수정]/[사용중지]/[값 보기], 설정 표와 등록·수정 팝업(⑨-1).
 * @see 화면설계서 CIM_SYS_MGT 2-2) 탭 화면: 2 환경설정, ⑨-1 ⑨-3
 * @dependencies ../sys-cfg-screen.js(저장소·검증), components/ui/modal.js, components/kit/screen-kit.js
 * @연계API com/systems/{id}/configs (선택 시스템의 환경설정 조회·저장)
 * @history 2026.12.26 설계서 반영으로 신규 작성
 */
import { element } from '../../../common/dom.js'
import { createButtonFactory } from '../../../components/form/button.js'
import { formInput, selectControl, withAllOption, wrappedFormField } from '../../../components/form/form-field.js'
import { badge, dataGrid, paginate } from '../../../components/kit/screen-kit.js'
import { CONFIG_TYPES, createConfigStore, validateConfigValue } from '../sys-cfg-screen.js'

const SECRET_MASK = '********'
const REVEAL_SECONDS = 30
const MIN_REASON = 5
const CATEGORIES = Object.freeze([{ value: 'GENERAL', label: '일반' }, { value: 'MAIL', label: '메일/알림' }, { value: 'LINK', label: '연계' }, { value: 'SECURITY', label: '보안' }])
/** 설정 키 앞부분으로 분류를 짐작한다. 서버에 분류 필드가 생기면 그 값을 쓴다 [확인 필요]. */
const categoryOf = (row) => (row.category ?? ({ MAIL: 'MAIL', ERP: 'LINK', LOGIN: 'SECURITY', SEC: 'SECURITY' }[row.cfgKey.split(/[._]/)[0]] ?? 'GENERAL'))
const categoryLabel = (row) => CATEGORIES.find((item) => item.value === categoryOf(row))?.label ?? '일반'
const maskedValue = (row) => (row.secret === 'Y' ? SECRET_MASK : row.cfgValue)

/**
 * @name createConfigTab
 * @param {{context: Object, modal: Object, feedback: Object}} options - 라우터 컨텍스트, 팝업, 결과 문구 영역
 * @returns {{node: HTMLElement}} 탭 본문
 */
export function createConfigTab({ context, modal, feedback }) {
  const { signal } = context
  const store = createConfigStore(context)
  const state = { rows: [], filters: { category: '', keyword: '', useYn: '' }, selectedId: null, page: 1, size: 20 }
  const btn = createButtonFactory(signal)
  const node = element('div', { className: 'sys-mgt-tab-body' })
  const selectedRow = () => state.rows.find((row) => row.id === state.selectedId) ?? null

  const filtered = () => state.rows.filter((row) => (!state.filters.category || categoryOf(row) === state.filters.category)
    && (!state.filters.useYn || row.useYn === state.filters.useYn)
    && (!state.filters.keyword || `${row.description} ${row.cfgKey}`.toLowerCase().includes(state.filters.keyword.toLowerCase())))

  async function load() {
    try { state.rows = await store.list({}); draw() } catch (error) { feedback.show(error.message || '환경설정을 불러오지 못했습니다.', true) }
  }

  // ---------------- 화면 그리기 ----------------
  function draw() {
    const rows = filtered()
    const using = rows.filter((row) => row.useYn === 'Y').length
    const secret = rows.filter((row) => row.secret === 'Y').length
    const paged = paginate(rows, state.page, state.size)
    const row = selectedRow()
    const category = selectControl('sys-cfg-category', withAllOption(CATEGORIES), { value: state.filters.category })
    const keyword = formInput('search', { id: 'sys-cfg-keyword', value: state.filters.keyword, attrs: { maxlength: '100', placeholder: '설명 또는 설정 키' } })
    const use = selectControl('sys-cfg-use', withAllOption([{ value: 'Y', label: '사용' }, { value: 'N', label: '중지' }]), { value: state.filters.useYn })
    const search = element('form', { className: 'role-search-form sys-mgt-search-form', attrs: { 'aria-label': '환경설정 검색' } }, [
      wrappedFormField('분류', category), wrappedFormField('설명/설정 키', keyword), wrappedFormField('상태', use),
      element('div', { className: 'search-actions search-actions-row' }, [element('button', { className: 'button', text: '검색', attrs: { type: 'submit' } })]),
    ])
    search.addEventListener('submit', (event) => { event.preventDefault(); state.filters = { category: category.value, keyword: keyword.value.trim(), useYn: use.value }; state.page = 1; draw() }, { signal })

    const edit = btn('수정', () => openEditor(row)), stop = btn(row?.useYn === 'N' ? '다시 사용' : '사용중지', () => toggleUse(row)), reveal = btn('값 보기', () => openReveal(row))
    edit.disabled = stop.disabled = !row
    reveal.disabled = row?.secret !== 'Y' // 민감정보 1건을 골랐을 때만
    if (row && categoryOf(row) === 'SECURITY') { edit.disabled = true; edit.title = '[3 로그인/보안 정책] 탭에서 바꿀 수 있습니다.' } // 보안 분류는 읽기 전용

    const grid = dataGrid([
      { title: '', render: (item) => { const box = element('input', { attrs: { type: 'checkbox', 'aria-label': `${item.cfgKey} 선택` } }); box.checked = item.id === state.selectedId; box.addEventListener('change', () => { state.selectedId = box.checked ? item.id : null; draw() }, { signal }); return box } },
      { title: '설명/설정 키', render: (item) => element('span', { className: 'sys-mgt-system-name' }, [element('strong', { text: item.description || item.cfgKey }), element('small', { className: 'muted', text: item.cfgKey })]) },
      { title: '설정값', render: (item) => maskedValue(item) }, { title: '분류', render: categoryLabel },
      { title: '상태', render: (item) => (item.useYn === 'Y' ? '사용' : badge('중지', 'is-important')) },
    ], paged.items, { caption: '환경설정 목록', emptyText: '등록된 설정이 없습니다.', rowKey: (item) => item.id, selectedKey: state.selectedId })

    const sizeSelect = selectControl('sys-cfg-size', [10, 20, 50].map((value) => ({ value: String(value), label: `${value}건` })), { value: String(state.size) })
    sizeSelect.addEventListener('change', () => { state.size = Number(sizeSelect.value); state.page = 1; draw() }, { signal })
    const prev = btn('<', () => { state.page -= 1; draw() }), next = btn('>', () => { state.page += 1; draw() })
    prev.disabled = paged.page <= 1
    next.disabled = paged.page >= paged.totalPages

    node.replaceChildren(
      search,
      element('div', { className: 'map-usr-detail-toolbar' }, [element('p', { text: `총 ${rows.length}건 (사용 ${using} / 중지 ${rows.length - using}, 민감 ${secret})` }), element('div', { className: 'toolbar-group' }, [btn('설정등록', () => openEditor(null), 'button')])]),
      element('div', { className: 'toolbar-group' }, [element('span', { text: `선택 ${row ? 1 : 0}건` }), edit, stop, reveal]),
      grid,
      element('div', { className: 'map-usr-pager' }, [sizeSelect, prev, element('span', { text: `${paged.page} / ${paged.totalPages}` }), next]),
      element('p', { className: 'muted', text: '* ****는 가려진 민감정보입니다. 비밀번호와 인증키는 그대로 저장할 수 없습니다.' }),
    )
  }

  // ---------------- ⑨-1 등록·수정 팝업 ----------------
  function openEditor(row) {
    const isNew = !row
    const key = formInput('text', { id: 'cfg-key', value: row?.cfgKey ?? '', attrs: { maxlength: '50', required: '', pattern: '[A-Z][A-Z0-9_.]*' } })
    key.readOnly = !isNew
    const type = selectControl('cfg-type', CONFIG_TYPES, { value: row?.valueType ?? 'STRING' })
    const value = formInput('text', { id: 'cfg-value', value: row?.cfgValue ?? '', attrs: { maxlength: '500', required: '' } })
    const secret = selectControl('cfg-secret', [{ value: 'N', label: '아니오' }, { value: 'Y', label: '예' }], { value: row?.secret ?? 'N' })
    const desc = formInput('text', { id: 'cfg-desc', value: row?.description ?? '', attrs: { maxlength: '200' } })
    const message = element('p', { className: 'form-error', attrs: { role: 'alert' } })
    const save = btn('저장', async () => {
      const input = { cfgKey: key.value.trim(), valueType: type.value, cfgValue: value.value.trim(), secret: secret.value, description: desc.value.trim(), useYn: row?.useYn ?? 'Y', version: row?.version }
      try {
        if (!input.cfgKey || !input.cfgValue) throw new Error('설정 키와 설정 값을 입력해 주세요.')
        validateConfigValue(input)
        await store.save(row?.id ?? null, input)
        modal.close()
        feedback.show('설정을 저장했습니다.')
        await load()
      } catch (error) { message.textContent = error.message }
    }, 'button')
    modal.open(isNew ? '설정 등록' : '설정 수정', element('div', { className: 'map-usr-dialog' }, [
      wrappedFormField('설정 키', key), wrappedFormField('값 유형', type), wrappedFormField('설정 값', value), wrappedFormField('비밀 설정', secret), wrappedFormField('설명', desc), message,
      element('div', { className: 'modal-actions' }, [btn('취소', () => modal.close()), save]),
    ]))
  }

  async function toggleUse(row) {
    try { await store.save(row.id, { ...row, useYn: row.useYn === 'Y' ? 'N' : 'Y' }); feedback.show(`설정을 ${row.useYn === 'Y' ? '사용중지' : '다시 사용'}했습니다.`); await load() } catch (error) { feedback.show(error.message, true) }
  }

  // ---------------- ⑨-3 민감정보 값 보기 ----------------
  function openReveal(row) {
    const reason = formInput('text', { id: 'cfg-reveal-reason', attrs: { maxlength: '200', placeholder: '값을 보는 사유 (5자 이상)' } })
    const message = element('p', { className: 'form-error', attrs: { role: 'alert' } })
    const ok = btn('값 보기', () => {
      if (reason.value.trim().length < MIN_REASON) { message.textContent = `사유를 ${MIN_REASON}자 이상 입력해 주세요.`; return }
      modal.close()
      feedback.show(`${row.cfgKey} 값: ${row.cfgValue} (${REVEAL_SECONDS}초 뒤 숨김, 열람 기록이 남습니다 [확인 필요])`)
      setTimeout(() => feedback.show(''), REVEAL_SECONDS * 1000)
    }, 'button')
    modal.open('민감정보 값 보기', element('div', { className: 'map-usr-dialog' }, [
      element('p', { text: `${row.cfgKey} 의 값을 확인합니다. 열람 기록이 남습니다.` }), wrappedFormField('사유', reason), message,
      element('div', { className: 'modal-actions' }, [btn('취소', () => modal.close()), ok]),
    ]))
  }

  void load()
  return { node }
}
