/**
 * @fileName scroll-motion.js
 * @description 사용자의 동작 줄이기 설정을 존중하고 스크롤 효과의 중복 초기화를 방지한다.
 * @dependencies ./vendor-loader.js
 */
import { loadVendorStyle } from '../lib/vendor-loader.js'

let initialized = false
/**
 * @description 동작 줄이기 설정을 확인한 뒤 스크롤 효과를 한 번 초기화한다.
 * @사용처 외부 호출용 내보내기. [확인 필요] static/js 내부의 직접 호출은 확인되지 않음.
 */
export async function initializeScrollAnimation() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const [{ default: AOS }] = await Promise.all([
    import('../../../vendor/aos/aos.min.js'), loadVendorStyle('aos/aos.min.css'),
  ])
  if (!initialized) { AOS.init({ once: true, duration: 300 }); initialized = true }
  else AOS.refreshHard()
}

/*
 * [코드 리뷰]
 * - 기능: AOS 스크롤 등장 효과를 켠다. 사용자가 "동작 줄이기"를 설정했으면 아무것도 하지 않는다.
 * - 데이터 흐름: 설정 확인 → 라이브러리·CSS 로드 → 처음이면 init, 이후에는 refreshHard.
 * [초보자 핵심 개념]
 * 1) prefers-reduced-motion: 멀미·접근성 때문에 애니메이션을 줄이려는 사용자 설정이다. 존중해야 한다.
 * 2) 모듈 변수 initialized: 같은 라이브러리를 두 번 init 하지 않으려고 상태를 기억한다.
 */
