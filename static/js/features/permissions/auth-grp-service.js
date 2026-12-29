/**
 * @fileName auth-grp-service.js
 * @description 권한그룹과 메뉴 권한을 검증하고 운영·미리보기 처리를 분리한다.
 * @see auth-grp.js
 * @중요기능 그룹 입력 검증, 메뉴별 권한 저장, 데이터 범위 검증
 * @dependencies ./auth-grp-api.js, ../../common/validate.js
 * @연계API access/roles 하위 권한 API
 * @history 2026.11.14 권한 코드와 API 경계 주석 정리
 */
import { createRoleApi } from './auth-grp-api.js'
import { hasMaxLength, isRequired } from '../../common/validate.js'
import { createUnwrapper } from '../../common/api-response.js'

const permissionFields = ['inquireYn', 'createYn', 'updateYn', 'deleteYn', 'exportYn']
// 데이터 범위: ALL 전체, DEPT 부서, SELF 본인.
const scopeCodes = new Set(['ALL', 'DEPT', 'SELF'])

const menuCatalog = [
  { menuId: 1, parentMenuId: null, menuNm: '시스템 관리', menuPath: null },
  { menuId: 1110, parentMenuId: 1100, menuNm: '사용자 관리', menuPath: '/admin/uom/user-mgt' },
  { menuId: 120, parentMenuId: 100, menuNm: '시스템 관리', menuPath: '/admin/sys' },
  { menuId: 2, parentMenuId: null, menuNm: '권한·메뉴 관리', menuPath: null },
  { menuId: 1420, parentMenuId: 1400, menuNm: '권한그룹 관리', menuPath: '/admin/uom/auth-grp' },
  { menuId: 2210, parentMenuId: 2200, menuNm: '메뉴 관리', menuPath: '/admin/amm/menu-tree' },
]

const demoRoles = [
  {
    authorGrpId: 1,
    authorGrpCode: 'SYS_ADMIN',
    authorGrpNm: '시스템 최고관리자',
    authorDesc: '시스템 설정, 보안정책, 권한 및 전체 메뉴/API 무제한 관리',
    dataScopeCode: 'ALL',
    useYn: 'Y',
  },
  {
    authorGrpId: 2,
    authorGrpCode: 'SYS_MANAGER',
    authorGrpNm: '업무/기준정보 관리자',
    authorDesc: '사용자, 조직·부서, 공통코드 등 기준정보 운영 관리 (삭제 제한)',
    dataScopeCode: 'ALL',
    useYn: 'Y',
  },
  {
    authorGrpId: 3,
    authorGrpCode: 'DEPT_MANAGER',
    authorGrpNm: '부서 관리자',
    authorDesc: '소속 부서 및 하위 조직의 업무 데이터 조회·승인·엑셀 다운로드',
    dataScopeCode: 'DEPT',
    useYn: 'Y',
  },
  {
    authorGrpId: 4,
    authorGrpCode: 'GEN_USER',
    authorGrpNm: '일반 사용자',
    authorDesc: '본인 담당 업무의 등록·조회·수정 권한 (삭제 및 대량 다운로드 제한)',
    dataScopeCode: 'SELF',
    useYn: 'Y',
  },
  {
    authorGrpId: 5,
    authorGrpCode: 'AUDITOR',
    authorGrpNm: '보안·감사 열람자',
    authorDesc: '접속 이력, 개인정보 조회 이력, 시스템 오류 로그 읽기 전용 열람',
    dataScopeCode: 'ALL',
    useYn: 'Y',
  },
  {
    authorGrpId: 6,
    authorGrpCode: 'EXT_PARTNER',
    authorGrpNm: '외부 협력사',
    authorDesc: '기간제 외주/협력사 담당자용 제한적 메뉴 접근 권한',
    dataScopeCode: 'SELF',
    useYn: 'Y',
  },
  {
    authorGrpId: 7,
    authorGrpCode: 'CONTENT_MGR',
    authorGrpNm: '콘텐츠·알림 관리자',
    authorDesc: '공지·게시판·자료실 콘텐츠와 알림 템플릿 및 발송 이력 운영',
    dataScopeCode: 'ALL',
    useYn: 'Y',
  },
  {
    authorGrpId: 8,
    authorGrpCode: 'APPROVAL_MGR',
    authorGrpNm: '전자결재 운영자',
    authorDesc: '전자결재 양식·결재선·위임 설정과 부서별 결재 현황 운영',
    dataScopeCode: 'DEPT',
    useYn: 'Y',
  },
  {
    authorGrpId: 9,
    authorGrpCode: 'HR_MANAGER',
    authorGrpNm: '인사·조직 관리자',
    authorDesc: '사용자·조직·직급·직책과 인사 발령 기준정보 운영',
    dataScopeCode: 'ALL',
    useYn: 'Y',
  },
  {
    authorGrpId: 10,
    authorGrpCode: 'SECURITY_MGR',
    authorGrpNm: '보안 운영 관리자',
    authorDesc: '로그인·보안 정책과 접근통제 및 개인정보 접근 이력 운영',
    dataScopeCode: 'ALL',
    useYn: 'Y',
  },
]

// 데모 프리셋 [조회, 등록·수정, 삭제, 다운로드] → API 필드 (등록·수정은 같은 값으로 시작)
function yesNoPermissions(values) {
  return {
    inquireYn: values[0] ? 'Y' : 'N',
    createYn: values[1] ? 'Y' : 'N',
    updateYn: values[1] ? 'Y' : 'N',
    deleteYn: values[2] ? 'Y' : 'N',
    exportYn: values[3] ? 'Y' : 'N',
  }
}

/**
 * @description 미리보기 권한그룹에 사용할 메뉴별 권한값을 만든다.
 * @사용처 같은 파일의 이벤트·목록 콜백.
 */
function demoPermissions(roleCode) {
  const presets = {
    SYS_ADMIN: [
      [true, true, true, true],
      [true, true, true, true],
      [true, false, false, true],
      [true, true, true, true],
      [true, true, true, true],
      [true, true, true, true],
    ],
    SYS_MANAGER: [
      [true, true, false, true],
      [true, true, false, true],
      [true, true, false, true],
      [true, true, false, true],
      [true, true, false, true],
      [true, false, false, true],
    ],
    DEPT_MANAGER: [
      [true, true, false, true],
      [true, true, false, true],
      [true, true, false, true],
      [true, true, false, true],
      [true, true, false, true],
      [true, false, false, true],
    ],
    GEN_USER: [
      [true, false, false, false],
      [true, false, false, false],
      [true, false, false, false],
      [true, false, false, false],
      [true, false, false, false],
      [true, false, false, false],
    ],
    AUDITOR: menuCatalog.map(() => [true, false, false, false]),
    EXT_PARTNER: menuCatalog.map(() => [true, false, false, false]),
    CONTENT_MGR: menuCatalog.map(() => [true, false, false, true]),
    APPROVAL_MGR: menuCatalog.map(() => [true, true, false, true]),
    HR_MANAGER: menuCatalog.map(() => [true, true, false, true]),
    SECURITY_MGR: menuCatalog.map(() => [true, true, false, true]),
  }
  const preset = presets[roleCode] || menuCatalog.map(() => [false, false, false, false])
  return menuCatalog.map((menu, index) => ({
    ...menu,
    ...yesNoPermissions(preset[index]),
  }))
}

/**
 * @description 서버 응답의 성공 여부를 확인하고 업무 데이터 부분을 반환한다.
 * @사용처 같은 파일의 listRoles(), getRole(), saveRole().
 */
const unwrap = createUnwrapper('권한그룹 요청을 처리하지 못했습니다.', { strict: true, useResponseMessage: true })

/**
 * @description 서버 권한그룹 목록을 화면의 공통 행 형식으로 변환한다.
 * @사용처 같은 파일의 listRoles().
 */
function normalizeRoleList(data) {
  const roles = Array.isArray(data) ? data : data?.content
  if (!Array.isArray(roles)) throw new Error('권한그룹 목록 응답 형식이 올바르지 않습니다.')
  return roles
}

/**
 * @description 서버 상세 응답을 화면에서 편집할 필드와 메뉴 권한으로 정리한다.
 * @사용처 같은 파일의 getRole().
 */
function normalizeDetail(data) {
  if (!data || !Array.isArray(data.menus)) {
    throw new Error('메뉴 권한 상세 응답 형식이 올바르지 않습니다.')
  }
  return data
}

/**
 * @description 권한그룹 코드·이름 등 저장 입력을 검증한다.
 * @사용처 같은 파일의 saveRole().
 */
function validateRole(role) {
  if (!/^[A-Z0-9_]{1,20}$/.test(role.authorGrpCode || '')) {
    throw new Error('권한그룹 코드는 영문 대문자, 숫자, 밑줄로 1~20자 입력해 주세요.')
  }
  if (!isRequired(role.authorGrpNm) || !hasMaxLength(role.authorGrpNm, 100)) {
    throw new Error('권한그룹명은 1~100자로 입력해 주세요.')
  }
  if (!hasMaxLength(role.authorDesc || '', 500)) {
    throw new Error('설명은 500자 이내로 입력해 주세요.')
  }
  if (!['Y', 'N'].includes(role.useYn)) {
    throw new Error('사용 여부를 선택해 주세요.')
  }
}

/**
 * @description 메뉴 권한 목록을 복사해 원본과 편집 상태를 분리한다.
 * @사용처 같은 파일의 getRole().
 */
function cloneMenus(menus) {
  return menus.map((menu) => ({ ...menu }))
}

/**
 * @description 권한그룹 목록·상세·저장과 메뉴별 권한 저장 동작을 제공한다.
 * @사용처 pages/uom/auth-grp-screen.js에서 가져와 사용.
 */
export function createRoleService({ request, preview }) {
  const api = request ? createRoleApi(request) : null
  let roles = demoRoles.map((role) => ({ ...role }))
  const permissionsByRole = new Map(
    demoRoles.map((role) => [String(role.authorGrpId), demoPermissions(role.authorGrpCode)]),
  )
  let nextId = Math.max(...roles.map((role) => role.authorGrpId)) + 1

  return {
    /**
     * @description 검색 조건에 맞는 권한그룹 목록을 조회한다.
     * @사용처 pages/uom/auth-grp-screen.js의 loadRoles() → 반환 객체의 listRoles().
     */
    async listRoles(keyword = '', signal) {
      if (!preview) {
        return normalizeRoleList(unwrap(await api.list(keyword, signal)))
      }
      const normalizedKeyword = keyword.trim().toLocaleLowerCase()
      return roles
        .filter(
          (role) =>
            !normalizedKeyword ||
            role.authorGrpCode.toLocaleLowerCase().includes(normalizedKeyword) ||
            role.authorGrpNm.toLocaleLowerCase().includes(normalizedKeyword),
        )
        .map((role) => ({ ...role }))
    },

    /**
     * @description 선택 권한그룹의 상세와 메뉴 권한을 조회한다.
     * @사용처 pages/uom/auth-grp-screen.js의 selectRole() → 반환 객체의 getRole().
     */
    async getRole(authorGrpId, signal) {
      if (!preview) return normalizeDetail(unwrap(await api.get(authorGrpId, signal)))
      const role = roles.find((item) => String(item.authorGrpId) === String(authorGrpId))
      if (!role) throw new Error('선택한 권한그룹을 찾을 수 없습니다.')
      return {
        role: { ...role },
        menus: cloneMenus(permissionsByRole.get(String(authorGrpId)) || []),
      }
    },

    /**
     * @description 권한그룹의 등록·수정 입력을 검증해 저장한다.
     * @사용처 pages/uom/auth-grp-screen.js의 saveRole() → 반환 객체의 saveRole().
     */
    async saveRole(authorGrpId, input) {
      const role = {
        authorGrpCode: input.authorGrpCode.trim(),
        authorGrpNm: input.authorGrpNm.trim(),
        authorDesc: input.authorDesc.trim(),
        useYn: input.useYn,
      }
      validateRole(role)

      if (!preview) {
        const response = authorGrpId ? await api.update(authorGrpId, role) : await api.create(role)
        return unwrap(response)
      }

      const duplicate = roles.some(
        (item) =>
          item.authorGrpCode === role.authorGrpCode &&
          String(item.authorGrpId) !== String(authorGrpId),
      )
      if (duplicate) throw new Error('이미 사용 중인 권한그룹 코드입니다.')
      if (authorGrpId) {
        const index = roles.findIndex((item) => String(item.authorGrpId) === String(authorGrpId))
        if (index < 0) throw new Error('수정할 권한그룹을 찾을 수 없습니다.')
        roles[index] = { ...roles[index], ...role }
        return { ...roles[index] }
      }
      const created = {
        ...role,
        authorGrpId: nextId++,
        dataScopeCode: 'ALL',
      }
      roles = [...roles, created]
      permissionsByRole.set(
        String(created.authorGrpId),
        menuCatalog.map((menu) => ({
          ...menu,
          inquireYn: 'N',
          createYn: 'N',
          updateYn: 'N',
          deleteYn: 'N',
          exportYn: 'N',
        })),
      )
      return { ...created }
    },

    /**
     * @description 선택한 권한그룹들을 삭제한다.
     * @사용처 createRoleService()에서 반환하는 객체의 deleteRoles() 호출부.
     */
    async deleteRoles(authorGrpIds) {
      if (!authorGrpIds.length) throw new Error('삭제할 권한그룹을 선택해 주세요.')
      if (!preview) return unwrap(await api.deleteMany(authorGrpIds))
      const ids = new Set(authorGrpIds.map(String))
      roles = roles.filter((role) => !ids.has(String(role.authorGrpId)))
      ids.forEach((id) => permissionsByRole.delete(id))
    },

    /**
     * @description 선택 권한그룹의 메뉴별 기능·데이터 범위를 저장한다.
     * @사용처 pages/uom/auth-grp-screen.js의 savePermissions() → 반환 객체의 savePermissions().
     */
    async savePermissions(authorGrpId, dataScopeCode, menus) {
      if (!scopeCodes.has(dataScopeCode)) throw new Error('데이터 접근범위를 확인해 주세요.')
      const menuPermissions = menus.map((menu) => {
        const menuId = Number(menu.menuId)
        if (!Number.isSafeInteger(menuId) || menuId <= 0) {
          throw new Error('메뉴 식별자가 올바르지 않습니다.')
        }
        const permissions = Object.fromEntries(
          permissionFields.map((field) => [
            field,
            menu[field] === 'Y' || menu[field] === true ? 'Y' : 'N',
          ]),
        )
        return { menuId, ...permissions }
      })
      if (!preview) {
        return unwrap(
          await api.saveMenuPermissions(authorGrpId, { dataScopeCode, menuPermissions }),
        )
      }
      const role = roles.find((item) => String(item.authorGrpId) === String(authorGrpId))
      if (!role) throw new Error('권한그룹을 찾을 수 없습니다.')
      role.dataScopeCode = dataScopeCode
      permissionsByRole.set(
        String(authorGrpId),
        menus.map((menu) => ({
          ...menu,
          ...Object.fromEntries(
            permissionFields.map((field) => [
              field,
              menu[field] === 'Y' || menu[field] === true ? 'Y' : 'N',
            ]),
          ),
        })),
      )
      return null
    },
  }
}
