/**
 * @fileName attendance-service.js
 * @description 출퇴근 등록과 내 근태 현황 API 호출, 미리보기 데이터를 제공한다.
 * @see pages/myw/att-screen.js
 * @중요기능 오늘 상태 조회, 출근·퇴근 등록, 월별 근태 현황
 * @dependencies 호출자가 주입한 공통 request
 * @연계API portal/attendance (today, check-in, check-out, ?month=yyyy-MM)
 * @history 2026.11.20 신규 작성
 * @history 2026.11.20 미리보기 날짜·시각을 한국 업무일 기준으로 보정
 */
import { todayKey } from '../../common/date.js'
import { createUnwrapper } from '../../common/api-response.js'

/** 상태 코드 → 표시 이름. 서버 AttendanceService 의 상태 값과 같다. */
export const attendanceStatusLabels = Object.freeze({
  NONE: '미등록',
  NORMAL: '정상',
  LATE: '지각',
  EARLY_LEAVE: '조퇴',
})

/**
 * @description 공통 성공 응답에서 업무 데이터를 꺼낸다. 형식이 다르면 사용자용 오류로 바꾼다.
 * @사용처 같은 파일의 call().
 */
const unwrap = createUnwrapper('근태 응답을 확인할 수 없습니다.', { strict: true, requireData: true })

/** 미리보기 시각도 서버 업무 기준인 서울 시간으로 표시한다. */
const previewTime = () => new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
}).format(new Date()).replace(' ', 'T')

/**
 * @name createAttendanceService
 * @param {Object} options - 공통 request, 미리보기 여부, 화면 종료 시 취소할 signal
 * @returns {Object} today / checkIn / checkOut / month 비동기 함수 모음
 */
export function createAttendanceService({ request, preview = false, signal }) {
  // 미리보기는 서비스 인스턴스 안에서만 유지하며 서버를 호출하지 않는다.
  const records = new Map()
  const call = async (path, options = {}) => unwrap(await request(path, { useResponseMessage: true, signal, ...options }))
  return {
    /** 오늘 내 출퇴근 상태. */
    async today() {
      if (!preview) return call('portal/attendance/today')
      const date = todayKey()
      return records.get(date) ?? { workDate: date, checkInAt: null, checkOutAt: null, statusCode: 'NONE' }
    },
    /** 출근 등록. 시각은 서버가 정한다. */
    async checkIn() {
      if (!preview) return call('portal/attendance/check-in', { method: 'POST' })
      const now = previewTime()
      const date = now.slice(0, 10)
      const row = { workDate: date, checkInAt: now, checkOutAt: null, statusCode: 'NORMAL' }
      records.set(date, row)
      return row
    },
    /** 퇴근 등록. */
    async checkOut() {
      if (!preview) return call('portal/attendance/check-out', { method: 'POST' })
      const now = previewTime()
      const date = now.slice(0, 10)
      const row = { ...(records.get(date) ?? {}), workDate: date, checkOutAt: now }
      records.set(date, row)
      return row
    },
    /** 월별 근태 목록과 요약. */
    async month(month) {
      if (!preview) return call(`portal/attendance?month=${encodeURIComponent(month)}`)
      const rows = [...records.values()].filter((row) => row.workDate.startsWith(month))
      return { month, records: rows, workDays: rows.length, lateCount: 0, earlyLeaveCount: 0 }
    },
  }
}

/*
 * [코드 리뷰]
 * - 기능: 근태 API 호출을 한 곳에 모은다. 화면은 경로·응답 형식을 모르고 today/checkIn/checkOut/month 만 쓴다.
 * - 데이터 흐름: att-screen → createAttendanceService → request(portal/attendance...) → unwrap → 화면.
 * - 개선점: 출근 시각·사용자는 서버가 정한다. 화면에서 시각을 보내지 않는다.
 * [초보자 핵심 개념]
 * 1) 서비스 계층: API 경로·응답 변환을 화면에서 분리해 서버가 바뀌어도 화면 코드는 그대로 둔다.
 * 2) 미리보기 모드: 서버 없이 화면을 확인하려고 같은 함수 이름으로 가짜 데이터를 돌려준다.
 */
