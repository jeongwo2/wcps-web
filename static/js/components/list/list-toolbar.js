/**
 * @fileName list-toolbar.js
 * @description 목록 건수·전체 작업·선택 작업을 한 행에 배치하고 일괄 저장은 하단에 둔다.
 * @주의 기존 노드를 이동하므로 버튼 이벤트·비활성 상태·업무 처리는 각 화면에 유지된다.
 */
import { element } from '../../common/dom.js'

/**
 * @description 목록 제목과 전체·선택 작업을 공통 도구 모음으로 배치한다.
 * @사용처 components/kit/admin-kit.js, pages/cim/cal-mgt-screen.js, pages/cim/code-mgt-screen.js에서 가져와
 * 사용.
 */
export function standardizeListToolbar(section, { total, actions = [], selected, selection = [], commit = [], remove = [] } = {}) {
  const heading = section.querySelector(':scope > .panel-heading')
  const title = heading.querySelector('h2')
  section.classList.add('list-panel')
  heading.classList.add('list-panel__heading')
  const selectionCount = selected || element('span', { text: '선택 0건', attrs: { 'aria-live': 'polite' } })
  const hasSelectionActions = selection.length > 0
  const summary = element('div', { className: 'list-panel__summary' }, [
    title,
    ...(total ? [total] : []),
    ...(selected || hasSelectionActions ? [selectionCount] : []),
  ])
  const listActions = element('div', {
    className: 'list-panel__actions',
    attrs: { role: 'group', 'aria-label': `${title.textContent} 작업` },
  }, [...actions, ...selection])
  heading.replaceChildren(summary, listActions)
  if (commit.length) {
    commit.at(-1).classList.add('button')
    commit.at(-1).classList.remove('button-secondary')
    section.append(element('div', { className: 'list-panel__commit', attrs: { role: 'group', 'aria-label': `${title.textContent} 변경 저장` } }, commit))
  }
  remove.forEach((node) => node?.remove())
  return { /**
     * @description 선택 건수를 도구 모음에 반영해 선택 작업의 현재 대상을 알린다.
     * @사용처 pages/cim/cal-mgt-screen.js의 updateButtons(), pages/uom/emp-mgt-screen.js의
     * updateSelection() → 반환 객체의 setSelectedCount().
     */
    
     setSelectedCount(count, unit = '건') { selectionCount.textContent = `선택 ${count}${unit}` } }
}

/*
 * [코드 리뷰]
 * - 기능: 목록 패널 머리글에 제목·건수·작업 버튼을 한 줄로 배치하고,
 *   일괄 저장 버튼은 하단에 둔다. 선택 건수 갱신 함수를 반환한다.
 * - 데이터 흐름: section(.panel-heading) + 버튼 배열 → 머리글 재구성 → { setSelectedCount }.
 * - 개선점: 머리글 구조(.panel-heading, h2)가 없으면 오류가 난다. 호출 화면 마크업과 계약을 함께 유지한다.
 * [초보자 핵심 개념]
 * 1) DOM 이동: 이미 있는 요소를 다른 부모에 append/replaceChildren 하면 복사가 아니라 이동이 된다.
 * 2) aria-live="polite": 선택 건수가 바뀌면 화면낭독기가 알려 주게 하는 속성.
 */
