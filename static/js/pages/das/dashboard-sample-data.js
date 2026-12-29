/**
 * @fileName dashboard-sample-data.js
 * @description 개발 미리보기에서 사용할 대시보드 샘플을 제공한다.
 * @see dashboard-api.js
 * @중요기능 요약·접속 추이·최근 이력 샘플
 * @dependencies 없음
 * @연계API 없음
 * @history 2026.11.14 미리보기 데이터 범위 주석 정리
 */
export const dashboardSample = Object.freeze({
  summary: Object.freeze({
    total_users: 1250,
    active_users: 1180,
    locked_users: 12,
    today_unique_users: 326,
  }),
  login_trend: Object.freeze([
    { date: '2026-11-06', unique_users: 180 },
    { date: '2026-11-07', unique_users: 240 },
    { date: '2026-11-08', unique_users: 210 },
    { date: '2026-11-09', unique_users: 280 },
    { date: '2026-11-10', unique_users: 250 },
    { date: '2026-11-11', unique_users: 310 },
    { date: '2026-11-12', unique_users: 326 },
  ]),
  system_users: Object.freeze([
    { system_code: 'WCP', system_name: 'WCP', user_count: 550 },
    { system_code: 'BIZ', system_name: '업무 시스템', user_count: 300 },
    { system_code: 'ETC', system_name: '기타', user_count: 150 },
  ]),
  recent_logins: Object.freeze([
    {
      user_id: 'admin',
      user_name: '관리자',
      logged_at: '2026-11-12T09:12:04+09:00',
      ip_address: '192.0.2.21',
      result: 'SUCCESS',
    },
    {
      user_id: 'user01',
      user_name: '김담당',
      logged_at: '2026-11-12T09:08:22+09:00',
      ip_address: '198.51.100.42',
      result: 'SUCCESS',
    },
    {
      user_id: 'user02',
      user_name: '이담당',
      logged_at: '2026-11-12T09:05:11+09:00',
      ip_address: '203.0.113.7',
      result: 'FAILURE',
    },
  ]),
  notices: Object.freeze([
    { id: 'notice-1', category: '점검', title: '정기 시스템 점검 안내', is_important: true },
    { id: 'notice-2', category: '권한', title: '신규 권한그룹 부여 완료 안내' },
    { id: 'notice-3', category: '보안', title: '비밀번호 만료 예정 계정 안내' },
  ]),
  favorites: Object.freeze([
    { menu_code: 'UAM_USER_MGT', title: '사용자 관리', path: '/admin/uam/user-mgt' },
    { menu_code: 'M2110', title: '권한그룹 관리', path: '/admin/author-group' },
    { menu_code: 'M5310', title: '접속 이력', path: '/admin/login-history' },
    { menu_code: 'M3110', title: '공통코드', path: '/admin/common-code' },
  ]),
  generated_at: '2026-11-12T09:15:00+09:00',
})
