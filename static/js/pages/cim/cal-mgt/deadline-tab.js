/**
 * @fileName deadline-tab.js
 * @description 공휴일 관리 [업무 마감일] 탭: 설계서의 목록 열·버튼 배치를 보여 주고, 서버 API(마감일 규칙·확정) 연결 전까지 조작 버튼은 이유와 함께 비활성으로 둔다.
 * @see 화면설계서 CIM_CAL_MGT 2-2 업무 마감일
 * @history 2026.12.27 신규 작성
 */
import { element } from '../../../common/dom.js'

const COLUMNS = ['선택', '마감 유형', '기준월', '생성 규칙', '규칙 계산일', '마감일', '확정', '조정 사유']
const ACTIONS = ['규칙으로 생성', '전체 재계산', '마감일 등록', '엑셀', '수정', '삭제', '확정']
const REASON = '업무 마감일 API가 아직 없어 사용할 수 없습니다.'

export function mountDeadlineTab({ panel }) {
  const disabled = (text) => element('button', { className: 'button button-secondary', text, attrs: { type: 'button', disabled: '', title: REASON } })
  panel.append(
    element('section', { className: 'panel' }, [
      element('p', { className: 'notice', text: `${REASON} 서버 기능이 확정되면 이 목록에 마감일이 표시됩니다.`, attrs: { role: 'status' } }),
      element('div', { className: 'toolbar-group' }, [element('h2', { text: '총 0건' }), ...ACTIONS.map(disabled)]),
      element('div', { className: 'table-scroll table-frame' }, [element('table', { className: 'simple-table compact-table' }, [
        element('thead', {}, [element('tr', {}, COLUMNS.map((title) => element('th', { text: title, attrs: { scope: 'col' } })))]),
        element('tbody', {}, [element('tr', {}, [element('td', { className: 'empty-cell', text: '등록된 업무 마감일이 없습니다.', attrs: { colspan: String(COLUMNS.length) } })])]),
      ])]),
      element('p', { className: 'muted', text: '* 규칙 계산일과 마감일이 다르면 조정 사유를 적습니다. 휴일이 바뀌어 다시 볼 행에는 [재계산 필요]를 표시합니다.' }),
    ]),
  )
}
