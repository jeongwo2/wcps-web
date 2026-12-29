/**
 * @fileName canvas-editor.js
 * @description 캔버스의 텍스트·도장 편집과 PNG 추출을 제공하고 인스턴스 해제를 화면에 위임한다.
 * @dependencies 로컬 Fabric.js 모듈
 */
/**
 * @description 캔버스 편집기를 만들고 텍스트·도장 추가와 이미지 추출 동작을 제공한다.
 * @사용처 tests/e2e/vendor-wrappers.spec.js의 로컬 캔버스 래퍼 검증.
 */
export async function mountCanvasEditor(canvas, { width = 800, height = 600 } = {}) {
  const { Canvas, Rect, Textbox } = await import('../../../vendor/fabric/fabric.min.js')
  const instance = new Canvas(canvas, { width, height })
  return {
    /**
     * @description 편집 캔버스에 수정할 수 있는 텍스트 객체를 추가한다.
     * @사용처 mountCanvasEditor()에서 반환하는 객체의 addText() 호출부.
     */
    addText(text) { instance.add(new Textbox(String(text), { left: 20, top: 20, width: 240, fontSize: 20 })) },
    /**
     * @description 편집 캔버스에 도장 표시용 객체를 추가한다.
     * @사용처 mountCanvasEditor()에서 반환하는 객체의 addStamp() 호출부.
     */
    addStamp(text) { instance.add(new Rect({ left: 20, top: 20, width: 140, height: 70, fill: 'transparent', stroke: '#b91c1c', strokeWidth: 2 }));
      instance.add(new Textbox(String(text), { left: 30, top: 35, width: 120, fontSize: 20, fill: '#b91c1c' })) },
    /**
     * @description 현재 캔버스 내용을 PNG 데이터로 추출한다.
     * @사용처 mountCanvasEditor()에서 반환하는 객체의 exportPng() 호출부.
     */
    exportPng() { return instance.toDataURL({ format: 'png', multiplier: 1 }) },
    /**
     * @description 현재 화면·위젯의 요청, 이벤트 또는 인스턴스를 정리한다.
     * @사용처 mountCanvasEditor()에서 반환하는 객체의 dispose() 호출부.
     */
    dispose: () => instance.dispose(),
  }
}

/*
 * [코드 리뷰]
 * - 기능: Fabric.js 캔버스에 글상자·붉은 도장(사각형+글자)을 추가하고 PNG 데이터 URL 로 내보낸다.
 * - 개선점: PNG 를 서버에 저장하는 경우 서버에서 크기·형식을 다시 검증한다. dispose() 는 호출 화면이 부른다.
 * [초보자 핵심 개념]
 * 1) Canvas: 픽셀로 그리는 HTML 요소. 그림·글자를 객체로 다루려고 Fabric 라이브러리를 쓴다.
 * 2) 데이터 URL: 이미지를 "data:image/png;base64,..." 문자열로 표현한 것.
 */
