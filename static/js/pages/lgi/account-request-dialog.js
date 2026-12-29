/**
 * @fileName account-request-dialog.js
 * @description 로그인 전 가입 신청과 계정 확인 요청을 접수하는 대화상자를 구성한다.
 * @중요기능 가입·아이디 찾기·비밀번호 재설정 요청 입력 및 공통 API 호출
 * @dependencies ../../common/dom.js, ../../components/form/form-field.js, ../../components/ui/modal.js
 * @연계API auth/account-requests (인증 서비스를 통해 호출)
 */
import { element } from '../../common/dom.js'
import { formField } from '../../components/form/form-field.js'
import { createModal } from '../../components/ui/modal.js'

const requestTypes = Object.freeze({
  SIGNUP: {
    title: '가입 신청',
    description: '가입 신청은 관리자 승인 절차가 필요합니다. 비밀번호는 입력하지 마세요.',
    fields: ['applicantName', 'loginId', 'departmentName', 'email', 'mobileNo', 'message'],
    success: '가입 신청이 접수되었습니다. 관리자 확인 후 별도로 안내드리겠습니다.',
  },
  ID_RECOVERY: {
    title: '아이디 찾기 요청',
    description: '관리자가 본인 확인 후 등록된 연락처로 안내합니다. 아이디를 화면에 직접 공개하지 않습니다.',
    fields: ['applicantName', 'email', 'mobileNo'],
    success: '요청이 접수되었습니다. 본인 확인 후 별도로 안내드리겠습니다.',
  },
  PASSWORD_RESET: {
    title: '비밀번호 재설정 요청',
    description: '관리자가 본인 확인 후 재설정 절차를 안내합니다. 현재 비밀번호는 입력하지 마세요.',
    fields: ['applicantName', 'loginId', 'email', 'mobileNo'],
    success: '요청이 접수되었습니다. 본인 확인 후 별도로 안내드리겠습니다.',
  },
})

const fieldDefinitions = Object.freeze({
  applicantName: { label: '성명', type: 'text', required: true, maxLength: 50, autocomplete: 'name' },
  loginId: { label: '희망/로그인 ID', type: 'text', required: true, maxLength: 50, autocomplete: 'username' },
  departmentName: { label: '소속 부서', type: 'text', required: false, maxLength: 100, autocomplete: 'organization' },
  email: { label: '회신용 이메일', type: 'email', required: true, maxLength: 100, autocomplete: 'email' },
  mobileNo: { label: '휴대전화번호 (선택)', type: 'tel', required: false, maxLength: 20, autocomplete: 'tel' },
})

function createField(name) {
  const definition = fieldDefinitions[name]
  if (name === 'message') {
    const textarea = element('textarea', {
      className: 'form-control',
      attrs: { id: 'account-request-message', name: 'message', maxlength: '500', rows: '3' },
    })
    return { control: textarea, wrapper: formField('신청 사유 (선택)', textarea) }
  }
  const control = element('input', {
    className: 'form-control',
    attrs: {
      id: `account-request-${name}`,
      name,
      type: definition.type,
      maxlength: String(definition.maxLength),
      autocomplete: definition.autocomplete,
      ...(definition.required ? { required: '' } : {}),
    },
  })
  return { control, wrapper: formField(definition.label, control) }
}

/**
 * @name createAccountRequestDialog
 * @param {Object} options - 인증 서비스와 화면 종료 신호
 * @returns {Object} 대화상자 요소와 요청 유형별 열기 함수
 */
export function createAccountRequestDialog({ auth, signal }) {
  const modal = createModal()
  const form = element('form', { className: 'login-account-request-form' })
  const description = element('p', { className: 'login-request-description' })
  const feedback = element('p', {
    className: 'login-help-message',
    attrs: { role: 'status', 'aria-live': 'polite' },
  })
  const submit = element('button', {
    className: 'button',
    text: '요청 접수',
    attrs: { type: 'submit' },
  })
  let activeType = null
  let activeFields = {}
  let requestPending = false
  let viewVersion = 0
  let returnFocus = null

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (!activeType || requestPending) return
    requestPending = true
    const requestType = activeType
    const version = viewVersion
    const payload = {
      request_type_code: requestType,
      applicant_name: activeFields.applicantName?.value.trim(),
      login_id: activeFields.loginId?.value.trim() || undefined,
      dept_nm: activeFields.departmentName?.value.trim() || undefined,
      email: activeFields.email?.value.trim(),
      mobile_no: activeFields.mobileNo?.value.trim() || undefined,
      message: activeFields.message?.value.trim() || undefined,
    }
    submit.disabled = true
    submit.textContent = '접수 중...'
    form.setAttribute('aria-busy', 'true')
    feedback.textContent = '요청을 접수하고 있습니다.'
    let resultMessage = ''
    try {
      const response = await auth.submitAccountRequest(payload)
      if (signal.aborted) return
      if (response?.success !== true) throw new Error('요청 접수 결과를 확인할 수 없습니다.')
      resultMessage = requestTypes[requestType].success
    } catch (error) {
      resultMessage = error.message || '요청을 접수하지 못했습니다.'
    } finally {
      requestPending = false
      if (signal.aborted) return
      if (version === viewVersion) {
        form.removeAttribute('aria-busy')
        feedback.textContent = resultMessage
        if (resultMessage === requestTypes[requestType].success) {
          form.reset()
          submit.disabled = true
          submit.textContent = '접수 완료'
        } else {
          submit.disabled = false
          submit.textContent = '요청 접수'
        }
      } else if (modal.element.open) {
        form.removeAttribute('aria-busy')
        feedback.textContent = `이전 요청 처리 결과: ${resultMessage}`
        submit.disabled = false
        submit.textContent = '요청 접수'
      }
    }
  }, { signal })

  modal.element.addEventListener('close', () => {
    viewVersion += 1
    form.reset()
    feedback.textContent = ''
    submit.disabled = requestPending
    submit.textContent = requestPending ? '접수 중...' : '요청 접수'
    if (!requestPending) form.removeAttribute('aria-busy')
    returnFocus?.focus()
  }, { signal })

  return {
    element: modal.element,
    open(type) {
      const definition = requestTypes[type]
      if (!definition) throw new TypeError('지원하지 않는 계정 요청 유형입니다.')
      returnFocus = document.activeElement instanceof globalThis.HTMLElement ? document.activeElement : null
      activeType = type
      viewVersion += 1
      activeFields = {}
      feedback.textContent = requestPending ? '이전 요청을 처리 중입니다. 잠시 기다려 주세요.' : ''
      const fields = definition.fields.map((name) => {
        const field = createField(name)
        activeFields[name] = field.control
        return field.wrapper
      })
      description.textContent = definition.description
      form.replaceChildren(description, ...fields, feedback, submit)
      submit.disabled = requestPending
      submit.textContent = requestPending ? '접수 중...' : '요청 접수'
      if (requestPending) form.setAttribute('aria-busy', 'true')
      else form.removeAttribute('aria-busy')
      modal.open(definition.title, form)
      form.querySelector('input')?.focus()
    },
  }
}
