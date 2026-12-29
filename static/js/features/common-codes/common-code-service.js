/**
 * @fileName common-code-service.js
 * @description 운영 API와 미리보기의 공통코드 조회·편집 및 입력 검증을 관리한다.
 * @see code-mgt.js
 * @중요기능 코드그룹·상세코드 조회와 미리보기 편집
 * @dependencies ../../common/validate.js
 * @연계API master/code-groups (코드그룹 조회·등록·수정, 상세코드 등록·수정·삭제·정렬)
 * @history 2026.11.15 운영(non-preview) 모드를 실제 API 로 연결
 * @history 2026.11.17 운영·미리보기 저장 검증 중복 제거
 */
import { hasMaxLength, isRequired } from '../../common/validate.js'
import { createUnwrapper } from '../../common/api-response.js'

const initialGroups = [
  ['SYS_BIZ_CD', '업무구분', '업무 시스템 구분 기준', 'Y', 'SYS'],
  ['LEAVE_TYPE', '휴가유형', '휴가 유형 기준', 'Y', 'GEN'],
  ['ORD_STAT_CD', '주문상태', '주문 처리 상태 기준', 'Y', 'GEN'],
  ['CS_VOC_TYPE', 'VOC유형', '고객 문의 유형 기준', 'Y', 'GEN'],
  ['DEPT_TYPE', '부서유형', '조직 부서 유형 기준', 'Y', 'HR'],
  ['BIZ_CAT', '업무분류', '업무 분류 기준', 'Y', 'GEN'],
  ['OLD_PAY_CD', '급여구분', '기타 급여 구분 기준', 'N', 'GEN'],
  ['USER_STATUS', '계정 상태 코드', '사용자 계정 상태 기준', 'Y', 'SYS'],
  ['POSI_CODE', '직급 코드', '인사 직급 기준', 'Y', 'HR'],
  ['DUTY_CODE', '직책 코드', '조직 직책 기준', 'Y', 'HR'],
  ['MSG_TYPE_CODE', '메시지 유형', '공통 메시지 분류', 'Y', 'GEN'],
  ['PAY_TYPE', '급여지급방식', '급여 지급 방식', 'Y', 'HR'],
  ['ATTEND_TYPE', '근태유형', '근태 유형 기준', 'Y', 'HR'],
  ['APPR_STAT', '결재상태', '결재 처리 상태', 'Y', 'GEN'],
  ['DOC_STAT', '문서상태', '문서 처리 상태', 'Y', 'GEN'],
  ['BOARD_TYPE', '게시판유형', '게시판 분류', 'Y', 'GEN'],
  ['NOTICE_TYPE', '공지유형', '공지 분류', 'Y', 'GEN'],
  ['CALENDAR_TYPE', '일정유형', '일정 분류', 'Y', 'GEN'],
  ['FILE_TYPE', '파일유형', '첨부 파일 유형', 'Y', 'SYS'],
  ['UPLOAD_POLICY', '업로드 정책', '파일 업로드 정책', 'Y', 'SYS'],
  ['AUTH_TYPE', '권한유형', '권한 분류', 'Y', 'SYS'],
  ['MENU_TYPE', '메뉴유형', '메뉴 분류', 'Y', 'SYS'],
  ['TIME_ZONE', '시간대', '국제 시간대', 'Y', 'SYS'],
  ['LANG_CODE', '언어코드', '지원 언어', 'Y', 'GEN'],
  ['COUNTRY_CODE', '국가코드', '국가 기준', 'Y', 'GEN'],
  ['CURRENCY_CODE', '통화코드', '통화 기준', 'Y', 'FIN'],
  ['TAX_TYPE', '세무유형', '세무 분류', 'Y', 'FIN'],
  ['ACCOUNT_TYPE', '계정유형', '계정 분류', 'Y', 'FIN'],
  ['SALE_TYPE', '영업유형', '영업 분류', 'Y', 'SALE'],
  ['PURCHASE_TYPE', '구매유형', '구매 분류', 'Y', 'PUR'],
  ['LOGISTICS_TYPE', '물류유형', '물류 분류', 'Y', 'LOGI'],
  ['CS_STAT', 'VOC상태', '고객 문의 상태', 'N', 'CS'],
]

const initialDetails = {
  LEAVE_TYPE: [
    ['LV_FULL', '연차휴가'],
    ['LV_AM', '오전반차'],
    ['LV_SICK', '병가'],
    ['LV_SPEC', '창립기념일'],
    ['LV_PAT', '출산휴가'],
  ],
  USER_STATUS: [
    ['01', '재직'],
    ['02', '휴직'],
    ['09', '퇴사'],
  ],
  POSI_CODE: [
    ['01', '사원'],
    ['02', '대리'],
    ['03', '과장'],
    ['04', '차장'],
    ['05', '부장'],
    ['06', '이사'],
    ['07', '상무'],
    ['08', '전무'],
  ],
  DUTY_CODE: [
    ['01', '팀원'],
    ['02', '파트장'],
    ['03', '팀장'],
    ['04', '실장'],
    ['05', '본부장'],
    ['06', '대표'],
  ],
  MSG_TYPE_CODE: [
    ['NOTICE', '공지'],
    ['INFO', '안내'],
    ['WARN', '경고'],
    ['ERROR', '오류'],
  ],
}

/**
 * @description 업무 코드 입력이 지정한 코드 형식을 만족하는지 검사한다.
 * @사용처 같은 파일의 saveGroup(), saveDetail().
 */
function validateCode(value, label, maxLength = 30) {
  if (!isRequired(value) || !hasMaxLength(value, maxLength) || !/^[A-Z0-9_]+$/.test(value)) {
    throw new Error(`${label}은 영문 대문자, 숫자, 밑줄로 입력해 주세요.`)
  }
}

/**
 * 유효기간 종료일이 시작일보다 앞서지 않는지 검사한다 (YYYY-MM-DD 문자열 비교).
 * @throws {Error} 종료일이 시작일보다 이른 경우
 */
function validatePeriod(validFrom, validTo) {
  if (validFrom && validTo && validTo < validFrom) throw new Error('유효기간 종료일은 시작일 이후여야 합니다.')
}

const GROUP_PATH = 'master/code-groups'
const GROUP_PAGE_SIZE = 100 // 서버 PageCondition.MAX_SIZE

/**
 * 운영·미리보기에서 동일한 명칭 규칙을 적용한다. 중복 여부는 각 저장소에서 판단한다.
 * @param {string} value - 앞뒤 공백을 제거한 명칭
 * @param {string} label - 오류 메시지에 사용할 항목명
 * @throws {Error} 명칭이 비어 있거나 100자를 초과하는 경우
 */
function validateName(value, label) {
  if (!isRequired(value) || !hasMaxLength(value, 100)) {
    throw new Error(`${label}은 1~100자로 입력해 주세요.`)
  }
}

/**
 * @name unwrap
 * @description ApiResponse 의 data 를 꺼낸다. 성공 응답이 아니면 오류로 처리한다.
 * @param {Object} result - 서버 응답
 * @returns {*} data
 * @throws {Error} 응답 형식이 올바르지 않은 경우
 */
const unwrap = createUnwrapper('공통코드 요청을 처리하지 못했습니다.', { strict: true })

/**
 * @description 서버 코드그룹 행을 화면의 그룹 코드·이름·사용 상태로 변환한다.
 * @사용처 같은 파일의 saveGroup().
 */
const ATTR_COUNT = 5
/** 확장속성 배열을 항상 5칸의 문자열 배열로 맞춘다 (서버 null 은 빈 문자열) */
const padAttrs = (values) => Array.from({ length: ATTR_COUNT }, (_, index) => values?.[index] ?? '')
/** 화면 입력 배열을 서버 전송용으로 정리한다 (공백 제거) */
const trimAttrs = (values) => padAttrs(values).map((value) => String(value).trim())

const toGroup = (row) => ({
  groupCode: row.codeGrpCode,
  groupName: row.codeGrpNm,
  description: row.codeGrpDesc || '',
  useYn: row.useYn,
  count: row.codeCount ?? 0,
  attrNames: padAttrs(row.attrNames),
})

/**
 * @description 서버 상세코드 행을 화면의 코드값·명칭·표시 순서로 변환한다.
 * @사용처 같은 파일의 saveDetail().
 */
const toDetail = (row) => ({
  id: row.cmmnCodeId,
  codeValue: row.codeVal,
  codeName: row.codeNm,
  description: '', // 서버 테이블에 상세 설명 컬럼이 없다
  sortOrder: row.sortOrdr,
  useYn: row.useYn,
  validFrom: row.validFrom || '',
  validTo: row.validTo || '',
  attrs: padAttrs(row.attrs),
  updatedAt: row.updatedAt ? String(row.updatedAt).slice(0, 10) : '',
  version: row.updatedAt ?? null,
})

/**
 * @name createLiveService
 * @description 서버 API 로 공통코드를 조회·편집한다. 화면은 코드그룹 코드, 서버는 PK 를 쓰므로 코드→PK 대응을 보관한다.
 * @param {Function} request - 공통 HTTP 요청 함수
 * @param {AbortSignal} [signal] - 화면 종료 시 요청 취소 신호
 * @returns {Object} 미리보기 서비스와 같은 모양의 함수 모음
 */
function createLiveService(request, signal) {
  const groupIds = new Map() // groupCode → codeGrpId
  let groupVersion = 0
  /**
   * @description 주입된 공통 요청 함수에 업무 경로·옵션을 전달하고 응답 데이터를 해제한다.
   * @사용처 같은 파일의 listGroups(), listDetails(), saveGroup().
   */
  const call = async (path, options = {}) =>
    unwrap(await request(path, { useResponseMessage: true, ...(signal ? { signal } : {}), ...options }))
  /**
   * @description 화면 코드그룹 코드에 대응하는 서버 식별자를 찾고 없으면 재조회를 안내한다.
   * @사용처 같은 파일의 listDetails(), saveGroup(), saveDetail().
   */
  const groupId = (groupCode) => {
    const id = groupIds.get(groupCode)
    if (!id) throw new Error('코드그룹을 찾을 수 없습니다. 목록을 다시 조회해 주세요.')
    return id
  }
  /**
   * @description 상세코드 입력값을 서버 저장 필드와 자료형으로 변환한다.
   * @사용처 같은 파일의 saveDetail().
   */
  const body = (input, codeValue) => ({
    codeVal: codeValue,
    codeNm: input.codeName.trim(),
    sortOrdr: Number(input.sortOrder) || 0,
    useYn: input.useYn === 'N' ? 'N' : 'Y',
    validFrom: input.validFrom || null,
    validTo: input.validTo || null,
    attrs: trimAttrs(input.attrs),
  })

  return {
    /**
     * @description 검색 조건에 맞는 공통코드 그룹 목록을 조회한다.
     * @사용처 createLiveService()에서 반환하는 객체의 listGroups() 호출부.
     */
    async listGroups({ keyword = '', useYn = '' } = {}) {
      const current = ++groupVersion
      const query = new URLSearchParams({ size: String(GROUP_PAGE_SIZE) })
      if (keyword.trim()) query.set('keyword', keyword.trim())
      if (useYn) query.set('useYn', useYn)
      const page = await call(`${GROUP_PATH}?${query}`)
      if (!Array.isArray(page?.content)) throw new Error('공통코드 목록 응답 형식이 올바르지 않습니다.')
      // 화면이 오래된 응답을 무시해도 내부 ID 캐시까지 역전되지 않도록 보호한다.
      if (current === groupVersion && !signal?.aborted) {
        groupIds.clear()
        page.content.forEach((row) => groupIds.set(row.codeGrpCode, row.codeGrpId))
      }
      return page.content.map(toGroup)
    },

    /**
     * @description 선택 코드그룹의 상세코드 목록을 조회한다.
     * @사용처 createLiveService()에서 반환하는 객체의 listDetails() 호출부.
     */
    async listDetails(groupCode) {
      const detail = await call(`${GROUP_PATH}/${groupId(groupCode)}`)
      return (detail?.codes || []).map(toDetail)
    },

    /**
     * @description 코드그룹 입력을 등록하거나 수정한다.
     * @사용처 createLiveService()에서 반환하는 객체의 saveGroup() 호출부.
     */
    async saveGroup(input, editingCode = null) {
      const groupCode = editingCode || input.groupCode.trim().toUpperCase()
      const groupName = input.groupName.trim()
      validateCode(groupCode, '코드그룹 코드')
      validateName(groupName, '코드그룹명')
      const payload = {
        codeGrpNm: groupName,
        codeGrpDesc: input.description.trim(),
        useYn: input.useYn === 'N' ? 'N' : 'Y',
        attrNames: trimAttrs(input.attrNames),
      }
      const saved = editingCode
        ? await call(`${GROUP_PATH}/${groupId(editingCode)}`, { method: 'PUT', body: payload })
        : await call(GROUP_PATH, { method: 'POST', body: { ...payload, codeGrpCode: groupCode } })
      groupIds.set(saved.codeGrpCode, saved.codeGrpId)
      return toGroup(saved)
    },

    async saveDetails(groupCode, rows) {
      const items = rows.map((row) => {
        const codeValue = row.codeValue.trim().toUpperCase()
        validateCode(codeValue, '코드값', 20)
        validateName(row.codeName.trim(), '코드명')
        validatePeriod(row.validFrom, row.validTo)
        return { codeId: row.isNew ? null : row.id, version: row.isNew ? null : row.version, value: body(row, codeValue) }
      })
      // 서버 트랜잭션에서 검증부터 저장까지 처리하고, 실패하면 화면의 편집값을 유지한다.
      return call(GROUP_PATH + '/' + groupId(groupCode) + '/codes/batch', { method: 'POST', body: { items } })
    },

    /**
     * @description 선택 코드그룹의 상세코드 입력을 저장한다.
     * @사용처 createLiveService()에서 반환하는 객체의 saveDetail() 호출부.
     */
    async saveDetail(groupCode, input, editingId = null) {
      const codeValue = input.codeValue.trim().toUpperCase()
      validateCode(codeValue, '코드값', 20)
      validateName(input.codeName.trim(), '코드명')
      validatePeriod(input.validFrom, input.validTo)
      const base = `${GROUP_PATH}/${groupId(groupCode)}/codes`
      const saved = editingId
        ? await call(`${base}/${encodeURIComponent(editingId)}`, { method: 'PUT', body: body(input, codeValue) })
        : await call(base, { method: 'POST', body: body(input, codeValue) })
      return toDetail(saved)
    },

    /**
     * @description 선택한 상세코드들을 삭제한다.
     * @사용처 createLiveService()에서 반환하는 객체의 deleteDetails() 호출부.
     */
    async deleteDetails(groupCode, ids) {
      if (!ids.length) throw new Error('삭제할 상세코드를 선택해 주세요.')
      await call(`${GROUP_PATH}/${groupId(groupCode)}/codes`, {
        method: 'DELETE',
        body: { items: ids.map((id) => ({ cmmnCodeId: Number(id) })) },
      })
    },

    /**
     * @description 상세코드의 표시 순서를 저장한다.
     * @사용처 createLiveService()에서 반환하는 객체의 saveOrder() 호출부.
     */
    async saveOrder(groupCode, orders) {
      await call(`${GROUP_PATH}/${groupId(groupCode)}/codes/sort-order`, {
        method: 'PUT',
        body: { items: orders.map(({ id, sortOrder }) => ({ cmmnCodeId: Number(id), sortOrdr: Number(sortOrder) })) },
      })
    },
  }
}

/**
 * @name createCommonCodeService
 * @param {Object} options - 미리보기 여부, 공통 요청 함수, 취소 신호
 * @returns {Object} 공통코드 조회 및 편집 함수 모음
 * @throws {TypeError} 운영 모드에 요청 함수가 없는 경우
 */
export function createCommonCodeService({ preview, request, signal }) {
  // [주의] 운영에서는 미리보기 샘플을 쓰지 않고 서버 API 만 사용한다.
  if (!preview) {
    if (typeof request !== 'function') throw new TypeError('공통 요청 함수가 필요합니다.')
    return createLiveService(request, signal)
  }

  let nextId = 1
  let groups = initialGroups.map(([groupCode, groupName, description, useYn, groupType]) => ({
    groupCode,
    groupName,
    description,
    useYn,
    groupType,
    attrNames: groupCode === 'LEAVE_TYPE'
      ? ['차감일수', '유급여부', '배지색상', '', '']
      : padAttrs([]),
  }))
  const details = new Map(
    Object.entries(initialDetails).map(([groupCode, items]) => [
      groupCode,
      items.map(([codeValue, codeName], index) => ({
        id: nextId++,
        isNew: groupCode === 'LEAVE_TYPE' && codeValue === 'LV_PAT',
        codeValue,
        codeName,
        description: '',
        sortOrder: index + 1,
        useYn: groupCode === 'LEAVE_TYPE' && codeValue === 'LV_SPEC' ? 'N' : 'Y',
        validFrom: '',
        validTo: groupCode === 'LEAVE_TYPE' && codeValue === 'LV_SPEC' ? '2025-12-31' : '',
        attrs: groupCode === 'LEAVE_TYPE'
          ? [
              codeValue === 'LV_FULL' ? '1.0' : codeValue === 'LV_AM' ? '0.5' : '0.0',
              codeValue === 'LV_SICK' || codeValue === 'LV_SPEC' ? 'N' : 'Y',
              codeValue === 'LV_SPEC' ? '회색' : codeValue === 'LV_FULL' ? '파랑' : '배지',
              '',
              '',
            ]
          : padAttrs([]),
        updatedAt: '2026-11-10',
      })),
    ]),
  )

  return {
    /**
     * @description 검색 조건에 맞는 공통코드 그룹 목록을 조회한다.
     * @사용처 pages/cdv/code-dir-screen.js의 load(), pages/cim/code-mgt-screen.js의 loadGroups() → 반환 객체의
     * listGroups().
     */
    async listGroups({ keyword = '', useYn = '' } = {}) {
      const query = keyword.trim().toLocaleLowerCase()
      return groups
        .filter(
          (group) =>
            (!query ||
              `${group.groupCode} ${group.groupName}`.toLocaleLowerCase().includes(query)) &&
            (!useYn || group.useYn === useYn),
        )
        .map((group) => ({ ...group, count: details.get(group.groupCode)?.length ?? 0 }))
    },

    /**
     * @description 선택 코드그룹의 상세코드 목록을 조회한다.
     * @사용처 pages/cdv/code-dir-screen.js의 select(), pages/cim/code-mgt-screen.js의 loadDetails() → 반환
     * 객체의 listDetails().
     */
    async listDetails(groupCode) {
      return (details.get(groupCode) || [])
        .map((item) => ({ ...item }))
        .sort((left, right) => left.sortOrder - right.sortOrder)
    },

    /**
     * @description 코드그룹 입력을 등록하거나 수정한다.
     * @사용처 pages/cim/code-mgt-screen.js의 이벤트·목록 콜백 → 반환 객체의 saveGroup().
     */
    async saveGroup(input, editingCode = null) {
      const groupCode = editingCode || input.groupCode.trim().toUpperCase()
      const groupName = input.groupName.trim()
      validateCode(groupCode, '코드그룹 코드')
      validateName(groupName, '코드그룹명')
      if (
        groups.some((group) => group.groupCode === groupCode && group.groupCode !== editingCode)
      ) {
        throw new Error('이미 등록된 코드그룹 코드입니다.')
      }
      const saved = {
        groupCode,
        groupName,
        description: input.description.trim(),
        useYn: input.useYn === 'N' ? 'N' : 'Y',
        attrNames: trimAttrs(input.attrNames),
      }
      groups = editingCode
        ? groups.map((group) => (group.groupCode === editingCode ? saved : group))
        : [...groups, saved]
      if (!editingCode) details.set(groupCode, [])
      return { ...saved, count: 0 }
    },

    /**
     * @description 선택 코드그룹의 상세코드 입력을 저장한다.
     * @사용처 pages/cim/code-mgt-screen.js의 이벤트·목록 콜백 → 반환 객체의 saveDetail().
     */
    async saveDetail(groupCode, input, editingId = null) {
      const codeValue = input.codeValue.trim().toUpperCase()
      const codeName = input.codeName.trim()
      validateCode(codeValue, '코드값', 20)
      validateName(codeName, '코드명')
      validatePeriod(input.validFrom, input.validTo)
      const items = details.get(groupCode) || []
      if (items.some((item) => item.codeValue === codeValue && item.id !== editingId)) {
        throw new Error('같은 그룹에 이미 등록된 코드값입니다.')
      }
      const saved = {
        id: editingId ?? nextId++,
        codeValue,
        codeName,
        description: input.description.trim(),
        sortOrder: Number(input.sortOrder) || items.length + 1,
        useYn: input.useYn === 'N' ? 'N' : 'Y',
        validFrom: input.validFrom || '',
        validTo: input.validTo || '',
        attrs: trimAttrs(input.attrs),
        updatedAt: new Date().toISOString().slice(0, 10),
      }
      details.set(
        groupCode,
        editingId ? items.map((item) => (item.id === editingId ? saved : item)) : [...items, saved],
      )
      return { ...saved }
    },

    /**
     * @description 선택한 상세코드들을 삭제한다.
     * @사용처 pages/cim/code-mgt-screen.js의 deleteIds() → 반환 객체의 deleteDetails().
     */
    async deleteDetails(groupCode, ids) {
      if (!ids.length) throw new Error('삭제할 상세코드를 선택해 주세요.')
      const targets = new Set(ids.map(Number))
      const referenced = (details.get(groupCode) || []).find(
        (item) => targets.has(item.id) && groupCode === 'USER_STATUS' && item.codeValue === '01',
      )
      if (referenced) {
        throw new Error(
          '코드값 01은 사용자 계정에서 참조 중이므로 삭제할 수 없습니다. 미사용 전환을 검토해 주세요.',
        )
      }
      details.set(
        groupCode,
        (details.get(groupCode) || []).filter((item) => !targets.has(item.id)),
      )
    },

    /**
     * @description 상세코드의 표시 순서를 저장한다.
     * @사용처 pages/cim/code-mgt-screen.js의 이벤트·목록 콜백 → 반환 객체의 saveOrder().
     */
    async saveOrder(groupCode, orders) {
      const orderById = new Map(orders.map(({ id, sortOrder }) => [Number(id), Number(sortOrder)]))
      details.set(
        groupCode,
        (details.get(groupCode) || []).map((item) => ({
          ...item,
          sortOrder: orderById.get(item.id) || item.sortOrder,
        })),
      )
    },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 공통코드 그룹·상세코드의 조회·등록·수정·삭제·정렬 요청과 입력 검증, 미리보기 데이터를 담당한다.
 * - 데이터 흐름: code-mgt.js → createCommonCodeService → 입력 검증(common/validate) → request(master/code-groups) → 응답 정리.
 * - 개선점: 화면 검증 규칙은 서버(CommonCode DTO)와 같은 길이·형식으로 유지한다. 서버가 최종 판단한다.
 * [초보자 핵심 개념]
 * 1) 검증 이중화: 화면 검증은 빠른 안내용, 서버 검증은 보안용이다.
 * 2) 미리보기/운영 분기: preview 가 true 면 메모리 데이터로, 아니면 request 로 서버 API 를 호출해 같은 화면 코드를 쓴다.
 */
