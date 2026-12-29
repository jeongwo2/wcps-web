/**
 * @fileName file-mgt-screen.js
 * @description 통합 첨부파일의 보관 현황과 논리 삭제를 관리한다. 설계서 CSM_FILE_MGT 기준 화면.
 * @see 콘텐츠·알림 > 통합 파일 관리 (CSM_FILE_MGT), docs/03_Screen_Design/admin/CSM_FILE_MGT_IntegratedFileManagement.md
 * @중요기능 저장 현황 띠, 업로드일 빠른 선택(7일·1개월·3개월·1년), 상태 칩, 파일 상세(기본정보), 논리 삭제
 * @dependencies ../../components/kit/log-screen-kit.js, ../../features/admin/file-admin-service.js, ../../features/admin/log-helpers.js
 *               ../../components/kit/screen-kit.js, ../../components/form/button.js, ../../common/file.js
 * @연계API admin/files, admin/files/stats, DELETE admin/files/{fileId}
 * @history 2026.11.20 첨부파일 관리 API 연결
 * @history 2026.12.27 설계서 기준 개선: 저장 현황 띠·칩·상세 패널·기간 조건
 */
import { mountLogScreen } from '../../components/kit/log-screen-kit.js'
import { element } from '../../common/dom.js'
import { dataGrid } from '../../components/kit/screen-kit.js'
import { formatFileSize } from '../../common/file.js'
import { createFileAdminService } from '../../features/admin/file-admin-service.js'
import { orDash, timeOf } from '../../features/admin/log-helpers.js'

const FETCH_SIZE = 100 // 서버 PageCondition 최대 건수
const STATE = Object.freeze({ ACTIVE: 'ACTIVE', DELETED: 'DELETED' })
const STATE_ITEMS = [{ value: STATE.ACTIVE, label: '사용 중' }, { value: STATE.DELETED, label: '삭제' }]
const PERIOD_QUICK = [{ label: '7일', days: 6 }, { label: '1개월', days: 29 }, { label: '3개월', days: 89 }, { label: '1년', days: 364 }]

function previewService() {
  const items = [
    { id: 101, name: 'leave-form.docx', extension: 'docx', size: 24576, mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', status: 'ACTIVE', deleted: false, refType: 'LEAVE', refId: '203', createdBy: 'admin', createdAt: '2026-11-20T09:10:00' },
    { id: 102, name: 'approval-guide.pdf', extension: 'pdf', size: 1048576, mimeType: 'application/pdf', status: 'ACTIVE', deleted: false, refType: 'APPROVAL', refId: '410', createdBy: 'admin', createdAt: '2026-11-19T13:40:00' },
    { id: 103, name: 'old-policy.pdf', extension: 'pdf', size: 524288, mimeType: 'application/pdf', status: 'DELETED', deleted: true, refType: 'NOTICE', refId: '88', createdBy: 'operator', createdAt: '2026-11-17T15:00:00' },
  ]
  const usage = (rows, key) => {
    const grouped = new Map()
    rows.forEach((row) => {
      const name = row[key] || '미분류'
      const item = grouped.get(name) || { key: name, count: 0, bytes: 0 }
      item.count++
      item.bytes += row.size
      grouped.set(name, item)
    })
    return [...grouped.values()]
  }
  return {
    async list({ keyword, refType, deleted, page, size }) {
      const filtered = items.filter((row) =>
        (!keyword || row.name.toLocaleLowerCase('ko-KR').includes(keyword.toLocaleLowerCase('ko-KR'))) &&
        (!refType || row.refType === refType.toUpperCase()) &&
        (!deleted || String(row.deleted ? 'Y' : 'N') === deleted))
      const start = (page - 1) * size
      return { content: filtered.slice(start, start + size), totalCount: filtered.length, page, size, totalPages: Math.ceil(filtered.length / size) }
    },
    async stats() {
      const active = items.filter((row) => !row.deleted)
      const deleted = items.filter((row) => row.deleted)
      return { activeCount: active.length, deletedCount: deleted.length, activeBytes: active.reduce((sum, row) => sum + row.size, 0), byRefType: usage(active, 'refType'), byExtension: usage(active, 'extension') }
    },
    async remove(id) {
      const row = items.find((item) => item.id === Number(id))
      if (!row) throw new Error('첨부파일을 찾을 수 없습니다.')
      row.deleted = true
      row.status = 'DELETED'
    },
  }
}

/** @param {Object} context 라우터 컨텍스트 @returns {Function} 화면 정리 함수 */

const stateOf = (row) => (row.deleted ? STATE.DELETED : STATE.ACTIVE)
const stateLabel = (row) => STATE_ITEMS.find((item) => item.value === stateOf(row))?.label

/** 저장 현황 띠: 사용 중·삭제 건수와 용량, 대상 유형별·확장자별 표(펼침). */
function createStatsStrip() {
  const node = element('section', { className: 'panel log-status-strip', attrs: { 'aria-label': '저장 현황' } })
  const usage = (rows) => dataGrid([{ title: '구분', render: (row) => row.key }, { title: '건수', render: (row) => Number(row.count).toLocaleString('ko-KR') }, { title: '용량', render: (row) => formatFileSize(row.bytes) }], rows, { emptyText: '사용 현황이 없습니다.' })
  return {
    node,
    /** 통계 응답으로 띠를 다시 그린다. */
    render(stats) {
      node.replaceChildren(
        element('p', { text: `사용 중 ${stats.activeCount.toLocaleString('ko-KR')}건 (${formatFileSize(stats.activeBytes)}) · 삭제 ${stats.deletedCount.toLocaleString('ko-KR')}건` }),
        element('details', {}, [element('summary', { text: '대상 유형별·확장자별 현황' }), element('h3', { text: '대상 유형별' }), usage(stats.byRefType), element('h3', { text: '확장자별' }), usage(stats.byExtension)]),
      )
    },
    fail() { node.replaceChildren(element('p', { className: 'muted', text: '저장 현황을 확인할 수 없습니다.' })) },
  }
}

/**
 * @name mount
 * @param {Object} context - 라우터가 전달한 컨테이너·요청 함수·미리보기·신호·라우트
 * @returns {Function} 정리 함수
 */
export function mount(context) {
  let ctx
  const service = context.preview ? previewService() : createFileAdminService(context)
  const strip = createStatsStrip()
  /** 저장 현황 띠를 다시 불러온다. */
  const loadStats = async () => { try { strip.render(await service.stats()) } catch { strip.fail() } }
  /** 서버 목록 응답(페이지 객체)을 화면 행 배열로 바꾼다. */
  const store = {
    async list(filters) {
      const result = await service.list({ keyword: filters.keyword || '', refType: filters.refType || '', deleted: '', page: 1, size: FETCH_SIZE })
      return result.content
    },
  }
  /** 선택한 파일을 논리 삭제하고 목록·현황을 다시 읽는다. */
  const removeFile = async (row) => {
    if (!globalThis.confirm(`「${row.name}」 파일을 삭제 처리하시겠습니까?\n저장된 실제 파일은 제거되지 않습니다.`)) return
    await service.remove(row.id)
    await Promise.all([ctx?.reload(), loadStats()])
  }
  return mountLogScreen({ ...context, config: {
    description: '파일 저장 현황을 확인하고 불필요한 첨부파일을 논리 삭제합니다. (최신 100건)',
    entityName: '파일', exportName: 'file-list', store, dateField: 'createdAt', topNodes: [strip.node],
    notice: '* 삭제는 논리 삭제이며 저장 파일은 즉시 제거되지 않습니다. 다운로드·복구·재검사는 서버 연계 API 가 없어 제공하지 않습니다.',
    onReady: (api) => { ctx = api; void loadStats() },
    period: { defaultDays: 30, maxDays: 366, limitMessage: '조회 기간은 최대 1년입니다.', quick: PERIOD_QUICK },
    help: {
      overview: ['여러 업무에서 올린 첨부파일의 저장 현황을 모아 보고, 불필요한 파일을 삭제 처리합니다.'],
      steps: ['[1단계] 파일명·업무구분·업로드일을 정하고 [조회]를 누릅니다.', '[2단계] 위의 상태 버튼(사용 중·삭제)으로 좁힙니다.', '[3단계] 행을 누르면 파일 정보가 나오고, [삭제]로 논리 삭제합니다.'],
      terms: ['논리 삭제: 목록에서만 지우고 저장된 파일은 남겨 두는 방식입니다.', '업무구분: 파일이 붙어 있는 업무(공지·결재 등)의 유형 코드입니다.'],
    },
    filters: [
      { name: 'keyword', label: '파일명', max: 50 },
      { name: 'refType', label: '업무구분', max: 50, placeholder: '예: NOTICE' },
    ],
    chip: { label: '상태', of: stateOf, items: STATE_ITEMS },
    sorts: [{ value: 'desc', label: '업로드일 최신순', compare: (a, b) => timeOf(String(b.createdAt).replace('T', ' ')) - timeOf(String(a.createdAt).replace('T', ' ')) },
      { value: 'size', label: '크기 큰순', compare: (a, b) => b.size - a.size }],
    rowTone: (row) => (row.deleted ? 'is-lock' : ''),
    columns: [
      { title: '파일명', render: (row) => row.name }, { title: '업무구분', render: (row) => orDash(row.refType) }, { title: '업로더', render: (row) => orDash(row.createdBy) },
      { title: '업로드일', render: (row) => String(row.createdAt).slice(0, 10) }, { title: '크기', render: (row) => formatFileSize(row.size) }, { title: '상태', render: stateLabel },
    ],
    detail: {
      title: (row) => `${row.name}  [${stateLabel(row)}]`,
      items: (row) => [['파일번호', String(row.id)], ['업무구분', `${orDash(row.refType)} (연결 ID ${orDash(row.refId)})`], ['크기', `${formatFileSize(row.size)} (${Number(row.size).toLocaleString('ko-KR')} byte)`],
        ['업로더', orDash(row.createdBy)], ['업로드', String(row.createdAt).replace('T', ' ').slice(0, 16)], ['형식', `${orDash(row.extension)} / ${orDash(row.mimeType)}`]],
      note: '버전·접근권한·열람이력·바이러스 검사 결과는 서버 응답에 없어 표시하지 않습니다.',
      side: (row) => ({
        title: '작업',
        items: [['상태', stateLabel(row)], ['삭제', row.deleted ? '이미 삭제된 파일입니다.' : '논리 삭제(저장 파일은 남음)']],
        actions: [{ label: '삭제', run: (item) => void removeFile(item), disabledReason: row.deleted ? '이미 삭제된 파일입니다.' : '' }],
      }),
    },
  } })
}

/*
 * [코드 리뷰]
 * - 기능: 첨부파일 저장 현황과 목록을 설계서 구성(현황 띠·칩·상세)으로 보여 주고 논리 삭제를 제공한다.
 * - 데이터 흐름: 검색 → service.list(파일명·업무구분, 최신 100건) → 화면에서 기간·상태 칩 필터 → 목록/상세. 삭제 → 목록·현황 재조회.
 * - 연계: 다운로드·복구·재검사·버전·접근권한·열람이력·저장소 상태는 서버 API 확장 후 연결한다.
 * [초보자 핵심 개념]
 * 1) 논리 삭제는 데이터를 지우지 않고 "삭제됨" 표시만 해서 실수 복구와 감사 기록을 가능하게 한다.
 * 2) 파일 업로드는 확장자 화이트리스트·크기 제한·UUID 저장명을 지켜야 한다.
 */
