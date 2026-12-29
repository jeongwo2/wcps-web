/**
 * @fileName: data-dictionary-screen.js
 * @description: 데이터사전 관리 라우트의 화면 모듈입니다.
 * @사용처: 기존 데이터사전 관리 라우트의 준비 안내
 * @중요기능: 공통 화면 골격 위임; 데이터사전 조회·편집 기능은 미구현
 * @dependencies ../../components/kit/module-page.js
 */
// 업무 처리를 제공하는 것으로 오인하지 않도록 공통 준비 화면만 내보낸다.
// [확인 필요] 용어·컬럼 정의 및 승인·배포 규칙은 확인되지 않았습니다.
export { mountModulePage as mount } from '../../components/kit/module-page.js'
