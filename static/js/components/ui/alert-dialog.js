/**
 * @fileName alert-dialog.js
 * @description 알림·확인·토스트의 한국어 버튼과 텍스트 출력을 공통화한다.
 * @dependencies ./vendor-loader.js
 */
import { loadVendorStyle } from '../lib/vendor-loader.js'

/**
 * @description 호출자가 지정한 문구와 옵션으로 공통 알림 대화상자를 연다.
 * @사용처 같은 파일의 alert(), confirm(), toast().
 */
async function dialog(options) {
  const [{ default: Swal }] = await Promise.all([
    import('../../../vendor/sweetalert2/sweetalert2.all.min.js'), loadVendorStyle('sweetalert2/sweetalert2.min.css'),
  ])
  return Swal.fire({ confirmButtonText: '확인', cancelButtonText: '취소', ...options })
}
/**
 * @description 전달한 내용을 공통 알림 대화상자로 표시한다.
 * @사용처 외부 호출용 내보내기. [확인 필요] static/js 내부의 직접 호출은 확인되지 않음.
 */
export const alert = (text) => dialog({ text: String(text), icon: 'info' })
/**
 * @description 사용자에게 실행 여부를 물어 확인 결과를 반환한다.
 * @사용처 외부 호출용 내보내기. [확인 필요] static/js 내부의 직접 호출은 확인되지 않음.
 */
export const confirm = async (text) => (await dialog({ text: String(text), icon: 'question', showCancelButton: true })).isConfirmed
/**
 * @description 업무 처리 결과를 짧은 알림으로 표시한다.
 * @사용처 외부 호출용 내보내기. [확인 필요] static/js 내부의 직접 호출은 확인되지 않음.
 */
export const toast = (text) => dialog({ text: String(text), toast: true, position: 'top-end', timer: 3000, showConfirmButton: false })

/*
 * [코드 리뷰]
 * - 기능: SweetAlert2 로 알림(alert)·확인(confirm)·토스트(toast)를 한국어 버튼으로 띄운다. 메시지는 text 로만 출력한다.
 * - 데이터 흐름: 호출 → 라이브러리·CSS 를 동적 로드 → Swal.fire → confirm 은 사용자가 누른 결과(true/false)를 반환.
 * - 개선점: 메시지에 서버 오류 원문을 그대로 넣지 않는다(내부 정보 노출 방지).
 * [초보자 핵심 개념]
 * 1) 동적 import: import(경로) 형태는 필요할 때만 파일을 내려받아 첫 화면을 가볍게 한다.
 * 2) async/await: Promise 가 끝날 때까지 기다린 뒤 다음 줄을 실행한다. confirm 은 사용자가 누를 때까지 기다린다.
 */
