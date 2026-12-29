/**
 * @fileName slider.js
 * @description 접근성 옵션을 기본 적용한 슬라이더와 DOM·이벤트 해제 기능을 제공한다.
 * @dependencies ./vendor-loader.js
 */
import { loadVendorStyle } from '../lib/vendor-loader.js'

/**
 * @description 슬라이더를 초기화하고 화면 종료 시 인스턴스를 해제할 수 있게 한다.
 * @사용처 외부 호출용 내보내기. [확인 필요] static/js 내부의 직접 호출은 확인되지 않음.
 */
export async function mountSlider(root, options = {}) {
  const [{ default: Swiper }] = await Promise.all([
    import('../../../vendor/swiper/swiper.min.js'), loadVendorStyle('swiper/swiper.min.css'),
  ])
  const instance = new Swiper(root, { a11y: { enabled: true }, ...options })
  return { instance, /**
     * @description 현재 화면·위젯의 요청, 이벤트 또는 인스턴스를 정리한다.
     * @사용처 mountSlider()에서 반환하는 객체의 dispose() 호출부.
     */
    
     dispose: () => instance.destroy(true, true) }
}

/*
 * [코드 리뷰]
 * - 기능: Swiper 슬라이더를 접근성(a11y) 옵션을 기본 켠 상태로 만들고, dispose() 로 DOM·이벤트를 정리한다.
 * [초보자 핵심 개념]
 * 1) 접근성 기본값: 화면낭독기와 키보드 사용자를 위해 a11y 모듈을 켠다.
 * 2) destroy(true, true): 이벤트 해제와 라이브러리가 추가한 스타일 제거까지 함께 한다.
 */
