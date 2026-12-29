import { unwrapApiResponse } from '../../common/api-response.js'

export async function fetchMyProfile(request, signal) {
  const response = await request('portal/me/profile', { signal })
  const profile = unwrapApiResponse(response, '내 정보를 불러오지 못했습니다.', { strict: true, requireData: true })
  if (!profile || typeof profile.hr !== 'object' || !profile.hr || typeof profile.contact !== 'object'
      || !profile.contact || typeof profile.account !== 'object' || !profile.account) {
    throw new Error('내 정보 응답을 확인할 수 없습니다.')
  }
  return profile
}
