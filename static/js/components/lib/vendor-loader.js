/**
 * @fileName vendor-loader.js
 * @description 허용된 로컬 CSS를 한 번만 로드하고 실패 시 다음 호출에서 재시도할 수 있게 한다.
 * @dependencies ../config/env.js
 */
import { env } from '../../config/env.js'

const styles = new Map()

/** 중복 CSS 요청은 같은 Promise를 공유하며 실패한 링크는 제거해 재시도를 허용한다. */
export function loadVendorStyle(path) {
  if (!/^[a-z0-9-]+\/[a-zA-Z0-9.-]+\.css$/.test(path)) throw new TypeError('허용되지 않은 스타일 경로입니다.')
  if (styles.has(path)) return styles.get(path)
  const pending = new Promise((resolve, reject) => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = `${env.basePath}static/vendor/${path}`
    link.onload = () => resolve(link)
    link.onerror = () => { styles.delete(path); link.remove(); reject(new Error('화면 스타일을 불러오지 못했습니다.')) }
    document.head.append(link)
  })
  styles.set(path, pending)
  return pending
}

/*
 * [코드 리뷰]
 * - 기능: static/vendor 아래 CSS 만 한 번 로드한다. 실패하면 캐시에서 지워 다음 호출에서 다시 시도한다.
 * - 데이터 흐름: 경로 정규식 검증 → <link rel="stylesheet"> 추가 → Promise 를 Map 에 캐시.
 * - 개선점: 외부 CDN 주소는 받지 않는다(폐쇄망·CSP 'self' 정책).
 * [초보자 핵심 개념]
 * 1) Promise 캐시: 같은 CSS 를 여러 위젯이 요청해도 한 번만 로드하고 결과를 재사용한다.
 * 2) 폐쇄망: 인터넷 없이 로컬 파일만 쓰는 환경. 라이브러리를 vendor 폴더에 포함한다.
 */
