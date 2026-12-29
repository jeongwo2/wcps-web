# 화면 파일 안내

> 자동 생성 문서입니다. 직접 고치지 말고 `node tools/generate-screen-map.mjs` 를 다시 실행하세요.

**찾는 방법**: 화면에 보이는 이름이나 주소(`pages/...`)를 이 문서에서 검색(Ctrl+F)합니다.

- 화면 모양·버튼 동작: 표의 **화면 JS**
- 데이터 조회·저장·업무 규칙: 화면 JS 상단의 `features/...` import
- 여러 화면이 쓰는 부품: [static/js/README.md](../static/js/README.md)

## amm

| 화면명 | 화면 코드 | HTML | 화면 JS (업무 화면 수정 위치) |
|---|---|---|---|
| 역할 관리 | `AMM_ROLE_MGT` | `pages/amm/role-mgt.html` | `static/js/pages/amm/role-mgt-screen.js` |
| 사용자별 권한 관리 | `AMM_MAP_USR` | `pages/amm/map-usr.html` | `static/js/pages/amm/map-usr-screen.js` |
| 메뉴 관리 | `AMM_MENU_TREE` | `pages/amm/menu-tree.html` | `static/js/pages/amm/menu-tree-screen.js` |
| 프로그램 관리 | `AMM_PROG_MGT` | `pages/amm/prog-mgt.html` | `static/js/pages/amm/prog-mgt-screen.js` |
| 데이터 변경 감사 | `OAM_LOG_AUDIT` | `pages/amm/log-audit.html` | `static/js/pages/amm/hist-chg-screen.js` |
| 그룹별 권한 관리 | `AMM_MAP_GRP` | `pages/amm/map-grp.html` | `static/js/pages/amm/map-grp-screen.js` |

## apr

| 화면명 | 화면 코드 | HTML | 화면 JS (업무 화면 수정 위치) |
|---|---|---|---|
| 결재 기준 관리 | `APR_CFG` | `pages/apr/config.html` | `static/js/components/kit/module-page.js` |
| 기안 작성 | `APR_REQ_SUB` | `pages/apr/req-sub.html` | `static/js/pages/apr/req-sub-screen.js` |
| 결재 대기 | `APR_BOX_WAIT` | `pages/apr/box-wait.html` | `static/js/pages/apr/box-wait-screen.js` |
| 결재 현황 | `APR_BOX_DONE` | `pages/apr/box-done.html` | `static/js/pages/apr/box-done-screen.js` |
| 결재선·대결 관리 | `APR_LINE_MGT` | `pages/apr/line-mgt.html` | `static/js/pages/apr/line-mgt-screen.js` |

## cdv

| 화면명 | 화면 코드 | HTML | 화면 JS (업무 화면 수정 위치) |
|---|---|---|---|
| 갤러리 | `USR_GALLERY_LIST` | `pages/cdv/gallery.html` | `static/js/pages/cdv/gallery-screen.js` |
| 조직도 | `CDV_ORG_DIR` | `pages/cdv/org-dir.html` | `static/js/pages/cdv/org-dir-screen.js` |
| 업무기준 조회 | `CDV_CODE_DIR` | `pages/cdv/code-dir.html` | `static/js/pages/cdv/code-dir-screen.js` |
| 임직원 찾기 | `CDV_ORG_ADDR` | `pages/cdv/org-addr.html` | `static/js/pages/cdv/addr-screen.js` |
| 행사·이벤트 | `CDV_ORG_EVENT` | `pages/cdv/org-event.html` | `static/js/pages/cdv/event-screen.js` |

## cim

| 화면명 | 화면 코드 | HTML | 화면 JS (업무 화면 수정 위치) |
|---|---|---|---|
| 시스템 관리 | `CIM_SYS_MGT` | `pages/cim/sys-application.html` | `static/js/pages/cim/sys-application-screen.js` |
| 로그인보안 정책 | `CIM_SEC_POL` | `pages/cim/sec-pol.html` | `static/js/pages/cim/sec-pol-screen.js` |
| 공통코드 관리 | `CIM_CODE_MGT` | `pages/cim/code-mgt.html` | `static/js/pages/cim/code-mgt-screen.js` |
| 거래처 관리 | `CIM_BP_MGT` | `pages/cim/partner.html` | `static/js/pages/cim/partner-screen.js` |
| 메시지 관리 | `CIM_MSG_MGT` | `pages/cim/msg-mgt.html` | `static/js/pages/cim/msg-mgt-screen.js` |
| 공휴일 관리 | `CIM_CAL_MGT` | `pages/cim/cal-mgt.html` | `static/js/pages/cim/cal-mgt-screen.js` |
| 기준정보 변경 이력 | `CIM_HIST_MGT` | `pages/cim/hist-mgt.html` | `static/js/pages/cim/hist-mgt-screen.js` |
| 시스템 환경설정 관리 | `CIM_SYS_CFG` | `pages/cim/sys-cfg.html` | `static/js/pages/cim/sys-cfg-screen.js` |
| 공통 분류체계 관리 | `CIM_CAT_TREE` | `pages/cim/cat-tree.html` | `static/js/pages/cim/cat-tree-screen.js` |

## cmn

| 화면명 | 화면 코드 | HTML | 화면 JS (업무 화면 수정 위치) |
|---|---|---|---|
| 공지사항 | `CMN_NOTI_VIEW` | `pages/cmn/noti-view.html` | `static/js/pages/cmn/noti-view-screen.js` |
| 게시판 | `CMN_BRD_POST` | `pages/cmn/brd-post.html` | `static/js/pages/cmn/brd-post-screen.js` |
| 문의하기(Q&A) | `CMN_HELP` | `pages/cmn/help.html` | `static/js/pages/cmn/help-screen.js` |
| 알림함 | `CMN_MSG_BOX` | `pages/cmn/msg-box.html` | `static/js/pages/cmn/msg-box-screen.js` |
| 자주 묻는 질문(FAQ) | `CMN_FAQ` | `pages/cmn/faq.html` | `static/js/pages/cmn/faq-screen.js` |
| 설문조사 | `CMN_SURVEY` | `pages/cmn/survey.html` | `static/js/pages/cmn/survey-screen.js` |

## csm

| 화면명 | 화면 코드 | HTML | 화면 JS (업무 화면 수정 위치) |
|---|---|---|---|
| 공지사항 관리 | `CSM_NOTI_MGT` | `pages/csm/noti-mgt.html` | `static/js/pages/csm/noti-mgt-screen.js` |
| 게시판 관리 | `CSM_BRD_MGT` | `pages/csm/brd-mgt.html` | `static/js/pages/csm/brd-mgt-screen.js` |
| 첨부파일 관리 | `CSM_FILE_MGT` | `pages/csm/file-mgt.html` | `static/js/pages/csm/file-mgt-screen.js` |
| FAQ·Q&A 관리 | `CSM_FAQ_QNA_MGT` | `pages/csm/faq-qna-mgt.html` | `static/js/pages/csm/faq-qna-mgt-screen.js` |
| 자료실 관리 | `CSM_LIBRARY_MGT` | `pages/csm/library-mgt.html` | `static/js/pages/csm/library-mgt-screen.js` |
| 배너·팝업 관리 | `CSM_BANNER_MGT` | `pages/csm/banner-mgt.html` | `static/js/pages/csm/banner-mgt-screen.js` |
| 알림 템플릿 관리 | `CSM_MSG_TPL` | `pages/csm/msg-tpl.html` | `static/js/pages/csm/msg-tpl-screen.js` |
| 결재 기준 관리 | `CSM_APPR_CFG` | `pages/csm/appr-cfg.html` | `static/js/components/kit/module-page.js` |
| 결재선 상세편집 팝업 | `CSM_APPR_POP` | `pages/csm/appr-cfg-detail.html` | `static/js/components/kit/module-page.js` |
| 파일 업로드 정책 관리 | `CSM_FILE_POL` | `pages/csm/file-pol.html` | `static/js/pages/csm/file-pol-screen.js` |

## das

| 화면명 | 화면 코드 | HTML | 화면 JS (업무 화면 수정 위치) |
|---|---|---|---|
| 대시보드 | `DASHBOARD` | `pages/das/dashboard.html` | `static/js/pages/das/dashboard-screen.js` |

## doc

| 화면명 | 화면 코드 | HTML | 화면 JS (업무 화면 수정 위치) |
|---|---|---|---|
| 사내 자료실 | `DOC_FILE_LIB` | `pages/doc/file-lib.html` | `static/js/pages/doc/file-lib-screen.js` |
| 업무 문서함 | `DOC_SHR_MGT` | `pages/doc/shr-mgt.html` | `static/js/pages/doc/shr-mgt-screen.js` |

## dvp

| 화면명 | 화면 코드 | HTML | 화면 JS (업무 화면 수정 위치) |
|---|---|---|---|
| 개발 홈 | `DVP_HOME` | `pages/dvp/home.html` | `static/js/pages/dvp/developer-screen.js` |
| 내 할 일 | `DVP_MY_TASK` | `pages/dvp/my-task.html` | `static/js/pages/dvp/developer-screen.js` |
| 개발 일정 | `DVP_DEV_SCHEDULE` | `pages/dvp/dev-schedule.html` | `static/js/pages/dvp/developer-screen.js` |
| 기능·화면 명세 | `DVP_FUNC_DOC` | `pages/dvp/func-doc.html` | `static/js/pages/dvp/func-doc-screen.js` |
| API 명세 | `DVP_API_DOC` | `pages/dvp/api-doc.html` | `static/js/pages/dvp/api-doc-screen.js` |
| DB 명세 | `DVP_DB_DOC` | `pages/dvp/db-doc.html` | `static/js/pages/dvp/developer-screen.js` |
| 인터페이스 명세 | `DVP_IF_DOC` | `pages/dvp/if-doc.html` | `static/js/pages/dvp/developer-screen.js` |
| 데이터 사전 | `DVP_STD_INQ` | `pages/dvp/std-inq.html` | `static/js/pages/dvp/developer-screen.js` |
| 표준 신청 내역 | `DVP_STD_REQ` | `pages/dvp/std-req.html` | `static/js/pages/dvp/developer-screen.js` |
| 공통 UI·모듈 예제 | `DVP_UI_KIT` | `pages/dvp/ui-kit.html` | `static/js/pages/dvp/developer-screen.js` |
| 개발환경·표준 가이드 | `DVP_GUIDE` | `pages/dvp/guide.html` | `static/js/pages/dvp/developer-screen.js` |
| 개발 로그·연계 이력 | `DVP_DEV_LOG` | `pages/dvp/dev-log.html` | `static/js/pages/dvp/developer-screen.js` |
| 모의 연계 테스트 | `DVP_MOCK_TEST` | `pages/dvp/mock-test.html` | `static/js/pages/dvp/developer-screen.js` |
| 데이터 표준 검토 | `DVP_STD_REVIEW` | `pages/dvp/std-review.html` | `static/js/pages/dvp/developer-screen.js` |

## emp

| 화면명 | 화면 코드 | HTML | 화면 JS (업무 화면 수정 위치) |
|---|---|---|---|
| 사원 등록 | `UOM_EMP_POP` | `pages/emp/register.html` | `static/js/components/kit/module-page.js` |
| 사원 수정 | `UOM_EMP_EDIT` | `pages/emp/edit.html` | `static/js/components/kit/module-page.js` |

## legacy

| 화면명 | 화면 코드 | HTML | 화면 JS (업무 화면 수정 위치) |
|---|---|---|---|
| 관리자 변경 승인 관리 | `SERVICE_APPROVAL` | `pages/legacy/approval.html` | `static/js/pages/legacy/approval-screen.js` |
| 데이터사전 관리 | `SUPPORT_DATA_DICTIONARY` | `pages/legacy/data-dictionary.html` | `static/js/pages/legacy/data-dictionary-screen.js` |

## lgi

| 화면명 | 화면 코드 | HTML | 화면 JS (업무 화면 수정 위치) |
|---|---|---|---|
| 로그인 | `LOGIN` | `pages/lgi/login.html` | `static/js/pages/lgi/login-screen.js` |

## myp

| 화면명 | 화면 코드 | HTML | 화면 JS (업무 화면 수정 위치) |
|---|---|---|---|
| 비밀번호 변경 | `MYP_PWD` | `pages/myp/pwd.html` | `static/js/pages/myp/pwd-screen.js` |
| 내 결재·신청 이력 | `MYP_HIST` | `pages/myp/hist.html` | `static/js/pages/myp/history-screen.js` |

## myw

| 화면명 | 화면 코드 | HTML | 화면 JS (업무 화면 수정 위치) |
|---|---|---|---|
| 거래처 조회 | `MYW_BP_INQ` | `pages/myw/partner-inq.html` | `static/js/pages/myw/partner-inq-screen.js` |
| 사용자 홈 | `MYW_DASH_MAIN` | `pages/myw/dash-main.html` | `static/js/pages/myw/dash-main-screen.js` |
| 일정관리 | `MYW_TODO_CAL` | `pages/myw/todo-cal.html` | `static/js/pages/myw/todo-cal-screen.js` |
| 회의실 예약 | `USR_MEET_RSV` | `pages/myw/meet-rsv.html` | `static/js/pages/myw/meet-rsv-screen.js` |
| 교육관리 | `USR_EDU_LIST` | `pages/myw/edu-list.html` | `static/js/pages/myw/edu-list-screen.js` |
| 내 정보 | `MYW_PROF_MGT` | `pages/myw/prof-mgt.html` | `static/js/pages/myw/prof-mgt-screen.js` |
| 내 권한·접속 이력 | `MYW_PROF_AUTH` | `pages/myw/prof-auth.html` | `static/js/pages/myw/prof-auth-screen.js` |
| 출퇴근 등록 | `MYW_ATT` | `pages/myw/att.html` | `static/js/pages/myw/att-screen.js` |
| 휴가 신청 | `MYW_LEAVE` | `pages/myw/leave.html` | `static/js/pages/myw/leave-screen.js` |
| 서비스 신청 | `MYW_SVC_REQ` | `pages/myw/svc-req.html` | `static/js/pages/myw/svc-req-screen.js` |

## oam

| 화면명 | 화면 코드 | HTML | 화면 JS (업무 화면 수정 위치) |
|---|---|---|---|
| 연계 시스템 관리 | `OAM_IF_MGT` | `pages/oam/if-mgt.html` | `static/js/pages/oam/if-mgt-screen.js` |
| 접속 이력 조회 | `OAM_LOG_LGN` | `pages/oam/log-lgn.html` | `static/js/pages/oam/log-lgn-screen.js` |
| 개인정보 접근 이력 | `OAM_LOG_PII` | `pages/oam/log-pii.html` | `static/js/pages/oam/log-pii-screen.js` |
| 연계(I/F) 이력 관리 | `OAM_LOG_IF` | `pages/oam/log-if.html` | `static/js/components/kit/module-page.js` |
| 시스템 모니터링 | `OAM_ERR_LOG` | `pages/oam/err-log.html` | `static/js/pages/oam/err-log-screen.js` |
| 배치 운영 | `OAM_BATCH_MGT` | `pages/oam/batch-mgt.html` | `static/js/pages/oam/batch-mgt-screen.js` |
| 통계 대시보드 | `OAM_STAT_USE` | `pages/oam/stat-use.html` | `static/js/pages/oam/stat-use-screen.js` |

## uom

| 화면명 | 화면 코드 | HTML | 화면 JS (업무 화면 수정 위치) |
|---|---|---|---|
| 사용자 관리 | `UAM_USER_MGT` | `pages/uom/user-mgt.html` | `static/js/pages/uom/user-mgt-screen.js` |
| 사용자그룹 관리 | `UAM_USER_GRP` | `pages/uom/user-grp.html` | `static/js/pages/uom/usr-grp-screen.js` |
| 사용자 변경 이력 | `UAM_USER_HIST` | `pages/uom/user-hist.html` | `static/js/pages/uom/user-hist-screen.js` |
| 사원 관리 | `UOM_EMP_MGT` | `pages/uom/emp-mgt.html` | `static/js/pages/uom/emp-mgt-screen.js` |
| 조직·부서 관리 | `UOM_DEPT_MGT` | `pages/uom/org-tree.html` | `static/js/pages/uom/org-tree-screen.js` |
| 직급·직책 관리 | `UOM_POS_MGT` | `pages/uom/pos-mgt.html` | `static/js/pages/uom/pos-mgt-screen.js` |
| 인사발령 관리 | `UOM_APPT_MGT` | `pages/uom/map-trf.html` | `static/js/pages/uom/map-trf-screen.js` |
| 인사변경 이력 | `UOM_HIST` | `pages/uom/org-hist.html` | `static/js/pages/uom/org-hist-screen.js` |
| 사용자 등록 | `UAM_USER_POP` | `pages/uom/register.html` | `static/js/pages/uom/user-mgt-detail-screen.js` |
| 사용자 수정 | `UAM_USER_EDIT` | `pages/uom/edit.html` | `static/js/pages/uom/user-mgt-detail-screen.js` |
| 휴직·복직·퇴사 | `UOM_LEAVE_MGT` | `pages/uom/leave-mgt.html` | `static/js/pages/uom/leave-mgt-screen.js` |
| 권한그룹 관리 | `UOM_AUTH_GRP` | `pages/uom/auth-grp.html` | `static/js/pages/uom/auth-grp-screen.js` |
