-- 개발/검증/운영 환경을 먼저 식별한 뒤 읽기 전용 계정으로 실행한다.
-- 결과를 mdm-menu-audit.csv의 실제 DB 행·서버 메뉴권한 열에 대조한다.
SELECT s.sys_code, m.menu_code, m.menu_id, m.parent_menu_id,
       p.menu_code AS parent_code, m.menu_nm, m.menu_url,
       m.display_yn, m.use_yn, m.sort_ordr
  FROM tb_menu m
  JOIN tb_sys s ON s.sys_id = m.sys_id
  LEFT JOIN tb_menu p ON p.menu_id = m.parent_menu_id
 WHERE s.sys_code = 'WCP'
 ORDER BY m.menu_code, m.menu_id;

-- 메뉴에 연결된 실제 프로그램 ID와 API 계약을 함께 확인한다.
SELECT s.sys_code, m.menu_code, m.menu_id,
       p.prog_id, p.prog_code, p.prog_nm, p.prog_type_cd,
       p.http_method, p.prog_url, p.use_yn AS prog_use_yn,
       pam.http_method AS mapped_http_method, pam.api_path, pam.action_cd
  FROM tb_menu m
  JOIN tb_sys s ON s.sys_id = m.sys_id
  LEFT JOIN tb_menu_prog mp ON mp.menu_id = m.menu_id
  LEFT JOIN tb_prog p ON p.prog_id = mp.prog_id AND p.sys_id = m.sys_id
  LEFT JOIN tb_prog_api_map pam ON pam.prog_id = p.prog_id
 WHERE s.sys_code = 'WCP'
 ORDER BY m.menu_code, p.prog_id, pam.sort_no;

SELECT s.sys_code, m.menu_code, m.menu_id,
       COUNT(DISTINCT am.author_grp_id) AS authorized_group_count,
       COUNT(DISTINCT mp.prog_id) AS linked_program_count
  FROM tb_menu m
  JOIN tb_sys s ON s.sys_id = m.sys_id
  LEFT JOIN tb_author_menu am ON am.menu_id = m.menu_id
  LEFT JOIN tb_menu_prog mp ON mp.menu_id = m.menu_id
 WHERE s.sys_code = 'WCP'
 GROUP BY s.sys_code, m.menu_code, m.menu_id
 ORDER BY m.menu_code, m.menu_id;

-- 문서에서 같은 ID를 적은 두 화면이 DB에서 각각 어떤 키를 쓰는지 확인한다.
SELECT s.sys_code, m.menu_code, m.menu_id, m.parent_menu_id,
       m.menu_url, m.display_yn, m.use_yn,
       COUNT(DISTINCT am.author_grp_id) AS authorized_group_count,
       COUNT(DISTINCT mp.prog_id) AS linked_program_count
  FROM tb_menu m
  JOIN tb_sys s ON s.sys_id = m.sys_id
  LEFT JOIN tb_author_menu am ON am.menu_id = m.menu_id
  LEFT JOIN tb_menu_prog mp ON mp.menu_id = m.menu_id
 WHERE s.sys_code = 'WCP'
   AND m.menu_code IN ('USR_MEET_RSV', 'MYW_SVC_REQ')
 GROUP BY s.sys_code, m.menu_code, m.menu_id, m.parent_menu_id,
          m.menu_url, m.display_yn, m.use_yn
 ORDER BY m.menu_code;
