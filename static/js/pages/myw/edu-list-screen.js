/** USR_EDU_LIST: 교육 모집과 내 신청을 구분하며 미연결 운영·수료 결과를 임의로 만들지 않는다. */
import { mountParticipation } from '../cmn/participation-screen.js'

export function mount(context) {
  return mountParticipation(context, 'EDU')
}
