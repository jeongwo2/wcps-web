/** Existing live detail entry compatibility. */
import { mount } from './user-workspace-detail-screen.js'
export function mountLiveUserDetail(context) { return mount({ ...context, preview: false }) }
