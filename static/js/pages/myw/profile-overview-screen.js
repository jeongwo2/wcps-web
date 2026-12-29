import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { createFeedback, dataGrid, pageHeader } from '../../components/kit/screen-kit.js'
import { createModal } from '../../components/ui/modal.js'
import { getSession } from '../../core/auth/session.js'
import { checkRouteAccess } from '../../core/auth/route-guard.js'
import { env } from '../../config/env.js'
import { pagePaths } from '../../config/page-paths.js'
import { AUTH_TYPE, FAVORITE_CANDIDATES, MAX_FAVORITES, sharedMyInfoPreview } from '../../features/my-page/my-info-service.js'
import { fetchMyProfile } from '../../features/my-page/profile-service.js'

const FAVORITES = Object.fromEntries(FAVORITE_CANDIDATES.map(({ key, label }) => [key, label]))
const DEFAULT_FAVORITES = ['draft', 'meeting', 'leave', 'org']
const maskMobile = (value) => {
  const text = String(value || '')
  const match = text.match(/^(01\d)[- ]?(?:\d{3,4}|\*{3,4})[- ]?(\d{4})$/)
  return match ? `${match[1]}-****-${match[2]}` : '등록된 번호 없음'
}

export function mount({ container, preview, request, signal, route, routes = [] }) {
  const session = getSession()
  const service = preview ? sharedMyInfoPreview(session.user ?? {}, { canDelegate: session.permissions.includes('APR_BOX_WAIT') }) : null
  const root = element('div', { className: 'portal-page profile-overview' })
  const content = element('div', { className: 'profile-overview__content' })
  const feedback = createFeedback()
  const modal = createModal()
  const button = (text, fn, options = {}) => actionButton(text, fn, { className: 'button button-secondary', signal, ...options })
  const unavailable = (text, title) => element('button', { className: 'button button-secondary', text, attrs: { type: 'button', disabled: '', title } })
  const link = (text, code, hash = '') => element('a', { className: 'button button-secondary', text, attrs: { href: `${env.basePath}${pagePaths[code].replace(/^\//, '')}${hash}` } })
  const canAccess = (code) => {
    const target = routes.find((entry) => entry.code === code)
    return Boolean(target && checkRouteAccess(target, session, { preview }).allowed)
  }
  const selectTab = (title) => {
    const tab = [...(root.closest('.wcps-tabs')?.querySelectorAll('[role="tab"] a') || [])]
      .find((item) => item.textContent.trim() === title)
    if (tab) tab.click()
    else feedback.show(`${title} 탭을 열 수 없습니다.`, true)
  }
  let disposed = false
  let version = 0
  let dirty = false
  let opener
  const handleUnload = (event) => {
    if (!dirty) return
    event.preventDefault()
    event.returnValue = ''
  }
  window.addEventListener('beforeunload', handleUnload, { signal })
  modal.element.addEventListener('close', () => { if (!disposed) opener?.focus() }, { signal })
  root.append(...pageHeader(route, '내 인사 정보와 연락처, 계정 및 빠른 메뉴를 확인합니다.', preview), feedback.node, content, modal.element)
  container.append(root)

  function render(profile) {
    const hr = profile.hr
    const account = profile.account
    const initialIntro = profile.intro || ''
    const initialFavorites = service ? service.getPrefs().favorites : []
    let favorites = [...initialFavorites]
    const intro = element('textarea', { className: 'form-control', attrs: { id: 'profile-work-desc', maxlength: '200', rows: '3', 'aria-describedby': 'profile-intro-count' } })
    intro.value = initialIntro
    intro.disabled = !service
    const introCount = element('span', { className: 'profile-overview__count', attrs: { id: 'profile-intro-count' } })
    const favoritesBox = element('div', { className: 'profile-overview__favorites', attrs: { role: 'list', 'aria-label': '선택한 빠른 메뉴' } })
    const favoriteCount = element('span')
    const changes = element('span', { attrs: { 'aria-live': 'polite' } })
    const cancel = button('변경 취소', () => {
      intro.value = initialIntro
      favorites = [...initialFavorites]
      feedback.show('변경을 취소했습니다.')
      drawFavorites()
    })
    const save = button('저장', () => {
      if (!service || !dirty) return
      try {
        const old = service.getProfile()
        service.saveContact({ mobile: old.mobile, intro: intro.value })
        const prefs = service.getPrefs()
        prefs.favorites = [...favorites]
        service.savePrefs(prefs)
        dirty = false
        feedback.show('미리보기에서 저장했습니다. 실제 정보에는 반영되지 않습니다.')
        render(previewProfile(service.getProfile()))
      } catch (error) {
        feedback.show(error.message, true)
      }
    }, { className: 'button' })

    function updateChanges() {
      const changed = []
      if (intro.value !== initialIntro) changed.push('담당 업무 소개')
      if (JSON.stringify(favorites) !== JSON.stringify(initialFavorites)) changed.push('빠른 메뉴')
      dirty = changed.length > 0
      root.dataset.profileDirty = String(dirty)
      changes.textContent = dirty ? `변경 ${changed.length}건: ${changed.join(', ')}` : '변경 0건'
      introCount.textContent = `${intro.value.length} / 200자`
      cancel.disabled = save.disabled = !dirty
    }

    function drawFavorites() {
      favoriteCount.textContent = service ? `선택 ${favorites.length} / ${MAX_FAVORITES}` : '즐겨찾기 조회·편집은 연동 준비 중입니다.'
      favoritesBox.replaceChildren(...favorites.map((key, index) => {
        const move = (delta) => {
          const target = index + delta
          if (target < 0 || target >= favorites.length) return
          ;[favorites[index], favorites[target]] = [favorites[target], favorites[index]]
          drawFavorites()
          favoritesBox.children[target]?.focus()
        }
        const item = element('div', { className: 'profile-overview__favorite', attrs: { role: 'listitem', tabindex: '0', 'aria-label': `${FAVORITES[key]}, Alt와 방향키로 순서 변경` } }, [
          element('span', { text: `${index + 1} ${FAVORITES[key] || key}` }),
          button('이전', () => move(-1), { attrs: { 'aria-label': `${FAVORITES[key]} 앞으로 이동`, ...(index === 0 ? { disabled: '' } : {}) } }),
          button('다음', () => move(1), { attrs: { 'aria-label': `${FAVORITES[key]} 뒤로 이동`, ...(index === favorites.length - 1 ? { disabled: '' } : {}) } }),
          button('삭제', () => { favorites.splice(index, 1); drawFavorites(); (favoritesBox.children[Math.min(index, favorites.length - 1)] || add).focus() }, { attrs: { 'aria-label': `${FAVORITES[key]} 삭제` } }),
        ])
        item.addEventListener('keydown', (event) => {
          if (!event.altKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return
          event.preventDefault()
          move(event.key === 'ArrowLeft' ? -1 : 1)
        }, { signal })
        return item
      }))
      add.disabled = !service || favorites.length >= MAX_FAVORITES
      reset.disabled = !service
      updateChanges()
    }
    const add = button('메뉴 추가', () => {
      opener = add
      const options = element('div', { className: 'profile-overview__choices' })
      const selected = new Set(favorites)
      FAVORITE_CANDIDATES.forEach(({ key, label }) => {
        const check = element('input', { attrs: { type: 'checkbox' } })
        check.checked = selected.has(key)
        check.addEventListener('change', () => {
          if (check.checked && selected.size >= MAX_FAVORITES) {
            check.checked = false
            notice.textContent = `빠른 메뉴는 최대 ${MAX_FAVORITES}개까지 선택할 수 있습니다.`
          } else {
            if (check.checked) selected.add(key)
            else selected.delete(key)
            notice.textContent = ''
          }
        }, { signal })
        options.append(element('label', {}, [check, document.createTextNode(` ${label}`)]))
      })
      const notice = element('p', { className: 'profile-overview__error', attrs: { role: 'alert' } })
      const apply = button('선택 적용', () => { favorites = [...selected]; modal.close(); drawFavorites() }, { className: 'button' })
      modal.open('빠른 메뉴 선택', element('div', { className: 'profile-overview__modal' }, [
        element('p', { text: `최대 ${MAX_FAVORITES}개를 고를 수 있습니다. 미리보기 전용입니다.` }),
        options, notice, apply,
      ]))
    })
    const reset = button('처음 상태로', () => { favorites = [...DEFAULT_FAVORITES]; drawFavorites() })
    intro.addEventListener('input', updateChanges, { signal })
    const value = (label, text) => [
      element('dt', { text: label }),
      element('dd', { text: text || '정보 없음' }),
    ]
    const title = (text) => element('h2', { text })
    const authMethod = account.auth_method || hr.auth_method
    const authLabel = authMethod === AUTH_TYPE.LOCAL ? '아이디 / 비밀번호' : authMethod === AUTH_TYPE.SSO ? '사내 통합 로그인(SSO)' : '정보 없음'
    let ssoUrl = ''
    try {
      if (new URL(env.ssoPortalUrl).protocol === 'https:') ssoUrl = env.ssoPortalUrl
    } catch {
      // 설정되지 않은 SSO 주소는 표시하지 않는다.
    }
    const name = hr.user_nm || session.user?.name || '사용자'
    const withId = (nameValue, idValue) => {
      const label = String(nameValue ?? '').trim()
      const id = String(idValue ?? '').trim()
      return label && id ? `${label} (${id})` : label || (id ? `정보 없음 (${id})` : '정보 없음')
    }
    const loginId = service ? profile.loginId : session.user?.loginId
    const panel = (heading, children) => element('section', { className: 'panel profile-overview__panel' }, [title(heading), ...children])
    const departments = [
      { type: '원소속', dept: hr.main_dept_nm, rank: hr.rank_nm, duty: hr.duty_nm, period: '정보 없음', status: '정보 없음' },
      ...(profile.concurrent || []).map((item) => ({ type: item.label, dept: item.text, rank: '-', duty: '-', period: '정보 없음', status: '정보 없음' })),
    ]
    const departmentGrid = dataGrid([
      { title: '구분', render: (row) => row.type },
      { title: '부서', render: (row) => row.dept || '정보 없음' },
      { title: '직급', render: (row) => row.rank || '-' },
      { title: '직책', render: (row) => row.duty || '-' },
      { title: '적용 기간', render: (row) => row.period },
      { title: '상태', render: (row) => row.status },
    ], departments, { caption: '소속과 겸직' })
    const deptDetails = element('details', { className: 'profile-overview__disclosure' }, [
      element('summary', { text: '소속과 겸직 (읽기 전용)' }),
      element('p', { className: 'muted', text: service ? '미리보기 발령 정보입니다.' : '겸직 및 발령 기간은 연동 준비 중입니다.' }),
      departmentGrid,
      unavailable('지난 발령 보기', '과거 발령 조회 연동 준비 중'),
    ])
    deptDetails.open = window.matchMedia('(min-width: 769px)').matches
    const delegation = element('details', { className: 'profile-overview__disclosure' }, [
      element('summary', { text: '대결 상태 요약' }),
      element('p', { text: '대결 상태 조회는 준비 중입니다. 결재 대기함에서 결재를 처리해 주세요.' }),
      element('div', { className: 'profile-overview__links' }, [link('결재 대기함', 'APR_BOX_WAIT'), link('결재선/대결 관리', 'APR_LINE_MGT')]),
    ])
    delegation.open = window.matchMedia('(min-width: 769px)').matches
    content.replaceChildren(
      element('div', { className: 'profile-overview__pair' }, [
        panel('인사 정보 (읽기 전용)', [
          element('div', { className: 'profile-overview__identity' }, [
            element('div', { className: 'profile-overview__avatar', text: [...name][0] || '?', attrs: { 'aria-label': `${name} 프로필 사진 없음` } }),
            element('dl', { className: 'profile-overview__metadata' }, [
              ...value('사번', hr.emp_no), ...value('성명', withId(name, loginId)),
              ...value('직급 / 직책', [hr.rank_nm, hr.duty_nm].filter(Boolean).join(' / ')),
              ...value('원소속', withId(hr.main_dept_nm, hr.main_dept_id)), ...value('업무 메일', hr.email),
            ]),
          ]),
          element('div', { className: 'profile-overview__links' }, [
            unavailable('사진 변경', '사진 업로드 연동 준비 중'),
            unavailable('사진 삭제', '사진 삭제 연동 준비 중'),
          ]),
          element('p', { className: 'muted', text: '[잠금] 인사 시스템 정보입니다. 정정은 인사팀에 문의해 주세요.' }),
        ]),
        panel('연락처와 소개', [
          element('dl', { className: 'profile-overview__metadata' }, [
            ...value('내선 번호', '제공하지 않음'),
            element('dt', { text: '휴대전화' }),
            element('dd', { className: 'profile-overview__mobile' }, [
              element('span', { text: maskMobile(profile.contact.mobile_no_masked) }),
              unavailable('번호 변경', '본인 확인 연동 준비 중'),
            ]),
          ]),
          element('label', { className: 'profile-overview__intro', attrs: { for: 'profile-work-desc' } }, [element('span', { text: '담당 업무 소개' }), intro]),
          introCount,
          element('p', { className: 'muted', text: service ? '미리보기에서만 수정할 수 있습니다. 저장을 눌러야 반영됩니다.' : '연락처 수정과 본인 확인은 연동 준비 중입니다.' }),
        ]),
      ]),
      element('section', { className: 'panel profile-overview__panel' }, [deptDetails]),
      element('div', { className: 'profile-overview__pair' }, [
        element('section', { className: 'panel profile-overview__panel' }, [delegation]),
        panel('계정과 바로가기', [
          element('dl', { className: 'profile-overview__metadata' }, [
            ...value('로그인 방식', authLabel),
            ...value('최근 로그인', account.last_login_at ? `${String(account.last_login_at).replace('T', ' ').slice(0, 16)} (현재 로그인 포함 가능)` : ''),
          ]),
          element('p', { className: 'muted', text: authMethod === AUTH_TYPE.SSO ? '비밀번호는 사내 통합인증포털에서 변경합니다.' : authMethod === AUTH_TYPE.LOCAL ? '비밀번호는 별도 화면에서 변경합니다.' : '로그인 방식을 확인할 수 없습니다.' }),
          element('div', { className: 'profile-overview__links' }, [
            button('알림 수신 설정', () => selectTab('알림 · 화면 개인설정')),
            canAccess('MYW_PROF_AUTH') ? link('내 권한/접속 이력', 'MYW_PROF_AUTH') : unavailable('내 권한/접속 이력', '화면 접근 권한이 없습니다. 관리자에게 문의해 주세요.'),
            ...(authMethod === AUTH_TYPE.LOCAL ? [button('비밀번호 변경', () => selectTab('비밀번호 변경'))] : []),
            ...(authMethod === AUTH_TYPE.SSO && ssoUrl ? [element('a', { className: 'button button-secondary', text: '통합인증포털 열기', attrs: { href: ssoUrl, target: '_blank', rel: 'noopener noreferrer' } })] : []),
          ]),
          ...(!canAccess('MYW_PROF_AUTH') ? [element('p', { className: 'muted', text: '내 권한/접속 이력 화면은 접근 권한이 필요합니다. 관리자에게 문의해 주세요.' })] : []),
        ]),
      ]),
      panel('포털 홈 빠른 메뉴 (즐겨찾기)', [
        element('div', { className: 'profile-overview__favorite-heading' }, [
          favoriteCount, element('div', { className: 'profile-overview__links' }, [add, reset]),
        ]),
        favoritesBox,
        element('p', { className: 'muted', text: service ? '순서 변경은 미리보기에서만 적용됩니다.' : '실제 홈 빠른 메뉴는 해당 기능에서 확인해 주세요.' }),
      ]),
      element('div', { className: 'profile-overview__actions' }, [changes, element('div', { className: 'profile-overview__links' }, [cancel, save])]),
    )
    drawFavorites()
  }

  function previewProfile(profile) {
    return {
      hr: { emp_no: profile.empNo, user_nm: profile.name, rank_nm: profile.position, duty_nm: profile.duty, main_dept_nm: profile.dept, email: profile.workEmail, auth_method: profile.authType },
      contact: { mobile_no_masked: maskMobile(profile.mobile) },
      account: { auth_method: profile.authType },
      loginId: profile.loginId,
      intro: profile.intro,
      concurrent: profile.concurrent,
    }
  }

  async function load() {
    const current = ++version
    feedback.show('')
    content.replaceChildren(element('p', { text: '내 정보를 불러오는 중입니다.', attrs: { role: 'status' } }))
    try {
      if (!service && typeof request !== 'function') throw new Error('프로필 조회 연결이 필요합니다.')
      const profile = service ? previewProfile(service.getProfile()) : await fetchMyProfile(request, signal)
      if (!disposed && !signal?.aborted && current === version) render(profile)
    } catch {
      if (disposed || signal?.aborted || current !== version) return
      content.replaceChildren(element('p', { text: '내 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.', attrs: { role: 'alert' } }), button('다시 시도', () => void load()))
    }
  }
  void load()
  return () => {
    disposed = true
    version++
    if (modal.element.open) modal.close()
  }
}
