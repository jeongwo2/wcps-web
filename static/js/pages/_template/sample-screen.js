/**
 * @fileName sample-screen.js
 * @description [표준 템플릿] 검색·목록·등록·수정·삭제·CSV 화면. 복사해서 새 화면을 만든다.
 * @사용처 메뉴에 등록하지 않는 복사 원본 (docs/new-screen-guide.md)
 * @연계API features/_template/sample-service.js
 * @history 2026.12.27 신규 작성
 */
import { col, mountRecordScreen, optionLabel, USE_OPTIONS } from '../../components/kit/admin-kit.js'
import { withAllOption } from '../../components/form/form-field.js'
import { createPreviewStore } from '../../features/admin/preview-store.js'
import { createSampleService } from '../../features/_template/sample-service.js'

// [교체] 미리보기(서버 없이 화면 확인)에서만 쓰는 예시 데이터. 실제 개인정보를 넣지 않는다.
const SEED = [
  { id: 1, name: '예시 항목 A', sortOrder: 1, useYn: 'Y' },
  { id: 2, name: '예시 항목 B', sortOrder: 2, useYn: 'N' },
]

/** @param {Object} context 라우터 컨텍스트 @returns {Function} 화면 정리 함수 */
export function mount(context) {
  const store = context.preview
    ? createPreviewStore('SAMPLE_ITEM_MGT', SEED) // [교체] 화면 코드 (화면마다 달라야 데이터가 섞이지 않는다)
    : createSampleService({ request: context.request, signal: context.signal })

  return mountRecordScreen({ ...context, config: {
    description: '표준 화면 템플릿입니다.', // [교체] 화면 설명
    entityName: '항목', // [교체] 버튼·안내 문구에 쓰는 이름 ("항목 등록", "항목 목록")
    exportName: 'samples', // [교체] CSV 파일명. 지우면 CSV 버튼이 없어진다.
    store,
    // [교체] 검색 조건. name 은 queryOf 와 미리보기 행의 속성명에 맞춘다.
    filters: [
      { name: 'name', label: '이름', max: 100 },
      { name: 'useYn', label: '사용 여부', type: 'select', options: withAllOption(USE_OPTIONS) },
    ],
    // [교체] 목록 열
    columns: [
      col('이름', 'name'),
      col('순서', 'sortOrder'),
      { title: '사용 여부', render: (row) => optionLabel(USE_OPTIONS, row.useYn) },
    ],
    // [교체] 등록 창의 처음 값
    defaults: () => ({ useYn: 'Y', sortOrder: 0 }),
    // [교체] 등록·수정 항목. 길이(max)는 DB 컬럼 길이와 같게 둔다. 서버 검증은 따로 필요하다.
    fields: [
      { name: 'name', label: '이름', required: true, max: 100, wide: true },
      { name: 'sortOrder', label: '표시 순서', type: 'number', required: true, min: 0, max: 9999 },
      { name: 'useYn', label: '사용 여부', type: 'select', options: USE_OPTIONS, required: true },
    ],
    // 여러 항목을 함께 봐야 하는 규칙만 여기에 쓴다. 예: 종료일 < 시작일 이면 throw new Error('...')
  } })
}

/*
 * [코드 리뷰]
 * - 기능: 설정(config)만 채우면 공통 키트가 검색폼·목록·페이징·모달·CSV 를 만든다.
 * - 데이터 흐름: mount → store 선택(미리보기/서버) → mountRecordScreen → store.list/save/remove.
 * - 개선점: 삭제를 막아야 하는 업무는 canDelete: false, 행별 버튼은 rowActions 를 쓴다.
 * [초보자 핵심 개념]
 * 1) 설정 기반 화면: 화면 코드를 직접 짜지 않고 "무엇을 보여줄지"만 적는다.
 * 2) 정리 함수: mount 가 돌려준 함수는 다른 화면으로 이동할 때 라우터가 호출한다.
 */
