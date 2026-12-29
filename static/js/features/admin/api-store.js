/**
 * @fileName api-store.js
 * @description 관리자 목록 화면(admin-kit mountRecordScreen)이 서버 API 로 조회·등록·수정·삭제하는 저장소를 만든다.
 * @see admin-kit.js, pages/oam/*.js, pages/amm/hist-*.js, pages/cim/sys-cfg.js, msg-mgt.js
 * @중요기능 검색 조건 변환(화면 이름 → 서버 파라미터), 응답 행 변환, 저장·삭제 요청 본문 변환, 서버 오류 메시지 노출
 * @dependencies 공통 HTTP 요청 함수
 * @연계API 호출 화면이 넘기는 path (예: operation/error-logs, master/system-configs, master/messages)
 * @history 2026.11.15 이력 조회용 log-store.js 로 신규 작성
 * @history 2026.11.15 api-store.js 로 이름 변경, 등록·수정·삭제 지원 추가
 */
import { createApiCall } from '../../common/api-response.js'

/** 서버 PageCondition.MAX_SIZE. 한 번에 가져오는 최신 건수 상한이다. */
const FETCH_SIZE = 100

// 일시 표시는 common/date.js 가 원본이며, 기존 import 경로 유지를 위해 다시 내보낸다.
export { formatDateTime } from '../../common/date.js'

/**
 * @name createApiStore
 * @description 서버 API 를 admin-kit 저장소 모양(list/save/remove/patch)으로 감싼다. 필요한 기능만 옵션으로 켠다.
 * @param {Object} options - request(공통 요청 함수), signal(취소 신호), path(API 상대 경로),
 *   queryOf(filters → 서버 파라미터), rowOf(서버 행 → 화면 행),
 *   bodyOf(선택: 화면 입력 → 요청 본문, 있으면 save 사용 가능), itemPath(선택: 항목 id → 경로, 기본 path/id),
 *   statusPath(선택: 상태 변경 경로 함수), actionPath(선택: 항목 id·동작 이름 → 경로, act 사용)
 * @returns {Object} list / save / remove / act / patch 비동기 함수 모음
 * @throws {TypeError} 요청 함수가 없는 경우
 */
export function createApiStore({ request, signal, path, queryOf, rowOf, bodyOf, itemPath = (id) => `${path}/${encodeURIComponent(id)}`, statusPath, actionPath }) {
  if (typeof request !== 'function') throw new TypeError('공통 요청 함수가 필요합니다.')
  // [주의] 이 저장소는 useResponseMessage를 켠다. 응답 문구의 민감정보 배제는 서버 오류 계약에서 보장해야 한다.
  const call = createApiCall(request, '요청을 처리하지 못했습니다.', { signal, useResponseMessage: true })
  return {
    /**
     * @description 검색 조건에 맞는 목록을 조회해 반환한다.
     * @사용처 createApiStore()에서 반환하는 객체의 list() 호출부.
     */
    async list(filters = {}) {
      const query = new URLSearchParams({ size: String(FETCH_SIZE) })
      Object.entries(queryOf(filters)).forEach(([name, value]) => {
        if (value) query.set(name, value)
      })
      const data = await call(`${path}?${query}`)
      if (!Array.isArray(data?.content)) throw new Error('목록 응답 형식이 올바르지 않습니다.')
      return data.content.map(rowOf)
    },
    /**
     * @description 신규·기존 항목의 입력값을 저장하고 결과를 반환한다.
     * @사용처 createApiStore()에서 반환하는 객체의 save() 호출부.
     */
    async save(id, input) {
      if (!bodyOf) throw new Error('저장할 수 없는 항목입니다.')
      await call(id ? itemPath(id) : path, { method: id ? 'PUT' : 'POST', body: bodyOf(input, id) })
    },
    /**
     * @description 선택한 항목의 삭제를 처리한다.
     * @사용처 createApiStore()에서 반환하는 객체의 remove() 호출부.
     */
    async remove(id) {
      await call(itemPath(id), { method: 'DELETE' })
    },
    /** 본문 없이 항목에 동작을 요청한다 (예: 배치 수동 실행 요청 POST {path}/{id}/run-requests) */
    async act(id, name, method = 'POST') {
      if (!actionPath) throw new Error('지원하지 않는 동작입니다.')
      await call(actionPath(id, name), { method })
    },
    /**
     * @description 선택 항목의 일부 상태값을 변경한다.
     * @사용처 pages/cim/hist-mgt-screen.js의 run(), pages/csm/brd-mgt-screen.js의 setStatus() → 반환 객체의
     * patch().
     */
    async patch(id, changes) {
      if (!statusPath) throw new Error('변경할 수 없는 항목입니다.')
      await call(statusPath(id), { method: 'PATCH', body: changes })
    },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 관리자 목록 화면(admin-kit)이 쓰는 조회·등록·수정·삭제 저장소를 서버 API 경로 하나로 만들어 준다.
 * - 데이터 흐름: 화면 → store(list/create/update/remove) → queryOf/rowOf/bodyOf 로 요청·응답 변환 → 공통 request → 서버 API.
 * - 개선점: 서버 메시지는 useResponseMessage 로 허용한 요청만 화면에 보인다. 새 목록 화면은 이 저장소를 재사용하고 변환 함수만 넘긴다.
 * [초보자 핵심 개념]
 * 1) 저장소(Store/Service) 계층: 화면은 "무엇을 할지"만 말하고 API 경로·변환은 이 계층이 맡는다.
 * 2) 함수 주입: queryOf·rowOf·bodyOf 를 인자로 받아 화면마다 다른 변환 규칙을 코드 복사 없이 적용한다.
 */
