/**
 * @fileName form-field.js
 * @description 접근 가능한 공통 레이블·입력·선택 요소를 생성한다.
 * @see 사용자 및 업무 입력 화면
 * @중요기능 레이블 연결, 선택 항목, 필수 입력 표시
 * @dependencies ../common/dom.js
 * @연계API 없음
 * @history 2026.11.14 공통 폼 계약 주석 정리
 */
import { element } from '../../common/dom.js'

/**
 * @name formField
 * @param {string} label - 표시할 필드 이름
 * @param {HTMLElement} control - ID가 있는 입력 요소
 * @param {Object} [options] - 추가 클래스
 * @returns {HTMLElement} 레이블과 입력 요소를 포함한 필드
 * @throws {TypeError} 입력 요소에 ID가 없는 경우
 */
export function formField(label, control, { className = '' } = {}) {
  if (!control?.id) throw new TypeError('레이블과 연결할 폼 컨트롤 ID가 필요합니다.')
  return element('div', { className: `form-field${control.required ? ' is-required' : ''} ${className}`.trim() }, [
    element('label', { text: label, attrs: { for: control.id } }),
    control,
  ])
}

/**
 * @name wrappedFormField
 * @param {string} label - 표시할 필드 이름
 * @param {HTMLElement} control - 레이블로 감쌀 입력 요소
 * @param {Object} [options] - 클래스와 도움말
 * @returns {HTMLLabelElement} 입력 요소를 포함한 레이블
 */
export function wrappedFormField(label, control, { className = 'form-field', hint } = {}) {
  const requiredClass = control?.required && !className.split(/\s+/).includes('is-required')
    ? ' is-required'
    : ''
  const field = element('label', { className: `${className}${requiredClass}`.trim() }, [
    element('span', { className: 'form-field-label', text: label }),
    control,
  ])
  if (hint) field.append(element('span', { className: 'form-field-hint', text: hint }))
  return field
}

/**
 * @name inputControl
 * @param {string} type - 입력 유형
 * @param {Object} [options] - ID, 접근성 이름, 초기값과 속성
 * @returns {HTMLInputElement} 입력 요소
 */
export function inputControl(type, { id, label, value = '', className = '', attrs = {} } = {}) {
  const control = element('input', {
    className,
    attrs: { id, type, value, ...attrs },
  })
  if (type !== 'checkbox' && type !== 'radio') control.value = value
  if (label) control.setAttribute('aria-label', label)
  return control
}

/**
 * @name formInput
 * @description 공통 입력창 스타일(form-control)을 적용한 입력 요소를 만든다. 화면별 `field = (id) => inputControl(..., className: 'form-control')` 반복을 대신한다.
 * @param {string} type - 입력 유형
 * @param {Object} [options] - inputControl 과 같은 옵션(className 은 기본 'form-control')
 * @returns {HTMLInputElement} 입력 요소
 */
export const formInput = (type, options = {}) => inputControl(type, { className: 'form-control', ...options })

/** 검색 조건 select 의 "전체" 선택지(값 빈 문자열). 공유 객체이므로 변경 불가로 고정한다. */
export const ALL_OPTION = Object.freeze({ value: '', label: '전체' })

/**
 * @name withAllOption
 * @description 선택지 맨 앞에 "전체"(값 '')를 붙인 새 배열을 만든다. 원본 배열은 바꾸지 않는다.
 * @param {Object[]} [options=[]] - { value, label } 선택지
 * @returns {Object[]} [ALL_OPTION, ...options]
 * @사용처 검색 조건 selectControl 을 만드는 화면(예: pages/amm/role-mgt-screen.js)
 */
export const withAllOption = (options = []) => [ALL_OPTION, ...options]

/**
 * @name selectControl
 * @param {string} id - 선택 필드 ID
 * @param {Object[]} options - 값과 표시 이름을 포함한 선택 항목
 * @param {Object} [settings] - 선택값과 추가 속성
 * @returns {HTMLSelectElement} 선택 요소
 * @throws {TypeError} ID 또는 선택 항목이 유효하지 않은 경우
 */
export function selectControl(id, options, { value, attrs = {} } = {}) {
  if (!id || !Array.isArray(options)) throw new TypeError('선택 필드 ID와 옵션이 필요합니다.')
  return element(
    'select',
    { className: 'form-control', attrs: { id, ...attrs } },
    options.map((item) =>
      element('option', {
        text: item.label,
        attrs: { value: item.value, ...(item.value === value ? { selected: '' } : {}) },
      }),
    ),
  )
}

/*
 * [코드 리뷰]
 * - 기능: label·input·select 를 만든다. formField 는 label for=id 로 연결하고, wrappedFormField 는 label 안에 control 을 넣는다.
 * - 데이터 흐름: 옵션(라벨·id·값·필수) → DOM 요소 생성 → 화면이 form 에 붙임.
 * - 개선점: 서버 검증과 같은 길이 상한을 maxlength 로 맞춘다. 검증 메시지는 화면이 표시한다.
 * [초보자 핵심 개념]
 * 1) label for / input id: 둘을 연결하면 라벨을 눌러도 입력창이 선택되고 화면낭독기가 의미를 읽는다.
 * 2) 요소 팩토리: 같은 모양의 입력을 함수 하나로 만들어 화면마다 중복 마크업을 없앤다.
 */

/**
 * @name radioGroupControl
 * @description 라디오 묶음(role=radiogroup)을 만든다. 일반 입력처럼 value·disabled 로 읽고 쓸 수 있다.
 * @param {string} name - 묶음 id 이자 라디오 name
 * @param {Array<[string, string]>} options - [값, 표시 문구] 목록
 * @returns {HTMLElement} div.form-radio-list (change 이벤트는 안쪽 input 에서 버블링된다)
 */
export function radioGroupControl(name, options) {
  const radios = options.map(([value, text]) => {
    const input = element('input', { attrs: { type: 'radio', name, value } })
    const node = element('label', { className: 'form-field-inline' }, [input, element('span', { text })])
    return { input, node }
  })
  const group = element('div', { className: 'form-radio-list', attrs: { id: name, role: 'radiogroup' } }, radios.map((item) => item.node))
  Object.defineProperty(group, 'value', {
    get: () => radios.find((item) => item.input.checked)?.input.value ?? '',
    set: (value) => radios.forEach((item) => { item.input.checked = item.input.value === String(value) }),
  })
  Object.defineProperty(group, 'disabled', {
    get: () => radios.every((item) => item.input.disabled),
    set: (value) => radios.forEach((item) => { item.input.disabled = Boolean(value) }),
  })
  return group
}
