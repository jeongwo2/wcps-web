/**
 * @fileName screen-kit.js
 * @description 일반사용자 화면이 공통으로 쓰는 머리말·피드백·표·페이징·배지를 제공한다.
 * @see pages/myw, pages/apr, pages/cmn, pages/doc, pages/cdv 화면
 * @중요기능 화면 머리말, 상태 안내, 텍스트 기반 표, 클라이언트 페이징
 * @dependencies ../common/dom.js, ./button.js, ../common/date.js
 * @연계API 없음
 * @history 2026.11.21 페이지 번호 보정 기준을 내부 함수로 통합
 * @history 2026.11.18 전 화면·분할 목록·팝업의 공통 중앙 페이징 배치 적용
 */
import { element } from '../../common/dom.js'
import { actionButton } from '../form/button.js'

export const PAGE_SIZE_OPTIONS = Object.freeze([10, 20, 50, 100])

/**
 * @name pageHeader
 * @param {Object} route - 화면 정의(title)
 * @param {string} description - 화면 설명
 * @param {boolean} preview - 미리보기 여부
 * @returns {HTMLElement[]} 제목·설명과 미리보기 안내 요소
 */
export function pageHeader(route, description, preview = false) {
  const nodes = [
    element('div', { className: 'management-heading' }, [
      element('div', {}, [
        element('h1', { className: 'page-title-visually-hidden', text: route?.title || '', attrs: { tabindex: '-1' } }),
        element('p', { className: 'page-description', text: description }),
      ]),
    ]),
  ]
  if (preview) {
    nodes.push(element('p', { className: 'notice', text: '미리보기 데이터입니다. 변경 내용은 현재 브라우저 화면에서만 유지됩니다.' }))
  }
  return nodes
}

/**
 * @name applyFeedback
 * @description 이미 화면에 있는 피드백 노드에 문구·오류 상태를 반영한다. 빈 문구면 숨긴다.
 * @param {HTMLElement} node - 피드백 영역
 * @param {string} [message] - 표시 문구(textContent 로만 삽입)
 * @param {boolean} [isError] - true 면 role=alert + is-error, 아니면 role=status
 * @returns {void}
 * @사용처 createFeedback().show, 화면이 자체 피드백 노드를 가진 경우의 report()
 */
export function applyFeedback(node, message = '', isError = false) {
  node.textContent = message
  node.hidden = !message
  node.classList.toggle('is-error', isError)
  // 오류는 즉시 낭독(alert), 일반 안내는 대기 후 낭독(status)한다.
  node.setAttribute('role', isError ? 'alert' : 'status')
}

/**
 * @name createFeedback
 * @description 조회·저장 결과를 스크린 리더에도 전달되는 영역으로 표시한다.
 * @returns {Object} node 와 show(message, isError) 함수
 */
export function createFeedback() {
  const node = element('p', { className: 'feedback feedback-banner', attrs: { role: 'status', hidden: '' } })
  return {
    node,
    /**
     * @description 피드백 문구와 오류·정상 표시 상태를 갱신한다.
     * @사용처 components/kit/admin-kit.js의 load(), components/kit/admin-kit.js의 이벤트·목록 콜백 → 반환 객체의 show().
     */
    show(message = '', isError = false) {
      applyFeedback(node, message, isError)
    },
  }
}

/**
 * @name badge
 * @param {string} text - 배지 문자열
 * @param {string} [tone] - is-important 등 추가 클래스
 * @returns {HTMLElement} 상태 배지
 */
export function badge(text, tone = '') {
  return element('span', { className: `status-badge ${tone}`.trim(), text })
}

/**
 * @name dataGrid
 * @description 열 정의의 render 결과(문자열 또는 노드)를 안전하게 표에 채운다.
 * @param {Object[]} columns - title 과 render(row) 를 가진 열 정의
 * @param {Object[]} rows - 표시할 행
 * @param {Object} [options] - caption, emptyText, selectedKey, rowKey
 * @returns {HTMLElement} 스크롤 영역을 포함한 표
 * @throws {TypeError} 열 정의 또는 행이 배열이 아닌 경우
 */
export function dataGrid(columns, rows, { caption, emptyText = '조회된 데이터가 없습니다.', rowKey, selectedKey } = {}) {
  if (!Array.isArray(columns) || !Array.isArray(rows)) throw new TypeError('열 정의와 행 데이터는 배열이어야 합니다.')
  const alignClass = (title) => {
    const name = String(title || '')
    if (/금액|수량|잔여|합계/.test(name)) return 'align-right'
    if (/번호|No|코드|상태|일자|기간|구분|선택/.test(name)) return 'align-center'
    if (/관리|처리|액션/.test(name)) return 'align-center management-column'
    return 'align-left'
  }
  const head = element('tr', {}, columns.map((column) => element('th', { className: alignClass(column.title), text: column.title, attrs: { scope: 'col' } })))
  const body = element('tbody')
  if (!rows.length) {
    body.append(element('tr', {}, [element('td', { className: 'empty-cell', text: emptyText, attrs: { colspan: columns.length } })]))
  }
  rows.forEach((row) => {
    const tr = element('tr')
    if (rowKey && selectedKey !== undefined && rowKey(row) === selectedKey) tr.classList.add('is-selected')
    columns.forEach((column) => {
      const value = column.render(row)
      const cell = element('td', { className: [column.className, alignClass(column.title)].filter(Boolean).join(' ') })
      if (value instanceof globalThis.Node) cell.append(value)
      else cell.textContent = value ?? ''
      tr.append(cell)
    })
    body.append(tr)
  })
  const table = element('table', { className: 'simple-table compact-table' }, [
    ...(caption ? [element('caption', { text: caption })] : []),
    element('thead', {}, [head]),
    body,
  ])
  const selectionIndex = columns.findIndex((column) => column.title === '선택')
  if (selectionIndex === 0) {
    table.classList.add('selection-grid')
    table.style.setProperty('--selection-data-columns', String(Math.max(1, columns.length - 1)))
  }
  return element('div', { className: 'table-scroll table-frame' }, [table])
}

/**
 * @name paginate
 * @param {Array} items - 전체 목록
 * @param {number} page - 1부터 시작하는 쪽 번호
 * @param {number} size - 쪽당 건수
 * @returns {Object} 현재 쪽 항목, 보정된 쪽 번호와 전체 쪽 수
 */
export function paginate(items, page, size) {
  const totalPages = Math.max(1, Math.ceil(items.length / size))
  const current = Math.min(Math.max(1, page), totalPages)
  return { items: items.slice((current - 1) * size, current * size), page: current, totalPages, total: items.length }
}

/**
 * @description 현재 페이지 주변에 표시할 페이지 번호 범위를 계산한다.
 * @사용처 같은 파일의 pager().
 */
export function getPageWindow(page, totalPages, windowSize = 5) {
  const { page: currentPage, totalPages: pageCount } = normalizePageInfo(page, totalPages)
  const count = Number.isFinite(windowSize) ? Math.max(1, Math.floor(windowSize)) : 5
  const start = Math.max(1, Math.min(currentPage - Math.floor(count / 2), pageCount - count + 1))
  const end = Math.min(pageCount, start + count - 1)
  return Array.from({ length: end - start + 1 }, (_, index) => start + index)
}

/**
 * @description 페이지 번호와 전체 쪽 수를 같은 기준으로 보정한다. 비정상 값은 첫 페이지로 표시한다.
 * @param {number} page - 요청한 페이지 번호
 * @param {number} totalPages - 전체 쪽 수
 * @returns {Object} 1 이상의 정수로 보정한 page, totalPages
 * @사용처 같은 파일의 getPageWindow(), pager(). 외부 호출 계약은 변경하지 않는다.
 */
function normalizePageInfo(page, totalPages) {
  const pageCount = Number.isFinite(totalPages) ? Math.max(1, Math.floor(totalPages)) : 1
  const currentPage = Number.isFinite(page) ? Math.min(Math.max(1, Math.floor(page)), pageCount) : 1
  return { page: currentPage, totalPages: pageCount }
}

/**
 * @name pager
 * @param {Object} info - paginate 결과
 * @param {Function} onPage - 쪽 이동 시 호출할 함수
 * @param {AbortSignal} signal - 화면 종료 시 이벤트 해제 신호
 * @param {Object} options - 접근성 라벨과 화면별 CSS 클래스
 * @returns {HTMLElement} 페이지 이동 영역
 */
export function pager(info, onPage, signal, { ariaLabel = '페이지 이동', className = 'pagination' } = {}) {
  if (!info || typeof onPage !== 'function') throw new TypeError('페이지 정보와 이동 동작이 필요합니다.')
  const { page, totalPages } = normalizePageInfo(info.page, info.totalPages)
  const nav = element('nav', { className: `${className} wcps-pagination`, attrs: { 'aria-label': ariaLabel } })
  /**
   * @description 페이지 이동 대상과 비활성·현재 페이지 상태를 가진 버튼을 만든다.
   * @사용처 같은 파일의 pager(), 이벤트·목록 콜백.
   */
  const make = (label, target, disabled, current = false) => {
    return actionButton(label, () => onPage(target), {
      signal,
      className: `button pagination-button${current ? ' is-current' : ''}`,
      attrs: {
        ...(disabled ? { disabled: '' } : {}),
        ...(current ? { 'aria-current': 'page' } : {}),
        'data-page': String(target),
      },
    })
  }
  nav.append(make('처음', 1, page <= 1), make('이전', page - 1, page <= 1))
  getPageWindow(page, totalPages).forEach((number) =>
    nav.append(make(String(number), number, false, number === page)),
  )
  nav.append(
    make('다음', page + 1, page >= totalPages),
    make('마지막', totalPages, page >= totalPages),
  )
  return nav
}

/**
 * @description 계산된 페이지 이동 내비게이션을 지정 컨테이너에 반영한다.
 * @사용처 외부 호출용 내보내기. [확인 필요] static/js 내부의 직접 호출은 확인되지 않음.
 */
export function renderPager(container, info, onPage, signal, options) {
  const nav = pager(info, onPage, signal, options)
  container.className = nav.className
  container.setAttribute('aria-label', nav.getAttribute('aria-label'))
  container.replaceChildren(...nav.childNodes)
}

/**
 * @name renderPagination
 * @description 공통 페이지 크기 선택과 페이지 이동 컨트롤을 렌더링한다.
 * @param {HTMLElement} container - 페이지 푸터 컨테이너
 * @param {Object} info - 현재 page, totalPages, size
 * @param {Function} onPage - 페이지 이동 시 호출할 함수
 * @param {Function} onPageSize - 페이지 크기 변경 시 호출할 함수
 * @param {AbortSignal} signal - 화면 종료 시 이벤트 해제 신호
 * @param {Object} options - 접근성 라벨, CSS 클래스와 허용 페이지 크기
 * @returns {void}
 * @throws {TypeError} 페이지 정보나 허용 페이지 크기가 올바르지 않은 경우
 */
export function renderPagination(container, info, onPage, onPageSize, signal, { ariaLabel = '페이지 이동', className = 'pagination-footer', pageSizes = PAGE_SIZE_OPTIONS } = {}) {
  if (typeof onPageSize !== 'function') throw new TypeError('페이지 크기 변경 동작이 필요합니다.')
  if (!Array.isArray(pageSizes) || pageSizes.length === 0 || !pageSizes.every((size) => Number.isInteger(size) && size > 0)) {
    throw new TypeError('페이지 크기 선택지는 양의 정수 배열이어야 합니다.')
  }
  const size = pageSizes.includes(info?.size) ? info.size : pageSizes[0]
  const selector = element('select', {
    className: 'form-control pagination-size-select',
    attrs: { 'aria-label': '페이지당 표시 건수' },
  }, pageSizes.map((value) => element('option', {
    text: `${value}건`,
    attrs: { value: String(value) },
  })))
  selector.value = String(size)
  selector.addEventListener('change', () => onPageSize(Number(selector.value)), { signal })
  const sizeControl = element('label', { className: 'pagination-size-control' }, [
    element('span', { text: '페이지당' }),
    selector,
  ])
  const navigation = pager(info, onPage, signal, { ariaLabel })
  const containerClasses = new Set(['pagination-footer', 'wcps-pagination-footer', ...String(className).split(/\s+/).filter(Boolean)])
  container.className = [...containerClasses].join(' ')
  // 실제 푸터 너비를 기준으로 배치해 분할 목록·팝업에서도 이동 버튼 중심을 동일하게 유지한다.
  container.replaceChildren(element('div', { className: 'wcps-pagination__layout' }, [sizeControl, navigation]))
}

/** 기존 화면의 import 경로를 유지한다. 날짜 계산 구현은 DOM과 분리된 common/date.js가 담당한다. */
export { toDateKey, todayKey } from '../../common/date.js'

/*
 * [코드 리뷰]
 * - 기능: 일반사용자·관리자 화면 공통 UI. 흐름: pageHeader·dataGrid·pager 를 각 화면이 조립.
 * - 개선점: 표가 커지면 가상 스크롤을 검토한다. TODO:[개선안]
 * [초보자 핵심 개념]
 * 1) dataGrid 는 셀 값을 textContent 로 넣어 XSS 를 막고, Node 는 호출자가 책임진다.
 * 2) 클라이언트 페이징은 소량 데이터에만 쓰고 대량은 서버 페이징을 쓴다.
 */
