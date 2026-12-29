/**
 * @fileName loading.js
 * @description 중첩 작업의 표시 횟수를 관리해 다른 작업이 끝나기 전에 화면 차단이 해제되지 않게 한다.
 * @dependencies 로컬 jQuery BlockUI 모듈
 */
let depth = 0
let jquery

/**
 * @description 진행 중인 작업 수를 늘리고 필요한 경우 로딩 차단을 표시한다.
 * @사용처 외부 호출용 내보내기. [확인 필요] static/js 내부의 직접 호출은 확인되지 않음.
 */
export async function show(text = '처리 중입니다.') {
  depth++
  try {
    jquery ??= (await import('../../../vendor/jquery-blockui/jquery.blockUI.min.js')).default
    if (!depth) return
    const message = document.createElement('p')
    message.textContent = text
    message.setAttribute('role', 'status')
    jquery.blockUI({ message, baseZ: 2000 })
  } catch (error) { depth = Math.max(0, depth - 1); throw error }
}
/**
 * @description 작업 수를 줄이고 남은 작업이 없으면 로딩 차단을 해제한다.
 * @사용처 외부 호출용 내보내기. [확인 필요] static/js 내부의 직접 호출은 확인되지 않음.
 */
export function hide() {
  depth = Math.max(0, depth - 1)
  if (!depth) jquery?.unblockUI()
}

/*
 * [코드 리뷰]
 * - 기능: 화면 차단(BlockUI)을 show/hide 로 제어한다. depth 카운터로 작업이 겹쳐도 마지막 작업이 끝나야 차단이 풀린다.
 * - 개선점: 호출부는 try / finally 로 hide 를 보장한다. 호출하지 않으면 화면이 계속 차단된다.
 * [초보자 핵심 개념]
 * 1) 참조 횟수(카운터): show 때 +1, hide 때 -1 하여 0 이 될 때만 해제한다.
 * 2) finally: 성공·실패와 무관하게 마지막에 반드시 실행되는 블록.
 */
