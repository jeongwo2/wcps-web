/** 기존 등록·수정 주소도 동일 상세 팝업을 사용한다. */
import { element } from '../../common/dom.js'
import { createUserWorkspaceService } from '../../features/users/user-workspace-service.js'
import { createUserDetailPopup } from './user-detail-popup.js'

export function mount(context) {
  const { container, route, request, preview, signal, navigate } = context
  const lifecycle = new AbortController()
  const service = createUserWorkspaceService({ request, preview, signal: lifecycle.signal })
  const base = route?.group === 'UAM' ? '/admin/uam/user-mgt' : '/admin/uom/user-mgt'
  const id = route.code.endsWith('_EDIT') ? Number(new URLSearchParams(window.location.search).get('id')) : null
  container.append(element('h1', { text: route.title }))
  if (route.code.endsWith('_EDIT') && (!Number.isSafeInteger(id) || id < 1)) { container.append(element('p', { text: '수정할 사용자 ID를 확인해 주세요.', attrs: { role: 'alert' } })); return () => lifecycle.abort() }
  const popup = createUserDetailPopup({ container, service, signal: lifecycle.signal, onClosed: () => { if (navigate) navigate(base); else window.location.assign(base) } })
  void popup.open(id)
  const dispose = () => { popup.dispose(); lifecycle.abort() }
  signal?.addEventListener('abort', dispose, { once: true })
  return dispose
}
