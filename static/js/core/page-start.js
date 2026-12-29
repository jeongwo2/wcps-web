/**
 * @fileName page-start.js
 * @description 독립 HTML 문서를 한 번 초기화하고 페이지 종료 시 요청·이벤트·위젯을 정리한다.
 * @dependencies ../config/env.js, ./application.js, ./include.js, ../common/dom.js
 *               ../components/widgets/widget-registry.js
 */
import { env } from '../config/env.js'
import { mountApp } from './application.js'
import { loadLayoutFragments, announceLayoutReady } from './include.js'
import { element } from '../common/dom.js'
import { initializeWidgets } from '../components/widgets/widget-registry.js'
import { installSearchActions } from '../components/form/search-actions.js'
import { installRequiredMarks } from '../components/form/required-marks.js'

let started = false

/**
 * HTML의 화면 코드와 진입점이 일치할 때 문서당 한 번만 초기화한다.
 * @param {string} code - HTML의 data-page-code와 같은 메뉴 코드
 * @returns {Promise<void>} 레이아웃 조립과 앱 시작 요청까지 완료되면 종료
 */
export async function startPage(code) {
  if (started) return
  started = true
  if (document.documentElement.dataset.pageCode !== code) throw new Error('화면 진입점이 일치하지 않습니다.')
  const root = document.querySelector('#app')
  const lifecycle = new AbortController()
  let cleanup
  let disposeWidgets
  let disposed = false
  /**
   * @description 현재 화면·위젯의 요청, 이벤트 또는 인스턴스를 정리한다.
   * @사용처 같은 파일의 startPage()에서 참조.
   */
  const dispose = () => { disposed = true; lifecycle.abort(); disposeWidgets?.(); cleanup?.() }
  window.addEventListener('pagehide', dispose, { once: true })
  // 뒤로가기 캐시에서 복원된 화면도 현재 세션과 메뉴 권한으로 다시 초기화한다.
  window.addEventListener('pageshow', (event) => { if (event.persisted) window.location.reload() })
  try {
    const fragments = await loadLayoutFragments({ basePath: env.basePath, signal: lifecycle.signal })
    if (disposed) return
    cleanup = mountApp(root, { fragments })
    // 조각의 다운로드 완료가 아니라 실제 DOM 조립이 끝난 뒤 완료 이벤트를 발행한다.
    announceLayoutReady(root)
    disposeWidgets = initializeWidgets(root, { signal: lifecycle.signal })
    installSearchActions({ signal: lifecycle.signal }) // 조회·초기화 버튼 표준(type·위계·aria-busy)
    installRequiredMarks({ signal: lifecycle.signal }) // 필수 입력 * 표시 빨강 통일
  } catch {
    if (disposed) return
    const retry = element('button', { className: 'button', text: '다시 불러오기', attrs: { type: 'button' } })
    retry.addEventListener('click', () => window.location.reload(), { signal: lifecycle.signal })
    root.replaceChildren(element('h1', { text: '화면을 준비하지 못했습니다.' }),
      element('p', { text: '잠시 후 다시 시도해 주세요.', attrs: { role: 'alert' } }), retry)
  }
}

/*
 * [코드 리뷰]
 * - 기능: HTML 문서가 열릴 때 단 한 번 앱(레이아웃·메뉴·화면)을 시작하고, 문서를 떠날 때 모두 정리한다.
 * - 데이터 흐름: startPage(code) → 공통 레이아웃 조각 로드 → mountApp → 위젯 초기화 / 실패 시 다시 불러오기 버튼.
 * - 개선점: 시작 실패 원인은 화면에 보이지 않는다(보안상 의도). 원인 추적은 서버 traceId 로그를 사용한다.
 * [초보자 핵심 개념]
 * 1) AbortController: 진행 중인 fetch·이벤트를 한 번에 취소하는 스위치. 화면을 떠날 때 abort() 한다.
 * 2) pagehide / pageshow: 문서가 사라지거나 뒤로가기 캐시에서 되살아날 때 발생하는 브라우저 이벤트.
 */
