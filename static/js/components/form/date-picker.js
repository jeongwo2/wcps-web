/**
 * @fileName date-picker.js
 * @description 날짜 입력기에 한국어 로케일을 적용하고 화면 종료 시 해제할 수 있게 한다.
 * @dependencies ./vendor-loader.js
 */
import { loadVendorStyle } from '../lib/vendor-loader.js'

/**
 * @description 날짜 입력기에 로케일·표시 옵션을 적용하고 화면 종료용 해제 함수를 반환한다.
 * @사용처 components/widgets/widget-registry.js의 date-picker 초기화 함수.
 */
export async function mountDatePicker(input, options = {}) {
  const [{ default: flatpickr }, { default: locale }] = await Promise.all([
    import('../../../vendor/flatpickr/flatpickr.min.js'), import('../../../vendor/flatpickr/ko.js'), loadVendorStyle('flatpickr/flatpickr.min.css'),
  ])
  const instance = flatpickr(input, { locale, dateFormat: 'Y-m-d', allowInput: true, ...options })
  return { instance, /**
     * @description 현재 화면·위젯의 요청, 이벤트 또는 인스턴스를 정리한다.
     * @사용처 mountDatePicker()에서 반환하는 객체의 dispose() 호출부.
     */
    
     dispose: () => instance.destroy() }
}

/*
 * [코드 리뷰]
 * - 기능: flatpickr 날짜 선택기를 한국어·Y-m-d 형식·직접 입력 허용으로 입력창에 붙인다.
 * - 개선점: 직접 입력(allowInput)을 허용하므로 서버에서도 날짜 형식을 검증한다.
 * [초보자 핵심 개념]
 * 1) Promise.all 로 스크립트·로케일·CSS 를 동시에 로드해 대기 시간을 줄인다.
 * 2) 옵션 병합: 기본 옵션 뒤에 ...options 를 두면 화면이 필요한 값만 덮어쓸 수 있다.
 */
