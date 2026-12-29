import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const webRoot = fileURLToPath(new URL('../', import.meta.url))

const clean = (value) => String(value).replaceAll('--', '·').replace(/[\r\n]/g, ' ').trim()

/** HTML 생성기와 기존 문서 갱신이 동일한 상단 주석을 사용한다. */
export function formatHtmlHeader({ filename, title, description, dependency, features, fragment = false }) {
  return `<!-- ==========================================================================
 * File    : ${clean(filename)}
 * Desc    : ${clean(description)}
 * 주사용 화면: ${clean(title)}
 * 의존 공통 : ${clean(dependency)}
 * 주요 기능 : ${features.map((feature, index) => `${index + 1}) ${clean(feature)}`).join('  ')}
 * 변경 내역 : 주요 변경 ${fragment ? 2 : 3}건${fragment ? '' : `
 * 2026-11-23 - 본문 구조 주석(화면 코드 키·초기 로딩 안내·진입 모듈) 추가`}
 * 2026-11-18 - 파일 역할·공통 의존 관계·주요 기능의 상단 주석 통일
 * 2026-11-18 - ${fragment ? '공통 HTML 조각과 비동기 조립 구조 적용' : '독립 HTML 및 네이티브 ES Module 진입 구조 적용'}
 ========================================================================== -->`
}

export function pageHeader(entry, route) {
  let description = `${entry.title} 화면의 공통 레이아웃과 화면 모듈을 연결한다.`
  let features = ['공통 스타일 적용', '독립 화면 모듈 연결', '초기 로딩 안내']
  const module = route && String(route.load).match(/import\(['"]([^'"]+)['"]\)/)?.[1]
  if (module) {
    const filename = path.resolve(webRoot, 'static/js/config', module)
    if (fs.existsSync(filename)) {
      const source = fs.readFileSync(filename, 'utf8')
      description = source.match(/@description\s+([^\r\n]+)/)?.[1] || description
      const responsibilities = source.match(/@중요기능\s+([^\r\n]+)/)?.[1]?.split(/,\s*/)
      if (responsibilities?.length >= 3) features = responsibilities.slice(0, 3)
    }
  }
  if (entry.code === 'LOGIN') {
    description = '사용자 로그인 및 인증 처리 화면'
    features = ['로그인 입력 검증', '인증 요청', '처리 결과 안내']
  }
  if (entry.status) {
    description = `${entry.status} 오류 상황을 안내하고 홈 이동을 제공하는 공통 화면`
    features = ['오류 문서 식별', '상황별 안내 표시', '홈 이동 연결']
  }
  const filename = entry.html === '/' ? 'index.html' : path.basename(entry.html)
  const entryName = route?.group === 'DVP' ? 'developer.js' : entry.html === '/' ? 'home.js' : filename.replace(/\.html$/, '.js')
  return formatHtmlHeader({ filename, title: entry.code === 'LOGIN' ? '통합 로그인' : entry.title,
    description, features, dependency: `common.css를 HTML link로 로드하고 ${entryName}에서 공통 초기화 호출` })
}
