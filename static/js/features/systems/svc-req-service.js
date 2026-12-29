/**
 * @fileName svc-req-service.js
 * @description 서비스 신청의 입력 검증과 기존 신청·처리 API를 연결한다.
 * @see svc-req-screen.js
 * @dependencies ../../common/validate.js, 공통 HTTP 요청 함수
 * @연계API portal/service-requests, com/codes/combo(공통코드 SVC_TYPE)
 * @history 2026.11.21 기존 API 연결
 * @history 2026.12.22 신청 유형을 공통코드(SVC_TYPE)에서 조회하도록 변경(serviceTypes 는 조회 실패 시 대체값)
 */
import { hasMaxLength, isRequired } from '../../common/validate.js'
import { createApiCall } from '../../common/api-response.js'

// 공통코드 조회 실패·미리보기에서만 쓰는 대체값. 운영 목록은 typeOptions() 가 공통코드 SVC_TYPE 에서 가져온다.
export const serviceTypes = Object.freeze([
  { value: 'IT', label: 'IT 지원' },
  { value: 'GA', label: '총무' },
  { value: 'HR', label: '인사' },
  { value: 'ETC', label: '기타' },
])
export const serviceStatuses = Object.freeze([
  { value: 'REQUESTED', label: '접수' },
  { value: 'IN_PROGRESS', label: '처리 중' },
  { value: 'COMPLETED', label: '완료' },
  { value: 'REJECTED', label: '반려' },
  { value: 'CANCELED', label: '취소' },
])

function requiredText(value, max, label) {
  if (typeof value !== 'string' || !isRequired(value) || !hasMaxLength(value, max)) {
    throw new Error(`${label}을(를) 1~${max}자로 입력해 주세요.`)
  }
  return value.trim()
}

function validId(id) {
  if (!Number.isSafeInteger(id) || id < 1) throw new TypeError('신청 번호가 올바르지 않습니다.')
  return id
}

/**
 * @name createServiceRequestService
 * @param {Object} options - 공통 요청 함수, 미리보기 여부, 종료 신호
 * @returns {Object} 신청·조회·취소·관리자 처리 함수
 */
export function createServiceRequestService({ request, preview = false, signal }) {
  let items = []
  let sequence = 0
  const call = createApiCall(request, '서비스 신청 응답을 확인할 수 없습니다.', { signal, useResponseMessage: true })
  const find = (id) => {
    const item = items.find((row) => row.id === validId(id))
    if (!item) throw new Error('서비스 신청을 찾을 수 없습니다.')
    return item
  }
  const list = async (path, status) => {
    if (status && !serviceStatuses.some((item) => item.value === status)) throw new Error('처리 상태를 확인해 주세요.')
    if (preview) {
      return items.filter((item) => status ? item.status === status : path === '/open'
        ? ['REQUESTED', 'IN_PROGRESS'].includes(item.status) : true).map((item) => ({ ...item }))
    }
    const result = await call(`portal/service-requests${path}${status ? `?status=${encodeURIComponent(status)}` : ''}`)
    if (!Array.isArray(result)) throw new Error('서비스 신청 목록 응답을 확인할 수 없습니다.')
    return result
  }
  return {
    /**
     * @description 신청 유형 선택 목록을 공통코드(SVC_TYPE)에서 읽는다. 미리보기는 대체값을 쓴다.
     * @사용처 svc-req-screen.js 의 mount().
     */
    async typeOptions() {
      if (preview) return serviceTypes.map((item) => ({ ...item }))
      const codes = await call('com/codes/combo?grp_code=SVC_TYPE')
      if (!Array.isArray(codes) || !codes.length) throw new Error('신청 유형 코드를 확인할 수 없습니다.')
      return codes.map((item) => ({ value: item.value, label: item.name }))
    },
    listMine: (status = '') => list('', status),
    listOpen: (status = '') => list('/open', status),
    async create(input) {
      // 허용 값 최종 판단은 서버(공통코드 SVC_TYPE)가 한다. 화면은 형식만 확인한다.
      if (typeof input.type !== 'string' || !/^[A-Z0-9_]{1,20}$/.test(input.type)) throw new Error('신청 유형을 선택해 주세요.')
      const body = {
        type: input.type,
        title: requiredText(input.title, 100, '제목'),
        content: requiredText(input.content, 2000, '요청 내용'),
      }
      if (!preview) {
        const result = await call('portal/service-requests', { method: 'POST', body })
        if (!result || typeof result !== 'object' || !Number.isSafeInteger(result.id) || result.id < 1) {
          throw new Error('신청 결과를 확인할 수 없습니다. 목록을 조회한 후 다시 시도해 주세요.')
        }
        return result
      }
      const item = { ...body, id: ++sequence, status: 'REQUESTED', resultComment: null, createdAt: new Date().toISOString(), requesterName: '미리보기 사용자' }
      items = [item, ...items]
      return { ...item }
    },
    async cancel(id) {
      validId(id)
      if (!preview) return call(`portal/service-requests/${id}/cancel`, { method: 'PATCH' })
      const item = find(id)
      if (item.status !== 'REQUESTED') throw new Error('접수 상태의 신청만 취소할 수 있습니다.')
      item.status = 'CANCELED'
      return null
    },
    async decide(id, status, comment) {
      validId(id)
      if (!['IN_PROGRESS', 'COMPLETED', 'REJECTED'].includes(status)) throw new Error('처리 상태를 확인해 주세요.')
      if (typeof comment !== 'string' || !hasMaxLength(comment, 500)) throw new Error('처리 의견은 500자 이하로 입력해 주세요.')
      const trimmed = comment.trim()
      if (status === 'REJECTED' && !trimmed) throw new Error('반려 사유를 입력해 주세요.')
      if (!preview) return call(`portal/service-requests/${id}/decision`, { method: 'PATCH', body: { status, comment: trimmed } })
      const item = find(id)
      if (!['REQUESTED', 'IN_PROGRESS'].includes(item.status)) throw new Error('처리할 수 없는 신청입니다.')
      Object.assign(item, { status, resultComment: trimmed })
      return { ...item }
    },
  }
}

/*
 * [코드 리뷰] 신청 데이터는 공통 검증 후 기존 API로 전달한다. 권한·상태 전이는 서버가 다시 확인한다.
 * [초보자 핵심 개념] 1) signal은 화면 종료 시 요청을 취소한다. 2) 미리보기 데이터는 서비스 인스턴스 안에만 남는다.
 */
