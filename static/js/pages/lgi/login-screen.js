/**
 * @fileName login-screen.js
 * @description 로그인 입력 검증과 인증 서비스 호출을 처리한다.
 * @see 로그인 (LOGIN)
 * @중요기능 아이디 저장 선택, 비밀번호·SSO 표시 전환, 로그인 요청 및 결과 안내
 * @dependencies ../../common/dom.js, ../../components/form/button.js, ../../core/auth/auth-service.js
 *               ./login-validation.js
 * @연계API auth/csrf, auth/login, auth/me (인증 서비스를 통해 호출)
 * @history 2026.11.21 로그인 화면 구성과 세션 만료 안내 개선
 * @history 2026.11.14 로그인 흐름과 저장 정책 주석 정리
 */
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { createAuthService, safeRedirectPath } from '../../core/auth/auth-service.js'
import { createAccountRequestDialog } from './account-request-dialog.js'
import { validateLogin } from './login-validation.js'

// [경고] 현재 선택한 아이디는 localStorage에 보관한다. 비밀번호는 저장하지 않는다.
// [확인 필요: 아이디의 브라우저 저장 허용 정책]
const SAVED_USERNAME_KEY = 'wcps.login.username'
const LANGUAGE_KEY = 'wcps.lang'

const LOGIN_COPY = Object.freeze({
  ko: {
    'header.help': '도움말',
    'header.helpAria': '도움말 열기',
    'header.languageAria': '언어 선택',
    'banner.expired': '인증이 만료되었습니다. 보안을 위해 다시 로그인해 주세요.',
    'banner.close': '안내 닫기',
    'brand.title': 'WCPS 업무 포털',
    'brand.subtitle': '하나의 계정으로 모든 업무 시스템을 안전하게 이용하세요.',
    'notice.title': '시스템 공지',
    'notice.item1': '[점검] 12/14(일) 02:00~06:00 전체 서비스 점검',
    'notice.item2': '[안내] 비밀번호 정책 변경 (9자 이상)',
    'helpdesk.title': 'IT 헬프데스크',
    'helpdesk.description': '계정 및 접속 장애는 시스템 관리자에게 문의해 주세요.',
    'login.title': '로그인',
    'login.subtitle': '발급받은 계정으로 로그인해 주세요.',
    'login.username': '아이디(사번)',
    'login.usernamePlaceholder': '아이디(사번)를 입력해 주세요',
    'login.usernameClear': '아이디 지우기',
    'login.password': '비밀번호',
    'login.passwordPlaceholder': '비밀번호를 입력해 주세요',
    'login.show': '보기',
    'login.hide': '숨기기',
    'login.showAria': '비밀번호 보기',
    'login.hideAria': '비밀번호 숨기기',
    'login.caps': 'Caps Lock이 켜져 있습니다.',
    'login.remember': '아이디 저장',
    'login.submit': '로그인',
    'login.submitting': '로그인 중...',
    'login.findId': '아이디 찾기',
    'login.resetPassword': '비밀번호 재설정',
    'login.or': '또는',
    'login.sso': '사내 통합인증(SSO) 로그인',
    'login.ssoHint': '사내 SSO 연동 전입니다. 아래 자체 계정으로 로그인해 주세요.',
    'login.security': '공용 PC 이용 시 사용 후 반드시 로그아웃해 주세요.',
    'footer.privacy': '개인정보처리방침',
    'footer.copyright': '© 2026 WCPS. All rights reserved.',
    'help.title': '로그인 도움말',
    'help.description': '업무 포털에 들어가는 첫 화면입니다.',
    'help.usage': '사용 방법',
    'help.step1': '아이디(사번)를 입력합니다.',
    'help.step2': '비밀번호를 입력하고 로그인 또는 Enter를 누릅니다.',
    'help.step3': '아이디를 잊으면 아이디 찾기를, 비밀번호를 잊으면 재설정 요청을 이용하세요.',
    'help.step4': '사내 계정은 SSO 로그인으로 연결할 수 있습니다.',
    'help.close': '닫기',
  },
  en: {
    'header.help': 'Help',
    'header.helpAria': 'Open help',
    'header.languageAria': 'Language',
    'banner.expired': 'Your session has expired. Please sign in again for security.',
    'banner.close': 'Close notice',
    'brand.title': 'WCPS Business Portal',
    'brand.subtitle': 'Use all business systems safely with one account.',
    'notice.title': 'System notices',
    'notice.item1': '[Maintenance] Full-service check on 12/14 (Sun), 02:00–06:00',
    'notice.item2': '[Notice] Password policy change (at least 9 characters)',
    'helpdesk.title': 'IT Help Desk',
    'helpdesk.description': 'For account or access issues, contact your system administrator.',
    'login.title': 'Sign in',
    'login.subtitle': 'Sign in with your issued account.',
    'login.username': 'ID (employee number)',
    'login.usernamePlaceholder': 'Enter your ID or employee number',
    'login.usernameClear': 'Clear ID',
    'login.password': 'Password',
    'login.passwordPlaceholder': 'Enter your password',
    'login.show': 'Show',
    'login.hide': 'Hide',
    'login.showAria': 'Show password',
    'login.hideAria': 'Hide password',
    'login.caps': 'Caps Lock is on.',
    'login.remember': 'Remember ID',
    'login.submit': 'Sign in',
    'login.submitting': 'Signing in...',
    'login.findId': 'Find ID',
    'login.resetPassword': 'Reset password',
    'login.or': 'OR',
    'login.sso': 'Company SSO sign-in',
    'login.ssoHint': 'Company SSO is not connected yet. Use your account below.',
    'login.security': 'Always sign out after using a shared PC.',
    'footer.privacy': 'Privacy policy',
    'footer.copyright': '© 2026 WCPS. All rights reserved.',
    'help.title': 'Sign-in help',
    'help.description': 'This is the entry screen for the business portal.',
    'help.usage': 'How to use',
    'help.step1': 'Enter your ID or employee number.',
    'help.step2': 'Enter your password and select Sign in or press Enter.',
    'help.step3': 'Use Find ID or Reset password when you need account help.',
    'help.step4': 'Company accounts can sign in through SSO.',
    'help.close': 'Close',
  },
})

function applyLoginLanguage(container, lang, { button, password, togglePassword }) {
  const copy = LOGIN_COPY[lang] || LOGIN_COPY.ko
  document.documentElement.lang = lang
  container.querySelectorAll('[data-i18n]').forEach((node) => {
    if (node === button && button.disabled) {
      node.textContent = copy['login.submitting']
    } else if (node === togglePassword) {
      node.textContent = password.type === 'password' ? copy['login.show'] : copy['login.hide']
    } else {
      node.textContent = copy[node.dataset.i18n] || node.textContent
    }
  })
  container.querySelectorAll('[data-i18n-placeholder]').forEach((node) => {
    node.setAttribute('placeholder', copy[node.dataset.i18nPlaceholder] || node.placeholder)
  })
  container.querySelectorAll('[data-i18n-aria-label]').forEach((node) => {
    node.setAttribute('aria-label', copy[node.dataset.i18nAriaLabel] || node.getAttribute('aria-label'))
  })
  togglePassword.setAttribute(
    'aria-label',
    password.type === 'password' ? copy['login.showAria'] : copy['login.hideAria'],
  )
}

/**
 * @name mount
 * @description 로그인 폼을 구성하고 검증·인증 결과를 사용자에게 알린다.
 * @사용처 로그인 라우트의 화면 초기화
 * @param {Object} options - 컨테이너, 화면 취소 신호, 요청 및 이동 함수
 * @returns {Function} 화면 종료 시 비밀번호 입력을 비우는 함수
 */
export function mount({ container, signal, request, navigate }) {
  const auth = createAuthService({ request, signal })
  // [단계 1] 입력 준비 ➡️ [단계 2] 검증 ➡️ [단계 3] 인증과 이동
  const message = element('p', {
    className: 'login-message',
    attrs: { role: 'alert', id: 'login-message' },
  })
  const form = element('form', { className: 'panel login-card', attrs: { novalidate: '' } })
  const username = element('input', {
    className: 'form-control login-input',
    attrs: {
      id: 'login-username',
      name: 'username',
      type: 'text',
      autocomplete: 'username',
      maxlength: '100',
      placeholder: '아이디(사번)를 입력해 주세요',
      'data-i18n-placeholder': 'login.usernamePlaceholder',
      autocapitalize: 'off',
      autocorrect: 'off',
      required: '',
    },
  })
  const password = element('input', {
    className: 'form-control login-input',
    attrs: {
      id: 'login-password',
      name: 'password',
      type: 'password',
      autocomplete: 'current-password',
      maxlength: '64',
      placeholder: '비밀번호를 입력해 주세요',
      'data-i18n-placeholder': 'login.passwordPlaceholder',
      required: '',
    },
  })
  const togglePassword = element('button', {
    className: 'text-button login-password-toggle',
    text: '보기',
    attrs: {
      type: 'button',
      'aria-controls': 'login-password',
      'aria-label': '비밀번호 보기',
      'aria-pressed': 'false',
      'data-i18n': 'login.show',
    },
  })
  const clearUsername = element('button', {
    className: 'text-button login-password-toggle', text: '지우기',
    attrs: {
      type: 'button',
      'aria-label': '아이디 지우기',
      'data-i18n': 'login.usernameClear',
      'data-i18n-aria-label': 'login.usernameClear',
      hidden: '',
    },
  })
  const capsWarning = element('p', {
    text: 'Caps Lock이 켜져 있습니다.',
    attrs: { role: 'status', hidden: '', 'data-i18n': 'login.caps' },
  })
  const remember = element('input', {
    attrs: { id: 'login-remember', type: 'checkbox' },
  })
  const button = element('button', {
    className: 'button login-submit',
    text: '로그인',
    attrs: { type: 'submit', 'data-i18n': 'login.submit' },
  })
  const accountRequestDialog = createAccountRequestDialog({ auth, signal })
  const findId = actionButton('아이디 찾기', () => accountRequestDialog.open('ID_RECOVERY'), {
    className: 'text-button login-help-button',
    signal,
    attrs: { 'data-i18n': 'login.findId' },
  })
  const resetPassword = actionButton(
    '비밀번호 재설정',
    () => accountRequestDialog.open('PASSWORD_RESET'),
    {
      className: 'text-button login-help-button',
      signal,
      attrs: { 'data-i18n': 'login.resetPassword' },
    },
  )
  const ssoSection = element('div', { attrs: { id: 'login-sso-section' } }, [
    element('div', { className: 'login-divider', text: '또는', attrs: { 'data-i18n': 'login.or' } }),
    element('button', {
      className: 'button button-secondary login-sso',
      text: '사내 통합 로그인 (SSO)',
      attrs: {
        type: 'button',
        disabled: '',
        'aria-describedby': 'login-sso-hint',
        'data-i18n': 'login.sso',
      },
    }),
    element('p', {
      className: 'login-integration',
      text: '사내 SSO 연동 전입니다. 아래 자체 계정으로 로그인해 주세요.',
      attrs: { id: 'login-sso-hint', 'data-i18n': 'login.ssoHint' },
    }),
  ])
  const languageSelect = element('select', {
    className: 'login-language',
    attrs: {
      id: 'login-language',
      'aria-label': '언어 선택',
      'data-i18n-aria-label': 'header.languageAria',
    },
  }, [
    element('option', { text: '한국어', attrs: { value: 'ko' } }),
    element('option', { text: 'English', attrs: { value: 'en' } }),
  ])
  const bannerText = element('p', {
    attrs: { 'data-i18n': 'banner.expired' },
  })
  const bannerClose = element('button', {
    className: 'text-button login-banner-close',
    text: '닫기',
    attrs: {
      type: 'button',
      'aria-label': '안내 닫기',
      'data-i18n': 'banner.close',
      'data-i18n-aria-label': 'banner.close',
    },
  })
  const banner = element('div', {
    className: 'login-banner',
    attrs: { role: 'status', hidden: '' },
  }, [bannerText, bannerClose])

  // [주의] localStorage는 탭 종료 후에도 남을 수 있다. 저장소 접근 실패는 화면에 안내한다.
  try {
    const savedUsername = window.localStorage.getItem(SAVED_USERNAME_KEY)
    if (savedUsername) {
      username.value = savedUsername
      remember.checked = true
      clearUsername.hidden = false
    }
  } catch {
    message.textContent = '로그인 정보 저장 기능을 사용할 수 없습니다. 브라우저 설정을 확인해 주세요.'
  }

  form.append(
    element('div', { className: 'login-card-heading' }, [
      element('h1', { text: '로그인', attrs: { tabindex: '-1', 'data-i18n': 'login.title' } }),
      element('p', { text: '발급받은 계정으로 로그인해 주세요.', attrs: { 'data-i18n': 'login.subtitle' } }),
    ]),
    element('div', { className: 'login-field' }, [
      element('label', {
        text: '아이디(사번)',
        attrs: { for: 'login-username', 'data-i18n': 'login.username' },
      }),
      element('div', { className: 'login-password-wrap' }, [username, clearUsername]),
    ]),
    element('div', { className: 'login-field' }, [
      element('label', {
        text: '비밀번호',
        attrs: { for: 'login-password', 'data-i18n': 'login.password' },
      }),
      element('div', { className: 'login-password-wrap' }, [password, togglePassword]),
      capsWarning,
    ]),
    message,
    element('div', { className: 'login-remember-group' }, [
      element('label', { className: 'login-remember', attrs: { for: 'login-remember' } }, [
        remember,
        element('span', { text: '아이디 저장', attrs: { 'data-i18n': 'login.remember' } }),
      ]),
    ]),
    button,
    element('div', { className: 'login-help' }, [
      findId,
      element('span', { className: 'login-help-divider', attrs: { 'aria-hidden': 'true' } }),
      resetPassword,
    ]),
    ssoSection,
    element('p', {
      className: 'login-security-note',
      text: '공용 PC 이용 시 사용 후 반드시 로그아웃해 주세요.',
      attrs: { 'data-i18n': 'login.security' },
    }),
  )

  const helpClose = element('button', {
    className: 'text-button',
    text: '닫기',
    attrs: {
      type: 'button',
      'data-i18n': 'help.close',
      'data-i18n-aria-label': 'help.close',
      'aria-label': '닫기',
    },
  })
  const helpDrawer = element('dialog', { className: 'login-help-drawer', attrs: { 'aria-labelledby': 'login-help-title' } }, [
    element('h2', {
      text: '로그인 도움말',
      attrs: { id: 'login-help-title', 'data-i18n': 'help.title' },
    }),
    element('p', {
      text: '업무 포털에 들어가는 첫 화면입니다.',
      attrs: { 'data-i18n': 'help.description' },
    }),
    element('h3', { text: '사용 방법', attrs: { 'data-i18n': 'help.usage' } }),
    element('ol', {}, [
      element('li', { text: '아이디(사번)를 입력합니다.', attrs: { 'data-i18n': 'help.step1' } }),
      element('li', { text: '비밀번호를 입력하고 로그인 또는 Enter를 누릅니다.', attrs: { 'data-i18n': 'help.step2' } }),
      element('li', { text: '아이디를 잊으면 아이디 찾기를, 비밀번호를 잊으면 재설정 요청을 이용하세요.', attrs: { 'data-i18n': 'help.step3' } }),
      element('li', { text: '사내 계정은 SSO 로그인으로 연결할 수 있습니다.', attrs: { 'data-i18n': 'help.step4' } }),
    ]),
    helpClose,
  ])
  const helpButton = actionButton('도움말', () => helpDrawer.showModal(), {
    className: 'text-button',
    signal,
    attrs: {
      'aria-label': '도움말 열기',
      'data-i18n': 'header.help',
      'data-i18n-aria-label': 'header.helpAria',
    },
  })
  helpClose.addEventListener('click', () => { helpDrawer.close(); helpButton.focus() }, { signal })
  container.append(
    element('div', { className: 'login-page' }, [
      element('header', { className: 'login-header' }, [
        element('a', {
          className: 'login-header-brand',
          attrs: { href: '/login', 'aria-label': 'WCPS 로그인 화면으로' },
        }, [
          element('img', {
            className: 'login-header-logo',
            attrs: {
              src: '../../static/images/logo/favicon.svg',
              alt: '',
              'aria-hidden': 'true',
            },
          }),
          element('strong', { text: 'WCPS' }),
        ]),
        element('span', { className: 'login-header-subtitle', text: 'Enterprise Work & Common Platform System' }),
        element('div', { className: 'login-header-tools' }, [languageSelect, helpButton]),
      ]),
      banner,
      element('div', { className: 'login-intro' }, [
        element('div', { className: 'login-brand' }, [
          element('div', { className: 'login-brand-mark' }, [
            element('img', {
              attrs: {
                src: '../../static/images/logo/favicon.svg',
                alt: '',
                'aria-hidden': 'true',
              },
            }),
          ]),
          element('p', {
            className: 'login-brand-title',
            text: 'WCPS 업무 포털',
            attrs: { 'data-i18n': 'brand.title' },
          }),
          element('p', {
            className: 'login-brand-subtitle',
            text: '하나의 계정으로 모든 업무 시스템을 안전하게 이용하세요.',
            attrs: { 'data-i18n': 'brand.subtitle' },
          }),
        ]),
        element('section', { className: 'login-notice' }, [
          element('h2', { text: '시스템 공지', attrs: { 'data-i18n': 'notice.title' } }),
          element('ul', { className: 'login-notice-list' }, [
            element('li', {
              text: '[점검] 12/14(일) 02:00~06:00 전체 서비스 점검',
              attrs: { 'data-i18n': 'notice.item1' },
            }),
            element('li', {
              text: '[안내] 비밀번호 정책 변경 (9자 이상)',
              attrs: { 'data-i18n': 'notice.item2' },
            }),
          ]),
        ]),
        element('section', { className: 'login-notice' }, [
          element('h2', { text: 'IT 헬프데스크', attrs: { 'data-i18n': 'helpdesk.title' } }),
          element('p', {
            text: '계정 및 접속 장애는 시스템 관리자에게 문의해 주세요.',
            attrs: { 'data-i18n': 'helpdesk.description' },
          }),
        ]),
      ]),
      form,
      element('footer', { className: 'login-outro' }, [
        element('p', {
          text: '개인정보처리방침',
          attrs: { 'data-i18n': 'footer.privacy' },
        }),
        element('p', {
          className: 'login-copyright',
          text: '© 2026 WCPS. All rights reserved.',
          attrs: { 'data-i18n': 'footer.copyright' },
        }),
      ]),
    ]),
    accountRequestDialog.element,
    helpDrawer,
  )
  let currentLanguage = 'ko'
  const setLanguage = (lang) => {
    currentLanguage = lang === 'en' ? 'en' : 'ko'
    applyLoginLanguage(container, currentLanguage, { button, password, togglePassword })
    languageSelect.value = currentLanguage
  }
  try {
    setLanguage(window.localStorage.getItem(LANGUAGE_KEY) || 'ko')
  } catch {
    setLanguage('ko')
  }
  languageSelect.addEventListener('change', () => {
    setLanguage(languageSelect.value)
    try {
      window.localStorage.setItem(LANGUAGE_KEY, currentLanguage)
    } catch {
      message.textContent = '언어 설정을 저장할 수 없습니다. 브라우저 설정을 확인해 주세요.'
    }
  }, { signal })
  // 세션 만료로 이동한 경우 재인증이 필요한 이유를 알린다.
  clearUsername.addEventListener('click', () => {
    username.value = ''
    clearUsername.hidden = true
    username.focus()
  }, { signal })
  username.addEventListener('input', () => {
    clearUsername.hidden = !username.value
  }, { signal })
  for (const eventName of ['keydown', 'keyup']) {
    password.addEventListener(eventName, (event) => {
      capsWarning.hidden = typeof event.getModifierState !== 'function'
        || !event.getModifierState('CapsLock')
    }, { signal })
  }
  password.addEventListener('blur', () => { capsWarning.hidden = true }, { signal })
  const params = new URLSearchParams(window.location.search)
  if (params.get('reason') === 'expired') {
    banner.hidden = false
    params.delete('reason')
    window.history.replaceState(null, '', `${window.location.pathname}${params.toString() ? `?${params}` : ''}`)
  }
  bannerClose.addEventListener('click', () => { banner.hidden = true }, { signal })
  // [주의] 화면 표시 전환은 비밀번호를 보호하거나 인증하는 기능이 아니다.
  togglePassword.addEventListener(
    'click',
    () => {
      const visible = password.type === 'password'
      password.type = visible ? 'text' : 'password'
      togglePassword.setAttribute('aria-pressed', String(visible))
      applyLoginLanguage(container, currentLanguage, { button, password, togglePassword })
    },
    { signal },
  )
  remember.addEventListener(
    'change',
    () => {
      if (!remember.checked) {
        try {
          window.localStorage.removeItem(SAVED_USERNAME_KEY)
        } catch {
          message.textContent = '저장된 아이디를 삭제할 수 없습니다. 브라우저 설정을 확인해 주세요.'
        }
      }
    },
    { signal },
  )
  // 화면 수명 신호로 이벤트를 정리해 재진입 시 중복 제출을 막는다.
  form.addEventListener(
    'submit',
    async (event) => {
      event.preventDefault()
      const errors = validateLogin({ username: username.value, password: password.value })
      // [단계 2] 오류 필드를 보조기술에 알리고 첫 오류로 포커스를 옮긴다.
      for (const [key, input] of [
        ['username', username],
        ['password', password],
      ]) {
        input.setAttribute('aria-invalid', String(Boolean(errors[key])))
        if (errors[key]) input.setAttribute('aria-describedby', 'login-message')
        else input.removeAttribute('aria-describedby')
      }
      if (Object.keys(errors).length) {
        message.textContent = Object.values(errors).join(' ')
        ;(errors.username ? username : password).focus()
        return
      }
      // [단계 3] 저장 선택을 반영한 뒤 인증 서비스에 요청을 위임한다.
      // [주의] 공유 기기에서는 아이디도 저장하지 않는 것이 안전하다.
      button.disabled = true
      applyLoginLanguage(container, currentLanguage, { button, password, togglePassword })
      form.setAttribute('aria-busy', 'true')
      message.textContent = LOGIN_COPY[currentLanguage]['login.submitting']
      try {
        const result = await auth.login({
          loginId: username.value.trim(),
          password: password.value,
        })
        if (signal.aborted) return
        if (remember.checked) {
          try { window.localStorage.setItem(SAVED_USERNAME_KEY, username.value.trim()) } catch { /* Storage is optional. */ }
        }
        const returnTo = new URLSearchParams(window.location.search).get('returnTo')
        await navigate(safeRedirectPath(returnTo, result.redirectPath))
      } catch (error) {
        if (!signal.aborted) message.textContent = error.message || '로그인에 실패했습니다.'
      } finally {
        // [경고] 성공·실패와 관계없이 비밀번호가 폼에 남지 않게 한다.
        password.value = ''
        button.disabled = false
        applyLoginLanguage(container, currentLanguage, { button, password, togglePassword })
        form.removeAttribute('aria-busy')
      }
    },
    { signal },
  )
  // [경고] 화면 이동으로 요청이 취소된 경우에도 비밀번호 입력을 제거한다.
  return () => {
    password.value = ''
  }
}
