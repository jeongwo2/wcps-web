/**
 * @fileName menu-preview-service.js
 * @description 사용자 검색과 실제 로그인 시 노출되는 관리자 메뉴 조회를 제공한다.
 * @사용처 pages/amm/menu-auth-screen.js
 * @연계API system/users, admin/users/{userId}/menus
 */
import { createUserApi } from '../users/user-api.js'
import { unwrapApiResponse } from '../../common/api-response.js'

function dataOf(response, message) {
  return unwrapApiResponse(response, message, { strict: true })
}

/** @param {Object} options 공통 request 함수와 AbortSignal @returns {Object} 메뉴 미리보기 서비스 */
export function createMenuPreviewService({ request, signal }) {
  if (typeof request !== 'function') throw new TypeError('공통 요청 함수가 필요합니다.')
  const usersApi = createUserApi(request)
  return {
    async searchUsers(keyword) {
      const word = String(keyword ?? '').trim()
      if (!word) throw new Error('이름 또는 로그인 ID를 입력해 주세요.')
      if (word.length > 50) throw new Error('검색어는 50자 이내로 입력해 주세요.')
      const result = dataOf(await usersApi.list({ keyword: word, page: 1, size: 20 }, signal), '사용자 목록을 조회하지 못했습니다.')
      if (!Array.isArray(result?.content) || !Number.isSafeInteger(result.totalCount) ||
          result.content.some((user) => !Number.isSafeInteger(user.userId) || user.userId <= 0 ||
            typeof user.userNm !== 'string' || typeof user.loginId !== 'string')) {
        throw new Error('사용자 목록 응답 형식이 올바르지 않습니다.')
      }
      return result
    },
    async previewMenus(userId) {
      if (!Number.isSafeInteger(Number(userId)) || Number(userId) <= 0) throw new TypeError('올바른 사용자를 선택해 주세요.')
      const menus = dataOf(await request(`admin/users/${encodeURIComponent(userId)}/menus`, { signal }),
        '사용자 메뉴를 조회하지 못했습니다.')
      if (!Array.isArray(menus) || menus.some((menu) =>
        typeof menu.name !== 'string' || typeof menu.code !== 'string' || typeof menu.type !== 'string' ||
        (menu.url !== null && typeof menu.url !== 'string'))) {
        throw new Error('사용자 메뉴 응답 형식이 올바르지 않습니다.')
      }
      return menus
    },
  }
}

/*
 * [코드 리뷰] 사용자 목록 API를 재사용하고 관리자 전용 메뉴 노출 API를 별도 서비스 경계로 둔다.
 * [초보자 핵심 개념] 메뉴 미리보기는 읽기 전용이며 실제 권한 판정은 서버에서 수행한다.
 */
