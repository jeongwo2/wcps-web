/**
 * @fileName matrix-kit.js
 * @description 대상(역할·그룹)을 고르고 항목×권한 체크 표로 부여 내용을 저장하는 화면을 설정으로 구성한다.
 * @see pages/amm/menu-auth.js, prog-auth.js, map-grp.js
 * @중요기능 대상 선택, 항목별 권한 체크, 전체 선택, 변경 사유 필수 저장
 * @dependencies ../common/dom.js, ./button.js, ./form-field.js, ./screen-kit.js
 *               ../common/validate.js, ../config/constants.js
 * @연계API config.live 어댑터가 있으면 해당 API, 없으면 미리보기 저장소(운영 모드는 연결 안내 오류)
 * @history 2026.11.14 권한 매트릭스 공통 키트 신규 작성
 * @history 2026.11.15 운영용 어댑터(config.live) 지원
 * @history 2026.11.21 공통 안내 상수를 직접 참조해 업무 저장소 역의존 제거
 */
import { element } from '../../common/dom.js'
import { actionButton } from '../form/button.js'
import { inputControl, selectControl, wrappedFormField } from '../form/form-field.js'
import { createFeedback, pageHeader } from './screen-kit.js'
import { hasMaxLength, isRequired } from '../../common/validate.js'
import { SERVICE_UNAVAILABLE_MESSAGE as NOT_CONNECTED } from '../../config/constants.js'

// 미리보기 부여 내용. 키는 "화면코드:대상값" 이며 화면 이동 후에도 유지된다. (서버 DB 역할)
const grantDb = new Map()

/**
 * @name mountMatrixScreen
 * @param {Object} options - container, preview, signal, route 와 화면 설정 config
 * @returns {Function} 화면 종료 시 사용하는 정리 함수
 */
export function mountMatrixScreen({ container, request, preview, signal, route, config }) {
  const { description, subjectLabel, subjects, columns, seed, managedSubject } = config
  // [운영 어댑터] 미리보기가 아니고 config.live 가 있으면 서버 데이터로 대상·항목을 채운다.
  //   adapter = { init() → { subjects, items }, load(subjectValue) → granted, save(subjectValue, next, reason) }
  const adapter = !preview && typeof config.live === 'function' ? config.live(request, signal) : null
  let items = config.items
  const feedback = createFeedback()
  let disposed = false
  let checks = new Map()
  let loadedSubject = null
  let requestVersion = 0
  let savedValues
  const values = () => Object.fromEntries(items.map((item) => [item.id,
    columns.filter((column) => checks.get(`${item.id}:${column.key}`).checked).map((column) => column.key)]))
  const measureChanges = () => {
    if (managedSubject && savedValues && checks.size) container.dataset.permissionDirty = String(JSON.stringify(values()) !== savedValues)
  }

  const subject = selectControl('matrix-subject', subjects)
  const copySubject = config.copyRoles ? selectControl('matrix-copy-subject', [], {}) : null
  const reason = element('textarea', { className: 'form-control', attrs: { id: 'matrix-reason', maxlength: '500', rows: '2' } })
  const gridBox = element('div', { className: 'table-scroll table-frame' })

  container.append(element('div', { className: 'portal-page' }, [
    ...(managedSubject ? [element('p', { className: 'page-description', text: description })] : pageHeader(route, description, preview)),
    feedback.node,
    ...(!managedSubject ? [element('section', { className: 'panel' }, [
      element('div', { className: 'panel-heading' }, [element('h2', { text: `${subjectLabel} 선택` })]),
      element('div', { className: 'toolbar-group' }, [
        wrappedFormField(subjectLabel, subject),
        actionButton('불러오기', () => void load(), { signal, className: 'button' }),
        ...(copySubject ? [
          wrappedFormField('복사할 역할', copySubject),
          actionButton('권한 복사', () => void copyRole(), { signal, className: 'button button-secondary' }),
        ] : []),
      ]),
    ])] : []),
    element('section', { className: 'panel' }, [
      element('div', { className: 'panel-heading' }, [element('h2', { text: managedSubject ? `${managedSubject.label} API 권한` : '권한 설정' })]),
      gridBox,
      wrappedFormField(config.reasonLabel || '변경 사유 (필수, 감사 이력에 기록)', reason),
      element('div', { className: 'search-actions' }, [actionButton('저장', () => void save(), { signal, className: 'button' })]),
    ]),
  ]))

  /**
   * @description 선택 대상별 미리보기 권한 저장소 키를 만든다.
   * @사용처 같은 파일의 load(), save().
   */
  gridBox.addEventListener('change', measureChanges, { signal })
  const dbKey = () => `${route.code}:${subject.value}`

  // [1 단계] 표 그리기: 항목 행 × 권한 열 체크박스. 머리글 체크박스는 열 전체 선택이다.
  function render(granted) {
    checks = new Map()
    const head = element('tr', {}, [
      element('th', { text: '항목', attrs: { scope: 'col' } }),
      ...columns.map((column) => {
        const all = inputControl('checkbox', { label: `${column.label} 전체 선택` })
        all.addEventListener('change', () => items.forEach((item) => { checks.get(`${item.id}:${column.key}`).checked = all.checked }), { signal })
        return element('th', { attrs: { scope: 'col' } }, [element('span', { text: `${column.label} ` }), all])
      }),
    ])
    const body = items.map((item) => element('tr', {}, [
      element('td', { text: item.group ? `${item.group} > ${item.label}` : item.label }),
      ...columns.map((column) => {
        const check = inputControl('checkbox', { label: `${item.label} ${column.label}` })
        check.checked = granted[item.id]?.includes(column.key) === true
        checks.set(`${item.id}:${column.key}`, check)
        return element('td', { className: 'checkbox-cell' }, [check])
      }),
    ]))
    gridBox.replaceChildren(element('table', { className: 'simple-table compact-table' }, [element('thead', {}, [head]), element('tbody', {}, body)]))
  }

  /**
   * @description 현재 조회 조건으로 데이터를 읽고 목록·상세·오류 상태를 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, start().
   */
  async function load() {
    const version = ++requestVersion
    const selected = subject.value
    loadedSubject = null
    try {
      if (adapter) {
        if (!selected) throw new Error(`${subjectLabel} 목록이 비어 있습니다.`)
        const granted = await adapter.load(selected)
        if (disposed || version !== requestVersion || subject.value !== selected) return
        loadedSubject = selected
        render(granted)
        savedValues = JSON.stringify(values())
        measureChanges()
        feedback.show('')
        return
      }
      if (!preview) throw new Error(NOT_CONNECTED)
      if (!grantDb.has(dbKey())) grantDb.set(dbKey(), globalThis.structuredClone(seed(subject.value)))
      loadedSubject = selected
      render(grantDb.get(dbKey()))
      savedValues = JSON.stringify(values())
      measureChanges()
      feedback.show('')
    } catch (error) {
      if (disposed || version !== requestVersion) return
      gridBox.replaceChildren()
      feedback.show(error.message, true)
    }
  }

  async function copyRole() {
    if (!loadedSubject || loadedSubject !== subject.value) return feedback.show('대상 역할을 먼저 불러와 주세요.', true)
    if (!copySubject.value || copySubject.value === loadedSubject) return feedback.show('다른 역할을 선택해 주세요.', true)
    const selected = loadedSubject
    const version = ++requestVersion
    try {
      const granted = await adapter.load(copySubject.value)
      if (disposed || version !== requestVersion || subject.value !== selected || loadedSubject !== selected) return
      render(granted)
      feedback.show('권한을 초안에 복사했습니다. 저장해야 반영됩니다.')
    } catch (error) {
      if (!disposed && version === requestVersion) feedback.show(error.message, true)
    }
  }

  // [2 단계] 저장: 사유 검증 → 체크 상태를 항목별 배열로 모아 저장. 권한 변경은 반드시 사유를 남긴다.
  async function save() {
    if (!loadedSubject || loadedSubject !== subject.value || checks.size === 0) return feedback.show(`${subjectLabel}을 먼저 불러와 주세요.`, true)
    if (!isRequired(reason.value) || !hasMaxLength(reason.value, 500)) return feedback.show('변경 사유를 1~500자로 입력해 주세요.', true)
    if (!preview && !adapter) return feedback.show(NOT_CONNECTED, true)
    if (container.dataset.permissionSaving === 'true') return
    const next = values()
    if (adapter) {
      container.dataset.permissionSaving = 'true'
      try {
        await adapter.save(subject.value, next, reason.value.trim())
        if (disposed) return
        savedValues = JSON.stringify(next)
        measureChanges()
        reason.value = ''
        feedback.show('권한 설정을 저장했습니다.')
      } catch (error) {
        if (!disposed) feedback.show(error.message, true)
      } finally { delete container.dataset.permissionSaving }
      return
    }
    grantDb.set(dbKey(), next)
    savedValues = JSON.stringify(next)
    measureChanges()
    reason.value = ''
    feedback.show('권한 설정을 저장했습니다.')
  }

  /**
   * @description 필요한 초기 데이터와 화면 초기화 흐름을 시작한다.
   * @사용처 같은 파일의 mountMatrixScreen().
   */
  async function start() {
    if (!adapter) {
      if (managedSubject) subject.value = managedSubject.value
      return load()
    }
    try {
      const setup = await adapter.init()
      if (disposed) return
      items = setup.items
      subject.replaceChildren(...setup.subjects.map((item) => element('option', { text: item.label, attrs: { value: item.value } })))
      if (managedSubject) {
        subject.value = managedSubject.value
        if (!subject.value) throw new Error('선택한 역할의 API 권한을 불러올 수 없습니다.')
      }
      if (copySubject) copySubject.replaceChildren(...setup.subjects.map((item) => element('option', { text: item.label, attrs: { value: item.value } })))
    } catch (error) {
      if (!disposed) feedback.show(error.message, true)
      return
    }
    await load()
  }

  void start()
  return () => { disposed = true; requestVersion++ }
}

/*
 * [코드 리뷰]
 * - 기능: 대상 선택 → 항목×권한 표 → 사유와 함께 저장. 데이터 흐름: seed/grantDb → render → checks(Map) → save.
 * - 개선점: TODO:[개선안] 운영 연계 시 저장 전 변경 전후 비교(diff)를 확인 모달로 보여준다. 권한 검사는 서버에서도 수행한다.
 * [초보자 핵심 개념]
 * 1) Map 으로 체크박스 보관: "항목:권한" 키로 요소를 찾아 상태를 한 번에 읽는다.
 * 2) 감사(Audit): 권한 변경은 누가·언제·왜 바꿨는지 사유가 있어야 사고 추적이 가능하다.
 */
