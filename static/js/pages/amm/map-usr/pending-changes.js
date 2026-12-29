/**
 * @fileName pending-changes.js
 * @description 사용자별 권한 화면의 "저장 전 변경" 보관소. 추가·연장·회수를 모아 두었다가 [저장] 때 한꺼번에 반영한다.
 * @see 화면설계서 AMM_MAP_USR ⑤ 개인 예외 역할, ⑦ 하단 바(변경 N건)
 * @history 2026.12.25 신규 작성
 */

export const CHANGE_TYPE = Object.freeze({ ADD: 'ADD', EXTEND: 'EXTEND', REVOKE: 'REVOKE' })
const TYPE_LABEL = Object.freeze({ ADD: '부여', EXTEND: '연장', REVOKE: '회수' })

/** 저장 전 변경 목록을 만든다. (화면이 열려 있는 동안만 메모리에 유지) */
export function createPendingChanges() {
  let items = []
  let nextKey = 1

  return {
    /** 변경 1건 추가. 같은 권한(grantId)에 대한 이전 연장·회수는 새 것으로 바꾼다. */
    add(change) {
      if (change.grantId) items = items.filter((item) => item.grantId !== change.grantId)
      items.push({ ...change, key: nextKey++ })
    },
    /** 저장 확인창에서 고친 기간·범위·사유를 같은 변경 건에 덮어쓴다(새 건을 만들지 않는다). */
    update(key, patch) { items = items.map((item) => (item.key === key ? { ...item, ...patch } : item)) },
    /** [되돌리기]: 변경 1건 취소 */
    undo(key) { items = items.filter((item) => item.key !== key) },
    clear() { items = [] },
    all: () => [...items],
    count: () => items.length,
    ofGrant: (grantId) => items.find((item) => item.grantId === grantId),
    addsOf: (empNo) => items.filter((item) => item.type === CHANGE_TYPE.ADD && item.empNo === empNo),
    /** 하단 줄 문구: "부여 1, 연장 1, 회수 1" */
    typeCounts() {
      return Object.keys(TYPE_LABEL).map((type) => [type, items.filter((item) => item.type === type).length]).filter(([, count]) => count > 0)
        .map(([type, count]) => `${TYPE_LABEL[type]} ${count}`).join(', ')
    },
    /** 저장 완료 문구: "추가 1건, 연장 1건, 회수 1건을 저장했습니다." */
    summary() {
      const parts = Object.keys(TYPE_LABEL)
        .map((type) => [type, items.filter((item) => item.type === type).length])
        .filter(([, count]) => count > 0)
        .map(([type, count]) => `${TYPE_LABEL[type]} ${count}건`)
      return `${parts.join(', ')}을 저장했습니다.`
    },
  }
}
