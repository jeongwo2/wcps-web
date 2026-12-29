/**
 * @fileName basic-tab.js
 * @description [1 기본정보] 탭: 기본정보 입력 + ④ 지원 버튼(화면) / 공용 API 안내 / 배치 정보(조회 전용). 입력할 때마다 초안(draft)에 바로 반영한다.
 * @see 화면설계서 AMM_PROG_MGT ③-1, ④, ⑦-2
 * @dependencies prog-mgt/constants.js, common/dom.js, components/form/form-field.js
 * @history 2026.12.25 prog-mgt-screen.js 에서 탭별로 분리, label 왼쪽·입력 오른쪽 한 줄 배치
 */
import { element } from '../../../common/dom.js'
import { env } from '../../../config/env.js'
import { pagePaths } from '../../../config/page-paths.js'
import { formInput, inputControl, selectControl, wrappedFormField } from '../../../components/form/form-field.js'
import { ACTIONS, BUSINESSES, DESC_MAX, TYPES, options } from './constants.js'

const pageHref = (key) => `${env.basePath}${pagePaths[key].replace(/^\//, '')}`
const errorSpan = (id) => element('small', { className: 'field-error', attrs: { 'data-error-for': id, role: 'alert' } })

/** 라벨 + 입력 + 오류 문구를 한 줄에 묶는다. id 는 포커스 이동([위치 보기])에도 쓰인다. */
const row = (text, control, id) => {
  const field = wrappedFormField(text, control)
  field.append(errorSpan(id))
  return field
}

/** 라디오 묶음 하나를 만든다. items = [[값, 이름], ...] */
function radioRow(name, items, current, onPick, disabled = false) {
  const nodes = items.map(([value, text]) => {
    const radio = inputControl('radio', { attrs: { name, value, ...(disabled ? { disabled: '' } : {}) } })
    radio.checked = value === current
    radio.addEventListener('change', () => { if (radio.checked) onPick(value) })
    return element('label', { className: 'prog-radio-label' }, [radio, document.createTextNode(` ${text}`)])
  })
  return element('div', { className: 'role-mgt-radio-row', attrs: { role: 'radiogroup' } }, nodes)
}

/** ④ 지원 버튼: 일반 줄 + 고위험 줄. 체크하면 draft.buttons 를 바로 고친다. */
function supportButtons(draft, onChange) {
  const boxes = new Map()
  const makeBox = ([value, text, risky]) => {
    const check = inputControl('checkbox', { attrs: { 'data-action-value': value } })
    check.checked = draft.buttons.includes(value)
    check.addEventListener('change', () => {
      draft.buttons = ACTIONS.map(([key]) => key).filter((key) => boxes.get(key).checked)
      onChange()
    })
    boxes.set(value, check)
    return element('label', { className: 'role-mgt-template-cell' }, [check, document.createTextNode(` ${text}${risky ? ' !' : ''}`)])
  }
  const general = ACTIONS.filter(([, , risky]) => !risky).map(makeBox)
  const risky = ACTIONS.filter(([, , isRisky]) => isRisky).map(makeBox)
  const setAll = (keys) => { boxes.forEach((box, key) => { box.checked = keys.includes(key) }); draft.buttons = [...keys]; onChange() }
  const smallButton = (text, keys) => {
    const control = element('button', { className: 'button button-secondary', text, attrs: { type: 'button' } })
    control.addEventListener('click', () => setAll(keys))
    return control
  }
  return element('section', { className: 'role-mgt-section' }, [
    element('div', { className: 'role-mgt-section-head' }, [
      element('h3', { text: '지원 버튼 (화면에 실제로 있는 버튼만 선택)' }),
      element('div', { className: 'toolbar-group' }, [smallButton('전체선택', ACTIONS.map(([key]) => key)), smallButton('조회만', ['READ'])]),
    ]),
    element('div', { className: 'prog-button-line' }, [element('strong', { text: '일반' }), ...general]),
    element('div', { className: 'prog-button-line' }, [element('strong', { text: '고위험' }), ...risky]),
  ])
}

function batchInfo(draft) {
  const item = (name, value) => element('div', { className: 'prog-info-item' }, [element('span', { className: 'muted', text: name }), element('strong', { text: value || '-' })])
  return element('section', { className: 'role-mgt-section' }, [
    element('h3', { text: '배치 정보 (조회 전용)' }),
    element('div', { className: 'prog-info-grid' }, [item('작업코드', draft.code), item('실행 작업', draft.job), item('실행주기', draft.cron), item('상태', draft.useYn === 'Y' ? '사용' : '중지')]),
    element('p', { className: 'muted', text: '실행 시각 변경과 수동 실행은 배치 운영(OAM_BATCH_MGT)에서 합니다.' }),
    element('a', { className: 'button button-secondary', text: '배치 운영 이동', attrs: { href: pageHref('OAM_BATCH_MGT') } }),
  ])
}

/**
 * @name renderBasicTab
 * @param {Object} args - draft(편집 중 값), isNew, defaultBusiness, onChange(값이 바뀔 때), onTypeChange(유형 라디오 선택 시)
 * @returns {HTMLElement} 탭 내용
 */
export function renderBasicTab({ draft, isNew, onChange, onTypeChange, lockTypeToScreen }) {
  const bind = (control, key, transform = (value) => value) => {
    control.addEventListener('input', () => { draft[key] = transform(control.value); onChange() })
    return control
  }
  const system = selectControl('prog-form-system', [{ value: '10', label: 'WCPS 관리자 (ADM)' }, { value: '20', label: '업무 포털 (USR)' }], { value: '10' })
  system.disabled = !isNew
  const business = bind(selectControl('prog-form-business', options(BUSINESSES), { value: draft.business || 'AMM' }), 'business')
  business.addEventListener('change', () => { draft.business = business.value; onChange() })
  const code = bind(formInput('text', { id: 'prog-code', value: draft.code, attrs: { maxlength: '80', ...(isNew ? {} : { readonly: '' }) } }), 'code', (v) => v.toUpperCase())
  const name = bind(formInput('text', { id: 'prog-name', value: draft.name, attrs: { maxlength: '100' } }), 'name')
  const isScreen = draft.type === 'SCR'
  const path = bind(formInput('text', { id: 'prog-screen-url', value: draft.path, attrs: { maxlength: '300', placeholder: '/pages/amm/role-mgt.html' } }), 'path')
  const desc = bind(formInput('text', { id: 'prog-description', value: draft.description || '', attrs: { maxlength: String(DESC_MAX) } }), 'description')
  const counter = element('small', { className: 'muted prog-char-count', text: `(${desc.value.length}/${DESC_MAX})`, attrs: { 'aria-live': 'polite' } })
  desc.addEventListener('input', () => { counter.textContent = `(${desc.value.length}/${DESC_MAX})` })

  const typeRow = element('div', { className: 'form-field' }, [
    element('span', { className: 'form-field-label', text: '유형' }),
    radioRow('program-type', TYPES.map(([value, text]) => [value, text]), draft.type, onTypeChange, !isNew && lockTypeToScreen),
  ])
  const loginRow = element('div', { className: 'form-field' }, [
    element('span', { className: 'form-field-label', text: '로그인' }),
    radioRow('prog-login-req', [['Y', '필요'], ['N', '없이 사용']], draft.loginReqYn, (value) => { draft.loginReqYn = value; onChange() }),
  ])
  const descRow = wrappedFormField('설명', desc, { className: 'form-field role-mgt-desc-field' })
  descRow.append(counter, errorSpan('prog-description'))

  const children = [
    element('section', { className: 'role-mgt-section' }, [
      element('h3', { text: '기본정보 (* 필수입력)' }),
      element('div', { className: 'role-mgt-form-grid role-mgt-inline-form' }, [
        wrappedFormField('* 시스템', system),
        row('* 업무구분', business, 'prog-form-business'),
        typeRow,
        row('* 프로그램명', name, 'prog-name'),
        row(isNew ? '* 프로그램ID' : '* 프로그램ID (수정불가)', code, 'prog-code'),
        ...(isScreen ? [row('* 화면URL', path, 'prog-screen-url')] : []),
        loginRow,
        descRow,
      ]),
      ...(lockTypeToScreen && !isNew ? [element('p', { className: 'muted', text: '메뉴에 연결된 화면은 유형을 바꿀 수 없습니다.' })] : []),
    ]),
  ]
  if (isScreen) children.push(supportButtons(draft, onChange))
  else if (draft.type === 'API') {
    children.push(element('section', { className: 'role-mgt-section' }, [
      element('p', { className: 'notice', text: '! 화면URL과 지원 버튼은 쓰지 않습니다. [2 호출 API] 탭에서 이 API 경로를 등록하세요.' }),
      element('p', { className: 'muted', text: '어떤 역할이 부를 수 있는지는 권한별 API 호출 설정(AMM_PROG_AUTH)에서 정합니다.' }),
      element('a', { className: 'button button-secondary', text: 'API 권한 설정 이동', attrs: { href: pageHref('AMM_PROG_AUTH') } }),
    ]))
  } else children.push(batchInfo(draft))
  return element('div', { className: 'prog-tab-body' }, children)
}
