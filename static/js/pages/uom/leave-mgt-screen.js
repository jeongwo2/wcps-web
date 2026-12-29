/**
 * @fileName leave-mgt-screen.js
 * @description 사원의 휴직 신청·승인, 복직, 퇴사 처리와 퇴사 사유를 관리한다.
 * @see 조직 관리 > 휴직·퇴사 (UOM_LEAVE_MGT)
 * @중요기능 휴직·복직·퇴사 신청 등록, 승인·반려·취소, 구분·상태·사원 검색, CSV 다운로드
 * @dependencies ../../components/kit/admin-kit.js, ../../features/admin/preview-store.js, ../../features/organization/user-leave-service.js
 *               ../../common/dom.js, ../../components/kit/screen-kit.js
 * @연계API system/user-leaves (user-leave-service.js). 미리보기 모드에서만 샘플 데이터를 쓴다.
 * @history 2026.11.17 인사관리 화면 시안 신규 작성
 * @history 2026.12.22 system/user-leaves API 연결(승인·반려·취소는 서버 처리, 목록은 서버 조회)
 */
import { col, mountRecordScreen, optionLabel } from '../../components/kit/admin-kit.js'
import { createPreviewStore } from '../../features/admin/preview-store.js'
import { element } from '../../common/dom.js'
import { createUserLeaveService } from '../../features/organization/user-leave-service.js'

const LEAVE = 'LEAVE'
const REQUESTED = 'REQUESTED'
const TYPES = [{ value: 'LEAVE', label: '휴직' }, { value: 'RETURN', label: '복직' }, { value: 'RESIGN', label: '퇴사' }]
const STATUSES = [
  { value: 'REQUESTED', label: '신청' }, { value: 'APPROVED', label: '승인' },
  { value: 'REJECTED', label: '반려' }, { value: 'CANCELED', label: '취소' },
  { value: 'COMPLETED', label: '처리 완료' },
]
// 화면 시안용 사유 분류. TODO:[개선안] 실운영 연계 시 공통코드로 교체
const REASONS = [
  { value: '', label: '선택 안 함' },
  { value: 'PARENTAL', label: '휴직 - 육아' }, { value: 'ILLNESS', label: '휴직 - 질병' },
  { value: 'STUDY', label: '휴직 - 학업' }, { value: 'PERSONAL', label: '휴직 - 개인 사유' },
  { value: 'VOLUNTARY', label: '퇴사 - 자진 퇴사' }, { value: 'CONTRACT_END', label: '퇴사 - 계약 만료' },
  { value: 'RETIREMENT', label: '퇴사 - 정년 퇴직' }, { value: 'DISMISSAL', label: '퇴사 - 권고사직·해고' },
  { value: 'OTHER', label: '기타' },
]
const DATE = /^\d{4}-\d{2}-\d{2}$/
const APPROVAL_NOTICE = '미리보기에서는 신청 상태만 변경됩니다.'
const SEED = [
  { id: 1, employeeNumber: '20180402001', employeeName: '예시사원1', deptNm: '개발팀', leaveType: 'LEAVE', reasonCode: 'PARENTAL', reasonDetail: '', startDate: '2026-12-01', endDate: '2027-02-28', status: 'REQUESTED', decidedAt: '' },
  { id: 2, employeeNumber: '20230102001', employeeName: '예시사원2', deptNm: '기획팀', leaveType: 'RESIGN', reasonCode: 'VOLUNTARY', reasonDetail: '', startDate: '2026-12-31', endDate: '', status: 'REQUESTED', decidedAt: '' },
  { id: 3, employeeNumber: '20220801003', employeeName: '예시사원3', deptNm: '운영팀', leaveType: 'RETURN', reasonCode: '', reasonDetail: '', startDate: '2026-11-01', endDate: '', status: 'APPROVED', decidedAt: '2026-10-30 09:10:00' },
  { id: 4, employeeNumber: '20190701003', employeeName: '예시사원4', deptNm: '인사팀', leaveType: 'RESIGN', reasonCode: 'CONTRACT_END', reasonDetail: '', startDate: '2026-11-30', endDate: '', status: 'APPROVED', decidedAt: '2026-11-10 09:10:00' },
]

/** 미리보기 검색: 사원코드·사원명 포함, 구분·상태 일치 */
function matchPreview(row, filters) {
  const keyword = String(filters.keyword || '').toLocaleLowerCase()
  if (keyword && !`${row.employeeNumber} ${row.employeeName}`.toLocaleLowerCase().includes(keyword)) return false
  if (filters.leaveType && row.leaveType !== filters.leaveType) return false
  return !filters.status || row.status === filters.status
}

/**
 * @name mount
 * @param {Object} context - 라우터가 전달한 컨테이너·미리보기·신호·라우트
 * @returns {Function} 정리 함수
 */
export function mount(context) {
  const live = !context.preview
  const service = createUserLeaveService({
    ...context,
    previewStore: live ? null : createPreviewStore('UOM_LEAVE_MGT', SEED, { match: matchPreview }),
  })
  /**
   * @description 승인·반려·취소를 실행한다. 운영은 서버 API, 미리보기는 상태값만 바꾼다.
   * @사용처 같은 파일의 mount() rowActions.
   */
  const decide = (action, status) => (row) => service.decide(row, action, status)
  const previewOnly = (item) => (live ? [] : [item]) // 복직 완료·퇴사 처리는 서버가 승인 시 처리하므로 미리보기에만 둔다.
  const idLabel = live ? '로그인 ID' : '사원코드'
  const approvalNotice = live ? '승인하면 사원 재직 상태가 바뀌고 퇴사는 계정이 사용 중지됩니다.' : APPROVAL_NOTICE
  const done = (text) => (live ? `${text} 처리했습니다.` : `미리보기에서 ${text} 처리했습니다.`)
  const cleanup = mountRecordScreen({ ...context, config: {
    description: '사원의 휴직 신청·승인, 복직, 퇴사 처리와 퇴사 사유를 관리합니다.', entityName: '신청', exportName: 'user-leave', store: service,
    canEdit: false, canDelete: false,
    filters: [
      { name: 'keyword', label: `${idLabel}·사원명`, max: 50 },
      { name: 'leaveType', label: '구분', type: 'select', options: TYPES },
      { name: 'status', label: '처리 상태', type: 'select', options: live ? STATUSES.slice(0, 4) : STATUSES },
    ],
    columns: [
      col(idLabel, 'employeeNumber'), col('사원명', 'employeeName'), col('부서', 'deptNm'),
      { title: '구분', /**
         * @description 「구분」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 mount() 내부 mountRecordScreen()의 render 옵션.
         */
        
         render: (row) => optionLabel(TYPES, row.leaveType) }, { title: '사유', /**
            * @description 「사유」 열의 표시값 또는 DOM 요소를 만든다.
            * @사용처 mount() 내부 mountRecordScreen()의 render 옵션.
            */
           
         render: (row) => optionLabel(REASONS, row.reasonCode) },
      col('시작일', 'startDate'), col('종료 예정일', 'endDate'),
      { title: '처리 상태', /**
         * @description 「처리 상태」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 mount() 내부 mountRecordScreen()의 render 옵션.
         */
        
         render: (row) => optionLabel(STATUSES, row.status) }, col('처리 일시', 'decidedAt'),
    ],
    /**
     * @description 신규 등록 폼에 사용할 초기 필드값을 만든다.
     * @사용처 mount() 내부 mountRecordScreen()의 defaults 옵션.
     */
    defaults: () => ({ leaveType: LEAVE, reasonCode: '' }),
    fields: [
      { name: 'employeeNumber', label: idLabel, required: true, max: live ? 50 : 30 },
      ...previewOnly({ name: 'employeeName', label: '사원명', required: true, max: 100 }),
      { name: 'leaveType', label: '구분', type: 'select', options: TYPES, required: true },
      { name: 'reasonCode', label: '사유', type: 'select', options: REASONS },
      { name: 'startDate', label: '시작일(휴직 시작·복직·퇴사일)', type: 'date', required: true, pattern: DATE },
      { name: 'endDate', label: '종료 예정일(휴직만)', type: 'date', pattern: DATE },
      { name: 'reasonDetail', label: '사유 상세', type: 'textarea', max: 500, wide: true },
    ],
    /**
     * @description 저장 전 화면 입력값의 업무별 조건을 검사한다.
     * @사용처 mount() 내부 mountRecordScreen()의 beforeSave 옵션.
     */
    beforeSave: (input) => {
      if (input.leaveType !== LEAVE) return
      if (!input.endDate) throw new Error('휴직은 종료 예정일을 입력해 주세요.')
      if (input.endDate < input.startDate) throw new Error('종료 예정일은 시작일보다 빠를 수 없습니다.')
    },
    // 신청(REQUESTED) 상태일 때만 처리할 수 있다. 처리 후에는 버튼이 사라져 중복 처리를 막는다.
    rowActions: [
      { label: '승인', /**
         * @description 「승인」 작업의 표시 여부를 현재 행 상태로 판정한다.
         * @사용처 mount() 내부 mountRecordScreen()의 visible 옵션.
         */
        
         visible: (row) => row.status === REQUESTED, /**
            * @description 「승인」 작업 실행 전 사용자에게 보여줄 확인 문구를 만든다.
            * @사용처 mount() 내부 mountRecordScreen()의 confirm 옵션.
            */
           
         confirm: (row) => `${optionLabel(TYPES, row.leaveType)} 신청을 승인하시겠습니까? ${approvalNotice}`, run: decide('approve', 'APPROVED'), message: done('승인') },
      { label: '반려', danger: true, /**
         * @description 「반려」 작업의 표시 여부를 현재 행 상태로 판정한다.
         * @사용처 mount() 내부 mountRecordScreen()의 visible 옵션.
         */
        
         visible: (row) => row.status === REQUESTED, /**
            * @description 「반려」 작업 실행 전 사용자에게 보여줄 확인 문구를 만든다.
            * @사용처 mount() 내부 mountRecordScreen()의 confirm 옵션.
            */
           
         confirm: () => '신청을 반려하시겠습니까?', run: decide('reject', 'REJECTED'), message: done('반려') },
      { label: '취소', danger: true, /**
         * @description 「취소」 작업의 표시 여부를 현재 행 상태로 판정한다.
         * @사용처 mount() 내부 mountRecordScreen()의 visible 옵션.
         */
        
         visible: (row) => row.status === REQUESTED, /**
            * @description 「취소」 작업 실행 전 사용자에게 보여줄 확인 문구를 만든다.
            * @사용처 mount() 내부 mountRecordScreen()의 confirm 옵션.
            */
           
         confirm: () => '신청을 취소하시겠습니까?', run: decide('cancel', 'CANCELED'), message: done('취소') },
      ...previewOnly({ label: '복직 완료', /**
         * @description 「복직 완료」 작업의 표시 여부를 현재 행 상태로 판정한다.
         * @사용처 mount() 내부 mountRecordScreen()의 visible 옵션.
         */
        
         visible: (row) => row.leaveType === 'RETURN' && row.status === 'APPROVED', /**
            * @description 「복직 완료」 작업 실행 전 사용자에게 보여줄 확인 문구를 만든다.
            * @사용처 mount() 내부 mountRecordScreen()의 confirm 옵션.
            */
           
         confirm: () => '복직 처리를 완료하시겠습니까?', run: decide('complete', 'COMPLETED'), message: '미리보기에서 복직 처리를 완료했습니다.' }),
      ...previewOnly({ label: '퇴사 처리', /**
         * @description 「퇴사 처리」 작업의 표시 여부를 현재 행 상태로 판정한다.
         * @사용처 mount() 내부 mountRecordScreen()의 visible 옵션.
         */
        
         visible: (row) => row.leaveType === 'RESIGN' && row.status === 'APPROVED', /**
            * @description 「퇴사 처리」 작업 실행 전 사용자에게 보여줄 확인 문구를 만든다.
            * @사용처 mount() 내부 mountRecordScreen()의 confirm 옵션.
            */
           
         confirm: () => '퇴사 처리를 완료하시겠습니까?', run: decide('complete', 'COMPLETED'), message: '미리보기에서 퇴사 처리를 완료했습니다.' }),
    ],
  } })
  if (!live) {
    context.container.firstElementChild.prepend(element('p', {
      className: 'notice',
      text: '미리보기 전용 샘플입니다. 신청 등록과 처리는 새로고침 전까지 현재 브라우저에서만 유지됩니다.',
    }))
  }
  return cleanup
}

/*
 * [코드 리뷰]
 * - 기능: 휴직·복직·퇴사 신청 등록·목록·승인·반려·취소. 운영은 user-leave-service(API), 미리보기는 메모리 저장소를 쓴다.
 * - 데이터 흐름: 폼 입력 → validateFields(공통) → beforeSave(휴직 기간 규칙) → store.save → 목록 갱신.
 *   승인·반려·취소 → store.patch → 미리보기 상태 갱신.
 * - 개선점: TODO:[개선안] 사원 검색 선택(로그인 ID 직접 입력 대체)과 사유 코드의 공통코드 연동은 후속 과제.
 * [초보자 핵심 개념]
 * 1) 화면의 버튼 노출은 시안의 사용 흐름이며 실운영 승인 조건은 서버에서 별도로 검증해야 한다.
 * 2) 신청 내역은 수정하지 않고 취소 후 다시 신청한다(이력 보존).
 */
