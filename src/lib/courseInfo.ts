const ADDRESS_REGION_PATTERN = /^[가-힣]+ [가-힣]+[시군구읍면](?= )/
const DESCRIPTION_PATTERN = /위치|접근/

export function addressRegion(text: string | null | undefined): string | null {
  return text?.trim().match(ADDRESS_REGION_PATTERN)?.[0] ?? null
}

export function streetAddress(text: string | null | undefined): string | null {
  if (!text || !addressRegion(text) || DESCRIPTION_PATTERN.test(text)) return null
  return text.trim()
}
