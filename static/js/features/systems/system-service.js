/**
 * @fileName system-service.js
 * @description 시스템 기준정보를 조회·변환하고 미리보기 데이터를 관리한다.
 * @see sys-application.js
 * @중요기능 시스템 조회·저장, 연결 요약, 다운로드
 * @dependencies ../../common/csv.js
 * @연계API systems 하위 시스템 관리 API
 * @history 2026.11.14 시스템 응답과 미리보기 주석 정리
 */
import { toCsvBlob } from '../../common/csv.js'
import { createUnwrapper } from '../../common/api-response.js'

/**
 * @description 서버 응답의 성공 여부를 확인하고 업무 데이터 부분을 반환한다.
 * @사용처 같은 파일의 list(), get(), getSummary().
 */
const unwrap = createUnwrapper('시스템 정보를 처리하지 못했습니다.', { useResponseMessage: true })

/**
 * @description 조회 객체의 후보 필드에서 사용할 값을 찾아 반환한다.
 * @사용처 같은 파일의 normalizeSystem(), getSummary().
 */
function valueOf(source, camelKey, snakeKey) {
  return source?.[camelKey] ?? source?.[snakeKey]
}

// 기존 camelCase 응답과 snake_case 응답을 화면에서 같은 필드로 사용한다.
function normalizeSystem(source) {
  if (!source || typeof source !== 'object') throw new Error('시스템 응답 형식을 확인해 주세요.')
  return {
    sysId: valueOf(source, 'sysId', 'sys_id'),
    sysCode: valueOf(source, 'sysCode', 'sys_code'),
    sysNm: valueOf(source, 'sysNm', 'sys_nm'),
    domainUrl: valueOf(source, 'domainUrl', 'domain_url') || '',
    sysDesc: valueOf(source, 'sysDesc', 'sys_desc') || '',
    useYn: valueOf(source, 'useYn', 'use_yn'),
    createdAt: valueOf(source, 'createdAt', 'created_at') || '',
    createdBy: valueOf(source, 'createdBy', 'created_by') || '',
    updatedAt: valueOf(source, 'updatedAt', 'updated_at') || '',
    updatedBy: valueOf(source, 'updatedBy', 'updated_by') || '',
    version: source.version || valueOf(source, 'updatedAt', 'updated_at') || '',
  }
}

/**
 * @description 운영 데이터와 분리된 미리보기용 초기 상태를 만든다.
 * @사용처 같은 파일의 createSystemService().
 */
function createPreviewState() {
  const registeredAt = '2026-11-12T09:00:00'
  const systems = [
    {
      sysId: 1,
      sysCode: 'WCP',
      sysNm: '웹 공통관리 플랫폼',
      domainUrl: 'https://wcp.example.com',
      sysDesc: '플랫폼 운영 기준 관리',
      useYn: 'Y',
      createdAt: registeredAt,
      createdBy: 'admin',
      updatedAt: registeredAt,
      updatedBy: 'admin',
    },
    {
      sysId: 2,
      sysCode: 'SCM',
      sysNm: '공급망 관리',
      domainUrl: 'https://scm.example.com',
      sysDesc: '공급망 업무 시스템',
      useYn: 'Y',
      createdAt: registeredAt,
      createdBy: 'admin',
      updatedAt: registeredAt,
      updatedBy: 'admin',
    },
    {
      sysId: 3,
      sysCode: 'ERP',
      sysNm: '전사 자원관리',
      domainUrl: 'https://erp.example.com',
      sysDesc: 'ERP 업무 시스템',
      useYn: 'Y',
      createdAt: registeredAt,
      createdBy: 'admin',
      updatedAt: registeredAt,
      updatedBy: 'admin',
    },
  ]
  return {
    systems,
    summaries: new Map([
      [1, { securityPolicyCount: 1, systemConfigCount: 1, roleGroupCount: 3 }],
      [2, { securityPolicyCount: 1, systemConfigCount: 2, roleGroupCount: 4 }],
      [3, { securityPolicyCount: 1, systemConfigCount: 1, roleGroupCount: 3 }],
    ]),
    nextId: 4,
  }
}

/**
 * @name createSystemService
 * @param {Object} [options] - 요청 함수, 미리보기 여부와 취소 신호
 * @returns {Object} 시스템 관리 업무 함수 모음
 * @throws {TypeError} 운영 모드에 요청 함수가 없는 경우
 */
export function createSystemService({ request, preview = false, signal } = {}) {
  if (!preview && typeof request !== 'function') throw new TypeError('공통 요청 함수가 필요합니다.')
  const state = preview ? createPreviewState() : null
  /**
   * @description 업무 요청에 화면 취소 신호를 전달해 공통 HTTP 요청 함수를 호출한다.
   * @사용처 같은 파일의 list(), get(), getSummary().
   */
  const callApi = (path, options = {}) =>
    request(path, { ...options, ...(signal ? { signal } : {}) })

  return {
    /**
     * @description 검색 조건에 맞는 목록을 조회해 반환한다.
     * @사용처 pages/cim/sys-application-screen.js의 loadList() → 반환 객체의 list().
     */
    async list({ keyword = '', useYn = '', page = 1, size = 20 } = {}) {
      if (preview) {
        const search = keyword.trim().toLocaleLowerCase()
        const items = state.systems.filter(
          (system) =>
            (!search ||
              `${system.sysCode} ${system.sysNm}`.toLocaleLowerCase().includes(search)) &&
            (!useYn || system.useYn === useYn),
        )
        return {
          items: items.slice((page - 1) * size, page * size).map((system) => ({ ...system })),
          totalCount: items.length,
          page,
          size,
        }
      }
      const query = new URLSearchParams({ page: String(page), size: String(size) })
      if (keyword.trim()) query.set('keyword', keyword.trim())
      if (useYn) query.set('useYn', useYn)
      const data = unwrap(await callApi(`systems?${query}`))
      const items = Array.isArray(data) ? data : data?.items || data?.content
      if (!Array.isArray(items)) throw new Error('시스템 목록 응답 형식을 확인해 주세요.')
      return {
        items: items.map(normalizeSystem),
        totalCount: Number(data?.totalCount ?? data?.total_count ?? items.length),
        page: Number(data?.page ?? page),
        size: Number(data?.size ?? size),
      }
    },

    /**
     * @description 식별자에 해당하는 항목을 조회해 반환한다.
     * @사용처 pages/cim/sys-application-screen.js의 selectSystem() → 반환 객체의 get().
     */
    async get(sysId) {
      if (preview) {
        const system = state.systems.find((item) => String(item.sysId) === String(sysId))
        if (!system) throw new Error('시스템 정보를 찾을 수 없습니다.')
        return { ...system }
      }
      return normalizeSystem(unwrap(await callApi(`systems/${encodeURIComponent(sysId)}`)))
    },

    /**
     * @description 선택 시스템의 요약 정보를 조회한다.
     * @사용처 pages/cim/sys-application-screen.js의 selectSystem() → 반환 객체의 getSummary().
     */
    async getSummary(sysId) {
      if (preview) {
        const summary = state.summaries.get(Number(sysId))
        if (!summary) throw new Error('운영 기준 현황을 찾을 수 없습니다.')
        return { ...summary }
      }
      const data = unwrap(
        await callApi(`systems/${encodeURIComponent(sysId)}/operation-summary`),
      )
      return {
        securityPolicyCount: Number(valueOf(data, 'securityPolicyCount', 'security_policy_count')),
        systemConfigCount: Number(valueOf(data, 'systemConfigCount', 'system_config_count')),
        roleGroupCount: Number(valueOf(data, 'roleGroupCount', 'role_group_count')),
      }
    },

    /**
     * @description 입력 부서 코드의 중복 여부를 확인한다.
     * @사용처 pages/cim/sys-application-screen.js의 saveSystem() → 반환 객체의 checkCode().
     */
    async checkCode(sysCode, excludeSysId = null) {
      if (preview) {
        return !state.systems.some(
          (system) =>
            system.sysCode === sysCode && String(system.sysId) !== String(excludeSysId),
        )
      }
      const query = new URLSearchParams({ sysCode })
      if (excludeSysId !== null) query.set('excludeSysId', String(excludeSysId))
      const data = unwrap(await callApi(`systems/code-availability?${query}`))
      return Boolean(data?.available)
    },

    /**
     * @description 신규·기존 항목의 입력값을 저장하고 결과를 반환한다.
     * @사용처 pages/cim/sys-application-screen.js의 saveSystem() → 반환 객체의 save().
     */
    async save(sysId, input) {
      if (!preview) {
        const body = {
          sysCode: input.sysCode,
          sysNm: input.sysNm,
          domainUrl: input.domainUrl,
          sysDesc: input.sysDesc,
          useYn: input.useYn,
          ...(sysId ? { version: input.version } : {}),
        }
        const path = sysId ? `systems/${encodeURIComponent(sysId)}` : 'systems'
        return normalizeSystem(
          unwrap(await callApi(path, { method: sysId ? 'PUT' : 'POST', body })),
        )
      }

      const existing = sysId
        ? state.systems.find((system) => String(system.sysId) === String(sysId))
        : null
      if (sysId && !existing) throw new Error('수정할 시스템 정보를 찾을 수 없습니다.')
      const now = new Date().toISOString().slice(0, 19)
      const saved = {
        ...(existing || {}),
        ...input,
        sysId: existing?.sysId ?? state.nextId++,
        createdAt: existing?.createdAt || now,
        createdBy: existing?.createdBy || 'admin',
        updatedAt: now,
        updatedBy: 'admin',
      }
      state.systems = existing
        ? state.systems.map((system) => (system.sysId === saved.sysId ? saved : system))
        : [...state.systems, saved]
      if (!state.summaries.has(saved.sysId)) {
        state.summaries.set(saved.sysId, {
          securityPolicyCount: 0,
          systemConfigCount: 0,
          roleGroupCount: 0,
        })
      }
      return { ...saved }
    },

    /**
     * @description 조회 조건에 맞는 다운로드 데이터를 요청하거나 미리보기 파일을 만든다.
     * @사용처 pages/cim/sys-application-screen.js의 exportSystems() → 반환 객체의 export().
     */
    async export(filters = {}) {
      if (preview) {
        const result = await this.list({ ...filters, page: 1, size: 100 })
        const rows = [
          ['시스템 코드', '시스템명', '대표 도메인', '시스템 설명', '사용 여부'],
          ...result.items.map((system) => [
            system.sysCode,
            system.sysNm,
            system.domainUrl,
            system.sysDesc,
            system.useYn === 'Y' ? '사용' : '미사용',
          ]),
        ]
        // 수식 시작 문자는 공통 CSV 정책에 따라 문자열로 저장한다.
        return {
          blob: toCsvBlob(rows[0], rows.slice(1)),
          fileName: 'systems.csv',
          preview: true,
        }
      }
      const query = new URLSearchParams()
      if (filters.keyword?.trim()) query.set('keyword', filters.keyword.trim())
      if (filters.useYn) query.set('useYn', filters.useYn)
      const blob = await callApi(`systems/export?${query}`, {
        responseType: 'blob',
        expectedContentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
      return { blob, fileName: 'systems.xlsx', preview: false }
    },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 연계 시스템(애플리케이션) 기준정보의 조회·변환·저장과 미리보기 데이터를 관리한다.
 * - 데이터 흐름: sys-application.js → createSystemService → request(systems...) → 화면용 행 / CSV.
 * - 개선점: 화면 변환은 표시용이다. 저장 가능 여부와 값 검증은 서버가 최종 판단한다.
 * [초보자 핵심 개념]
 * 1) 응답 변환: 서버 필드명을 화면 표시용 이름으로 바꾸는 계층을 분리한다.
 * 2) 선택적 signal: 취소 신호가 있을 때만 요청에 넣어 화면 종료 시 요청을 중단한다.
 */
