/**
 * @fileName prof-auth-screen.js
 * @description 내가 보유한 역할·권한과 최근 접속 이력을 조회한다.
 * @see 나의 업무 > 내 권한 접속 이력 (MYW_PROF_AUTH)
 * @중요기능 역할·권한 목록 표시, 접속 이력 페이징 조회
 * @dependencies ../../features/portal/portal-service.js, ../../common/dom.js
 *               ../../components/kit/screen-kit.js
 * @연계API 없음; 미리보기 서비스(운영 API 미연결 시 안내 오류)
 * @history 2026.11.14 화면 신규 구현
 */
import { createPortalService } from '../../features/portal/portal-service.js'
import { element } from '../../common/dom.js'
import { badge, createFeedback, dataGrid, pageHeader, renderPagination } from '../../components/kit/screen-kit.js'

/**
 * @name mount
 * @param {Object} options - 컨테이너, 미리보기 여부, 취소 신호와 라우트
 * @returns {Function} 화면 종료 시 사용하는 정리 함수
 */
export function mount({ container, preview, signal, route, request }) {
  const service = createPortalService({ preview, request, signal })
  const feedback = createFeedback()
  const state = { page: 1, size: 20 }
  let disposed = false
  let loadVersion = 0

  const roleList = element('ul', { className: 'portal-chip-list', attrs: { 'aria-label': '보유 역할' } })
  const permissionList = element('ul', { className: 'portal-chip-list', attrs: { 'aria-label': '보유 권한' } })
  const historyBox = element('div')
  const historyCount = element('p', { className: 'muted', attrs: { role: 'status' } })
  const pagerBox = element('div', { className: 'list-footer' })

  container.append(element('div', { className: 'portal-page' }, [
    ...pageHeader(route, '내게 부여된 역할과 권한, 최근 접속 이력을 확인합니다.', preview),
    feedback.node,
    element('section', { className: 'panel' }, [element('div', { className: 'panel-heading' }, [element('h2', { text: '보유 역할' })]), roleList]),
    element('section', { className: 'panel' }, [element('div', { className: 'panel-heading' }, [element('h2', { text: '보유 권한' })]), permissionList]),
    element('section', { className: 'panel' }, [element('div', { className: 'panel-heading' }, [element('h2', { text: '최근 접속 이력' })]), historyCount, historyBox, pagerBox]),
  ]))

  /**
   * @description 문자열 목록을 상태 배지로 만들고 빈 목록이면 안내 문구를 표시한다.
   * @사용처 같은 파일의 load().
   */
  const chips = (values, empty) => (values.length
    ? values.map((value) => element('li', {}, [badge(value)]))
    : [element('li', { className: 'muted', text: empty })])

  /**
   * @description 내 접속 이력을 현재 페이지로 조회하고 목록·페이지 정보를 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, load().
   */
  async function loadHistory() {
    const current = ++loadVersion
    try {
      const result = await service.listAccessHistory({ page: state.page, size: state.size })
      if (disposed || signal?.aborted || current !== loadVersion) return
      // 서버 페이징은 건수만 필요하므로 전체 이력 수만큼 빈 배열을 만들지 않는다.
      const info = { page: state.page, totalPages: Math.max(1, Math.ceil(result.totalCount / state.size)), total: result.totalCount }
      historyCount.textContent = `전체 ${result.totalCount}건`
      historyBox.replaceChildren(dataGrid([
        { title: '접속 일시', /**
           * @description 「접속 일시」 열의 표시값 또는 DOM 요소를 만든다.
           * @사용처 loadHistory() 내부 dataGrid()의 render 옵션.
           */
          
           render: (row) => row.at },
        { title: '접속 IP', /**
           * @description 「접속 IP」 열의 표시값 또는 DOM 요소를 만든다.
           * @사용처 loadHistory() 내부 dataGrid()의 render 옵션.
           */
          
           render: (row) => row.ip },
        { title: '브라우저·OS', /**
           * @description 「브라우저·OS」 열의 표시값 또는 DOM 요소를 만든다.
           * @사용처 loadHistory() 내부 dataGrid()의 render 옵션.
           */
          
           render: (row) => row.agent },
        { title: '결과', /**
           * @description 「결과」 열의 표시값 또는 DOM 요소를 만든다.
           * @사용처 loadHistory() 내부 dataGrid()의 render 옵션.
           */
          
           render: (row) => badge(row.result, row.result === '실패' ? 'is-important' : '') },
      ], result.content, { caption: '최근 접속 이력' }))
      renderPagination(pagerBox, { ...info, size: state.size }, (page) => {
        state.page = page
        void loadHistory()
      }, (size) => {
        state.size = size
        state.page = 1
        void loadHistory()
      }, signal, { className: 'pagination-footer list-footer', ariaLabel: '접속 이력 페이지' })
    } catch (error) {
      if (!disposed && !signal?.aborted && current === loadVersion) feedback.show(error.message, true)
    }
  }

  /**
   * @description 현재 조회 조건으로 데이터를 읽고 목록·상세·오류 상태를 갱신한다.
   * @사용처 같은 파일의 mount().
   */
  async function load() {
    try {
      const authorities = await service.listAuthorities()
      if (disposed) return
      roleList.replaceChildren(...chips(authorities.roles, '부여된 역할이 없습니다.'))
      permissionList.replaceChildren(...chips(authorities.permissions, '부여된 권한이 없습니다.'))
    } catch (error) {
      if (!disposed) feedback.show(error.message, true)
      return
    }
    await loadHistory()
  }

  void load()
  return () => { disposed = true; loadVersion++ }
}

/*
 * [코드 리뷰]
 * - 기능: 보유 역할·권한과 접속 이력 조회. 흐름: listAuthorities → 칩 표시, listAccessHistory → 표·페이징.
 * - 개선점: 권한은 세션 값을 사용한다. 서버 권한과 어긋나지 않도록 로그인 응답을 기준으로 유지한다. TODO:[개선안]
 * [초보자 핵심 개념]
 * 1) 권한 표시는 안내용이다. 실제 접근 통제는 서버가 한다.
 * 2) 서버 페이징은 totalCount 와 page 로 쪽 이동을 계산한다.
 */
