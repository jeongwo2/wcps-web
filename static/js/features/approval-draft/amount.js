/**
 * @fileName amount.js
 * @description 기안 작성의 금액 입력 해석: "240만", "1.5억", "2,400,000" 을 원 단위 숫자로 바꾼다.
 * @see pages/apr/req-sub-screen.js, 설계서 APR_REQ_SUB 3.3 UX-02
 * @중요기능 만·억·쉼표 혼합 입력 해석
 * @history 2026.12.28 신규 작성
 */
const UNITS = { 억: 100000000, 만: 10000 }

/**
 * @param {string} text - 사용자가 입력한 금액
 * @returns {number|null} 원 단위 금액. 해석할 수 없으면 null
 */
export function parseAmount(text) {
  const value = String(text).replace(/[,\s원]/g, '')
  const match = /^(?:(\d+(?:\.\d+)?)억)?(?:(\d+(?:\.\d+)?)만)?(\d*)$/.exec(value)
  if (!value || !match) return null
  const [, eok, man, rest] = match
  return Math.round(Number(eok || 0) * UNITS.억 + Number(man || 0) * UNITS.만 + Number(rest || 0))
}
