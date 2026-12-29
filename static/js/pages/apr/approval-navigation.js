/** 전자결재 화면 간 이동. 각 화면의 기존 접근 권한을 확인한다. */
import { element } from '../../common/dom.js'
import { routes } from '../../config/menu-routes.js'
import { checkRouteAccess } from '../../core/auth/route-guard.js'
import { getSession } from '../../core/auth/session.js'

export function approvalNavigation({ route, preview, href }) {
  const entries = [
    ['APR_REQ_SUB', '기안 작성', '새 결재 문서를 작성합니다.'],
    ['APR_BOX_WAIT', '결재 대기', '내 차례의 문서를 승인하거나 반려합니다.'],
    ['APR_BOX_DONE', '내 기안 현황', '상신한 문서의 진행 상태와 결과를 확인합니다.'],
  ]
  return element('nav', { className: 'approval-navigation', attrs: { 'aria-label': '전자결재 업무' } }, entries.flatMap(([code, title, description]) => {
    const target = routes.find(item => item.code === code)
    if (!target || !href || !checkRouteAccess(target, getSession(), { preview }).allowed) return []
    const current = route.code === code
    return [element('a', { className: 'approval-navigation__item', attrs: { href: href(target.path), ...(current ? { 'aria-current': 'page' } : {}) } }, [
      element('strong', { text: title }), element('span', { text: description }),
    ])]
  }))
}
