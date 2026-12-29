/**
 * @fileName gallery-screen.js
 * @description 갤러리(USR_GALLERY_LIST) 4열 카드 목록과 라이트박스 모달(USR_GALLERY_VIEW_POP). 분류 탭·연도·키워드 조회, 미디어 배지, 슬라이드·필름스트립, 좋아요·댓글·다운로드, 담당자 등록·수정·삭제를 제공한다.
 * @see features/gallery/gallery-service.js
 * @중요기능 카드 그리드 조회, 페이지 이탈 없는 라이트박스(키보드 ◀/▶), 댓글 등록, 담당자 전용 앨범 관리
 * @dependencies ../../common/dom.js, ../../components/{button,form-field,download,modal,screen-kit}.js, ../../core/auth/session.js
 * @연계API 없음 (미리보기 전용. API 미연결 시 목록·미디어를 제공하지 않고 안내만 표시한다)
 * @history 2026.11.23 갤러리 화면정의서 반영(분류 탭·연도·배지·좋아요·행사 연동·담당자 기능)
 */
import { element } from '../../common/dom.js'
import { createButtonFactory } from '../../components/form/button.js'
import { downloadBlob } from '../../components/widgets/download.js'
import { formInput, selectControl, wrappedFormField } from '../../components/form/form-field.js'
import { createModal } from '../../components/ui/modal.js'
import { badge, createFeedback, pageHeader, paginate, renderPagination } from '../../components/kit/screen-kit.js'
import { getSession } from '../../core/auth/session.js'
import { GALLERY_CATEGORIES, createGalleryPreview } from '../../features/gallery/gallery-service.js'

const MANAGER_PERMISSION = 'ROLE_ADM_BOARD' // 앨범 등록·수정·삭제 권한
const PAGE_SIZES = Object.freeze([8, 16, 32]) // 4열 × 2줄 단위
const ALL = '' // 전체 분류 값
const dotDate = (iso) => iso.replaceAll('-', '.')

export function mount({ container, route, preview, signal: parentSignal, href }) {
  const lifecycle = new AbortController(), signal = lifecycle.signal
  const service = preview ? createGalleryPreview() : null
  const canManage = getSession().permissions.includes(MANAGER_PERMISSION)
  const modal = createModal(), feedback = createFeedback()
  const state = { category: ALL, year: '', keyword: '', page: 1, size: PAGE_SIZES[0] }
  const viewer = { album: null, index: 0, opener: null }
  const root = element('div', { className: 'portal-page gallery-page' })
  const btn = createButtonFactory(signal)
  const manifest = (name, files) => downloadBlob(new Blob([files.map((file) => `${file.name} (${file.sizeMb}MB)`).join('\r\n')], { type: 'text/plain;charset=utf-8' }), name)

  // ---------------- 목록 (USR_GALLERY_LIST) ----------------
  function renderList() {
    const counts = service?.counts({ year: state.year, keyword: state.keyword }) ?? {}
    const categories = [[ALL, '전체'], ...Object.entries(GALLERY_CATEGORIES)]
    const tabs = element('div', { className: 'tab-list', attrs: { role: 'group', 'aria-label': '앨범 분류' } },
      categories.map(([value, label]) => btn(`${label} (${counts[value] ?? 0})`, () => { state.category = value; state.page = 1; renderList() },
        `button ${state.category === value ? '' : 'button-secondary'}`, { 'aria-pressed': String(state.category === value) })))
    const year = selectControl('gallery-year', [{ value: '', label: '전체 연도' }, ...(service?.years() ?? []).map((value) => ({ value, label: `${value}년` }))], { value: state.year })
    const keyword = formInput('search', { id: 'gallery-keyword', value: state.keyword, attrs: { maxlength: '100', placeholder: '앨범 제목 · 장소 · 태그 입력', autocomplete: 'off' } })
    const form = element('form', { className: 'detail-form-grid search-grid', attrs: { 'aria-label': '앨범 검색' } }, [
      wrappedFormField('촬영 연도', year), wrappedFormField('키워드 검색', keyword),
      element('div', { className: 'search-actions grid-full' }, [
        btn('초기화', () => { Object.assign(state, { category: ALL, year: '', keyword: '', page: 1 }); renderList() }),
        element('button', { className: 'button', text: '조회', attrs: { type: 'submit' } }),
      ]),
    ])
    form.addEventListener('submit', (event) => { event.preventDefault(); Object.assign(state, { year: year.value, keyword: keyword.value, page: 1 }); renderList() }, { signal })
    form.querySelectorAll('input,select,button').forEach((node) => { node.disabled = !service })

    const rows = service?.list(state) ?? []
    const paged = paginate(rows, state.page, state.size)
    state.page = paged.page
    const cards = paged.items.map((row) => btn('', () => openViewer(row.id), 'gallery-card', { 'aria-label': `${row.title} 앨범 열기` }))
    paged.items.forEach((row, i) => cards[i].append(
      element('div', { className: 'gallery-cover' }, [element('span', { text: row.badge }), element('strong', { text: '🖼️ 썸네일' })]),
      element('div', { className: 'gallery-card-info' }, [
        element('div', {}, [badge(`[${GALLERY_CATEGORIES[row.category]}]`), ...(row.isNew ? [badge('N', 'is-important')] : [])]),
        element('strong', { text: row.title }),
        element('span', { text: `촬영: ${dotDate(row.shotDate)} | ${row.place}` }),
        element('span', { text: `👍 ${row.likes}   💬 ${row.comments.length}   👁️ ${row.views}` }),
      ])))
    const grid = element('div', { className: 'gallery-grid' }, cards)
    if (!cards.length) grid.append(element('p', { text: service ? '조건에 맞는 앨범이 없습니다.' : '앨범 API 연결 후 목록이 표시됩니다.' }))
    const footer = element('div')
    renderPagination(footer, { page: paged.page, totalPages: paged.totalPages, size: state.size }, (page) => { state.page = page; renderList() },
      (size) => { state.size = size; state.page = 1; renderList() }, signal, { pageSizes: PAGE_SIZES })

    root.replaceChildren(
      ...pageHeader(route, '사내 행사·워크숍·동호회 사진과 영상 앨범을 둘러보고 댓글로 소통합니다.', preview),
      element('p', { className: 'notice', text: preview ? '미리보기 앨범입니다. 이미지·영상·댓글은 예시이며 서버에 저장되지 않습니다.' : '갤러리 목록과 미디어 API가 연결되지 않아 앨범을 조회할 수 없습니다.' }),
      feedback.node,
      element('section', { className: 'search-box' }, [element('h2', { className: 'section-title', text: '앨범 검색' }), tabs, form]),
      element('section', { className: 'panel' }, [
        element('div', { className: 'panel-heading' }, [element('h2', { text: `앨범 총 ${rows.length}건 (최신 등록순)` }), ...(canManage && service ? [btn('➕ 앨범 등록', () => openWrite(), 'button')] : [])]),
        grid, footer,
      ]),
      modal.element,
    )
  }

  // ---------------- 라이트박스 (USR_GALLERY_VIEW_POP) ----------------
  function openViewer(id) {
    viewer.opener = document.activeElement
    viewer.album = service.open(id)
    viewer.index = 0
    modal.open('', element('div'))
    showViewer()
  }
  function reloadAlbum(album) { viewer.album = album }
  function move(delta) {
    const total = viewer.album.media.length
    if (!total) return
    viewer.index = (viewer.index + delta + total) % total
    showViewer()
  }
  function showViewer() {
    const album = viewer.album, total = album.media.length, file = album.media[viewer.index]
    modal.element.querySelector('.modal-header h2').textContent = `[${GALLERY_CATEGORIES[album.category]}] ${album.title}${total ? ` (${viewer.index + 1} / ${total})` : ''}`
    const stage = element('div', { className: 'gallery-stage', attrs: { role: 'img', 'aria-label': file ? `${file.name} 미리보기` : '등록된 미디어 없음' } },
      file ? [element('strong', { text: file.kind === 'V' ? '▶ MP4 영상' : '📷 고해상도 사진' }), element('span', { text: '미리보기 이미지 (키보드 ◀/▶ 이동)' })] : [element('span', { text: '등록된 사진·영상이 없습니다.' })])
    const strip = element('div', { className: 'gallery-filmstrip', attrs: { role: 'group', 'aria-label': '앨범 미디어' } },
      album.media.map((item, i) => btn(`${item.kind === 'V' ? '🎬' : '🖼️'}${String(i + 1).padStart(2, '0')}`, () => { viewer.index = i; showViewer() }, 'button button-secondary', { 'aria-pressed': String(i === viewer.index) })))
    const left = element('div', {}, [stage,
      element('div', { className: 'gallery-viewer-nav' }, [btn('◀ 이전', () => move(-1)), element('span', { text: total ? `${viewer.index + 1} / ${total}` : '0 / 0', attrs: { 'aria-live': 'polite' } }), btn('다음 ▶', () => move(1))]),
      ...(file ? [element('p', { className: 'muted', text: `파일명 : ${file.name} (${file.sizeMb} MB)` })] : []), strip])

    const input = formInput('text', { id: 'gallery-comment', attrs: { maxlength: '500', required: '' } })
    const message = createFeedback()
    const commentForm = element('form', {}, [wrappedFormField('댓글 입력', input), element('button', { className: 'button', text: '댓글 등록', attrs: { type: 'submit' } })])
    commentForm.addEventListener('submit', (event) => {
      event.preventDefault()
      try { reloadAlbum(service.addComment(album.id, input.value)); showViewer() } catch (error) { message.show(error.message, true) }
    }, { signal })
    const right = element('section', {}, [
      element('h3', { text: '앨범 정보 및 행사 연동' }),
      element('p', { text: `촬영일 : ${album.shotDate} (${album.place})` }), element('p', { text: `등록자 : ${album.registrant}` }),
      ...(album.eventLink && href ? [element('a', { className: 'button button-secondary', text: '📅 해당 행사 안내 보기 ➔', attrs: { href: href(album.eventLink) } })] : []),
      element('div', { className: 'form-actions' }, [
        btn(`${album.liked ? '💙' : '👍'} 좋아요 (${album.likes})`, () => { reloadAlbum(service.toggleLike(album.id)); showViewer() }, 'button button-secondary', { 'aria-pressed': String(album.liked) }),
        ...(file ? [btn('📥 원본 다운', () => manifest(`${album.title}-원본.txt`, [file]))] : []),
      ]),
      element('h3', { text: `동료 댓글 (${album.comments.length}건)` }),
      element('ul', { className: 'simple-list' }, album.comments.map((item) => element('li', { text: `${item.author} (${item.time}) ${item.text}` }))),
      commentForm, message.node,
    ])
    const header = element('div', { className: 'form-actions' }, [...(total ? [btn('📦 전체 ZIP 다운', () => manifest(`${album.title}-전체.txt`, album.media))] : [])])
    const footer = element('div', { className: 'modal-actions' }, [
      ...(canManage ? [btn('✏️ 앨범 수정', () => openWrite(album)), btn('🗑️ 앨범 삭제', () => {
        if (!globalThis.confirm('앨범을 삭제하시겠습니까?')) return
        service.remove(album.id); modal.close(); feedback.show('앨범을 삭제했습니다.'); renderList()
      }, 'button button-danger')] : []),
      btn('✕ 닫기', () => modal.close()),
    ])
    modal.element.querySelector('.modal-body').replaceChildren(header, element('div', { className: 'gallery-viewer' }, [left, right]), footer)
  }

  // ---------------- 앨범 등록·수정 (담당자 전용) ----------------
  function openWrite(album) {
    const category = selectControl('gallery-write-category', [{ value: '', label: '선택' }, ...Object.entries(GALLERY_CATEGORIES).map(([value, label]) => ({ value, label }))], { value: album?.category ?? '' })
    const text = (id, type, label, value, attrs = {}) => ({ label, control: formInput(type, { id, value, attrs }) })
    const fields = { title: text('gallery-write-title', 'text', '앨범 제목 *', album?.title ?? '', { maxlength: '100', required: '' }),
      shotDate: text('gallery-write-date', 'date', '촬영일 *', album?.shotDate ?? '', { required: '' }), place: text('gallery-write-place', 'text', '장소', album?.place ?? '', { maxlength: '100' }),
      tags: text('gallery-write-tags', 'text', '태그 (쉼표 구분)', album?.tags?.join(', ') ?? '', { maxlength: '100' }) }
    const message = createFeedback()
    const form = element('form', { className: 'modal-form' }, [wrappedFormField('앨범 분류 *', category), ...Object.values(fields).map(({ label, control }) => wrappedFormField(label, control)),
      element('p', { className: 'muted', text: '사진·영상 업로드는 미디어 API 연결 후 제공됩니다.' }), message.node,
      element('div', { className: 'modal-actions' }, [btn('닫기', () => (album ? showViewer() : modal.close())), element('button', { className: 'button', text: album ? '수정' : '등록', attrs: { type: 'submit' } })])])
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      try {
        const input = { category: category.value, ...Object.fromEntries(Object.entries(fields).map(([key, { control }]) => [key, control.value])) }
        if (album) { reloadAlbum(service.update(album.id, input)); showViewer(); renderList() } else { service.create(input); modal.close(); feedback.show('앨범을 등록했습니다.'); renderList() }
      } catch (error) { message.show(error.message, true) }
    }, { signal })
    if (album) modal.element.querySelector('.modal-body').replaceChildren(form)
    else modal.open('앨범 등록', form)
  }

  modal.element.addEventListener('keydown', (event) => {
    if (!viewer.album || event.target.matches('input,textarea,select')) return
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); move(event.key === 'ArrowLeft' ? -1 : 1) }
  }, { signal })
  modal.element.addEventListener('close', () => { viewer.album = null; if (service) renderList(); if (viewer.opener?.isConnected) viewer.opener.focus() }, { signal })

  container.append(root)
  renderList()
  const dispose = () => { lifecycle.abort(); if (modal.element.open) modal.close(); modal.element.remove() }
  parentSignal?.addEventListener('abort', dispose, { once: true })
  return dispose
}

/*
 * [코드 리뷰]
 * - 기능: 목록(renderList)과 라이트박스(showViewer)가 같은 화면에서 동작하며 상태는 state(검색)·viewer(열린 앨범) 두 객체로 관리한다.
 * - 데이터 흐름: 동작 → gallery-service → 반환된 앨범 복사본을 viewer.album 에 반영 → showViewer()/renderList() 로 다시 그림.
 * - 개선점: [주의] 담당자 버튼 노출은 화면 편의이며 등록·수정·삭제 권한은 서버에서 재검증한다. 모달 닫힘 시 renderList 로 조회수·댓글 수를 갱신한다.
 *   TODO:[개선안] 운영 연결 시 원본·ZIP 다운로드는 파일 ID 로만 요청하고, 영상은 <video> 로 스트리밍한다.
 * [초보자 핵심 개념]
 * 1) 라이트박스: 페이지 이동 없이 dialog 로 사진을 크게 보여 주는 UI. ESC·닫기·포커스 복귀를 함께 처리해야 접근성이 지켜진다.
 * 2) 입력 이스케이프: 댓글 같은 사용자 입력은 textContent 로만 넣어 <script> 가 실행되지 않게 한다.
 */
