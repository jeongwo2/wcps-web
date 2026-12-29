/**
 * @fileName approval-detail.js
 * @description 결재 문서의 상세 내용과 결재선을 읽기 전용으로 표시한다.
 * @see box-wait.js, box-done.js
 * @중요기능 문서 정보, 결재선 처리 현황, 상태 배지
 * @dependencies ../../features/portal/portal-service.js, ../../common/dom.js
 *               ../../components/kit/screen-kit.js
 * @연계API 없음
 * @history 2026.11.14 결재 상세 공통 표시 신규 작성
 */
import { APPROVAL_STATUSES, APPROVAL_TYPES } from '../../features/portal/portal-service.js'
import { element } from '../../common/dom.js'
import { optionLabel } from '../../common/format.js'
import { badge, dataGrid } from '../../components/kit/screen-kit.js'

const DECISIONS = { APPROVE: '승인', REJECT: '반려' }

/**
 * @name statusBadge
 * @param {string} status - 결재 상태 코드
 * @returns {HTMLElement} 상태 배지
 */
export function statusBadge(status) {
  return badge(optionLabel(APPROVAL_STATUSES, status), status === 'REJECTED' ? 'is-important' : status === 'PROGRESS' ? 'status-LEAVE' : '')
}

/**
 * @name typeLabel
 * @param {string} type - 결재 유형 코드
 * @returns {string} 결재 유형 이름
 */
export const typeLabel = (type) => optionLabel(APPROVAL_TYPES, type)

/**
 * @name approvalDetail
 * @param {Object} row - 결재 문서
 * @returns {HTMLElement[]} 상세 표시 노드 목록(모든 값은 textContent 로 출력)
 */
export function approvalDetail(row) {
  /**
   * @description 상세 정보의 항목명과 표시값을 화면 요소로 묶는다.
   * @사용처 같은 파일의 approvalDetail().
   */
  const info = (name, value) => element('div', { className: 'form-field' }, [
    element('span', { className: 'form-field-label', text: name }),
    element('span', { className: 'form-field-value', text: value }),
  ])
  return [
    element('div', { className: 'detail-form-grid' }, [
      info('제목', row.title), info('유형', typeLabel(row.type)),
      info('기안자', row.drafterName), info('기안일', row.createdAt || row.arrivedAt || '-'),
    ]),
    element('p', { className: 'portal-body', text: row.content || '(내용 없음)' }),
    element('h3', { className: 'section-title', text: '결재선' }),
    dataGrid([
      { title: '순서', /**
         * @description 「순서」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 approvalDetail() 내부 dataGrid()의 render 옵션.
         */
        
         render: (step) => String(row.line.indexOf(step) + 1) },
      { title: '결재자', /**
         * @description 「결재자」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 approvalDetail() 내부 dataGrid()의 render 옵션.
         */
        
         render: (step) => step.name },
      { title: '처리', /**
         * @description 「처리」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 approvalDetail() 내부 dataGrid()의 render 옵션.
         */
        
         render: (step) => DECISIONS[step.decision] || '대기' },
      { title: '일자', /**
         * @description 「일자」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 approvalDetail() 내부 dataGrid()의 render 옵션.
         */
        
         render: (step) => step.at || '-' },
      { title: '의견', /**
         * @description 「의견」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 approvalDetail() 내부 dataGrid()의 render 옵션.
         */
        
         render: (step) => step.comment || '-' },
    ], row.line, { emptyText: '지정된 결재선이 없습니다.' }),
  ]
}

/*
 * [코드 리뷰]
 * - 기능: 결재 문서 상세 공통 표시. 흐름: row → 정보·본문·결재선 표.
 * - 개선점: 결재 이력(의견)이 길어지면 접기 UI 를 검토한다. TODO:[개선안]
 * [초보자 핵심 개념]
 * 1) 문서 본문은 textContent 로 출력해 XSS 를 막는다.
 * 2) 공통 표시 함수를 분리하면 대기함·완료함의 표시가 어긋나지 않는다.
 */
