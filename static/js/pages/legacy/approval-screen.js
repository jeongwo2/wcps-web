/**
 * @fileName: approval-screen.js
 * @description: 관리자 변경 승인 관리 라우트의 화면 모듈입니다.
 * @사용처: 기존 관리자 변경 승인 라우트의 준비 안내
 * @중요기능: 공통 화면 골격 위임; 승인·반려 업무 기능은 미구현
 * @dependencies ../../components/kit/module-page.js
 */
// 업무 처리를 제공하는 것으로 오인하지 않도록 공통 준비 화면만 내보낸다.
// [확인 필요] 승인 권한·상태 전이·감사 기록 기준은 별도 업무 계약이 필요합니다.
export { mountModulePage as mount } from '../../components/kit/module-page.js'
