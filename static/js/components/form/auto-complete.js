/**
 * @fileName auto-complete.js
 * @description 자동완성 결과를 텍스트로 출력하고 선택값을 호출 화면에 전달한다.
 * @dependencies ./vendor-loader.js
 */
import { loadVendorStyle } from '../lib/vendor-loader.js'

/**
 * @description 입력 컨트롤에 자동완성을 연결하고 선택 결과와 해제 함수를 제공한다.
 * @사용처 외부 호출용 내보내기. [확인 필요] static/js 내부의 직접 호출은 확인되지 않음.
 */
export async function mountAutoComplete(input, values, onSelect = () => {}) {
  const [{ default: AutoComplete }] = await Promise.all([
    import('../../../vendor/autocomplete/autocomplete.min.js'), loadVendorStyle('autocomplete/autocomplete.min.css'),
  ])
  const instance = new AutoComplete({ /**
     * @description 자동완성 위젯이 연결할 원래 입력 요소를 반환한다.
     * @사용처 mountAutoComplete() 내부 AutoComplete()의 selector 옵션.
     */
    
     selector: () => input, data: { src: values.map(String) },
    resultItem: { highlight: false, /**
       * @description 자동완성 후보의 값을 HTML이 아닌 텍스트로 표시한다.
       * @사용처 mountAutoComplete() 내부 AutoComplete()의 element 옵션.
       */
      
       element: (item, data) => { item.textContent = data.value } },
    events: { input: { /**
       * @description 자동완성 선택값을 입력 요소에 반영하고 선택 콜백에 전달한다.
       * @사용처 mountAutoComplete() 내부 AutoComplete()의 selection 옵션.
       */
      
       selection: (event) => { input.value = event.detail.selection.value; onSelect(input.value) } } },
  })
  return { instance, /**
     * @description 현재 화면·위젯의 요청, 이벤트 또는 인스턴스를 정리한다.
     * @사용처 mountAutoComplete()에서 반환하는 객체의 dispose() 호출부.
     */
    
     dispose: () => instance.unInit() }
}

/*
 * [코드 리뷰]
 * - 기능: 입력창에 자동완성 목록을 붙이고, 선택한 값을 입력창과 콜백(onSelect)에 전달한다.
 * - 데이터 흐름: values → 문자열 목록 → AutoComplete 인스턴스 → 선택 이벤트 → input.value 설정 + onSelect 호출.
 * - 개선점: 반환된 dispose() 를 화면 종료 시 호출해야 인스턴스가 남지 않는다.
 * [초보자 핵심 개념]
 * 1) textContent 로 결과 표시: 항목 문자열이 HTML 로 해석되지 않아 XSS 를 막는다.
 * 2) dispose 패턴: 만든 것을 되돌리는 함수를 함께 반환해 화면 종료 때 정리한다.
 */
