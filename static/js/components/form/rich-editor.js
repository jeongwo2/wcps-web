/**
 * @fileName rich-editor.js
 * @description 한국어 편집기를 초기화하고 본문의 입력·출력 양쪽에 공통 HTML 정제를 적용한다.
 * @dependencies ./vendor-loader.js, ../core/security.js
 */
import { loadVendorStyle } from '../lib/vendor-loader.js'
import { sanitizeRichText } from '../../core/security.js'

/**
 * @description 편집기 HTML을 공통 정제기로 처리해 허용된 본문만 전달한다.
 * @사용처 같은 파일의 mountRichEditor(), getContents(), setContents().
 */
function cleanHtml(value) {
  const container = document.createElement('div')
  container.append(sanitizeRichText(value))
  return container.innerHTML
}

/** 편집기 입출력 모두 정제한다. 저장 API의 서버 입력 검증·권한 검사는 별도로 유지해야 한다. */
export async function mountRichEditor(textarea) {
  const [{ default: SunEditor, list, table, link }, { default: lang }] = await Promise.all([
    import('../../../vendor/suneditor/suneditor.min.js'), import('../../../vendor/suneditor/ko.js'),
    loadVendorStyle('suneditor/suneditor.min.css'),
  ])
  let ready
  const initialized = new Promise((resolve) => { ready = resolve })
  // 편집기의 onload 이전에 HTML API를 호출하지 않도록 준비 완료를 기다린다.
  const instance = SunEditor.create(textarea, { lang, plugins: [list, table, link], height: '300px',
    value: cleanHtml(textarea.value), events: { onload: ready },
    buttonList: [['undo', 'redo'], ['bold', 'italic', 'underline'], ['list', 'table', 'link']],
  })
  await initialized
  return { /**
     * @description 편집기 본문을 읽어 정제된 HTML로 반환한다.
     * @사용처 mountRichEditor()에서 반환하는 객체의 getContents() 호출부.
     */
    
     getContents: () => cleanHtml(instance.$.html.get()),
    /**
     * @description 전달받은 본문을 정제한 뒤 편집기 내용으로 반영한다.
     * @사용처 mountRichEditor()에서 반환하는 객체의 setContents() 호출부.
     */
    setContents: (html) => instance.$.html.set(cleanHtml(html)), /**
       * @description 현재 화면·위젯의 요청, 이벤트 또는 인스턴스를 정리한다.
       * @사용처 mountRichEditor()에서 반환하는 객체의 dispose() 호출부.
       */
      
       dispose: () => instance.destroy() }
}

/*
 * [코드 리뷰]
 * - 기능: SunEditor 를 붙이고, 편집기에 넣을 때·꺼낼 때 모두 sanitizeRichText 로 정제한다.
 * - 데이터 흐름: textarea 값 → cleanHtml → 편집기 → getContents() → cleanHtml → 호출 화면이 저장 요청.
 * - 개선점: 화면 정제는 서버 정제를 대체하지 못한다. 저장 시 서버에서 다시 정제한다.
 * [초보자 핵심 개념]
 * 1) 서식 본문의 XSS: 편집기 HTML 에는 <script>, onerror 같은 공격 코드가 섞일 수 있어 허용 태그만 남긴다.
 * 2) onload 대기: 편집기가 준비되기 전에 html API 를 부르면 실패하므로 Promise 로 준비 완료를 기다린다.
 */
