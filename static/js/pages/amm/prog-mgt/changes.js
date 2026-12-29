/**
 * @fileName changes.js
 * @description 프로그램 관리 화면의 "무엇이 바뀌었나(변경 n건)"와 "입력이 맞나(입력 확인 n건)"를 계산한다. 화면 그리기는 하지 않는다.
 * @see 화면설계서 AMM_PROG_MGT ⑥ 저장 영역, 3.2 예외 처리
 * @dependencies prog-mgt/constants.js
 * @history 2026.12.25 신규 작성
 */
import { ACTIONS, CODE_PATTERN, DESC_MAX, TYPES, label } from './constants.js'

const sameList = (a = [], b = []) => [...a].sort().join() === [...b].sort().join()

/** 저장된 행을 편집용 초안으로 복사한다. 호출 API 행마다 원본(orig)을 붙여 두어야 "수정 예정"을 알 수 있다. */
export function makeDraft(row) {
  const copy = globalThis.structuredClone(row)
  copy.mappings = (copy.mappings || []).map((item) => ({ ...item, orig: { ...item } }))
  return copy
}

/** 신규 등록용 빈 초안 */
export function blankDraft(business = 'AMM') {
  return { code: '', name: '', type: 'SCR', business, path: '', useYn: 'Y', loginReqYn: 'Y', description: '', buttons: ['READ'], mappings: [], menuCode: '' }
}

/** [복사] 초안: 기본정보·지원 버튼·호출 API 는 가져오고 ID·연결 메뉴·사용 상태는 새로 정한다. */
export function copyDraft(row) {
  const copy = globalThis.structuredClone(row)
  delete copy.id
  copy.code = ''
  copy.name = `${copy.name} 사본`
  copy.menuCode = ''
  copy.useYn = 'Y'
  copy.mappings = (copy.mappings || []).map((item) => ({ ...item, orig: null }))
  return copy
}

/** 호출 API 한 행의 상태 글자: 추가 예정 / 수정 예정 / 삭제 예정 / 빈 문자열 */
export function apiRowState(item) {
  if (item.removed) return '삭제 예정'
  if (!item.orig) return '추가 예정'
  const keys = ['name', 'method', 'path', 'action', 'audit', 'useYn']
  return keys.some((key) => item[key] !== item.orig[key]) ? '수정 예정' : ''
}

/** 기본정보 쪽에서 바뀐 항목 이름 목록 (신규는 원본이 없으므로 빈 초안과 비교) */
export function basicChangedLabels(draft, original) {
  const base = original || blankDraft(draft.business)
  const found = []
  const same = (key) => (draft[key] ?? '') === (base[key] ?? '')
  if (!same('name')) found.push('프로그램명')
  if (!same('business')) found.push('업무구분')
  if (!same('type')) found.push('유형')
  if (!same('path')) found.push(draft.type === 'SCR' ? '화면URL' : '호출경로')
  if (!same('loginReqYn')) found.push('로그인')
  if (!same('description')) found.push('설명')
  if (!sameList(draft.buttons, base.buttons)) found.push('지원 버튼')
  return found
}

/** 호출 API 쪽에서 바뀐 행 수 */
export const apiChangedCount = (draft) => (draft.mappings || []).filter((item) => apiRowState(item)).length

/** 화면 아래 "변경 n건" 문구에 붙일 항목 이름들 */
export function changedLabels(draft, original) {
  const names = basicChangedLabels(draft, original)
  const apiCount = apiChangedCount(draft)
  return apiCount ? [...names, `호출 API ${apiCount}건`] : names
}

/**
 * 입력 검사. 반환 값의 tab 은 오류가 있는 탭, id 는 포커스를 줄 칸의 id 이다.
 * [주의] 서버도 같은 검사를 다시 한다. 이 검사는 사용자에게 빨리 알려 주기 위한 것이다.
 */
export function validate(draft, { isNew }) {
  const errors = []
  const add = (tab, id, message) => errors.push({ tab, id, message })
  if (isNew && !CODE_PATTERN.test(draft.code || '')) add('basic', 'prog-code', '프로그램ID는 대문자·숫자·밑줄로 2마디 이상 입력해 주세요. 예) AMM_ROLE_MGT')
  if (!(draft.name || '').trim()) add('basic', 'prog-name', '프로그램명을 입력해 주세요.')
  if (!draft.business) add('basic', 'prog-form-business', '업무구분을 선택해 주세요.')
  if (draft.type === 'SCR' && !/^\/pages\/.+\.html$/.test(draft.path || '')) add('basic', 'prog-screen-url', '화면URL은 /pages/ 로 시작해 .html 로 끝나야 합니다.')
  if ((draft.description || '').length > DESC_MAX) add('basic', 'prog-description', `설명은 ${DESC_MAX}자 이하로 입력해 주세요.`)
  const live = (draft.mappings || []).filter((item) => !item.removed)
  live.forEach((item, index) => {
    const id = `prog-api-path-${(draft.mappings || []).indexOf(item)}`
    if (!/^\/api\/\S+$/.test(item.path || '')) add('api', id, `${index + 1}번째 API 경로는 /api/ 로 시작해야 합니다.`)
    else if (live.some((other) => other !== item && other.method === item.method && other.path === item.path)) add('api', id, `${item.method} ${item.path} 가 중복되었습니다.`)
    if (draft.type === 'SCR' && !draft.buttons.includes(item.action)) add('api', id, `${item.path}: 필요 권한(${label(ACTIONS, item.action)})이 지원 버튼에 없습니다.`)
  })
  return errors
}

/** 서버·저장소로 보낼 행: 삭제 예정 행은 빼고, 화면 전용 값(orig/removed/selected)은 지운다. */
export function toSaveRow(draft) {
  const row = { ...draft, code: (draft.code || '').trim().toUpperCase(), name: draft.name.trim(), description: (draft.description || '').trim() }
  row.mappings = (draft.mappings || []).filter((item) => !item.removed).map((item) => ({ name: item.name, method: item.method, path: item.path, action: item.action, audit: item.audit, useYn: item.useYn }))
  if (!TYPES.some(([key]) => key === row.type)) row.type = 'SCR'
  return row
}

/** 저장하면 권한이 회수될 수 있는 변경: 꺼진 지원 버튼, 지워지는 호출 API */
export function revokeSummary(draft, original) {
  if (!original) return []
  const lines = []
  const turnedOff = (original.buttons || []).filter((key) => !draft.buttons.includes(key))
  if (turnedOff.length) lines.push(`꺼지는 지원 버튼: ${turnedOff.map((key) => label(ACTIONS, key)).join(', ')} (이미 이 권한을 받은 역할은 권한을 잃습니다)`)
  const removed = (draft.mappings || []).filter((item) => item.removed && item.orig)
  if (removed.length) lines.push(`지워지는 호출 API: ${removed.length}건 (API 권한 부여가 함께 회수됩니다)`)
  return lines
}
