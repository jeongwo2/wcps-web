/**
 * @fileName cat-tree-screen.js
 * @description 상위·하위 구조를 가진 공통 분류체계를 등록·수정·삭제한다.
 * @see 기준정보 관리 > 공통 분류체계 관리 (CIM_CAT_TREE)
 * @중요기능 계층(들여쓰기) 목록, 상위 분류 존재·순환 검사, 하위가 있는 분류 삭제 차단
 * @dependencies ../../components/kit/admin-kit.js, ../../features/admin/preview-store.js
 * @연계API master/categories (전체 조회·등록·수정·삭제, 트리는 화면에서 구성)
 * @history 2026.11.14 화면 신규 구현
 * @history 2026.11.15 운영 모드를 서버 API 에 연결
 */
import { col, mountRecordScreen, optionLabel, USE_OPTIONS } from '../../components/kit/admin-kit.js'
import { createPreviewStore } from '../../features/admin/preview-store.js'
import { createApiCall } from '../../common/api-response.js'

const SEED = [
  { id: 1, code: 'DOC', name: '문서', parentCode: '', sortOrder: 1, useYn: 'Y' },
  { id: 2, code: 'DOC_FORM', name: '서식', parentCode: 'DOC', sortOrder: 1, useYn: 'Y' },
  { id: 3, code: 'DOC_MANUAL', name: '매뉴얼', parentCode: 'DOC', sortOrder: 2, useYn: 'Y' },
  { id: 4, code: 'WORK', name: '업무', parentCode: '', sortOrder: 2, useYn: 'Y' },
]

/**
 * @name createTreeStore
 * @description 기본 저장소를 트리 규칙(경로 정렬·상위 검사·삭제 제한)으로 감싼다.
 * @param {Object} base - createPreviewStore 결과
 * @returns {Object} 트리 규칙이 적용된 저장소
 */
function createTreeStore(base) {
  /** 코드로 상위를 거슬러 올라가 [루트, ..., 자기] 경로를 만든다. 순환 대비로 최대 20단계만 본다. */
  const pathOf = (row, byCode) => {
    const path = [row.code]
    let parent = byCode.get(row.parentCode)
    while (parent && path.length < 20) { path.unshift(parent.code); parent = byCode.get(parent.parentCode) }
    return path
  }
  return {
    ...base,
    /**
     * @description 검색 조건에 맞는 목록을 조회해 반환한다.
     * @사용처 createTreeStore()에서 반환하는 객체의 list() 호출부.
     */
    async list(filters = {}) {
      const all = await base.list({})
      const byCode = new Map(all.map((row) => [row.code, row]))
      const keyword = String(filters.keyword || '').toLowerCase()
      return all.map((row) => ({ ...row, path: pathOf(row, byCode) })).sort((a, b) => a.path.join('/').localeCompare(b.path.join('/')))
        .filter((row) => !keyword || `${row.code} ${row.name}`.toLowerCase().includes(keyword)).map((row) => ({ ...row, depth: row.path.length - 1 }))
    },
    /**
     * @description 신규·기존 항목의 입력값을 저장하고 결과를 반환한다.
     * @사용처 createTreeStore()에서 반환하는 객체의 save() 호출부.
     */
    async save(id, input) {
      const all = await base.list({})
      const code = input.code.toUpperCase()
      if (all.some((row) => row.id !== Number(id) && row.code === code)) throw new Error('이미 등록된 분류 코드입니다.')
      if (input.parentCode) {
        const byCode = new Map(all.map((row) => [row.code, row]))
        if (!byCode.has(input.parentCode)) throw new Error('존재하지 않는 상위 분류 코드입니다.')
        // [주의] 상위를 따라 올라가다 자기 자신을 만나면 순환이다.
        for (let cursor = byCode.get(input.parentCode), guard = 0; cursor && guard < 50; cursor = byCode.get(cursor.parentCode), guard++) {
          if (cursor.code === code) throw new Error('하위 분류를 상위로 지정할 수 없습니다. (순환)')
        }
      }
      return base.save(id, { ...input, code })
    },
    /**
     * @description 선택한 항목의 삭제를 처리한다.
     * @사용처 createTreeStore()에서 반환하는 객체의 remove() 호출부.
     */
    async remove(id) {
      const target = await base.get(id)
      if ((await base.list({})).some((row) => row.parentCode === target.code)) throw new Error('하위 분류가 있어 삭제할 수 없습니다.')
      return base.remove(id)
    },
  }
}

const CATEGORY_PATH = 'master/categories'

/**
 * @name createLiveBase
 * @description 운영 모드용. 분류 API 를 트리 저장소(createTreeStore)가 쓰는 list/get/save/remove 모양으로 감싼다.
 *  서버는 분류 전체를 한 번에 돌려주고(페이징 없음), 중복·순환·하위 존재 검사는 서버에서도 수행한다.
 * @param {Function} request - 공통 HTTP 요청 함수
 * @param {AbortSignal} signal - 화면 종료 취소 신호
 * @returns {Object} list / get / save / remove
 */
function createLiveBase(request, signal) {
  let cache = []
  /**
   * @description 주입된 공통 요청 함수에 업무 경로·옵션을 전달하고 응답 데이터를 해제한다.
   * @사용처 같은 파일의 list(), save(), remove().
   */
  const call = createApiCall(request, '분류 요청을 처리하지 못했습니다.', { signal, useResponseMessage: true })
  /**
   * @description 서버 응답의 필드와 표시값을 화면 목록 행 형식으로 변환한다.
   * @사용처 같은 파일의 list()에서 참조.
   */
  const rowOf = (row) => ({ id: row.categoryId, code: row.categoryCode, name: row.categoryNm, parentCode: row.parentCode || '', sortOrder: row.sortOrdr, useYn: row.useYn })
  return {
    /**
     * @description 검색 조건에 맞는 목록을 조회해 반환한다.
     * @사용처 createLiveBase()에서 반환하는 객체의 list() 호출부.
     */
    async list() {
      const rows = await call(CATEGORY_PATH)
      if (!Array.isArray(rows)) throw new Error('분류 목록 응답 형식이 올바르지 않습니다.')
      cache = rows.map(rowOf)
      return cache.map((row) => ({ ...row }))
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
      const body = { categoryCode: input.code, parentCode: input.parentCode ? input.parentCode.toUpperCase() : null, categoryNm: input.name, sortOrdr: Number(input.sortOrder), useYn: input.useYn }
      await call(id ? `${CATEGORY_PATH}/${encodeURIComponent(id)}` : CATEGORY_PATH, { method: id ? 'PUT' : 'POST', body })
    },
    /**
     * @description 선택한 항목의 삭제를 처리한다.
     * @사용처 createLiveBase()에서 반환하는 객체의 remove() 호출부.
     */
    async remove(id) {
      await call(`${CATEGORY_PATH}/${encodeURIComponent(id)}`, { method: 'DELETE' })
    },
  }
}

/**
 * @name mount
 * @param {Object} context - 라우터가 전달한 컨테이너·미리보기·신호·라우트
 * @returns {Function} 정리 함수
 */
export function mount(context) {
  const store = createTreeStore(context.preview ? createPreviewStore('CIM_CAT_TREE', SEED) : createLiveBase(context.request, context.signal))
  return mountRecordScreen({ ...context, config: {
    description: '공통 분류체계를 트리 구조로 관리합니다.', entityName: '분류', exportName: 'category-tree', store,
    filters: [{ name: 'keyword', label: '코드·이름' }],
    columns: [{ title: '분류명', /**
       * @description 「분류명」 열의 표시값 또는 DOM 요소를 만든다.
       * @사용처 mount() 내부 mountRecordScreen()의 render 옵션.
       */
      
       render: (row) => `${'\u3000'.repeat(row.depth)}${row.depth ? '└ ' : ''}${row.name}` }, col('분류 코드', 'code'), col('상위 코드', 'parentCode'), col('순서', 'sortOrder'),
      { title: '사용', /**
         * @description 「사용」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 mount() 내부 mountRecordScreen()의 render 옵션.
         */
        
         render: (row) => optionLabel(USE_OPTIONS, row.useYn) }],
    /**
     * @description 신규 등록 폼에 사용할 초기 필드값을 만든다.
     * @사용처 mount() 내부 mountRecordScreen()의 defaults 옵션.
     */
    defaults: () => ({ sortOrder: 1, useYn: 'Y' }),
    fields: [
      { name: 'code', label: '분류 코드', required: true, max: 30, readonlyOnEdit: true, pattern: /^[A-Za-z][A-Za-z0-9_]{1,29}$/, patternMessage: '영문으로 시작하는 영문·숫자·밑줄 2~30자로 입력해 주세요.' },
      { name: 'name', label: '분류명', required: true, max: 100 }, { name: 'parentCode', label: '상위 분류 코드', max: 30, hint: '비우면 최상위 분류' },
      { name: 'sortOrder', label: '정렬 순서', type: 'number', required: true, min: 0, max: 9999 }, { name: 'useYn', label: '사용여부', type: 'select', options: USE_OPTIONS, required: true },
    ],
  } })
}

/*
 * [코드 리뷰]
 * - 기능: 분류 코드를 상위 코드로 연결해 트리를 만들고 순환·고아 데이터를 막는다.
 * - 데이터 흐름: 폼 입력 → validateFields(공통) → beforeSave(업무 규칙) → store.save → 목록 갱신.
 * - 연계: 운영은 요청 저장소, 미리보기는 메모리 저장소를 사용한다. 조회 상한과 페이징은 각 저장소 계약을 따른다.
 * [초보자 핵심 개념]
 * 1) 트리 순환: A의 상위가 B, B의 상위가 A 가 되면 화면이 무한 반복되므로 저장 전에 거른다.
 * 2) 하위가 있는 분류를 지우면 하위가 고아가 되므로 삭제를 막는다.
 */
