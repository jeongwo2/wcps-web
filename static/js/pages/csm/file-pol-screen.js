/**
 * @fileName file-pol-screen.js
 * @description 업로드 허용 확장자와 최대 크기 정책을 관리한다. 실행 가능한 확장자는 등록할 수 없다.
 * @see 콘텐츠알림 관리 > 파일 업로드 정책 관리 (CSM_FILE_POL)
 * @중요기능 확장자 화이트리스트 등록, 위험 확장자 차단, 최대 크기(1~100MB) 제한
 * @dependencies ../../components/kit/admin-kit.js, ../../features/admin/preview-store.js
 *               ../../features/admin/api-store.js
 * @연계API content/file-policies (조회·등록·수정·삭제, 허용 확장자 포함, 최신 100건)
 * @history 2026.11.14 화면 신규 구현
 * @history 2026.11.15 운영 모드를 서버 API 에 연결
 */
import { col, mountRecordScreen, optionLabel, USE_OPTIONS } from '../../components/kit/admin-kit.js'
import { createPreviewStore, withUnique } from '../../features/admin/preview-store.js'
import { createApiStore } from '../../features/admin/api-store.js'

const DANGEROUS = ['exe', 'bat', 'cmd', 'sh', 'js', 'jsp', 'jspx', 'php', 'html', 'htm', 'dll', 'jar', 'war', 'asp', 'aspx', 'msi', 'vbs', 'ps1']
const SEED = [
  { id: 1, policyCode: 'GENERAL_DOC', policyName: '일반 문서', extensions: 'pdf,docx,xlsx,pptx,hwp,txt', maxSizeMb: 10, maxFileCount: 10, useYn: 'Y' },
  { id: 2, policyCode: 'IMAGE_FILE', policyName: '이미지', extensions: 'png,jpg,gif', maxSizeMb: 5, maxFileCount: 10, useYn: 'Y' },
]

/**
 * @name mount
 * @param {Object} context - 라우터가 전달한 컨테이너·미리보기·신호·라우트
 * @returns {Function} 정리 함수
 */
export function mount(context) {
  const store = context.preview
    ? withUnique(createPreviewStore('CSM_FILE_POL', SEED), 'policyCode', '이미 등록된 정책 코드입니다.')
    : createApiStore({
      request: context.request, signal: context.signal, path: 'content/file-policies',
      /**
       * @description 화면 검색 필드를 서버 목록 API의 검색 파라미터로 변환한다.
       * @사용처 mount() 내부 createApiStore()의 queryOf 옵션.
       */
      queryOf: (filters) => ({ keyword: filters.policyName, useYn: filters.useYn }),
      /**
       * @description 서버 응답의 필드와 표시값을 화면 목록 행 형식으로 변환한다.
       * @사용처 mount() 내부 createApiStore()의 rowOf 옵션.
       */
      rowOf: (row) => ({ id: row.filePolicyId, policyCode: row.policyCode, policyName: row.policyNm, extensions: row.extensions.join(','), maxSizeMb: row.maxFileSizeMb, maxFileCount: row.maxFileCount, useYn: row.useYn }),
      /**
       * @description 화면 편집값을 서버 등록·수정 요청 본문으로 변환한다.
       * @사용처 mount() 내부 createApiStore()의 bodyOf 옵션.
       */
      bodyOf: (input) => ({ policyCode: input.policyCode, policyNm: input.policyName, extensions: input.extensions, maxFileSizeMb: input.maxSizeMb, maxFileCount: input.maxFileCount, useYn: input.useYn }),
    })
  return mountRecordScreen({ ...context, config: {
    description: '파일 업로드 허용 확장자와 최대 크기를 관리합니다.', entityName: '정책', exportName: 'upload-policy', store,
    filters: [{ name: 'policyName', label: '정책 코드·정책명' }, { name: 'useYn', label: '사용여부', type: 'select', options: USE_OPTIONS }],
    columns: [col('정책 코드', 'policyCode'), col('정책명', 'policyName'), col('허용 확장자', 'extensions'), { title: '최대 크기', /**
       * @description 「최대 크기」 열의 표시값 또는 DOM 요소를 만든다.
       * @사용처 mount() 내부 mountRecordScreen()의 render 옵션.
       */
      
       render: (row) => `${row.maxSizeMb}MB` }, col('최대 개수', 'maxFileCount'), { title: '사용', /**
          * @description 「사용」 열의 표시값 또는 DOM 요소를 만든다.
          * @사용처 mount() 내부 mountRecordScreen()의 render 옵션.
          */
         
       render: (row) => optionLabel(USE_OPTIONS, row.useYn) }],
    /**
     * @description 신규 등록 폼에 사용할 초기 필드값을 만든다.
     * @사용처 mount() 내부 mountRecordScreen()의 defaults 옵션.
     */
    defaults: () => ({ maxSizeMb: 10, maxFileCount: 10, useYn: 'Y' }),
    fields: [
      { name: 'policyCode', label: '정책 코드', required: true, max: 30, readonlyOnEdit: true, pattern: /^[A-Z][A-Z0-9_]{1,29}$/, patternMessage: '영문 대문자·숫자·밑줄 2~30자로 입력해 주세요.' },
      { name: 'policyName', label: '정책명', required: true, max: 100 },
      { name: 'extensions', label: '허용 확장자', required: true, max: 200, wide: true, hint: '쉼표로 구분한 소문자 (예: pdf,docx)', pattern: /^[a-z0-9]+(,[a-z0-9]+)*$/, patternMessage: '확장자는 소문자·숫자를 쉼표로 구분해 입력해 주세요.' },
      { name: 'maxSizeMb', label: '최대 크기(MB)', type: 'number', required: true, min: 1, max: 100 }, { name: 'maxFileCount', label: '최대 첨부 개수', type: 'number', required: true, min: 1, max: 50 }, { name: 'useYn', label: '사용여부', type: 'select', options: USE_OPTIONS, required: true },
    ],
    /**
     * @description 저장 전 화면 입력값의 업무별 조건을 검사한다.
     * @사용처 mount() 내부 mountRecordScreen()의 beforeSave 옵션.
     */
    beforeSave: (input) => {
      const blocked = input.extensions.split(',').filter((extension) => DANGEROUS.includes(extension))
      if (blocked.length) throw new Error(`실행 가능한 확장자는 허용할 수 없습니다: ${blocked.join(', ')}`)
    },
  } })
}

/*
 * [코드 리뷰]
 * - 기능: 업로드 정책을 화이트리스트로 관리하고 서버 실행 가능 파일을 원천 차단한다.
 * - 데이터 흐름: 폼 입력 → validateFields(공통) → beforeSave(업무 규칙) → store.save → 목록 갱신.
 * - 연계: 운영은 요청 저장소, 미리보기는 메모리 저장소를 사용한다. 조회 상한과 페이징은 각 저장소 계약을 따른다.
 * [초보자 핵심 개념]
 * 1) 화이트리스트: 허용할 것만 적는 방식이 "막을 것을 적는" 방식보다 안전하다.
 * 2) .jsp·.html 등 서버나 브라우저가 실행하는 파일 업로드는 웹셸·XSS 공격 통로가 된다.
 */
