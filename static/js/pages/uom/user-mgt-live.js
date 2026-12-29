/** Existing live entry compatibility. */
import { mount } from './user-workspace-screen.js'
export function mountLiveUsers(context) { return mount({ ...context, preview: false }) }
