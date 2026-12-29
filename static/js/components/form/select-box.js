/**
 * @fileName select-box.js
 * @description 선택 항목을 HTML로 해석하지 않는 검색형 선택기를 제공한다.
 * @dependencies ./vendor-loader.js
 */
import { loadVendorStyle } from '../lib/vendor-loader.js'

/**
 * @description 선택 컨트롤에 검색형 선택 위젯을 연결하고 해제 함수를 제공한다.
 * @사용처 components/widgets/widget-registry.js의 select-box 초기화 함수.
 */
export async function mountSelectBox(select, options = {}) {
  const [{ default: Choices }] = await Promise.all([
    import('../../../vendor/choices/choices.min.js'), loadVendorStyle('choices/choices.min.css'),
  ])
  const instance = new Choices(select, { itemSelectText: '선택', noResultsText: '검색 결과가 없습니다.', noChoicesText: '선택 항목이 없습니다.', ...options, allowHTML: false })
  return { instance, /**
     * @description 현재 화면·위젯의 요청, 이벤트 또는 인스턴스를 정리한다.
     * @사용처 mountSelectBox()에서 반환하는 객체의 dispose() 호출부.
     */
    
     dispose: () => instance.destroy() }
}

/*
 * [코드 리뷰]
 * - 기능: Choices 로 검색 가능한 선택 상자를 만든다. 한국어 문구를 기본 적용하고 dispose() 로 해제한다.
 * - 개선점: 선택값은 서버가 허용 목록과 다시 대조한다(화면 선택값 신뢰 금지).
 * [초보자 핵심 개념]
 * 1) 화이트리스트 검증: 허용된 값 목록에 있는지로만 판단한다.
 * 2) 인스턴스 해제: 라이브러리가 만든 DOM 을 화면 종료 때 destroy 로 제거한다.
 */
