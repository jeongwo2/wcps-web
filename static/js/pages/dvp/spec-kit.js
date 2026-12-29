/**
 * @fileName spec-kit.js
 * @description 개발자 명세 화면이 함께 쓰는 안내·복사·머리글 도구.
 * @see func-doc-screen.js, api-doc-screen.js
 * @dependencies ../../common/dom.js, ../../components/form/button.js, ../../components/kit/screen-kit.js
 * @연계API 없음
 * @history 2026.12.28 func-doc-screen.js 에서 분리
 */
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { badge, createFeedback } from '../../components/kit/screen-kit.js'

const TOAST_MS = 2000

/**
 * @name createSpecKit
 * @param {AbortSignal} signal - 화면 종료 신호. 이벤트 해제와 타이머 정리에 쓴다.
 * @returns {Object} button, note, toast, copy, copyButton, envBadge, header, feedback
 */
export function createSpecKit(signal) {
  const feedback = createFeedback()
  const envBadge = element('span')
  let timer
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true })

  const button = (title, action, className = 'button button-secondary') => actionButton(title, action, { signal, className })
  /** 2초 뒤 사라지는 안내. 오류는 다음 안내까지 남긴다. */
  function toast(message, isError = false) {
    clearTimeout(timer)
    feedback.show(message, isError)
    if (!isError) timer = setTimeout(() => feedback.show(), TOAST_MS)
  }
  /** 클립보드 복사. 실패하면 값을 보여 주어 직접 복사하게 한다. */
  async function copy(text, done = '복사했습니다.') {
    try {
      await window.navigator.clipboard.writeText(text)
      if (!signal.aborted) toast(done)
    } catch {
      if (!signal.aborted) toast(`자동 복사를 사용할 수 없습니다. 직접 복사해 주세요: ${text}`, true)
    }
  }
  const copyButton = (title, value) => button(title, () => void copy(value))
  /** 제목, 화면ID 복사, 환경 배지, 링크 복사, 도움말. */
  const header = (route, { onCopyLink, onHelp }) => element('header', { className: 'developer-page__heading' }, [
    element('div', {}, [element('p', { className: 'developer-page__eyebrow', text: '기업형 통합 포털 · 개발자' }),
      element('h1', { text: route.title, attrs: { tabindex: '-1' } })]),
    element('div', { className: 'developer-page__actions' }, [element('code', { className: 'developer-page__code', text: route.code }),
      copyButton('화면ID 복사', route.code), envBadge, button('링크 복사', onCopyLink), button('도움말', onHelp)]),
  ])
  return {
    feedback, button, toast, copy, copyButton, header,
    note: (text) => element('p', { className: 'developer-page__note', text }),
    envBadge: (env) => envBadge.replaceChildren(badge(`${env.env_code} ${env.env_nm || ''}`.trim())),
  }
}

/*
 * [코드 리뷰]
 * - 기능: 두 명세 화면의 같은 모양과 동작을 한곳에 둔다. 조회·업무 판단은 각 화면에 남긴다.
 * [초보자 핵심 개념]
 * 1) 팩토리 함수: 화면마다 새 도구 묶음을 만들어 타이머·안내 상태가 섞이지 않게 한다.
 * 2) signal: 화면이 끝나면 버튼 이벤트와 타이머가 함께 정리된다.
 */
