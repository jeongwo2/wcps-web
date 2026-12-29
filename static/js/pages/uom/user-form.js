/**
 * @fileName user-form.js
 * @description 사용자 등록·수정에 공통으로 쓰는 입력 폼과 검증을 구성한다.
 * @see user-mgt-detail-screen.js
 * @중요기능 필드 생성, 아이디 중복 확인, 필드별 오류 안내
 * @dependencies ../../components/form/button.js, ../../common/dom.js, ../../components/form/form-field.js
 *               ../../features/users/user-codes.js, ../../features/users/user-fields.js
 * @연계API 아이디 중복 확인은 호출자가 전달한 함수로 수행한다.
 * @history 2026.11.14 폼과 확인 상태 주석 정리
 */
import { actionButton } from '../../components/form/button.js'
import { element } from '../../common/dom.js'
import { selectControl } from '../../components/form/form-field.js'
import { USER_CODEBOOKS } from '../../features/users/user-codes.js'
import { USER_EDIT_FIELDS, validateUser } from '../../features/users/user-fields.js'

const selectBooks = Object.freeze({
  departmentCode: USER_CODEBOOKS.departments,
  positionCode: USER_CODEBOOKS.positions,
  jobTitleCode: USER_CODEBOOKS.jobTitles,
  accountStatusCode: USER_CODEBOOKS.accountStatuses,
  useYn: USER_CODEBOOKS.useStatuses,
  roleGroupCode: USER_CODEBOOKS.roleGroups,
})

const selectPlaceholders = Object.freeze({
  departmentCode: '부서 선택',
  positionCode: '선택',
  jobTitleCode: '선택',
  accountStatusCode: '선택',
  useYn: '선택',
  roleGroupCode: '권한그룹 선택',
})

/**
 * @description 사용자 필드 정의의 입력 유형에 맞는 컨트롤을 만든다.
 * @사용처 같은 파일의 이벤트·목록 콜백.
 */
function controlFor(field, initialValues) {
  const id = `user-editor-${field.key}`
  if (selectBooks[field.key]) {
    return selectControl(
      id,
      [{ value: '', label: selectPlaceholders[field.key] }, ...selectBooks[field.key]],
      {
        value: initialValues[field.key] ?? '',
        attrs: { name: field.key, ...(field.required ? { required: '' } : {}) },
      },
    )
  }
  if (field.key === 'note') {
    const textarea = element('textarea', {
      className: 'form-control',
      attrs: { id, name: field.key, rows: '4', maxlength: field.maxLength },
    })
    textarea.value = initialValues[field.key] ?? ''
    return textarea
  }
  const control = element('input', {
    className: 'form-control',
    attrs: {
      id,
      name: field.key,
      type: field.key === 'email' ? 'email' : field.key === 'mobile' ? 'tel' : 'text',
      value: initialValues[field.key] ?? '',
      ...(field.required ? { required: '' } : {}),
      ...(field.maxLength ? { maxlength: field.maxLength } : {}),
      ...(field.key === 'loginId' ? { autocomplete: 'off' } : {}),
    },
  })
  control.value = initialValues[field.key] ?? ''
  return control
}

/**
 * @name createUserForm
 * @param {Object} [initialValues] - 초기 사용자 입력값
 * @param {Object} [options] - 취소 신호, 중복 확인 함수와 초기 확인 여부
 * @returns {Object} 폼 노드, 컨트롤 및 검증 함수
 */
export function createUserForm(
  initialValues = {},
  { signal, onCheckLoginId, loginIdVerified = false } = {},
) {
  const controls = Object.fromEntries(
    USER_EDIT_FIELDS.map((field) => [field.key, controlFor(field, initialValues)]),
  )
  const errors = {}
  let verifiedLoginId = loginIdVerified ? String(initialValues.loginId || '').trim() : null
  const formMessage = element('p', {
    className: 'form-message user-form-message',
    attrs: { role: 'alert', 'aria-live': 'polite' },
  })
  const duplicateMessage = element('span', {
    className: 'user-id-check-message',
    attrs: { id: 'user-login-id-check', role: 'status', 'aria-live': 'polite' },
  })

  const fields = USER_EDIT_FIELDS.map((field) => {
    const control = controls[field.key]
    const error = element('span', {
      className: 'field-error',
      attrs: { id: `${control.id}-error` },
    })
    errors[field.key] = error
    const controlArea =
      field.key === 'loginId'
        ? element('div', { className: 'user-login-id-control' }, [
            control,
            actionButton(
              '중복 확인',
              async () => {
                const loginId = control.value.trim()
                duplicateMessage.classList.remove('is-error', 'is-success')
                if (!loginId) {
                  duplicateMessage.textContent = '로그인 ID를 입력해 주세요.'
                  duplicateMessage.classList.add('is-error')
                  control.focus()
                  return
                }
                try {
                  const available = await onCheckLoginId?.(loginId)
                  if (available) {
                    verifiedLoginId = loginId
                    duplicateMessage.textContent = '사용할 수 있는 로그인 ID입니다.'
                    duplicateMessage.classList.add('is-success')
                  } else {
                    verifiedLoginId = null
                    duplicateMessage.textContent = '이미 사용 중인 로그인 ID입니다.'
                    duplicateMessage.classList.add('is-error')
                  }
                } catch (error) {
                  verifiedLoginId = null
                  duplicateMessage.textContent =
                    error.message || '로그인 ID 중복 확인에 실패했습니다.'
                  duplicateMessage.classList.add('is-error')
                }
              },
              { className: 'button button-secondary', signal },
            ),
          ])
        : control
    const fieldNode = element(
      'div',
      {
        className: `form-field user-form-field${field.required ? ' is-required' : ''}${field.key === 'note' ? ' user-form-field-wide' : ''}`,
      },
      [
        element('label', {
          text: field.label,
          attrs: { for: control.id },
        }),
        controlArea,
        ...(field.key === 'loginId' ? [duplicateMessage] : []),
        error,
      ],
    )
    return fieldNode
  })

  controls.loginId.addEventListener(
    'input',
    () => {
      if (controls.loginId.value.trim() !== verifiedLoginId) {
        verifiedLoginId = null
        duplicateMessage.textContent = ''
        duplicateMessage.classList.remove('is-error', 'is-success')
      }
    },
    signal ? { signal } : undefined,
  )

  /**
   * @description 사용자 폼 컨트롤의 현재 입력값을 저장용 객체로 모은다.
   * @사용처 같은 파일의 validate().
   */
  function read() {
    return Object.fromEntries(
      USER_EDIT_FIELDS.map((field) => [field.key, controls[field.key].value.trim()]),
    )
  }

  /**
   * @description 현재 폼의 필수값·형식·업무 조건을 검사해 저장 오류를 모은다.
   * @사용처 같은 파일의 createUserForm()에서 참조.
   */
  function validate() {
    const values = read()
    const result = validateUser(values, {
      requireLoginIdCheck: verifiedLoginId !== values.loginId,
    })
    Object.entries(controls).forEach(([key, control]) => {
      const message = result[key] || ''
      errors[key].textContent = message
      control.setAttribute('aria-invalid', String(Boolean(message)))
      if (message) control.setAttribute('aria-describedby', errors[key].id)
      else control.removeAttribute('aria-describedby')
    })
    formMessage.textContent = Object.keys(result).length
      ? '필수 입력값과 입력 형식을 확인해 주세요.'
      : ''
    if (Object.keys(result).length) controls[Object.keys(result)[0]].focus()
    return result
  }

  return {
    node: element('div', { className: 'user-editor-fields' }, [...fields, formMessage]),
    controls,
    read,
    validate,
  }
}
