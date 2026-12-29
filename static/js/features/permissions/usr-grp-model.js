/**
 * @fileName usr-grp-model.js
 * @description 사용자그룹 API 응답(camelCase·snake_case 혼용)을 화면 행으로 변환하는 순수 함수 모음.
 * @see pages/uom/usr-grp-screen.js
 * @중요기능 그룹·구성원·권한그룹·이력 정규화, 페이지 응답 정리, 구성원 추가 입력 사전 검증
 * @dependencies 없음
 * @연계API user-groups 하위 API 응답
 * @history 2026.12.12 usr-grp-screen.js 에서 정규화 함수를 분리(동작 변경 없음)
 */

/**
 * @description 조회 객체의 후보 필드에서 사용할 값을 찾아 반환한다.
 * @사용처 같은 파일의 normalizeGroup(), normalizeMember(), normalizeAuthGroup().
 */
function valueOf(source, camelKey, snakeKey) {
  return source?.[camelKey] ?? source?.[snakeKey]
}

/**
 * @description 사용자그룹 응답의 필드를 화면에서 사용할 그룹 행으로 변환한다.
 * @사용처 같은 파일의 loadGroupDetail(), saveGroup().
 */
export function normalizeGroup(source) {
  const record = source?.group || source
  if (!record || typeof record !== 'object') throw new Error('사용자그룹 응답 형식을 확인해 주세요.')
  return {
    id: valueOf(record, 'userGroupId', 'user_group_id') ?? valueOf(record, 'groupId', 'group_id') ?? record.id,
    code: valueOf(record, 'groupCode', 'group_code') || '',
    name: valueOf(record, 'groupNm', 'group_nm') || valueOf(record, 'groupName', 'group_name') || '',
    type: valueOf(record, 'groupTypeCode', 'group_type_code') || '',
    parent: valueOf(record, 'parentGroupId', 'parent_group_id') ?? '',
    useYn: valueOf(record, 'useYn', 'use_yn') || 'Y',
    startDate: valueOf(record, 'validFrom', 'valid_from') || '',
    endDate: valueOf(record, 'validTo', 'valid_to') || '',
    description: record.description || record.groupDesc || record.group_desc || '',
    version: record.version,
    memberCount: Number(valueOf(record, 'memberCount', 'member_count') || 0),
    authGroupCount: Number(valueOf(record, 'authCount', 'auth_count') ?? valueOf(record, 'authGroupCount', 'auth_group_count') ?? 0),
  }
}

/**
 * @description 서버 페이지 응답의 목록과 페이지 정보를 화면 형식으로 정리한다.
 * @사용처 같은 파일의 refreshParentOptions(), loadMemberList(), loadAuthGroupList().
 */
export function normalizePage(data, errorMessage) {
  const items = Array.isArray(data) ? data : data?.content || data?.items
  if (!Array.isArray(items)) throw new Error(errorMessage)
  return {
    items,
    totalCount: Number(data?.totalCount ?? data?.total_count ?? items.length),
    page: Number(data?.page || 1),
    size: Number(data?.size || items.length),
    totalPages: Number(data?.totalPages ?? data?.total_pages ?? Math.ceil(items.length / Math.max(1, Number(data?.size || items.length)))),
  }
}

/**
 * @description 구성원 추가 입력(선택 건수·적용기간·사유)을 검증해 첫 오류 문구를 반환한다. 서버 검증과 별개의 사전 안내다.
 * @param {{selectedCount: number, start: string, end: string, reason: string}} input - 팝업 입력값
 * @returns {string} 오류 문구, 정상이면 빈 문자열
 * @사용처 같은 파일의 openMemberDialog() 저장 버튼.
 */
export function validateMemberAddInput({ selectedCount, start, end, reason }) {
  if (!selectedCount) return '추가할 구성원을 선택해 주세요.'
  if (!start || (end && end < start)) return '적용기간을 확인해 주세요.'
  if (!reason.trim()) return '구성원 추가 사유를 입력해 주세요.'
  return ''
}

/**
 * @description 서버 구성원 응답을 화면에서 사용할 구성원 행으로 변환한다.
 * @사용처 같은 파일의 loadMemberList(), loadCandidates()에서 참조.
 */
export function normalizeMember(source) {
  const includedValue = valueOf(source, 'includedYn', 'included_yn') ?? valueOf(source, 'alreadyIncluded', 'already_included') ??
    valueOf(source, 'memberYn', 'member_yn')
  return {
    membershipId: valueOf(source, 'userGroupMemberId', 'user_group_member_id') ?? source.id,
    userId: valueOf(source, 'userId', 'user_id') ?? source.id,
    employeeNo: valueOf(source, 'employeeNo', 'employee_no') || '',
    loginId: valueOf(source, 'loginId', 'login_id') || '',
    name: valueOf(source, 'userName', 'user_name') || valueOf(source, 'userNm', 'user_nm') || '',
    department: valueOf(source, 'deptName', 'dept_name') || valueOf(source, 'deptNm', 'dept_nm') || '',
    departmentId: valueOf(source, 'deptId', 'dept_id') || '',
    // 서버 응답은 직급·직책 한글명(positionNm, dutyNm)을 주므로 코드보다 이름을 우선 표시한다.
    position: valueOf(source, 'positionNm', 'position_nm') || valueOf(source, 'gradeName', 'grade_name') || valueOf(source, 'gradeCode', 'grade_code') || '',
    gradeCode: valueOf(source, 'gradeCode', 'grade_code') || (source?.positionNm === undefined ? '' : source.positionCode || ''),
    duty: valueOf(source, 'dutyNm', 'duty_nm') || valueOf(source, 'positionName', 'position_name') || valueOf(source, 'dutyCode', 'duty_code') || valueOf(source, 'positionCode', 'position_code') || '',
    positionCode: source?.dutyNm === undefined ? (valueOf(source, 'positionCode', 'position_code') || '') : (source.dutyCode || ''),
    status: valueOf(source, 'userStatus', 'user_status') || valueOf(source, 'accountStatusCode', 'account_status_code') || 'ACTIVE',
    included: includedValue === true || includedValue === 'Y',
    role: valueOf(source, 'groupRoleCode', 'group_role_code') || '멤버',
    validFrom: valueOf(source, 'validFrom', 'valid_from') || '',
    validTo: valueOf(source, 'validTo', 'valid_to') || '',
  }
}

/**
 * @description 연결 권한그룹의 응답 필드를 화면 행으로 변환한다.
 * @사용처 같은 파일의 loadAuthGroupList(), loadAuthGroupCandidates()에서 참조.
 */
export function normalizeAuthGroup(source) {
  const linkedValue = valueOf(source, 'linked', 'linked') ?? valueOf(source, 'linkedYn', 'linked_yn')
  return {
    id: valueOf(source, 'authGroupId', 'auth_group_id') ?? valueOf(source, 'authorGrpId', 'author_grp_id') ?? source.id,
    linkId: valueOf(source, 'userGroupAuthId', 'user_group_auth_id'),
    code: valueOf(source, 'authGroupCode', 'auth_group_code') || valueOf(source, 'authorGrpCode', 'author_grp_code') || '',
    name: valueOf(source, 'authGroupName', 'auth_group_name') || valueOf(source, 'authorGrpNm', 'author_grp_nm') || '',
    scope: valueOf(source, 'dataScopeCode', 'data_scope_code') || '',
    startDate: valueOf(source, 'validFrom', 'valid_from') || '',
    endDate: valueOf(source, 'validTo', 'valid_to') || '',
    useYn: valueOf(source, 'useYn', 'use_yn') || 'Y',
    linked: linkedValue === true || linkedValue === 'Y',
  }
}

/**
 * @description 변경 이력의 서버 응답을 화면 표시값으로 변환한다.
 * @사용처 같은 파일의 이벤트·목록 콜백.
 */
export function normalizeHistory(source, groupId) {
  return {
    groupId,
    date: valueOf(source, 'changedAt', 'changed_at') ||
      valueOf(source, 'createdAt', 'created_at') ||
      valueOf(source, 'changeDate', 'change_date') || '',
    type: valueOf(source, 'actionName', 'action_name') ||
      valueOf(source, 'actionCode', 'action_code') || '',
    content: valueOf(source, 'changeContent', 'change_content') || source.description || '',
    before: valueOf(source, 'beforeValue', 'before_value') ||
      valueOf(source, 'oldValue', 'old_value') || '-',
    after: valueOf(source, 'afterValue', 'after_value') ||
      valueOf(source, 'newValue', 'new_value') || '-',
    actor: valueOf(source, 'changedByName', 'changed_by_name') ||
      valueOf(source, 'changedBy', 'changed_by') || '',
    reason: valueOf(source, 'changeReason', 'change_reason') || '',
  }
}
