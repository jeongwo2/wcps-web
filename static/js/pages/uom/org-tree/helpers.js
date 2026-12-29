/**
 * @fileName helpers.js
 * @description 부서 관리(UOM_DEPT_MGT) 화면의 여러 파일이 함께 쓰는 작은 도우미와 상수.
 * @see 조직·사용자 관리 > 조직·부서 관리 (UOM_DEPT_MGT)
 * @dependencies common/dom.js, components/form/form-field.js
 * @history 2026.12.25 org-tree-screen.js 를 org-tree/ 폴더로 분리
 */
import { formInput } from '../../../components/form/form-field.js'

/** 부서 코드 형식: D + 숫자 4자리 (서버 DepartmentBaseRequest.DEPT_CODE_REGEX 와 같아야 한다). */
export const DEPT_CODE_PATTERN = /^D\d{4}$/

/** 부서 설명 최대 글자 수 (설계서 UOM_DEPT_MGT ④). */
export const DEPT_DESC_MAX_LENGTH = 200

/** 소속원 목록·선택 팝업에서 코드값을 화면 문구로 바꾸는 표. */
export const LABELS = {
  PRIMARY: '원소속',
  CONCURRENT: '겸직',
  ACTIVE: '정상',
  RETIRED: '퇴사',
  ON_LEAVE: '휴직',
  LOCKED: '잠금',
  DORMANT: '휴면',
  EXTERNAL: '외부 계정',
  UNISSUED: '계정 미발급',
}

/**
 * 트리(자식 배열 포함)를 1차원 배열로 펼친다.
 * @param {Array} nodes - 부서 트리 노드 목록
 * @returns {Array} 모든 노드(자신 + 하위 전체)
 */
export const flatten = (nodes) => nodes.flatMap((node) => [node, ...flatten(node.children || [])])

/**
 * 이 화면 전용 입력 필드를 만든다. id 앞에 `dept-` 를 붙여 다른 화면과 겹치지 않게 한다.
 * @param {string} id - id 뒷부분
 * @param {string} type - input type
 * @param {Object} attrs - 추가 속성
 */
export const field = (id, type = 'text', attrs = {}) => formInput(type, { id: `dept-${id}`, attrs })

/** 라디오 묶음은 공통 모듈(components/form/form-field.js)을 그대로 쓴다. */
export { radioGroupControl as radioGroup } from '../../../components/form/form-field.js'
