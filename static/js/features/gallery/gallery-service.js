/**
 * @fileName gallery-service.js
 * @description 갤러리(USR_GALLERY_LIST) 앨범 조회·좋아요·댓글·등록·수정·삭제 규칙. DOM 을 다루지 않는다.
 * @see pages/cdv/gallery-screen.js
 * @중요기능 분류·연도·키워드 필터, 분류별 건수, 미디어 수량 배지 문구, 좋아요 토글, 댓글 검증
 * @dependencies 없음
 * @연계API 없음 (미디어·댓글(TB_BOARD_CMT) API 연결 전 미리보기 전용. 변경은 브라우저 메모리에만 유지된다)
 * @history 2026.11.23 갤러리 화면정의서 반영 신규 작성
 */

/** 앨범 분류 코드 → 표시명. */
export const GALLERY_CATEGORIES = Object.freeze({ EVENT: '사내행사', WORKSHOP: '워크숍·교육', CLUB: '동호회', CSR: '사회공헌' })

const MAX_COMMENT = 500
const MAX_TITLE = 100
const NEW_DAYS = 14 // 등록 후 이 기간 안이면 N 배지를 표시한다.
const DAY_MS = 86400000

/** 미디어 목록 생성. kind: P 사진 / V 영상. */
const media = (prefix, photos, videos = 0) => [
  ...Array.from({ length: photos }, (_, i) => ({ id: `${prefix}-p${i + 1}`, kind: 'P', name: `${prefix}_사진_${String(i + 1).padStart(2, '0')}.jpg`, sizeMb: 4.2 })),
  ...Array.from({ length: videos }, (_, i) => ({ id: `${prefix}-v${i + 1}`, kind: 'V', name: `${prefix}_영상_${String(i + 1).padStart(2, '0')}.mp4`, sizeMb: 58.4 })),
]
const album = (id, category, title, shotDate, place, [photos, videos], [likes, views], comments, tags, extra = {}) => ({
  id, category, title, shotDate, place, tags, likes, views, liked: false, registeredAt: `${shotDate}T09:00:00`, registrant: '기업문화팀 김문화',
  media: media(`gallery${id}`, photos, videos), comments, ...extra,
})
const c = (author, time, text) => ({ author, time, text })

const sample = () => [
  album(8, 'EVENT', '2026 하반기 전사 타운홀 미팅 현장 스케치', '2026-11-20', '본사 강당', [18, 2], [42, 315], [c('박인사 책임', '10:15', '타운홀 분위기 정말 좋았네요!'), c('이개발 선임', '10:28', '3번 하이라이트 영상 강추합니다')], ['타운홀', '전사'], { eventLink: '/pages/cdv/org-event.html' }),
  album(7, 'WORKSHOP', '디지털혁신팀 가을 워크숍', '2026-11-08', '양평', [32, 0], [29, 184], [c('최혁신 책임', '09:40', '토의 시간이 유익했습니다.')], ['워크숍']),
  album(6, 'CLUB', '배드민턴 동호회 친선대회', '2026-10-25', '체육관', [15, 0], [35, 210], [], ['배드민턴']),
  album(5, 'CSR', '사랑의 김장 나눔 봉사', '2026-10-14', '성남', [24, 1], [51, 402], [], ['봉사', '김장']),
  album(4, 'EVENT', '창립 15주년 기념식 현장', '2026-09-15', '강당', [19, 0], [64, 520], [], ['창립']),
  album(3, 'WORKSHOP', '신입사원 온보딩 부트캠프', '2026-09-02', '연수원', [12, 1], [47, 340], [], ['신입']),
  album(2, 'EVENT', '사옥 루프탑 가을 버스킹', '2026-08-28', '루프탑', [27, 0], [38, 275], [], ['버스킹']),
  album(1, 'CLUB', '사진동호회 출사 전시회', '2026-08-16', '서울숲', [16, 0], [22, 163], [], ['사진']),
  album(0, 'CLUB', '2025 송년 동호회 한마당', '2025-12-19', '본사', [10, 0], [12, 90], [], ['송년']),
]

/** 사진·영상 수량 배지 문구. 영상이 있으면 "🎬1 · 📷24", 없으면 "📷 24장". */
export function mediaBadge(row) {
  const photos = row.media.filter((item) => item.kind === 'P').length
  const videos = row.media.length - photos
  return videos ? `🎬${videos} · 📷${photos}` : `📷 ${photos}장`
}

/**
 * @name createGalleryPreview
 * @param {Date} [now] - 기준 시각. N 배지 계산용(미리보기에서만 지정)
 * @returns {Object} counts/years/list/get/toggleLike/addComment/create/update/remove
 */
export function createGalleryPreview(now = new Date()) {
  const albums = sample()
  let nextId = Math.max(...albums.map((row) => row.id)) + 1
  const find = (id) => {
    const row = albums.find((item) => item.id === id)
    if (!row) throw new Error('앨범을 찾을 수 없습니다.')
    return row
  }
  const view = (row) => ({ ...row, isNew: now - new Date(row.registeredAt) < NEW_DAYS * DAY_MS && now >= new Date(row.registeredAt), badge: mediaBadge(row), media: row.media.map((m) => ({ ...m })), comments: row.comments.map((x) => ({ ...x })) })
  const matches = (row, { category = '', year = '', keyword = '' }) => {
    const word = String(keyword).trim().toLocaleLowerCase('ko-KR')
    return (!category || row.category === category) && (!year || row.shotDate.startsWith(year))
      && (!word || `${row.title} ${row.place} ${row.tags.join(' ')}`.toLocaleLowerCase('ko-KR').includes(word))
  }
  const validate = (input) => {
    const title = String(input.title ?? '').trim()
    if (!title || title.length > MAX_TITLE) throw new Error(`앨범 제목은 1~${MAX_TITLE}자로 입력해 주세요.`)
    if (!GALLERY_CATEGORIES[input.category]) throw new Error('앨범 분류를 선택해 주세요.')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.shotDate ?? '')) throw new Error('촬영일을 입력해 주세요.')
    return { title, category: input.category, shotDate: input.shotDate, place: String(input.place ?? '').trim(), tags: String(input.tags ?? '').split(',').map((t) => t.trim()).filter(Boolean).slice(0, 10) }
  }

  return {
    /** 분류별 건수(연도·키워드 조건 반영, 분류 조건 제외). 빈 키 = 전체. */
    counts(filter = {}) {
      const base = albums.filter((row) => matches(row, { ...filter, category: '' }))
      return { '': base.length, ...Object.fromEntries(Object.keys(GALLERY_CATEGORIES).map((key) => [key, base.filter((row) => row.category === key).length])) }
    },
    years: () => [...new Set(albums.map((row) => row.shotDate.slice(0, 4)))].sort().reverse(),
    /** 최신 등록순(id 내림차순). */
    list: (filter = {}) => albums.filter((row) => matches(row, filter)).sort((a, b) => b.id - a.id).map(view),
    /** 상세 조회 시 조회수를 1 올린다. */
    open(id) { const row = find(id); row.views += 1; return view(row) },
    toggleLike(id) { const row = find(id); row.liked = !row.liked; row.likes += row.liked ? 1 : -1; return view(row) },
    addComment(id, text, author = '나(미리보기)') {
      const body = String(text ?? '').trim()
      if (!body) throw new Error('댓글 내용을 입력해 주세요.')
      if (body.length > MAX_COMMENT) throw new Error(`댓글은 ${MAX_COMMENT}자 이내로 입력해 주세요.`)
      const row = find(id)
      row.comments.push({ author, time: new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Seoul' }).format(now), text: body })
      return view(row)
    },
    /** [담당자] 앨범 등록. 미디어는 업로드 API 연결 전이라 빈 앨범으로 만든다. */
    create(input) {
      const row = { id: nextId++, ...validate(input), likes: 0, views: 0, liked: false, registeredAt: now.toISOString(), registrant: '미리보기 사용자', media: [], comments: [] }
      albums.push(row)
      return view(row)
    },
    update(id, input) { Object.assign(find(id), validate(input)); return view(find(id)) },
    remove(id) { albums.splice(albums.indexOf(find(id)), 1) },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 앨범 원본(분류·촬영일·미디어·댓글·좋아요)만 저장하고 배지 문구·N 표시는 조회 때 계산한다.
 * - 데이터 흐름: 화면 → service(list/open/toggleLike/addComment/create/update/remove) → 메모리 albums 갱신 → view() 복사본 반환.
 * - 개선점: [주의] 운영 연결 시 조회수·좋아요 중복 방지와 담당자 권한은 서버에서 처리한다. TODO:[개선안] 미디어는 다운로드를 ID 로만 요청(경로 입력 금지).
 * [초보자 핵심 개념]
 * 1) 복사본 반환: 화면이 반환값을 고쳐도 원본이 바뀌지 않도록 view() 에서 복사한다.
 * 2) 파생 값: badge·isNew 는 저장하지 않고 필요할 때 계산한다.
 */
