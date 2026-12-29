/**
 * @fileName sys-cfg-screen.js
 * @description 시스템 환경설정 값을 조회·등록·수정한다. 비밀 값은 직접 입력하지 않고 환경변수 참조만 허용한다.
 * @see 기준정보 관리 > 시스템 환경설정 관리 (CIM_SYS_CFG)
 * @중요기능 설정 키·값 관리, 값 유형별 검증, 비밀 설정 마스킹 및 환경변수 참조 강제
 * @dependencies ../../components/kit/admin-kit.js, ../../features/admin/preview-store.js
 *               ../../features/admin/api-store.js
 * @연계API master/system-configs (조회·등록·수정·삭제, 최신 100건)
 * @history 2026.11.14 화면 신규 구현
 * @history 2026.11.15 운영 모드를 서버 API 에 연결
 */
import { col, mountRecordScreen, optionLabel, USE_OPTIONS } from '../../components/kit/admin-kit.js'
import { createPreviewStore, withUnique } from '../../features/admin/preview-store.js'
import { createApiStore } from '../../features/admin/api-store.js'

export const CONFIG_TYPES = [{ value: 'STRING', label: '문자' }, { value: 'NUMBER', label: '숫자' }, { value: 'YN', label: 'Y/N' }]
const SECRET_REF = /^(\$\{WCP_[A-Z0-9_]+\}|ENC\(.+\))$/
const SECRET_MASK = '********' // 서버가 비밀 설정 값 대신 내려보내는 표시 문자열 (그대로 저장하면 기존 값 유지)
const SEED = [
  { id: 1, cfgKey: 'APP.SESSION_TIMEOUT_MIN', cfgValue: '30', valueType: 'NUMBER', description: '세션 만료 시간(분)', secret: 'N', useYn: 'Y' },
  { id: 2, cfgKey: 'MAIL.SMTP_HOST', cfgValue: 'smtp.wcps.example', valueType: 'STRING', description: '메일 서버 주소', secret: 'N', useYn: 'Y' },
  { id: 3, cfgKey: 'MAIL.SMTP_PASSWORD', cfgValue: '${WCP_SMTP_PASSWORD}', valueType: 'STRING', description: '메일 서버 비밀번호(환경변수 참조)', secret: 'Y', useYn: 'Y' },
  { id: 4, cfgKey: 'APP.MAINTENANCE_MODE', cfgValue: 'N', valueType: 'YN', description: '점검 모드 여부', secret: 'N', useYn: 'Y' },
]

/**
 * @name validateValue
 * @description 값 유형(숫자·Y/N)과 비밀 설정 규칙(환경변수 참조)을 검사한다.
 * @param {Object} input - 폼 입력값
 * @returns {void}
 * @throws {Error} 유형과 값이 맞지 않는 경우
 */
export function validateConfigValue(input) {
  if (input.secret === 'Y' && input.cfgValue === SECRET_MASK) return // 값을 바꾸지 않은 비밀 설정은 서버가 기존 값을 유지한다
  if (input.valueType === 'NUMBER' && !/^-?\d{1,12}$/.test(input.cfgValue)) throw new Error('숫자 유형은 정수만 입력할 수 있습니다.')
  if (input.valueType === 'YN' && !['Y', 'N'].includes(input.cfgValue)) throw new Error('Y/N 유형은 Y 또는 N 만 입력할 수 있습니다.')
  // [주의] 비밀 값이 평문으로 저장되면 DB 유출 시 그대로 노출된다.
  if (input.secret === 'Y' && !SECRET_REF.test(input.cfgValue)) throw new Error('비밀 설정은 ${WCP_이름} 환경변수 참조 또는 ENC(...) 형식만 허용합니다.')
}

/**
 * @name createConfigStore
 * @description 환경설정 저장소를 만든다(미리보기는 메모리, 운영은 서버 API). 시스템 관리 화면 탭에서도 같은 저장소를 쓴다.
 * @param {Object} context - 라우터 컨텍스트(preview, request, signal)
 * @returns {Object} list/get/save/remove/patch
 */
export function createConfigStore(context) {
  return context.preview
    ? withUnique(createPreviewStore('CIM_SYS_CFG', SEED), 'cfgKey', '이미 등록된 설정 키입니다.')
    : createApiStore({
      request: context.request, signal: context.signal,
      path: context.systemId ? `com/systems/${encodeURIComponent(context.systemId)}/configs` : 'master/system-configs',
      /**
       * @description 화면 검색 필드를 서버 목록 API의 검색 파라미터로 변환한다.
       * @사용처 mount() 내부 createApiStore()의 queryOf 옵션.
       */
      queryOf: (filters) => ({ keyword: filters.cfgKey, useYn: filters.useYn }),
      /**
       * @description 서버 응답의 필드와 표시값을 화면 목록 행 형식으로 변환한다.
       * @사용처 mount() 내부 createApiStore()의 rowOf 옵션.
       */
      rowOf: (row) => ({ id: row.configId, cfgKey: row.configKey, cfgValue: row.configVal, valueType: row.valueTypeCode, description: row.configDesc || '', secret: row.secretYn, useYn: row.useYn, version: row.updatedAt }),
      /**
       * @description 화면 편집값을 서버 등록·수정 요청 본문으로 변환한다.
       * @사용처 mount() 내부 createApiStore()의 bodyOf 옵션.
       */
      bodyOf: (input) => ({ configKey: input.cfgKey, configVal: input.cfgValue, valueTypeCode: input.valueType, secretYn: input.secret, configDesc: input.description || null, useYn: input.useYn, version: input.version }),
    })
}

/**
 * @name mount
 * @param {Object} context - 라우터가 전달한 컨테이너·미리보기·신호·라우트
 * @returns {Function} 정리 함수
 */
export function mount(context) {
  const store = createConfigStore(context)
  return mountRecordScreen({ ...context, config: {
    description: '시스템 환경설정을 관리합니다. 비밀 값은 화면에 표시하지 않습니다.', entityName: '설정', exportName: 'system-config', store, beforeSave: validateConfigValue,
    filters: [{ name: 'cfgKey', label: '설정 키' }, { name: 'useYn', label: '사용여부', type: 'select', options: USE_OPTIONS }],
    columns: [col('설정 키', 'cfgKey'), { title: '설정 값', /**
       * @description 「설정 값」 열의 표시값 또는 DOM 요소를 만든다.
       * @사용처 mount() 내부 mountRecordScreen()의 render 옵션.
       */
      
       render: (row) => (row.secret === 'Y' ? '********' : row.cfgValue) }, { title: '유형', /**
          * @description 「유형」 열의 표시값 또는 DOM 요소를 만든다.
          * @사용처 mount() 내부 mountRecordScreen()의 render 옵션.
          */
         
       render: (row) => optionLabel(CONFIG_TYPES, row.valueType) },
      col('설명', 'description'), { title: '사용', /**
         * @description 「사용」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 mount() 내부 mountRecordScreen()의 render 옵션.
         */
        
         render: (row) => optionLabel(USE_OPTIONS, row.useYn) }],
    /**
     * @description 신규 등록 폼에 사용할 초기 필드값을 만든다.
     * @사용처 mount() 내부 mountRecordScreen()의 defaults 옵션.
     */
    defaults: () => ({ valueType: 'STRING', secret: 'N', useYn: 'Y' }),
    fields: [
      { name: 'cfgKey', label: '설정 키', required: true, max: 50, readonlyOnEdit: true, pattern: /^[A-Z][A-Z0-9_.]*$/, patternMessage: '설정 키는 영문 대문자·숫자·밑줄·점만 사용할 수 있습니다.' },
      { name: 'valueType', label: '값 유형', type: 'select', options: CONFIG_TYPES, required: true },
      { name: 'cfgValue', label: '설정 값', required: true, max: 500, hint: '비밀 설정은 ${WCP_이름} 형식' },
      { name: 'secret', label: '비밀 설정', type: 'select', options: [{ value: 'N', label: '아니오' }, { value: 'Y', label: '예' }], required: true },
      { name: 'description', label: '설명', max: 200, wide: true }, { name: 'useYn', label: '사용여부', type: 'select', options: USE_OPTIONS, required: true },
    ],
  } })
}

/*
 * [코드 리뷰]
 * - 기능: 환경설정을 유형별로 검증하고 비밀 값은 노출·직접 입력을 막는다.
 * - 데이터 흐름: 폼 입력 → validateFields(공통) → beforeSave(업무 규칙) → store.save → 목록 갱신.
 * - 연계: 운영은 요청 저장소, 미리보기는 메모리 저장소를 사용한다. 조회 상한과 페이징은 각 저장소 계약을 따른다.
 * [초보자 핵심 개념]
 * 1) 하드코딩 금지: 비밀번호·키는 ${WCP_...} 환경변수나 ENC(...) 암호문으로만 저장한다.
 * 2) 목록에서는 비밀 값을 ******** 로 가려 화면·캡처로 새지 않게 한다.
 */
