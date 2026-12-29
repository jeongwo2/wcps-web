/**
 * @fileName prof-pref-screen.js
 * @description 내 정보(USR_MYPAGE_MAIN)의 「알림 · 화면 개인설정」 탭. 업무별 알림 채널 매트릭스(웹 필수), 포털 홈 즐겨찾기(최대 6개·순서), 결재 부재중 대결자 설정(결재승인자 전용)을 편집한다.
 * @see pages/admin/menu-integrations-screen.js(탭 연결), features/my-page/my-info-service.js
 * @중요기능 알림 매트릭스 체크박스, 즐겨찾기 선택·순서 이동·칩 표시, 대결 사용/기간 입력과 검증, 기본값 초기화·저장
 * @dependencies ../../features/my-page/my-info-service.js, ../../common/dom.js, ../../components/{button,form-field,screen-kit}.js, ../../core/auth/session.js
 * @연계API 없음 (PREF_JSON 저장 API 연결 전 미리보기 전용. 미연결 시 편집을 차단한다)
 * @history 2026.11.23 내 정보 화면정의서 반영 신규 작성
 */
import { element } from '../../common/dom.js'
import { createButtonFactory } from '../../components/form/button.js'
import { formInput, inputControl, wrappedFormField } from '../../components/form/form-field.js'
import { createFeedback, dataGrid, pageHeader } from '../../components/kit/screen-kit.js'
import { getSession } from '../../core/auth/session.js'
import { CHANNELS, FAVORITE_CANDIDATES, MAX_FAVORITES, NOTICE_AREAS, sharedMyInfoPreview } from '../../features/my-page/my-info-service.js'

const LABEL = Object.fromEntries(FAVORITE_CANDIDATES.map((item) => [item.key, item.label]))
const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥']

/**
 * @param {Object} options - 컨테이너, 미리보기 여부, 취소 신호, 라우트
 * @returns {undefined}
 */
export function mount({ container, preview, signal, route }) {
  const session = getSession()
  const service = preview ? sharedMyInfoPreview(session.user ?? {}, { canDelegate: session.permissions.includes('APR_BOX_WAIT') }) : null
  const draft = service ? service.getPrefs() : null
  const feedback = createFeedback()
  const root = element('div', { className: 'portal-page' })
  const btn = createButtonFactory(signal)

  /** 1. 업무별 알림 수신 채널 매트릭스. 웹 포털은 항상 체크·비활성(필수). */
  function matrix() {
    const cell = (area, channel) => {
      const check = inputControl('checkbox', { label: `${area.label} ${channel.label}` })
      check.checked = draft ? draft.channels[area.key][channel.key] : false
      if (channel.key === 'web') { check.checked = true; check.disabled = true } else check.disabled = !draft
      check.addEventListener('change', () => { draft.channels[area.key][channel.key] = check.checked }, { signal })
      return element('span', {}, [check, document.createTextNode(channel.key === 'web' ? ' 필수' : '')])
    }
    return dataGrid([{ title: '업무 영역', render: (area) => area.label }, ...CHANNELS.map((channel) => ({ title: channel.label, render: (area) => cell(area, channel) }))],
      NOTICE_AREAS, { caption: '업무별 알림 수신 채널' })
  }

  /** 2. 즐겨찾기: 선택 칩(순서 이동·해제)과 후보 체크박스. */
  function favorites() {
    const full = draft && draft.favorites.length >= MAX_FAVORITES
    const chips = element('div', { className: 'form-actions', attrs: { role: 'list', 'aria-label': '선택한 즐겨찾기' } }, draft?.favorites.map((key, i) =>
      element('span', { className: 'status-badge', attrs: { role: 'listitem' } }, [
        document.createTextNode(`${CIRCLED[i]} ${LABEL[key]} `),
        btn('◀', () => shift(i, -1), 'text-button'), btn('▶', () => shift(i, 1), 'text-button'), btn('✕', () => { draft.favorites.splice(i, 1); render() }, 'text-button'),
      ])) ?? [])
    chips.querySelectorAll('button').forEach((node, i) => { node.setAttribute('aria-label', `${['앞으로', '뒤로', '해제'][i % 3]} 이동`) })
    const boxes = element('div', { className: 'detail-form-grid' }, FAVORITE_CANDIDATES.map((item) => {
      const check = inputControl('checkbox', { label: `${item.label} 즐겨찾기` })
      check.checked = Boolean(draft?.favorites.includes(item.key))
      check.disabled = !draft || (full && !check.checked)
      check.addEventListener('change', () => {
        draft.favorites = check.checked ? [...draft.favorites, item.key] : draft.favorites.filter((key) => key !== item.key)
        render()
      }, { signal })
      return element('label', { className: 'form-field' }, [check, document.createTextNode(` ${item.label}`)])
    }))
    return [element('p', { text: `선택됨(${draft?.favorites.length ?? 0}/${MAX_FAVORITES}) — 선택한 순서대로 포털 홈 카드에 노출됩니다.`, attrs: { role: 'status' } }), chips, boxes]
  }
  function shift(index, delta) {
    const target = index + delta
    if (target < 0 || target >= draft.favorites.length) return
    ;[draft.favorites[index], draft.favorites[target]] = [draft.favorites[target], draft.favorites[index]]
    render()
  }

  /** 3. 결재 부재중 대결자 설정(결재승인자 전용). */
  function delegate() {
    const allowed = Boolean(draft && service.canDelegate)
    const radio = (value, label) => {
      const input = inputControl('radio', { label: `대결 ${label}`, attrs: { name: 'delegate-enabled' } })
      input.checked = draft?.delegate.enabled === value
      input.disabled = !allowed
      input.addEventListener('change', () => { draft.delegate.enabled = value; render() }, { signal })
      return element('label', {}, [input, document.createTextNode(` ${label}`)])
    }
    const person = formInput('text', { id: 'pref-delegate', value: draft?.delegate.delegate ?? '', attrs: { maxlength: '50', placeholder: '대결자 사번 또는 성명' } })
    const from = formInput('date', { id: 'pref-from', value: draft?.delegate.from ?? '' })
    const to = formInput('date', { id: 'pref-to', value: draft?.delegate.to ?? '' })
    const locked = !allowed || !draft.delegate.enabled
    ;[person, from, to].forEach((control) => { control.disabled = locked })
    person.addEventListener('input', () => { draft.delegate.delegate = person.value }, { signal })
    from.addEventListener('change', () => { draft.delegate.from = from.value }, { signal })
    to.addEventListener('change', () => { draft.delegate.to = to.value }, { signal })
    return [
      ...(allowed ? [] : [element('p', { className: 'notice', text: '🔒 결재승인자 전용 설정입니다. 결재 권한이 있는 사용자만 대결자를 지정할 수 있습니다.' })]),
      element('div', { className: 'form-actions' }, [element('span', { text: '대결 사용 :' }), radio(false, '미사용'), radio(true, '사용')]),
      element('div', { className: 'detail-form-grid' }, [wrappedFormField('대결자 지정', person), wrappedFormField('대결 시작일', from), wrappedFormField('대결 종료일', to)]),
    ]
  }

  function render() {
    root.replaceChildren(
      ...pageHeader(route, '알림 수신 채널, 포털 홈 즐겨찾기, 결재 대결자를 개인별로 설정합니다.', preview),
      ...(service ? [] : [element('p', { className: 'notice', text: '개인설정 저장 API가 연결되지 않아 설정을 조회·변경할 수 없습니다.' })]),
      feedback.node,
      element('section', { className: 'panel' }, [element('div', { className: 'panel-heading' }, [element('h2', { text: '1. 업무별 알림 수신 채널 설정' })]),
        element('p', { className: 'muted', text: '웹 포털 알림은 필수 수신이며, 메일·알림톡은 선택 설정할 수 있습니다.' }), matrix()]),
      element('section', { className: 'panel' }, [element('div', { className: 'panel-heading' }, [element('h2', { text: `2. 포털 홈 빠른 즐겨찾기 메뉴 설정 (최대 ${MAX_FAVORITES}개)` })]), ...favorites()]),
      element('section', { className: 'panel' }, [element('div', { className: 'panel-heading' }, [element('h2', { text: '3. 결재 부재중 대결자 설정' })]), ...delegate()]),
      element('div', { className: 'form-actions' }, [
        btn('↺ 기본값 초기화', () => { if (!service) return; service.resetPrefs(); Object.assign(draft, service.getPrefs()); render(); feedback.show('기본값으로 초기화했습니다. 저장해야 반영됩니다.') }),
        btn('💾 개인설정 저장', () => {
          if (!service) return
          try { service.savePrefs(draft); feedback.show('개인설정을 저장했습니다.') } catch (error) { feedback.show(error.message, true) }
        }, 'button'),
      ]),
    )
  }
  container.append(root)
  render()
  return undefined
}

/*
 * [코드 리뷰]
 * - 기능: draft(편집 중 사본)를 화면에서만 바꾸고 [저장] 때 service.savePrefs 로 검증·확정한다(취소·초기화가 쉬움).
 * - 데이터 흐름: 체크·이동·입력 → draft 변경 → render() 재그림 → 저장 시 service 가 즐겨찾기 6개 제한·대결 기간·권한을 검증.
 * - 개선점: [주의] 대결자 설정의 결재승인자 여부는 화면 표시용이며 서버가 권한과 대결자 유효성을 재검증해야 한다.
 *   TODO:[개선안] 대결자 지정은 임직원 선택 팝업(조직도)으로 교체한다.
 * [초보자 핵심 개념]
 * 1) 초안(draft) 패턴: 저장 전 변경은 사본에만 반영하면 "변경 취소"가 사본 폐기만으로 끝난다.
 * 2) 필수 채널: 웹 알림은 체크하되 disabled 로 두어 끌 수 없고, 서비스에서도 true 로 강제 보정한다.
 */
