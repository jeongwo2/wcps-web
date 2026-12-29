import { createApiCall } from '../../common/api-response.js'
/** 설문 API를 공통 요청 계층을 통해 호출한다. */
export function createSurveyApi({ request, signal }) {
  const call = createApiCall(request, '설문 요청을 처리하지 못했습니다.', { signal, useResponseMessage: true })
  return {
    list: params => call(`portal/surveys?${new URLSearchParams(params)}`),
    detail: id => call(`portal/surveys/${encodeURIComponent(id)}`),
    draft: (id, answers) => call(`portal/surveys/${encodeURIComponent(id)}/draft`, { method: 'PUT', body: { answers } }),
    submit: (id, answers) => call(`portal/surveys/${encodeURIComponent(id)}/submit`, { method: 'POST', body: { answers } }),
    result: id => call(`portal/surveys/${encodeURIComponent(id)}/result`),
  }
}

/** 모집 마스터와 사용자별 참여 상세를 분리한 프런트 미리보기. 운영 저장 API는 호출하지 않는다. */
export function createParticipationPreview(type) {
  if (!['SURV', 'EVT', 'EDU'].includes(type)) throw new TypeError('지원하지 않는 참여 유형입니다.')
  const masters = type === 'SURV'
    ? [{ partId: 1, title: '포털 이용 만족도 조사', description: '포털 이용 경험과 개선 의견을 알려 주세요.', target: '전사', anonymous: true, startDate: '2026-11-15', endDate: '2026-11-30', organizer: '디지털혁신팀', minutes: 3, participants: 312, maxCount: 400,
      items: [{ id: 'satisfaction', label: '포털 이용 만족도', type: 'single', required: true, options: ['만족', '보통', '불만족'] },
        { id: 'features', label: '개선이 필요한 항목을 선택해 주세요', type: 'multiple', required: true, maxSelect: 2, options: ['검색', '화면 구성', '업무 속도'] },
        { id: 'opinion', label: '추가 의견을 적어 주세요', type: 'text', required: false, maxLength: 500 }], closed: false },
      { partId: 4, title: '상반기 사내 교육 만족도 조사', description: '사내 교육에 대한 만족도 조사입니다.', target: '전사', anonymous: true, startDate: '2026-06-01', endDate: '2026-06-15', organizer: '인사팀', minutes: 2, participants: 320, maxCount: 400, closed: true, resultOpen: true,
        items: [{ id: 'education', label: '사내 교육 만족도', type: 'single', options: ['매우 만족', '만족', '보통'], results: [144, 96, 80] }] },
      { partId: 5, title: '사내 보안의식 점검 설문', description: '보안의식 점검 설문입니다.', target: '전사', anonymous: false, startDate: '2026-09-01', endDate: '2026-09-20', organizer: '정보보안팀', minutes: 2, participants: 180, maxCount: 400, closed: true, resultOpen: false, items: [] }]
    : type === 'EDU'
      ? [{ partId: 3, title: '정보보호 실무 교육', description: '업무에서 지켜야 할 개인정보 보호와 보안 수칙을 학습합니다.', maxCount: 30, items: [], closed: false }]
      : [{ partId: 2, title: '사내 협업 워크숍', description: '부서 간 협업 사례를 공유하는 행사입니다.', maxCount: 30, items: [], closed: false }]
  const entries = new Map()
  let sequence = 0
  return {
    list() { return masters.map(row => ({ ...globalThis.structuredClone(row), entry: entries.has(row.partId) ? globalThis.structuredClone(entries.get(row.partId)) : null })) },
    submit(partId, response = {}) {
      const master = masters.find(row => row.partId === partId)
      if (!master || master.closed) throw new Error('참여 가능한 모집이 아닙니다.')
      if (entries.has(partId)) throw new Error('이미 참여한 항목입니다. 내 참여 내역을 확인해 주세요.')
      const answers = {}
      for (const item of master.items) {
        const value = response[item.id]
        if (item.type === 'multiple') {
          if (!Array.isArray(value) || (item.required && !value.length) || value.length > item.maxSelect || value.some(option => !item.options.includes(option))) throw new Error(`${item.label}을 확인해 주세요.`)
        } else if (item.type === 'text') {
          if (typeof value !== 'string' || value.length > item.maxLength || (item.required && !value.trim())) throw new Error(`${item.label}을 확인해 주세요.`)
        } else if (!item.options.includes(value)) throw new Error(`${item.label}을 선택해 주세요.`)
        answers[item.id] = value
      }
      const entry = { dtlSeq: ++sequence, partId, response: answers, status: type === 'SURV' ? 'SUBMITTED' : 'APPLIED' }
      entries.set(partId, entry)
      return globalThis.structuredClone(entry)
    },
    cancel(partId) {
      if (type === 'SURV' || !entries.has(partId)) throw new Error('취소할 참여 신청이 없습니다.')
      entries.delete(partId)
    },
  }
}
