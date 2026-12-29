/**
 * @fileName sample-service.js
 * @description [표준 템플릿] 목록 화면의 API 호출과 데이터 변환을 처리한다. 복사해서 새 업무 서비스를 만든다.
 * @see docs/new-screen-guide.md
 * @중요기능 검색 조건·응답 행·저장 본문 변환
 * @dependencies ../admin/api-store.js
 * @연계API admin/samples (예시 경로 - 실제 API 로 교체)
 * @history 2026.12.27 신규 작성
 */
import { createApiStore } from '../admin/api-store.js'

/**
 * @name createSampleService
 * @description 화면이 쓰는 list/save/remove 를 만든다. 서버 필드명이 바뀌면 이 파일만 고친다.
 * @param {Object} deps - request(라우터가 준 요청 함수), signal(화면 종료 신호)
 * @returns {Object} admin-kit 저장소 (list, save, remove)
 * @사용처 pages/_template/sample-screen.js
 */
export function createSampleService({ request, signal }) {
  return createApiStore({
    request,
    signal,
    path: 'admin/samples', // [교체] 실제 API 경로
    // [교체] 화면 검색 조건 → 서버 파라미터. 빈 값은 자동으로 빠진다.
    queryOf: ({ name, useYn }) => ({ keyword: name, useYn }),
    // [교체] 서버 행 → 화면 행. 화면 행에는 반드시 id 가 있어야 수정·삭제가 된다.
    rowOf: (row) => ({ id: row.sampleId, name: row.sampleName, sortOrder: row.sortOrder, useYn: row.useYn }),
    // [교체] 화면 입력 → 요청 본문. 필요한 필드만 보낸다(PK·감사 컬럼은 보내지 않는다).
    bodyOf: ({ name, sortOrder, useYn }) => ({ sampleName: name, sortOrder, useYn }),
  })
}

/*
 * [코드 리뷰]
 * - 기능: 공통 저장소(createApiStore)에 경로와 변환 함수 3개만 넘긴다. CSRF·401 처리는 api-client 가 담당한다.
 * - 데이터 흐름: 화면 → list/save/remove → queryOf·bodyOf → 서버 → rowOf → 화면.
 * - 개선점: 목록은 최신 100건만 받아 브라우저에서 쪽을 나눈다. 100건을 넘는 업무는 서버 페이징 화면으로 만든다.
 * [초보자 핵심 개념]
 * 1) 변환 계층: 서버 이름(sampleName)과 화면 이름(name)을 여기서만 연결한다.
 * 2) 구조 분해: ({ name, useYn }) 는 객체에서 필요한 값만 꺼내는 문법이다.
 */
