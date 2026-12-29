/**
 * @fileName prof-mgt-screen.js
 * @description 내 정보(USR_MYPAGE_MAIN)의 「기본 인사·겸직 정보」와 「비밀번호 변경」 탭. 인사원천은 읽기 전용(🔒), 휴대전화·담당업무·사진만 수정하고, SSO 계정은 안내 배너·자체 계정은 정책 실시간 검증 후 비밀번호를 변경한다.
 * @see 마이페이지 > 내 정보 (MYW_PROF_MGT), pages/admin/menu-integrations-screen.js(탭 연결)
 * @중요기능 인사원천/수정 항목 분리, 프로필 사진 검증, 비밀번호 정책 체크리스트·보안강도·일치 표시, SSO/LOCAL 분기
 * @dependencies ../../features/my-page/my-info-service.js, ../../common/dom.js, ../../components/{form-field,screen-kit}.js, ../../core/auth/session.js, ../../config/env.js
 * @연계API 없음; 미리보기 서비스(운영 API 미연결 시 로그인 정보만 표시하고 수정·변경을 차단)
 * @history 2026.11.14 화면 신규 구현, 2026.11.23 내 정보 화면정의서 반영(인사원천 구분·정책 실시간 검증·SSO 분기)
 */
import { element } from '../../common/dom.js'
import { env } from '../../config/env.js'
import { formInput, inputControl, wrappedFormField } from '../../components/form/form-field.js'
import { badge, createFeedback, pageHeader } from '../../components/kit/screen-kit.js'
import { getSession } from '../../core/auth/session.js'
import { AUTH_TYPE, evaluatePassword, sharedMyInfoPreview } from '../../features/my-page/my-info-service.js'

const PHOTO_EXTENSIONS = Object.freeze(['jpg', 'jpeg', 'png', 'gif'])
const MAX_PHOTO_BYTES = 2 * 1024 * 1024
const LOCK = '🔒'

/** https 주소만 링크로 허용한다(javascript: 등 차단). */
const safeSsoUrl = (value) => { try { return new URL(value).protocol === 'https:' ? value : '' } catch { return '' } }

/**
 * @param {Object} options - 컨테이너, 미리보기 여부, 취소 신호, 라우트, profileSection('basic'|'password'|'all')
 * @returns {Function} 화면 종료 시 사용하는 정리 함수
 */
export function mount({ container, preview, signal, route, profileSection = 'all' }) {
  const session = getSession()
  const service = preview ? sharedMyInfoPreview(session.user ?? {}, { canDelegate: session.permissions.includes('APR_BOX_WAIT') }) : null
  const profile = service?.getProfile()
  const profileFeedback = createFeedback(), passwordFeedback = createFeedback()
  const readonly = (id, label, value) => wrappedFormField(`${label} ${LOCK}`, formInput('text', { id, value: value ?? '', attrs: { readonly: '' } }))

  // ---------------- 기본 인사·겸직 정보 ----------------
  const mobile = formInput('tel', { id: 'prof-mobile', value: profile?.mobile ?? '', attrs: { maxlength: '13', placeholder: '010-1234-5678', required: '', autocomplete: 'tel' } })
  const intro = formInput('text', { id: 'prof-intro', value: profile?.intro ?? '', attrs: { maxlength: '200' } })
  const photoName = element('span', { className: 'muted', text: profile?.photo || '등록된 사진 없음' })
  const photoInput = inputControl('file', { id: 'prof-photo', attrs: { accept: PHOTO_EXTENSIONS.map((e) => `.${e}`).join(','), 'aria-label': '프로필 사진 변경' } })
  const saveButton = element('button', { className: 'button', text: '💾 저장', attrs: { type: 'submit' } })
  const cancelButton = element('button', { className: 'button button-secondary', text: '↺ 변경 취소', attrs: { type: 'button' } })
  const basicForm = element('form', { className: 'detail-form-grid', attrs: { 'aria-label': '내 정보 수정', novalidate: '' } }, [
    readonly('prof-emp', '사번', profile?.empNo ?? session.user?.loginId), readonly('prof-name', '성명', profile?.name ?? session.user?.name),
    readonly('prof-position', '직급 / 직책', profile ? `${profile.position} / ${profile.duty}` : '조회할 수 없음'),
    readonly('prof-auth', '인증 구분', profile ? (profile.authType === AUTH_TYPE.SSO ? '통합로그인 (SSO)' : '자체 계정 (LOCAL)') : '조회할 수 없음'),
    readonly('prof-dept', '원소속 부서', profile?.dept ?? '조회할 수 없음'), readonly('prof-email', '업무 이메일', profile?.workEmail ?? ''),
    element('div', { className: 'form-field grid-full' }, [element('span', { className: 'form-field-label', text: `겸직 발령 ${LOCK}` }),
      element('ul', { className: 'simple-list' }, (profile?.concurrent?.length ? profile.concurrent : [{ label: '-', text: '겸직 발령 내역이 없습니다.' }]).map((item) => element('li', { text: `[${item.label}] ${item.text}` })))]),
    element('div', { className: 'form-field grid-full' }, [element('span', { className: 'form-field-label', text: '프로필 사진' }), photoName, photoInput]),
    wrappedFormField('휴대전화 *', mobile), wrappedFormField('담당업무 소개', intro, { className: 'form-field grid-full' }),
    element('div', { className: 'search-actions grid-full' }, [cancelButton, saveButton]),
  ])
  const clearPhoto = element('button', { className: 'button button-secondary', text: '✕ 사진 삭제', attrs: { type: 'button' } })
  basicForm.querySelector('.search-actions').prepend(clearPhoto)

  const reload = () => { const p = service.getProfile(); mobile.value = p.mobile; intro.value = p.intro; photoName.textContent = p.photo || '등록된 사진 없음' }
  const attempt = (task, feedback, message) => { try { task(); feedback.show(message) } catch (error) { feedback.show(error.message, true) } }
  cancelButton.addEventListener('click', () => { if (service) { reload(); profileFeedback.show('변경을 취소했습니다.') } }, { signal })
  clearPhoto.addEventListener('click', () => { if (service) { service.setPhoto(''); reload(); profileFeedback.show('프로필 사진을 삭제했습니다.') } }, { signal })
  photoInput.addEventListener('change', () => {
    const file = photoInput.files?.[0]
    photoInput.value = ''
    if (!file || !service) return
    const extension = file.name.includes('.') ? file.name.split('.').pop().toLowerCase() : ''
    attempt(() => {
      if (/[\\/\r\n]/.test(file.name) || file.name.length > 100) throw new Error('파일명이 올바르지 않습니다.')
      if (!PHOTO_EXTENSIONS.includes(extension)) throw new Error(`사진은 ${PHOTO_EXTENSIONS.join(', ')} 파일만 등록할 수 있습니다.`)
      if (!(file.size > 0) || file.size > MAX_PHOTO_BYTES) throw new Error('사진 크기는 2MB 이하여야 합니다.')
      service.setPhoto(file.name); reload()
    }, profileFeedback, '프로필 사진을 변경했습니다. (미리보기: 파일은 업로드되지 않습니다)')
  }, { signal })
  basicForm.addEventListener('submit', (event) => {
    event.preventDefault()
    if (!service) return
    attempt(() => service.saveContact({ mobile: mobile.value, intro: intro.value }), profileFeedback, '내 정보를 저장했습니다.')
  }, { signal })
  if (!service) {
    basicForm.querySelectorAll('input:not([readonly]), button').forEach((control) => { control.disabled = true })
    profileFeedback.show('성명·로그인 ID만 현재 로그인 정보로 표시합니다. 인사 정보 조회와 연락처 수정은 API 연결 후 제공됩니다.')
  }

  // ---------------- 비밀번호 변경 ----------------
  const local = profile?.authType === AUTH_TYPE.LOCAL
  const passwordPanel = element('section', { className: 'panel' }, [element('div', { className: 'panel-heading' }, [element('h2', { text: '계정 보안 및 비밀번호 변경' })]), passwordFeedback.node])
  if (!service) {
    passwordFeedback.show('비밀번호 변경은 현재 사용할 수 없습니다. 계정 관리자에게 문의해 주세요.')
  } else if (!local) {
    const link = safeSsoUrl(env.ssoPortalUrl)
    passwordPanel.append(element('p', { className: 'notice', text: `ℹ️ ${profile.name} 님은 [사내 통합 로그인(SSO)] 계정을 사용 중입니다. 비밀번호 변경은 사내 통합인증포털(SSO)에서 진행해 주세요.` }),
      link ? element('a', { className: 'button button-secondary', text: '🔗 사내 통합인증포털 바로가기', attrs: { href: link, rel: 'noopener noreferrer', target: '_blank' } }) : element('p', { className: 'muted', text: '통합인증포털 주소가 설정되지 않았습니다. 관리자에게 문의해 주세요.' }))
  } else {
    const field = (id, autocomplete) => formInput('password', { id, attrs: { maxlength: '20', autocomplete, required: '' } })
    const current = field('pw-current', 'current-password'), next = field('pw-next', 'new-password'), confirm = field('pw-confirm', 'new-password')
    const rules = element('ul', { className: 'simple-list', attrs: { 'aria-label': '비밀번호 정책 충족 여부' } })
    const strength = element('span', { attrs: { role: 'status' } }), match = element('span', { attrs: { role: 'status' } })
    const update = () => {
      const result = evaluatePassword(next.value, { loginId: profile.loginId, empNo: profile.empNo })
      rules.replaceChildren(...result.rules.map((rule) => element('li', { text: `${rule.ok ? '✅' : '⬜'} ${rule.label}` })),
        element('li', { text: '⬜ 최근 사용한 3개 비밀번호 재사용 불가 (변경 시 확인)' }))
      strength.replaceChildren(...(result.strength ? [badge(`보안강도: ${result.strength}`, result.ok ? '' : 'is-important')] : []))
      match.textContent = !confirm.value ? '' : confirm.value === next.value ? '✅ 새 비밀번호와 일치합니다' : '❌ 새 비밀번호와 일치하지 않습니다'
    }
    ;[next, confirm].forEach((control) => control.addEventListener('input', update, { signal }))
    update()
    const form = element('form', { className: 'detail-form-grid', attrs: { 'aria-label': '비밀번호 변경', novalidate: '' } }, [
      element('p', { className: 'notice grid-full', text: `※ 보안 정책: 영문 대/소문자·숫자·특수문자 중 3종 이상 조합, 9~20자. 사번·아이디·연속 3자리 숫자 포함 불가, 최근 3개 비밀번호 재사용 불가. (마지막 변경일: ${service.passwordLastChanged()})` }),
      wrappedFormField('현재 비밀번호 *', current), wrappedFormField('새 비밀번호 *', next), element('div', { className: 'grid-full' }, [rules, strength]),
      wrappedFormField('새 비밀번호 확인 *', confirm), element('div', { className: 'grid-full' }, [match]),
      element('div', { className: 'search-actions grid-full' }, [element('button', { className: 'button', text: '🔐 비밀번호 변경', attrs: { type: 'submit' } })]),
    ])
    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      try {
        await service.changePassword({ current: current.value, next: next.value, confirm: confirm.value })
        form.reset(); update()
        passwordFeedback.show('비밀번호를 변경했습니다. 다음 로그인부터 새 비밀번호를 사용해 주세요.')
      } catch (error) { passwordFeedback.show(error.message, true) }
    }, { signal })
    passwordPanel.append(form)
  }

  container.append(element('div', { className: 'portal-page' }, [
    ...pageHeader(route, '내 인사 정보를 확인하고 연락처를 수정하며, 계정 비밀번호를 관리합니다.', preview),
    ...(profileSection !== 'password' ? [element('section', { className: 'panel' }, [element('div', { className: 'panel-heading' }, [element('h2', { text: '기본 인사 · 겸직 정보 및 연락처 수정' }), badge(`${LOCK} 인사원천 항목은 수정불가`)]), profileFeedback.node, basicForm])] : []),
    ...(profileSection !== 'basic' ? [passwordPanel] : []),
  ]))
  return undefined
}

/*
 * [코드 리뷰]
 * - 기능: 인사원천은 readonly 입력으로만 표시하고 저장 시 service.saveContact 에는 휴대전화·담당업무만 전달한다. 비밀번호 정책은 evaluatePassword 로 입력 때마다 표시한다.
 * - 데이터 흐름: 입력 → service 검증·저장 → feedback 표시. 비밀번호 원문은 화면 변수에만 두고 성공 시 form.reset() 으로 지운다.
 * - 개선점: [주의] readonly 는 화면 표시일 뿐이므로 운영 API 는 인사원천 필드를 요청 본문으로 받지 않고 서버가 정책·현재 비밀번호를 검증해야 한다.
 *   SSO 포털 링크는 env.ssoPortalUrl(https 한정)로만 연결한다.
 * [초보자 핵심 개념]
 * 1) readonly vs disabled: readonly 는 값을 보여 주되 수정만 막고, disabled 는 포커스·전송까지 막는다.
 * 2) rel="noopener noreferrer": 새 탭으로 연 외부 페이지가 원래 창을 조작하지 못하게 한다.
 */
