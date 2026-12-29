/**
 * @fileName embedded-tab.js
 * @description [3 로그인/보안 정책] [4 파일 업로드 정책] 탭: 같은 업무의 기존 화면 모듈을 탭 본문 안에 그대로 끼워 넣는다.
 * @see 화면설계서 CIM_SYS_MGT ⑥ ⑦ ⑧, pages/cim/sys-cfg-screen.js, sec-pol-screen.js, pages/csm/file-pol-screen.js
 * @dependencies 위 세 화면의 mount()
 * @history 2026.12.26 신규 작성
 */
import { element } from '../../../common/dom.js'
import { mount as mountSecurity } from '../sec-pol-screen.js'
import { mount as mountFilePolicy } from '../../csm/file-pol-screen.js'
import { TAB } from './constants.js'

const SCREENS = Object.freeze({ [TAB.SECURITY]: mountSecurity, [TAB.FILE]: mountFilePolicy })

/**
 * @name mountEmbeddedTab
 * @param {string} tab - TAB.SECURITY | TAB.FILE
 * @param {Object} context - 라우터가 준 mount 컨텍스트(request, preview, signal, route)
 * @returns {{node: HTMLElement, dispose: Function}} 탭 본문과 정리 함수(탭을 바꾸거나 화면을 나갈 때 호출)
 */
export function mountEmbeddedTab(tab, context) {
  const body = element('div', { className: 'sys-mgt-embedded' })
  const dispose = SCREENS[tab]({ ...context, container: body })
  return { node: body, dispose: typeof dispose === 'function' ? dispose : () => {} }
}
