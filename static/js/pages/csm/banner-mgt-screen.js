/**
 * @fileName banner-mgt-screen.js
 * @description 게시 위치와 기간별 배너·팝업을 관리한다.
 * @사용처 콘텐츠 관리 > 배너·팝업 관리
 * @연계API admin/banners
 * @history 2026.11.20 신규 구현
 */
import { col, mountRecordScreen, optionLabel } from '../../components/kit/admin-kit.js'
import { badge } from '../../components/kit/screen-kit.js'
import { todayKey } from '../../common/date.js'
import { createPreviewStore } from '../../features/admin/preview-store.js'
import { createBannerService } from '../../features/content/banner-mgt-service.js'

const TYPES = [{ value: 'BANNER', label: '배너' }, { value: 'POPUP', label: '팝업' }]
const POSITIONS = [
  { value: 'HOME_TOP', label: '홈 상단' },
  { value: 'HOME_MAIN', label: '홈 본문' },
  { value: 'POPUP_CENTER', label: '중앙 팝업' },
]
const SEED = [
  { id: 1, type: 'BANNER', position: 'HOME_MAIN', title: '포털 이용 안내', content: '포털 이용 안내입니다.', linkUrl: '', startDate: '2026-01-01', endDate: '2026-12-31', sortOrder: 1 },
]

/** @param {Object} context 라우터 컨텍스트 @returns {Function} 화면 정리 함수 */
export function mount(context) {
  const store = context.preview
    ? createPreviewStore('CSM_BANNER_MGT', SEED)
    : createBannerService({ request: context.request, signal: context.signal })
  return mountRecordScreen({ ...context, config: {
    description: '게시 위치와 기간을 관리합니다. 이미지 등록과 실제 포털 노출 연계는 제공되지 않습니다.',
    entityName: '배너·팝업', store,
    filters: [{ name: 'type', label: '유형', type: 'select', options: TYPES }],
    columns: [
      { title: '유형', render: (row) => optionLabel(TYPES, row.type) },
      { title: '게시 위치', render: (row) => optionLabel(POSITIONS, row.position) },
      col('제목', 'title'), col('시작일', 'startDate'), col('종료일', 'endDate'), col('순서', 'sortOrder'),
      { title: '상태', render: (row) => {
        const active = context.preview ? row.startDate <= todayKey() && row.endDate >= todayKey() : row.active
        return badge(active ? '기간 내' : '기간 외', active ? 'is-complete' : '')
      } },
    ],
    defaults: () => ({ type: 'BANNER', position: 'HOME_MAIN', sortOrder: 0 }),
    fields: [
      { name: 'type', label: '유형', type: 'select', options: TYPES, required: true },
      { name: 'position', label: '게시 위치', type: 'select', options: POSITIONS, required: true },
      { name: 'title', label: '제목', required: true, max: 100, wide: true },
      { name: 'content', label: '내용', type: 'textarea', max: 500, wide: true },
      { name: 'linkUrl', label: '이동 주소', max: 300, wide: true, hint: '내부 경로 또는 HTTPS 주소를 입력하세요.' },
      { name: 'startDate', label: '게시 시작일', type: 'date', required: true },
      { name: 'endDate', label: '게시 종료일', type: 'date', required: true },
      { name: 'sortOrder', label: '표시 순서', type: 'number', required: true, min: 0, max: 9999 },
    ],
    beforeSave: (input) => {
      if ((input.type === 'POPUP') !== (input.position === 'POPUP_CENTER')) throw new Error('유형에 맞는 게시 위치를 선택해 주세요.')
      if (input.endDate < input.startDate) throw new Error('종료일은 시작일보다 빠를 수 없습니다.')
    },
  } })
}

/*
 * [코드 리뷰] 공통 목록·모달을 사용하고 게시 유형과 기간을 검증한다.
 * [초보자 핵심 개념] 노출 기간과 실제 포털 노출 연계는 다르다. 입력 검증은 서버에서도 수행한다.
 */
