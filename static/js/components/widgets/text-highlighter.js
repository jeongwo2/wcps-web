/**
 * @fileName text-highlighter.js
 * @description 입력 컨트롤과 스크립트 영역을 제외한 검색 결과 본문에 키워드를 강조한다.
 * @dependencies 로컬 Mark.js 모듈
 */
/**
 * @description 본문의 검색어를 강조하고 강조 표시를 지우는 해제 함수를 제공한다.
 * @사용처 외부 호출용 내보내기. [확인 필요] static/js 내부의 직접 호출은 확인되지 않음.
 */
export async function mountTextHighlighter(root, keyword) {
  const { default: Mark } = await import('../../../vendor/markjs/mark.min.js')
  const instance = new Mark(root)
  instance.mark(String(keyword), { exclude: ['script', 'style', 'textarea', 'input'] })
  return { instance, /**
     * @description 현재 화면·위젯의 요청, 이벤트 또는 인스턴스를 정리한다.
     * @사용처 mountTextHighlighter()에서 반환하는 객체의 dispose() 호출부.
     */
    
     dispose: () => instance.unmark() }
}

/*
 * [코드 리뷰]
 * - 기능: 검색 결과 본문에서 키워드를 Mark.js 로 강조한다. script·style·textarea·input 안은 제외하고, dispose() 로 강조를 지운다.
 * - 데이터 흐름: root + keyword → new Mark(root).mark(키워드) → { instance, dispose }.
 * [초보자 핵심 개념]
 * 1) 하이라이트는 텍스트를 <mark> 로 감싸는 방식이라 원본 데이터는 바뀌지 않는다.
 * 2) 제외 영역 지정: 입력창에 마크가 들어가면 입력값이 깨질 수 있어 제외한다.
 */
