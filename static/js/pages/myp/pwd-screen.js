/**
 * @fileName pwd-screen.js
 * @description 자체 계정 비밀번호 변경 화면의 보안 안내를 표시한다.
 * @see 마이페이지 > 비밀번호 변경 (MYP_PWD)
 */
import { element } from '../../common/dom.js'
import { badge, pageHeader } from '../../components/kit/screen-kit.js'

/**
 * @description 비밀번호 API 미연결 상태를 알리고 민감 입력값을 받지 않는다.
 * @param {Object} context - 컨테이너와 라우트 정보
 * @returns {void} 화면 종료 시 별도 정리 작업이 없다.
 */
export function mount({ container, route }) {
  container.append(element('div', { className: 'portal-page' }, [
    ...pageHeader(route, '계정 보안을 위해 비밀번호 변경 가능 여부와 이용 안내를 확인합니다.'),
    element('section', { className: 'panel' }, [
      element('div', { className: 'panel-heading' }, [
        element('h2', { text: '비밀번호 변경' }),
        badge('변경 API 미연결', 'is-important'),
      ]),
      element('p', { text: '현재는 비밀번호 변경 API와 서버 정책이 연결되지 않았습니다. 이 화면에서는 비밀번호를 입력하거나 저장하지 않습니다.' }),
      element('p', { className: 'notice', text: '계정 접근에 문제가 있으면 관리자에게 문의해 주세요. 이메일 재설정과 가입 신청은 연동 후 제공됩니다.' }),
    ]),
  ]))
}
