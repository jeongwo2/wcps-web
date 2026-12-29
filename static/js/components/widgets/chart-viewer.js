/**
 * @fileName chart-viewer.js
 * @description 차트 인스턴스를 생성하고 화면 종료 시 자원 해제 함수를 제공한다.
 * @dependencies 로컬 Chart.js 모듈
 */
/**
 * @description 주어진 캔버스와 설정으로 차트를 만들고 해제 함수를 반환한다.
 * @사용처 외부 호출용 내보내기. [확인 필요] static/js 내부의 직접 호출은 확인되지 않음.
 */
export async function mountChart(canvas, options) {
  const { default: Chart } = await import('../../../vendor/chart/chart.umd.js')
  const instance = new Chart(canvas, options)
  return { instance, /**
     * @description 현재 화면·위젯의 요청, 이벤트 또는 인스턴스를 정리한다.
     * @사용처 mountChart()에서 반환하는 객체의 dispose() 호출부.
     */
    
     dispose: () => instance.destroy() }
}

/*
 * [코드 리뷰]
 * - 기능: Chart.js 를 필요할 때 불러와 캔버스에 차트를 그린다. 반환값의 dispose() 로 화면 종료 시 해제한다.
 * - 개선점: 데이터가 바뀌면 instance.update() 를 사용한다. 매번 새로 만들면 메모리가 늘어난다.
 * [초보자 핵심 개념]
 * 1) 인스턴스 해제: 차트는 브라우저 메모리를 쓰므로 화면을 떠날 때 destroy 해야 한다.
 * 2) default import: 모듈이 기본으로 내보낸 값(Chart 클래스)을 { default: Chart } 로 받는다.
 */
