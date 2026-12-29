/**
 * @fileName organization-service.js
 * @description 부서 트리·상세·소속 사용자와 미리보기 데이터를 관리한다.
 * @see org-tree.js
 * @중요기능 조직 검색, 부서 저장·삭제, 소속 사용자 조회
 * @dependencies 공통 HTTP 요청 함수
 * @연계API departments 하위 조직 API
 * @history 2026.11.14 조직 조회 및 미리보기 흐름 주석 정리
 */
/**
 * @description 공통 응답이면 성공 여부와 데이터를 해제하고 그 밖의 응답은 원래 값을 반환한다.
 * @사용처 같은 파일의 getTree(), getDepartment(), listUsers().
 */
import { todayKey } from '../../common/date.js'
import { toCsvBlob } from '../../common/csv.js'
import { createInterfaceService } from '../integration/interface-service.js'
import { createUserApi } from '../users/user-api.js'
import { createUnwrapper } from '../../common/api-response.js'

const unwrap = createUnwrapper('조직 정보를 처리하지 못했습니다.', { useResponseMessage: true })

// [주의] 미리보기 이력의 시간은 브라우저 로컬 시간대이며 서버 감사 시간이 아니다.
function localDateTime() {
  const date = new Date()
  /**
   * @description 날짜·시간 구성 숫자를 두 자리로 맞춘다.
   * @사용처 같은 파일의 localDateTime().
   */
  const twoDigits = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}T${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}:${twoDigits(date.getSeconds())}.${String(date.getMilliseconds()).padStart(3, '0')}`
}

/**
 * @description 운영 데이터와 분리된 미리보기용 초기 상태를 만든다.
 * @사용처 같은 파일의 createOrganizationService().
 */
function createPreviewState() {
  /**
   * @description 미리보기 조직의 계층·명칭·사용 상태를 가진 부서 항목을 만든다.
   * @사용처 같은 파일의 createPreviewState().
   */
  const department = (deptId, parentId, deptCode, deptNm, deptDesc, deptPath, deptLevel, sortOrdr) => ({
    deptId,
    parentId,
    deptCode,
    deptNm,
    deptDesc,
    deptPath,
    deptLevel,
    sortOrdr,
    useYn: 'Y',
    sourceCode: 'LOCAL', deptNmEn: '', deptTypeCode: 'TEAM', portalVisibleYn: 'Y', approvalAutoYn: 'N', validFrom: '2024-01-01', validTo: '9999-12-31',
    createdAt: '2026-11-01T09:00:00',
    updatedAt: '2026-11-01T09:00:00',
    version: '2026-11-01T09:00:00',
  })
  const departments = [
    department(1, null, 'D0001', '본사', '회사 전체를 총괄하는 최상위 조직', '/1/', 1, 1),
    department(10, 1, 'D0010', '경영지원본부', '경영 지원 총괄', '/1/10/', 2, 1),
    department(11, 1, 'D0011', '영업본부', '국내외 영업 총괄', '/1/11/', 2, 2),
    department(12, 1, 'D0012', '개발본부', '서비스 개발 및 운영 총괄', '/1/12/', 2, 3),
    department(13, 1, 'D0013', '마케팅실', '브랜드 마케팅 및 홍보 총괄', '/1/13/', 2, 4),
    department(14, 1, 'D0014', '전략기획실', '경영 전략 및 사업 기획', '/1/14/', 2, 5),
    department(20, 10, 'D0020', '인사팀', '채용·평가·보상·인사 운영', '/1/10/20/', 3, 1),
    department(21, 10, 'D0021', '총무팀', '자산·구매·시설 관리', '/1/10/21/', 3, 2),
    department(22, 10, 'D0022', '재무회계팀', '자금·회계·결산·세무', '/1/10/22/', 3, 3),
    department(23, 10, 'D0023', '법무팀', '계약·법무·컴플라이언스', '/1/10/23/', 3, 4),
    department(30, 11, 'D0030', '국내영업팀', '국내 고객 영업 및 계약', '/1/11/30/', 3, 1),
    department(31, 11, 'D0031', '해외영업팀', '해외 고객 영업 및 수출', '/1/11/31/', 3, 2),
    department(32, 11, 'D0032', '영업지원팀', '영업 기획 및 지원', '/1/11/32/', 3, 3),
    department(2, 12, 'D0002', '개발팀', '애플리케이션 설계 및 개발', '/1/12/2/', 3, 1),
    department(3, 12, 'D0003', '운영팀', '시스템 운영 및 인프라 관리', '/1/12/3/', 3, 2),
    department(40, 12, 'D0040', '품질관리팀', '테스트 및 품질 보증', '/1/12/40/', 3, 3),
    department(41, 12, 'D0041', '정보보안팀', '보안 정책 및 침해 대응', '/1/12/41/', 3, 4),
    department(50, 13, 'D0050', '마케팅팀', '브랜드·디지털 마케팅', '/1/13/50/', 3, 1),
    department(51, 13, 'D0051', '홍보팀', '언론·대외 커뮤니케이션', '/1/13/51/', 3, 2),
    department(60, 14, 'D0060', '기획팀', '사업 기획 및 전략 과제', '/1/14/60/', 3, 1),
  ]
  const users = [
    {
      userId: 1,
      deptId: 2,
      loginId: 'developer',
      userNm: '개발담당자',
      positionCode: '사원',
      dutyCode: '팀원',
      statusNm: '재직',
    },
    {
      userId: 2,
      deptId: 2,
      loginId: 'developer2',
      userNm: '플랫폼담당자',
      positionCode: '대리',
      dutyCode: '팀원',
      statusNm: '재직',
    },
    {
      userId: 3,
      deptId: 3,
      loginId: 'general',
      userNm: '일반사용자',
      positionCode: '대리',
      dutyCode: '팀원',
      statusNm: '재직',
    },
  ]
  departments.find(row => row.deptId === 2).sourceCode = 'HR'
  return { departments, users, concurrent: [{ userId: 3, deptId: 2, dutyCode: 'MEMBER', startDate: '2024-01-01', endDate: null }], nextId: 61 }
}

/**
 * @description 부서 목록을 부모·자식 트리로 구성하고 검색 일치 부서의 상위 경로를 유지한다.
 * @사용처 같은 파일의 getTree().
 */
function buildTree(departments, keyword = '') {
  const query = keyword.trim().toLocaleLowerCase()
  const byParent = new Map()
  departments.forEach((department) => {
    const key = department.parentId ?? null
    const siblings = byParent.get(key) || []
    siblings.push(department)
    byParent.set(key, siblings)
  })

  /**
   * @description 현재 부서의 하위 노드를 조립하고 검색 일치 여부를 함께 계산한다.
   * @사용처 같은 파일의 buildTree()에서 참조.
   */
  function makeNode(department) {
    const children = (byParent.get(department.deptId) || [])
      .sort((left, right) => left.sortOrdr - right.sortOrdr || left.deptId - right.deptId)
      .map(makeNode)
    const matches =
      !query ||
      `${department.deptNm} ${department.deptCode}`.toLocaleLowerCase().includes(query)
    // 일치한 하위 부서의 상위 경로를 유지해야 검색 결과의 계층을 이해할 수 있다.
    return { ...department, children, matches: matches || children.some((child) => child.matches) }
  }

  /**
   * @description 검색에 맞지 않는 가지를 제외하고 표시할 부서 트리만 반환한다.
   * @사용처 같은 파일의 buildTree()에서 참조.
   */
  function filterMatches(node) {
    const children = node.children.map(filterMatches).filter(Boolean)
    if (!node.matches) return null
    const result = { ...node, children }
    delete result.matches
    return result
  }

  return (byParent.get(null) || [])
    .sort((left, right) => left.sortOrdr - right.sortOrdr || left.deptId - right.deptId)
    .map(makeNode)
    .map(filterMatches)
    .filter(Boolean)
}

/**
 * @description 미리보기 상태에서 부서를 찾고 없는 부서 요청은 거부한다.
 * @사용처 같은 파일의 getDepartment(), save().
 */
function getPreviewDepartment(state, deptId) {
  const department = state.departments.find((item) => String(item.deptId) === String(deptId))
  if (!department) throw new Error('부서 정보를 찾을 수 없습니다.')
  return { ...department }
}

/**
 * @name createOrganizationService
 * @param {Object} [options] - 공통 요청 함수, 미리보기 여부와 취소 신호
 * @returns {Object} 조직 조회·저장 함수 모음
 * @throws {TypeError} 운영 모드에 요청 함수가 없는 경우
 */
export function createOrganizationService({ request, preview = false, signal } = {}) {
  if (!preview && typeof request !== 'function') throw new TypeError('공통 요청 함수가 필요합니다.')
  const state = preview ? createPreviewState() : null
  const basePath = 'departments'
  const directoryPath = 'user-directory'
  const interfaces = createInterfaceService({ request, preview, signal })
  function previewMembers(deptId) {
    const current = getPreviewDepartment(state, deptId)
    return [...state.users.filter(user => String(user.deptId) === String(deptId)).map(user => ({ ...user, affiliation: 'PRIMARY' })),
      ...state.concurrent.filter(row => String(row.deptId) === String(deptId) && row.startDate <= todayKey() && (!row.endDate || row.endDate >= todayKey())).map(row => ({ ...state.users.find(user => user.userId === row.userId), ...row, affiliation: 'CONCURRENT' }))]
      .map(user => ({ userId: user.userId, affiliation: user.affiliation, employeeNo: `2026${String(user.userId).padStart(4, '0')}`, name: user.userNm,
        position: user.positionCode, duty: user.dutyCode, employeeStatus: 'ACTIVE', accountStatus: 'ACTIVE', head: current.managerUserId === user.userId,
        startDate: user.startDate || null, endDate: user.endDate || null }))
  }
  /**
   * @description 업무 요청에 화면 취소 신호를 전달해 공통 HTTP 요청 함수를 호출한다.
   * @사용처 같은 파일의 getTree(), getDepartment(), listUsers().
   */
  function callApi(path, options) {
    if (signal) return request(path, { ...(options || {}), signal })
    if (options) return request(path, options)
    return request(path)
  }

  return {
    /**
     * @description 부서명·코드 검색 조건의 조직 트리를 조회한다.
     * @사용처 pages/cdv/org-dir-screen.js의 loadTree(), pages/uom/org-tree-screen.js의 loadTree() → 반환
     * 객체의 getTree().
     */
    async getTree(keyword = '') {
      if (preview) return buildTree(state.departments.map(row => ({ ...row, primaryCount: state.users.filter(user => user.deptId === row.deptId).length })), keyword)
      const path = keyword
        ? `${basePath}/tree/search?keyword=${encodeURIComponent(keyword)}&includeInactive=true`
        : `${basePath}/tree?includeInactive=true`
      return unwrap(await callApi(path))
    },

    /**
     * @description 선택 부서의 상세 정보를 조회한다.
     * @사용처 pages/uom/org-tree-screen.js의 selectDepartment() → 반환 객체의 getDepartment().
     */
    async getDepartment(deptId) {
      if (preview) {
        const detail = getPreviewDepartment(state, deptId), members = previewMembers(deptId)
        return { ...detail, primaryCount: members.filter(row => row.affiliation === 'PRIMARY').length, concurrentCount: members.filter(row => row.affiliation === 'CONCURRENT').length }
      }
      return unwrap(await callApi(`${basePath}/${encodeURIComponent(deptId)}`))
    },

    /**
     * @description 선택 부서의 소속 사용자를 페이지 단위로 조회한다.
     * @사용처 pages/cdv/org-dir-screen.js의 loadUsers(), pages/uom/org-tree-screen.js의 loadUsers() → 반환
     * 객체의 listUsers().
     */
    async listUsers(deptId, { page = 1, size = 10 } = {}) {
      if (preview) {
        const users = state.users.filter((user) => String(user.deptId) === String(deptId))
        return {
          content: users.slice((page - 1) * size, page * size).map((user) => ({ ...user })),
          totalCount: users.length,
          page,
          size,
          totalPages: Math.ceil(users.length / size),
        }
      }
      const query = new URLSearchParams({
        page: String(page),
        size: String(size),
        sort: 'LOGIN_ID',
      })
      return unwrap(
        await callApi(`departments/${encodeURIComponent(deptId)}/users?${query}`),
      )
    },

    /**
     * @description 일반 사용자용 공개 조직 트리를 부서명·코드로 조회한다.
     * @사용처 pages/cdv/org-dir-screen.js의 loadTree(), pages/cdv/addr-screen.js의 loadDepartments().
     */
    async getDirectoryTree(keyword = '') {
      if (preview) return buildTree(state.departments, keyword)
      const query = keyword.trim()
      const suffix = query ? `?keyword=${encodeURIComponent(query)}` : ''
      return unwrap(await callApi(`${directoryPath}/departments${suffix}`))
    },

    /**
     * @description 개인정보를 제외한 임직원 업무 연락처를 부서·검색어·페이지 조건으로 조회한다.
     * @사용처 pages/cdv/org-dir-screen.js의 loadUsers(), pages/cdv/addr-screen.js의 검색.
     */
    async searchDirectoryEmployees({ deptId, keyword = '', page = 1, size = 20 } = {}) {
      if (preview) {
        const query = keyword.trim().toLocaleLowerCase()
        const matches = state.users
          .filter((user) => !deptId || String(user.deptId) === String(deptId))
          .map((user) => {
            const department = state.departments.find((row) => row.deptId === user.deptId)
            return {
              employeeNm: user.userNm,
              deptNm: department?.deptNm || '',
              positionNm: user.positionCode || '',
              dutyNm: user.dutyCode || '',
            }
          })
          .filter((user) => !query || [
            user.employeeNm,
            user.deptNm,
            user.positionNm,
            user.dutyNm,
          ].some((value) => value.toLocaleLowerCase().includes(query)))
        const start = (page - 1) * size
        return {
          content: matches.slice(start, start + size),
          totalCount: matches.length,
          page,
          size,
          totalPages: Math.ceil(matches.length / size),
        }
      }
      const params = new URLSearchParams({ page: String(page), size: String(size) })
      if (deptId) params.set('deptId', String(deptId))
      if (keyword.trim()) params.set('keyword', keyword.trim())
      return unwrap(await callApi(`${directoryPath}/employees?${params}`))
    },

    /**
     * @description 입력 부서 코드의 중복 여부를 확인한다.
     * @사용처 pages/uom/org-tree-screen.js의 saveDepartment() → 반환 객체의 checkCode().
     */
    async checkCode(deptCode, excludeDeptId = null) {
      if (preview) {
        return !state.departments.some(
          (department) =>
            department.deptCode === deptCode &&
            String(department.deptId) !== String(excludeDeptId),
        )
      }
      const query = new URLSearchParams({ departmentCode: deptCode })
      if (excludeDeptId !== null) query.set('excludeDepartmentId', String(excludeDeptId))
      const result = unwrap(await callApi(`${basePath}/code/check?${query}`))
      return Boolean(result?.available)
    },

    /**
     * @description 신규·기존 항목의 입력값을 저장하고 결과를 반환한다.
     * @사용처 pages/uom/org-tree-screen.js의 saveDepartment() → 반환 객체의 save().
     */
    async save(deptId, input) {
      if (!preview) {
        const { version, ...fields } = input
        const body = {
          ...fields,
          parentId: input.parentId ? Number(input.parentId) : null,
          sortOrdr: Number(input.sortOrdr),
        }
        const path = deptId ? `${basePath}/${encodeURIComponent(deptId)}` : basePath
        const options = { method: deptId ? 'PUT' : 'POST', body }
        if (deptId) options.body.version = version
        return unwrap(await callApi(path, options))
      }

      const id = deptId ? Number(deptId) : state.nextId++
      const existing = deptId ? getPreviewDepartment(state, deptId) : null
      if (existing?.sourceCode === 'HR' && ['deptCode', 'deptNm', 'parentId', 'deptNmEn', 'deptTypeCode', 'validFrom', 'validTo', 'useYn'].some(key => String(existing[key] ?? '') !== String(input[key] ?? ''))) throw new Error('HR 연동 부서의 기준정보는 원천 인사 시스템에서 변경해 주세요.')
      if (existing && existing.deptCode !== input.deptCode) throw new Error('부서코드는 등록 후 변경할 수 없습니다.')
      if (deptId && input.useYn === 'N' && (previewMembers(deptId).length || state.departments.some(row => row.parentId === id && row.useYn === 'Y'))) throw new Error('소속 인원 또는 활성 하위 부서가 남아 있습니다. 인원 이동 후 중지해 주세요.')
      if (input.managerChanged && input.managerUserId && !previewMembers(deptId).some(row => row.userId === Number(input.managerUserId))) throw new Error('부서의 원소속 또는 유효한 겸직자만 부서장으로 지정할 수 있습니다.')
      const saved = {
        ...(existing || {}),
        deptId: id,
        parentId: input.parentId ? Number(input.parentId) : null,
        deptCode: input.deptCode,
        deptNm: input.deptNm,
        deptDesc: input.deptDesc || null,
        sortOrdr: Number(input.sortOrdr),
        useYn: input.useYn,
        createdAt: existing?.createdAt || localDateTime(),
        updatedAt: localDateTime(),
        version: localDateTime(),
        deptNmEn: input.deptNmEn || '', deptTypeCode: input.deptTypeCode || 'TEAM', sourceCode: existing?.sourceCode || 'LOCAL',
        portalVisibleYn: input.portalVisibleYn || 'Y', approvalAutoYn: input.approvalAutoYn || 'N', validFrom: input.validFrom || '1900-01-01', validTo: input.validTo || '9999-12-31',
        managerUserId: input.managerChanged ? Number(input.managerUserId) || null : existing?.managerUserId,
        managerName: input.managerChanged ? state.users.find(user => user.userId === Number(input.managerUserId))?.userNm || '' : existing?.managerName,
      }
      const ancestors = []
      let parent = saved.parentId
      while (parent !== null) {
        if (parent === id) throw new Error('상위 부서가 자기 자신 또는 하위 부서일 수 없습니다.')
        const item = state.departments.find((department) => department.deptId === parent)
        if (!item) throw new Error('상위 부서를 찾을 수 없습니다.')
        ancestors.unshift(item.deptId)
        parent = item.parentId
      }
      saved.deptLevel = ancestors.length + 1
      saved.deptPath = `/${[...ancestors, id].join('/')}/`
      state.departments = deptId
        ? state.departments.map((department) => (department.deptId === id ? saved : department))
        : [...state.departments, saved]
      return { ...saved }
    },

    /**
     * @description 선택 부서의 삭제를 요청하거나 미리보기 삭제 조건을 검사한다.
     * @사용처 pages/uom/org-tree-screen.js의 deleteDepartment() → 반환 객체의 deleteDepartment().
     */
    async deleteDepartment(deptId) {
      if (!preview) {
        await callApi(`${basePath}/${encodeURIComponent(deptId)}`, { method: 'DELETE' })
        return
      }
      const id = Number(deptId)
      if (getPreviewDepartment(state, id).sourceCode === 'HR') throw new Error('HR 연동 부서는 삭제할 수 없습니다.')
      if (state.departments.some((department) => department.parentId === id)) {
        throw new Error('하위 부서가 있어 삭제할 수 없습니다.')
      }
      if (state.users.some((user) => user.deptId === id)) {
        throw new Error('소속 사용자가 있어 삭제할 수 없습니다.')
      }
      state.departments = state.departments.filter((department) => department.deptId !== id)
    },
    async listMembers(deptId, { page = 1, size = 20, affiliation = 'ALL', keyword = '' } = {}) {
      if (!preview) return unwrap(await callApi(`${basePath}/${encodeURIComponent(deptId)}/members?${new URLSearchParams({ page, size, affiliation, keyword })}`))
      const rows = previewMembers(deptId).filter(row => (affiliation === 'ALL' || row.affiliation === affiliation) && `${row.name} ${row.employeeNo}`.includes(keyword))
      return { content: rows.slice((page - 1) * size, page * size), totalCount: rows.length, page, size, totalPages: Math.ceil(rows.length / size) }
    },
    async saveOrder(items) {
      if (!preview) return unwrap(await callApi(`${basePath}/order`, { method: 'PUT', body: { items } }))
      for (const item of items) if (getPreviewDepartment(state, item.deptId).version !== item.version) throw new Error('부서 정보가 변경되었습니다. 다시 조회해 주세요.')
      state.departments = state.departments.map(row => { const item = items.find(item => item.deptId === row.deptId); return item ? { ...row, sortOrdr: item.sortOrdr, version: localDateTime() } : row })
    },
    async export() {
      if (!preview) return { filename: '조직도.xlsx', blob: await callApi(`${basePath}/export`, { responseType: 'blob', expectedContentType: 'spreadsheetml.sheet' }) }
      return { filename: '조직도-미리보기.csv', blob: toCsvBlob(['부서코드', '부서명', '원천', '사용여부'], state.departments.map(row => [row.deptCode, row.deptNm, row.sourceCode, row.useYn])) }
    },
    async hrAvailability() { return (await interfaces.sources()).some(row => row.code === 'HR' && row.enabled && row.ready) },
    syncHr: () => interfaces.sync('HR', globalThis.crypto.randomUUID()),
    async searchUsers(keyword, page = 1) {
      if (!preview) return unwrap(await callApi(`system/users?${new URLSearchParams({ keyword, page, size: 20, statusCode: 'ACTIVE', useYn: 'Y', lockYn: 'N' })}`))
      const rows = state.users.filter(user => `${user.loginId} ${user.userNm}`.includes(keyword))
      return { content: rows, totalCount: rows.length, page: 1, totalPages: 1, size: 20 }
    },
    async addConcurrent(input) {
      if (!preview) return unwrap(await callApi('admin/concurrent-posts', { method: 'POST', body: input }))
      if (state.concurrent.some(row => row.userId === input.userId && row.deptId === input.deptId)) throw new Error('이미 겸직이 등록된 사용자입니다.')
      state.concurrent.push({ ...input })
    },
    async dutyOptions() {
      if (preview) return [{ value: 'MEMBER', label: '팀원' }, { value: 'HEAD', label: '팀장' }]
      const rows = unwrap(await createUserApi(request).codeOptions(signal))
      return rows.filter(row => row.groupCode === 'DUTY_CODE').map(row => ({ value: row.code, label: row.name }))
    },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 부서 트리·상세·소속 사용자 조회와 부서 생성·수정·이동·폐지 요청, 미리보기 데이터를 담당한다.
 * - 데이터 흐름: org-tree.js → createOrganizationService → request(departments...) → 공통 응답 해제(성공 여부 확인 후 data) → 트리 구조.
 * - 개선점: 부서 이동·폐지 가능 여부는 서버가 최종 판단한다. 화면의 사전 검사는 안내용이다.
 * [초보자 핵심 개념]
 * 1) 트리 구조: parentId 로 부모를 가리키는 목록을 부모-자식 형태로 바꿔 표시한다.
 * 2) 응답 해제(unwrap): { success, data } 형태에서 실패를 예외로 바꾸고 data 만 꺼낸다.
 */
