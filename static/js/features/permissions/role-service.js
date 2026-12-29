/**
 * @fileName role-service.js
 * @description 권한그룹 목록·등록·수정·삭제와 기본 권한 보호를 제공한다.
 * @see pages/amm/role-mgt.js, pages/amm/map-grp.js
 * @중요기능 공통 권한 API 변환, 기본 역할 보호, 미리보기 저장소 연결
 * @dependencies ../admin/preview-store.js
 * @연계API access/roles
 */
import { createPreviewStore, withUnique } from '../admin/preview-store.js'
import { createApiCall } from '../../common/api-response.js'

const ROLES_PATH = 'access/roles'
const BUILTIN_CODES = ['ROLE_SYS_ADMIN', 'ROLE_EMP_BASE']
const SEED_SCOPE = { ROLE_SYS_ADMIN: 'ALL', ROLE_EMP_BASE: 'SELF', ROLE_LOGI_ADM: 'DIV', ROLE_MD_USER: 'DEPT', ROLE_CS_USER: 'DEPT',
  ROLE_FIN_STAFF: 'ALL', ROLE_PUR_STAFF: 'DEPT', ROLE_SALE_STAFF: 'DIV', ROLE_HR_STAFF: 'DEPT', ROLE_AUDIT_VIEW: 'ALL',
  ROLE_APPROVER: 'DEPT', ROLE_BRD_ADMIN: 'DEPT', ROLE_USER_ADMIN: 'ALL', ROLE_SYS_OP: 'ALL' } // 미리보기 열람범위
const ROLE_SEED = [
  { id: 1, roleCode: 'ROLE_SYS_ADMIN', roleName: '시스템 관리자', description: '시스템 전체 운영 및 권한 관리', useYn: 'Y', builtin: 'Y', roleType: 'SYS', members: 2, priority: 1, actRead: 'Y', actCreate: 'Y', actUpdate: 'Y', actDelete: 'Y', actAppr: 'Y', actExcel: 'Y', actUnmask: 'Y' },
  { id: 2, roleCode: 'ROLE_EMP_BASE', roleName: '임직원 공통', description: '일반 임직원의 기본 업무 조회 권한', useYn: 'Y', builtin: 'Y', roleType: 'BIZ', members: 142, priority: 10, actRead: 'Y', actCreate: 'N', actUpdate: 'N', actDelete: 'N', actAppr: 'N', actExcel: 'N', actUnmask: 'N' },
  { id: 3, roleCode: 'ROLE_USER_ADMIN', roleName: '사용자 관리자', description: '사용자 계정과 조직 연결 관리', useYn: 'Y', builtin: 'N', roleType: 'BIZ', members: 5, priority: 12, actRead: 'Y', actCreate: 'Y', actUpdate: 'Y', actDelete: 'N', actAppr: 'N', actExcel: 'Y', actUnmask: 'N' },
  { id: 4, roleCode: 'ROLE_FIN_STAFF', roleName: '재무정산 담당', description: '재무 정산과 장부 조회', useYn: 'Y', builtin: 'N', roleType: 'BIZ', members: 8, priority: 80, actRead: 'Y', actCreate: 'Y', actUpdate: 'Y', actDelete: 'N', actAppr: 'Y', actExcel: 'Y', actUnmask: 'N' },
  { id: 5, roleCode: 'ROLE_PUR_STAFF', roleName: '구매자재 담당', description: '구매 요청과 자재 마감 업무', useYn: 'Y', builtin: 'N', roleType: 'BIZ', members: 12, priority: 90, actRead: 'Y', actCreate: 'Y', actUpdate: 'Y', actDelete: 'N', actAppr: 'Y', actExcel: 'N', actUnmask: 'N' },
  { id: 6, roleCode: 'ROLE_HR_STAFF', roleName: '인사·근태담당자', description: '인사·근태 업무 처리', useYn: 'Y', builtin: 'N', roleType: 'BIZ', members: 35, priority: 70, actRead: 'Y', actCreate: 'Y', actUpdate: 'Y', actDelete: 'N', actAppr: 'N', actExcel: 'Y', actUnmask: 'Y' },
  { id: 7, roleCode: 'ROLE_BRD_ADMIN', roleName: '게시판·소통관리', description: '공지와 게시판 운영', useYn: 'Y', builtin: 'N', roleType: 'BIZ', members: 6, priority: 60, actRead: 'Y', actCreate: 'Y', actUpdate: 'Y', actDelete: 'Y', actAppr: 'N', actExcel: 'N', actUnmask: 'N' },
  { id: 8, roleCode: 'ROLE_LOGI_ADM', roleName: '물류출고 관리자', description: '물류센터 출고지시 확정, 재고실사', useYn: 'Y', builtin: 'N', roleType: 'BIZ', members: 6, priority: 20, actRead: 'Y', actCreate: 'Y', actUpdate: 'Y', actDelete: 'N', actAppr: 'N', actExcel: 'Y', actUnmask: 'N' },
  { id: 9, roleCode: 'ROLE_MD_USER', roleName: '온라인 MD 담당', description: '온라인 판매 상품과 프로모션 관리', useYn: 'Y', builtin: 'N', roleType: 'BIZ', members: 14, priority: 30, actRead: 'Y', actCreate: 'Y', actUpdate: 'Y', actDelete: 'N', actAppr: 'N', actExcel: 'N', actUnmask: 'N' },
  { id: 10, roleCode: 'ROLE_CS_USER', roleName: 'CS 상담 담당', description: '고객 상담 및 반품 처리', useYn: 'N', builtin: 'N', roleType: 'BIZ', members: 19, priority: 40, actRead: 'Y', actCreate: 'Y', actUpdate: 'Y', actDelete: 'N', actAppr: 'N', actExcel: 'N', actUnmask: 'N' },
  { id: 11, roleCode: 'ROLE_AUDIT_VIEW', roleName: '감사열람 전용', description: '감사 목적 데이터 열람 전용', useYn: 'N', builtin: 'N', roleType: 'SYS', members: 2, priority: 120, actRead: 'Y', actCreate: 'N', actUpdate: 'N', actDelete: 'N', actAppr: 'N', actExcel: 'Y', actUnmask: 'Y' },
  { id: 12, roleCode: 'ROLE_APPROVER', roleName: '결재담당 표준권한', description: '담당 업무 결재와 반려 처리', useYn: 'Y', builtin: 'N', roleType: 'BIZ', members: 11, priority: 105, actRead: 'Y', actCreate: 'Y', actUpdate: 'Y', actDelete: 'N', actAppr: 'Y', actExcel: 'N', actUnmask: 'N' },
  { id: 13, roleCode: 'ROLE_SALE_STAFF', roleName: '영업지원 담당', description: '영업 수주와 고객 실적 관리', useYn: 'Y', builtin: 'N', roleType: 'BIZ', members: 22, priority: 110, actRead: 'Y', actCreate: 'Y', actUpdate: 'Y', actDelete: 'N', actAppr: 'N', actExcel: 'Y', actUnmask: 'N' },
  { id: 14, roleCode: 'ROLE_SYS_OP', roleName: '시스템운영 전용', description: '배치와 시스템 설정 운영 권한', useYn: 'Y', builtin: 'N', roleType: 'SYS', members: 2, priority: 130, actRead: 'Y', actCreate: 'Y', actUpdate: 'Y', actDelete: 'N', actAppr: 'N', actExcel: 'N', actUnmask: 'Y' },
].map((row) => ({ ...row, dataScope: SEED_SCOPE[row.roleCode] }))

/**
 * @name createLiveBase
 * @description 권한그룹 API 를 목록 저장소 형식으로 변환한다.
 * @param {Function} request - 공통 HTTP 요청 함수
 * @param {AbortSignal} signal - 화면 종료 취소 신호
 * @returns {Object} list/get/save/remove 저장소
 */
export function createLiveBase(request, signal) {
  let cache = []
  let listSequence = 0
  /**
   * @description 주입된 공통 요청 함수에 업무 경로·옵션을 전달하고 응답 데이터를 해제한다.
   * @사용처 같은 파일의 list(), save(), remove().
   */
  const call = createApiCall(request, '역할 요청을 처리하지 못했습니다.', { signal, useResponseMessage: true })
  /**
   * @description 서버 응답의 필드와 표시값을 화면 목록 행 형식으로 변환한다.
   * @사용처 같은 파일의 list()에서 참조.
   */
  const rowOf = (row) => ({ id: row.authorGrpId, roleCode: row.authorGrpCode, roleName: row.authorGrpNm, description: row.authorDesc || '', useYn: row.useYn, builtin: row.sysDfltYn === 'Y' || BUILTIN_CODES.includes(row.authorGrpCode) ? 'Y' : 'N',
    roleType: row.roleTypeCode || 'BIZ', priority: row.prioOrd ?? 100, dataScope: row.dataScopeCode ?? '',
    actRead: row.actReadYn || 'Y', actCreate: row.actCreateYn || 'N', actUpdate: row.actUpdateYn || 'N', actDelete: row.actDeleteYn || 'N',
    actAppr: row.actApprYn || 'N', actExcel: row.actExcelYn || 'N', actUnmask: row.actUnmaskYn || 'N' })
  return {
    /**
     * @description 검색 조건에 맞는 목록을 조회해 반환한다.
     * @사용처 createLiveBase()에서 반환하는 객체의 list() 호출부.
     */
    async list(filters = {}) {
      const sequence = ++listSequence
      const roleCode = String(filters.roleCode || '').trim().toLowerCase()
      const roleName = String(filters.roleName || '').trim().toLowerCase()
      const keyword = filters.roleCode || filters.roleName
      const rows = await call(keyword ? `${ROLES_PATH}?keyword=${encodeURIComponent(keyword)}` : ROLES_PATH)
      if (!Array.isArray(rows)) throw new Error('역할 목록 응답 형식이 올바르지 않습니다.')
      const result = rows.map(rowOf).filter((row) =>
        (!roleCode || row.roleCode.toLowerCase().includes(roleCode) || (!roleName && row.roleName.toLowerCase().includes(roleCode)))
        && (!roleName || row.roleName.toLowerCase().includes(roleName))
        && (!filters.useYn || row.useYn === filters.useYn))
      if (sequence === listSequence) cache = result
      return result.map((row) => ({ ...row }))
    },
    /**
     * @description 식별자에 해당하는 항목을 조회해 반환한다.
     * @사용처 createLiveBase()에서 반환하는 객체의 get() 호출부.
     */
    async get(id) {
      const found = cache.find((row) => row.id === Number(id))
      if (!found) throw new Error('대상을 찾을 수 없습니다.')
      return { ...found }
    },
    /**
     * @description 신규·기존 항목의 입력값을 저장하고 결과를 반환한다.
     * @사용처 createLiveBase()에서 반환하는 객체의 save() 호출부.
     */
    async save(id, input) {
      // 역할 속성(구분·우선순위·기본 권한 7종)은 비워 보내면 서버가 기본값(등록) 또는 기존 값(수정)을 쓴다. 시스템 기본 역할 여부는 서버만 정한다.
      const body = { authorGrpCode: input.roleCode, authorGrpNm: input.roleName, authorDesc: input.description || null, useYn: input.useYn,
        roleTypeCode: input.roleType || null, prioOrd: input.priority ?? null,
        actReadYn: input.actRead || null, actCreateYn: input.actCreate || null, actUpdateYn: input.actUpdate || null, actDeleteYn: input.actDelete || null,
        actApprYn: input.actAppr || null, actExcelYn: input.actExcel || null, actUnmaskYn: input.actUnmask || null }
      await call(id ? `${ROLES_PATH}/${encodeURIComponent(id)}` : ROLES_PATH, { method: id ? 'PUT' : 'POST', body })
    },
    /**
     * @description 선택한 항목의 삭제를 처리한다.
     * @사용처 createLiveBase()에서 반환하는 객체의 remove() 호출부.
     */
    async remove(id) {
      await call(ROLES_PATH, { method: 'DELETE', body: { authorGrpIds: [Number(id)] } })
    },
  }
}

/**
 * @name createRoleStore
 * @description 미리보기·운영 저장소에 동일한 기본 역할 보호 규칙을 적용한다.
 * @param {Object} context - request, signal, preview
 * @returns {Object} 보호된 역할 저장소
 */
export function createRoleStore({ request, signal, preview }) {
  const base = preview
    ? withUnique(createPreviewStore('AMM_ROLE_MGT', ROLE_SEED), 'roleCode', '이미 등록된 역할 코드입니다.')
    : createLiveBase(request, signal)
  return {
    ...base,
    /**
     * @description 신규·기존 항목의 입력값을 저장하고 결과를 반환한다.
     * @사용처 createRoleStore()에서 반환하는 객체의 save() 호출부.
     */
    async save(id, input) {
      if (id) {
        const current = await base.get(id)
        if (current.builtin === 'Y' && input.useYn !== 'Y') throw new Error('기본 역할은 사용 상태를 변경할 수 없습니다.')
        return base.save(id, input)
      }
      return base.save(id, { ...input, builtin: 'N' })
    },
    /**
     * @description 선택한 항목의 삭제를 처리한다.
     * @사용처 createRoleStore()에서 반환하는 객체의 remove() 호출부.
     */
    async remove(id) {
      if ((await base.get(id)).builtin === 'Y') throw new Error('기본 역할은 삭제할 수 없습니다.')
      return base.remove(id)
    },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 권한그룹(롤) 목록·등록·수정·삭제와 기본 권한 보호를 제공한다. createLiveBase 는 운영 API 요청 공통 부분이다.
 * - 데이터 흐름: role-mgt.js·map-grp.js → createRoleStore → (preview 이면 메모리, 아니면 access/roles 요청).
 * - 개선점: 기본 권한그룹(BUILTIN_CODES: SYS_ADMIN·GEN_USER) 보호는 서버가 최종 판단한다. 화면의 삭제 막기는 안내용이다.
 * [초보자 핵심 개념]
 * 1) 보호 데이터: 지우면 시스템이 멈추는 기본 권한은 삭제·수정을 제한한다.
 * 2) 팩토리 함수: createXxx({ request, signal, preview }) 처럼 필요한 의존을 받아 객체를 만든다.
 */
