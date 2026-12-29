/**
 * @fileName library-mgt-screen.js
 * @description 자료실 항목 메타정보를 등록·수정·삭제하고 바이너리 연계 범위를 안내한다.
 * @사용처 콘텐츠 관리 > 자료실 관리
 * @연계API content/library-files (메타정보 조회·등록·수정·삭제)
 * @history 2026.11.20 등록·수정·삭제 연결
 */
import { col, mountRecordScreen } from '../../components/kit/admin-kit.js'
import { createApiStore, formatDateTime } from '../../features/admin/api-store.js'
import { createPreviewStore } from '../../features/admin/preview-store.js'
import { formatFileSize } from '../../common/file.js'

const CATEGORIES = [
  { value: '규정', label: '규정' },
  { value: '서식', label: '양식·서식' },
  { value: '매뉴얼', label: '매뉴얼' },
  { value: '기타', label: '기타' },
]
const SEED = [{ id: 1, name: '업무매뉴얼.pdf', category: '매뉴얼', sizeKb: 1024, uploader: 'admin', createdAt: '2026-11-20' }]

/** @param {Object} context 라우터 컨텍스트 @returns {Function} 화면 정리 함수 */
export function mount(context) {
  const store = context.preview
    ? createPreviewStore('CSM_LIBRARY_MGT', SEED)
    : createApiStore({
      request: context.request, signal: context.signal, path: 'content/library-files',
      queryOf: ({ name, category }) => ({ name, category }),
      rowOf: (row) => ({ id: row.fileId, name: row.name, category: row.category, sizeKb: row.sizeKb,
        uploader: row.uploader || '', createdAt: formatDateTime(row.createdAt).slice(0, 10) }),
      bodyOf: ({ name, category, sizeKb }) => ({ name, category, sizeKb }),
    })
  return mountRecordScreen({ ...context, config: {
    description: '자료실 항목과 파일 메타정보를 관리합니다. 실제 파일 업로드·다운로드 API는 연결되어 있지 않습니다.',
    entityName: '자료', store, exportName: 'library-items',
    filters: [{ name: 'name', label: '자료명' }, { name: 'category', label: '분류', type: 'select', options: CATEGORIES }],
    columns: [col('분류', 'category'), col('자료명', 'name'), { title: '크기', render: (row) => formatFileSize(row.sizeKb * 1024) },
      col('등록자', 'uploader'), col('등록일', 'createdAt')],
    defaults: () => ({ category: '서식', sizeKb: 1 }),
    fields: [
      { name: 'name', label: '자료명', required: true, max: 100 },
      { name: 'category', label: '분류', type: 'select', options: CATEGORIES, required: true },
      { name: 'sizeKb', label: '파일 크기(KB)', type: 'number', required: true, min: 1, max: 10240 },
    ],
  } })
}

/*
 * [코드 리뷰] 자료 목록·메타데이터 CRUD는 서버 API를 사용하고 바이너리 저장·배포는 지원한다고 가장하지 않는다.
 * [초보자 핵심 개념] 메타정보는 실제 파일이 아니다. 서버의 파일 권한 검사는 화면 권한과 별개다.
 */
