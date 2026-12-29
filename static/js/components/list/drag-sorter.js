/**
 * @fileName drag-sorter.js
 * @description 드래그 결과의 항목 순서를 화면에 전달한다. 서버 저장과 권한 판단은 호출자가 담당한다.
 * @dependencies 로컬 SortableJS 모듈
 */
/**
 * @description 목록의 드래그 정렬을 연결하고 변경된 순서를 호출 화면에 전달한다.
 * @사용처 외부 호출용 내보내기. [확인 필요] static/js 내부의 직접 호출은 확인되지 않음.
 */
export async function mountDragSorter(list, { onChange = () => {}, handle } = {}) {
  const { default: Sortable } = await import('../../../vendor/sortablejs/sortable.min.js')
  const instance = Sortable.create(list, { animation: 150, handle, dataIdAttr: 'data-id',
    /**
     * @description 드래그 정렬이 끝난 뒤 현재 항목 순서를 콜백에 전달한다.
     * @사용처 mountDragSorter() 내부 Sortable.create()의 onEnd 옵션.
     */
    onEnd: () => onChange(instance.toArray()),
  })
  return { instance, /**
     * @description 현재 화면·위젯의 요청, 이벤트 또는 인스턴스를 정리한다.
     * @사용처 mountDragSorter()에서 반환하는 객체의 dispose() 호출부.
     */
    
     dispose: () => instance.destroy() }
}

/*
 * [코드 리뷰]
 * - 기능: SortableJS 로 목록 드래그 정렬을 켜고, 끝나면 data-id 순서 배열을 onChange 로 전달한다.
 * - 개선점: 순서 저장 API 와 권한 확인은 호출 화면·서버가 맡는다. 화면 순서만 믿고 저장하지 않는다.
 * [초보자 핵심 개념]
 * 1) data-id: 각 항목에 붙인 식별자 속성. 정렬 결과를 id 배열로 얻는 데 쓴다.
 * 2) 콜백 함수: 정렬이 끝났을 때 라이브러리가 호출해 주는 함수(onEnd).
 */
