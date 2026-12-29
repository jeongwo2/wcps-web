/**
 * @fileName basic-tab.js
 * @description [1 기본정보] 탭: ⑤ 기본정보 입력 폼과 ⑤-2 연결 현황(이동 링크 버튼).
 * @see 화면설계서 CIM_SYS_MGT ⑤ ⑤-2
 * @dependencies common/dom.js, components/form/form-field.js, components/form/button.js
 * @history 2026.12.26 설계서 반영으로 sys-application-screen.js 에서 분리
 */
import { element } from '../../../common/dom.js'
import { actionButton } from '../../../components/form/button.js'
import { formInput, selectControl, wrappedFormField } from '../../../components/form/form-field.js'
import { PORTAL_TYPES, portalTypeOf } from './constants.js'

const MAX_DESC = 500
const formatStamp = (at, by) => (at ? `${String(at).slice(0, 16).replace('T', ' ')} ${by || ''}`.trim() : '-')

/**
 * @name createBasicTab
 * @param {{system: Object, isNew: boolean, signal: AbortSignal, summary: Object|null, onChange: Function, onOpenDomain: Function, onCheckCode: Function, links: Object}} options
 * @returns {{node: HTMLElement, read: Function, focusFirstError: Function}} 폼 노드와 현재 입력값 읽기 함수
 */
export function createBasicTab({ system, isNew, signal, summary, onChange, onOpenDomain, onCheckCode, links }) {
  const name = formInput('text', { id: 'sys-name', value: system.sysNm ?? '', attrs: { maxlength: '100', required: '' } })
  const code = formInput('text', { id: 'sys-code', value: system.sysCode ?? '', attrs: { maxlength: '20', required: '', pattern: '[A-Z0-9_]+', autocomplete: 'off' } })
  code.readOnly = !isNew // 설계서: 코드는 저장한 뒤 바꿀 수 없다 → 수정불가 문구 대신 Read Only
  const portal = selectControl('sys-portal', PORTAL_TYPES, { value: system.portalType ?? portalTypeOf(system) })
  const order = formInput('number', { id: 'sys-order', value: String(system.sortOrder ?? 1), attrs: { min: '1', max: '9999' } })
  const domain = formInput('url', { id: 'sys-domain', value: system.domainUrl ?? '', attrs: { maxlength: '255', placeholder: 'https://example.com' } })
  const desc = element('textarea', { className: 'form-control', attrs: { id: 'sys-desc', maxlength: String(MAX_DESC), rows: '2' } })
  desc.value = system.sysDesc ?? ''
  const descCount = element('small', { className: 'muted', text: `(${desc.value.length}/${MAX_DESC})` })
  const codeMessage = element('small', { className: 'form-hint', attrs: { role: 'status' } })

  desc.addEventListener('input', () => { descCount.textContent = `(${desc.value.length}/${MAX_DESC})` }, { signal })
  ;[name, code, portal, order, domain, desc].forEach((control) => control.addEventListener('input', onChange, { signal }))
  portal.addEventListener('change', onChange, { signal })
  // 코드는 입력 칸을 벗어나면 중복을 자동으로 확인한다(설계서 상태 화면).
  if (isNew) code.addEventListener('blur', async () => { codeMessage.textContent = await onCheckCode(code.value.trim()) }, { signal })

  const open = actionButton('열기', onOpenDomain, { signal, className: 'button button-secondary' })
  const domainRow = element('div', { className: 'sys-mgt-inline' }, [domain, open])
  const codeRow = element('div', { className: 'sys-mgt-inline' }, [code, codeMessage])

  const form = element('div', { className: 'role-mgt-form-grid sys-mgt-form' }, [
    wrappedFormField('시스템명', name), wrappedFormField('시스템 코드', codeRow),
    wrappedFormField('포털 유형', portal), wrappedFormField('정렬순서', order),
    wrappedFormField('대표 도메인', domainRow), wrappedFormField('설명', element('div', { className: 'form-inline-fill' }, [desc, descCount])),
  ])
  const stamps = isNew ? [] : [element('p', { className: 'muted', text: `최종수정 ${formatStamp(system.updatedAt, system.updatedBy)}    최초등록 ${formatStamp(system.createdAt, system.createdBy)}` })]

  const linkButton = (label, count, key) => actionButton(`${label} ${count ?? '-'}${key === 'security' ? '' : '건'} >`, () => links[key](), { signal, className: 'button button-secondary' })
  const connections = isNew ? [] : [
    element('section', { className: 'role-mgt-section' }, [
      element('h3', { text: '연결 현황 (누르면 해당 화면으로 이동합니다)' }),
      element('div', { className: 'toolbar-group' }, [
        linkButton('권한그룹', summary?.roleGroupCount, 'roleGroup'),
        linkButton('보안 정책', summary?.securityPolicyCount, 'security'),
        linkButton('시스템 설정', summary?.systemConfigCount, 'config'),
      ]),
    ]),
  ]
  const node = element('div', { className: 'sys-mgt-tab-body' }, [
    element('section', { className: 'role-mgt-section' }, [element('h3', { text: '기본정보 (* 필수입력)' }), form, ...stamps]),
    ...connections,
  ])
  return {
    node,
    focusCode: () => code.focus(),
    read: () => ({ sysNm: name.value.trim(), sysCode: code.value.trim(), portalType: portal.value, sortOrder: Number(order.value) || 1, domainUrl: domain.value.trim(), sysDesc: desc.value.trim() }),
    controls: { name, code, domain },
  }
}
