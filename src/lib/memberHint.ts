export const MEMBER_HINT_KEY = 'mf-member'

export function rememberMember(isMember: boolean): void {
  try {
    if (isMember) localStorage.setItem(MEMBER_HINT_KEY, '1')
    else localStorage.removeItem(MEMBER_HINT_KEY)
  } catch {
    return
  }
}

export function hideForMemberScript(elementId: string): string {
  return `try{if(localStorage.getItem("${MEMBER_HINT_KEY}"))document.getElementById("${elementId}").hidden=true}catch(e){}`
}
