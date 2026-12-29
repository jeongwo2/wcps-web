/**
 * @fileName pdf-viewer.js
 * @description 다운로드한 PDF 바이트를 로컬 워커로 렌더링하고 작업 해제 기능을 제공한다.
 * @dependencies ../config/env.js
 */
import { env } from '../../config/env.js'

/**
 * 파일 API에서 받은 바이트만 렌더링한다. 워커·문자표·글꼴·WASM은 같은 배포 컨텍스트를 사용한다.
 * @param {HTMLCanvasElement} canvas - PDF 페이지를 그릴 대상
 * @param {Uint8Array|Blob} bytes - 다운로드가 완료된 PDF 데이터
 * @param {Object} [options] - 페이지 번호와 확대 배율
 * @returns {Promise<Object>} 전체 페이지 수와 렌더링·워커 해제 함수
 */
export async function mountPdfViewer(canvas, bytes, { pageNumber = 1, scale = 1.25 } = {}) {
  if (!(bytes instanceof Uint8Array) && !(bytes instanceof Blob)) throw new TypeError('PDF 파일 데이터가 필요합니다.')
  const pdfjs = await import('../../../vendor/pdfjs/pdf.min.mjs')
  const assets = `${env.basePath}static/vendor/pdfjs/`
  pdfjs.GlobalWorkerOptions.workerSrc = assets + 'pdf.worker.min.mjs'
  const task = pdfjs.getDocument({ data: bytes instanceof Blob ? new Uint8Array(await bytes.arrayBuffer()) : bytes.slice(),
    cMapUrl: assets + 'cmaps/', cMapPacked: true, standardFontDataUrl: assets + 'standard_fonts/',
    wasmUrl: assets + 'wasm/', isEvalSupported: false,
  })
  let renderTask
  let disposed = false
  try {
    const document = await task.promise
    const page = await document.getPage(pageNumber)
    const viewport = page.getViewport({ scale })
    canvas.width = Math.ceil(viewport.width)
    canvas.height = Math.ceil(viewport.height)
    renderTask = page.render({ canvasContext: canvas.getContext('2d'), viewport })
    await renderTask.promise
    return { pageCount: document.numPages, /**
       * @description 현재 화면·위젯의 요청, 이벤트 또는 인스턴스를 정리한다.
       * @사용처 mountPdfViewer()에서 반환하는 객체의 dispose() 호출부.
       */
      
       dispose() { if (disposed) return; disposed = true; renderTask?.cancel(); void task.destroy() } }
  } catch (error) { await task.destroy(); throw error }
}

/*
 * [코드 리뷰]
 * - 기능: 서버에서 받은 PDF 바이트를 로컬 pdf.js 로 캔버스에 그리고, 닫을 때 작업을 취소·해제한다. 한 번에 한 페이지를 그린다.
 * - 데이터 흐름: bytes(Uint8Array/Blob) → getDocument → getPage → canvas 렌더링 → { pageCount, dispose }.
 * - 개선점: PDF 는 서버 API 로 받은 데이터만 넘긴다(외부 URL 금지). isEvalSupported:false 로 동적 실행을 끈다.
 * [초보자 핵심 개념]
 * 1) Web Worker: 무거운 PDF 해석을 화면과 별도 스레드에서 처리해 화면이 멈추지 않게 한다.
 * 2) 해제 함수: 렌더링 작업을 취소하고 문서를 destroy 해야 화면 이동 후에도 메모리가 새지 않는다.
 */
