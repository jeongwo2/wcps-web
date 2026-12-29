/**
 * @fileName dashboard-api.js
 * @description 기간별 요약 요청과 관리자·개발자 집계 요청을 분리하고 응답을 검증한다.
 * @see dashboard.js
 * @중요기능 기간 검증, 미리보기 요약 제공, 역할별 집계 응답의 필수 숫자 검사
 * @dependencies ../../pages/das/dashboard-sample-data.js
 * @연계API admin/dashboard, dashboard/admin, dashboard/developer
 * @history 2026.11.14 조회 계약과 미리보기 주석 정리
 */
import { dashboardSample } from '../../pages/das/dashboard-sample-data.js'

// 조회 기간 코드: 최근 7일, 30일 또는 90일.
export const dashboardPeriods = Object.freeze(['7d', '30d', '90d'])

/**
 * @description 대시보드 조회 기간이 허용된 기간 코드인지 검사한다.
 * @사용처 같은 파일의 summary(), loadDashboard().
 */
function assertPeriod(period) {
  if (!dashboardPeriods.includes(period)) throw new TypeError('지원하지 않는 조회 기간입니다.')
}

/**
 * @name createDashboardApi
 * @param {Function} request - 공통 HTTP 요청 함수
 * @returns {Object} 대시보드 요약 요청 함수
 * @throws {TypeError} 공통 요청 함수가 아닌 경우
 */
export function createDashboardApi(request) {
  if (typeof request !== 'function') throw new TypeError('공통 요청 함수가 필요합니다.')
  return {
    /**
     * @description 허용된 대시보드 기간 코드로 요약 API를 요청한다.
     * @사용처 createDashboardApi()에서 반환하는 객체의 summary() 호출부.
     */
    summary(period, signal) {
      assertPeriod(period)
      return request(`admin/dashboard?period=${encodeURIComponent(period)}`, { signal })
    },
  }
}

/**
 * @name loadDashboard
 * @param {Object} [options] - 요청 함수, 미리보기 여부, 조회 기간과 취소 신호
 * @returns {Promise<Object>} 대시보드 응답 또는 미리보기 데이터
 * @throws {TypeError} 지원하지 않는 조회 기간인 경우
 */
export async function loadDashboard({ request, preview = false, period = '7d', signal } = {}) {
  assertPeriod(period)
  if (preview) return dashboardSample
  return createDashboardApi(request).summary(period, signal)
}

/** 역할별 집계 응답의 필수 값이 빠지면 빈 현황으로 오인하지 않도록 오류를 반환한다. */
export async function loadRoleMetrics({ request, variant, signal }) {
  if (typeof request !== 'function') throw new TypeError('공통 요청 함수가 필요합니다.')
  const keys = variant === 'admin'
    ? ['totalUsers', 'activeUsers', 'lockedUsers', 'todayUniqueUsers']
    : variant === 'operations'
      ? ['todayErrors', 'openErrors', 'failedBatches']
      : null
  if (!keys) throw new TypeError('지원하지 않는 대시보드 유형입니다.')
  const response = await request(`dashboard/${variant === 'admin' ? 'admin' : 'developer'}`, { signal })
  const data = response?.data
  if (response?.success !== true || !data || keys.some((key) => !Number.isSafeInteger(data[key]) || data[key] < 0)) {
    throw new Error('운영 현황 응답을 확인할 수 없습니다.')
  }
  return data
}
