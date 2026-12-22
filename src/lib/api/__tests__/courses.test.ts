import { apiClient } from '../client'
import { coursesApi, normalizeCourseKeyword } from '../courses'

describe('normalizeCourseKeyword', () => {
  it.each([
    ['레이크사이드CC', '레이크사이드'],
    ['88cc', '88'],
    ['레이크 사이드', '레이크사이드'],
    ['남서울 컨트리클럽', '남서울'],
    ['베어크리크 골프클럽', '베어크리크'],
    ['송추 골프장', '송추'],
    ['  화산  ', '화산'],
    ['덕평cc(H1CLUB)', '덕평cc(H1CLUB)'],
    ['아난티클럽서울', '아난티클럽서울'],
  ])('%s를 %s로 검색한다', (keyword, expected) => {
    expect(normalizeCourseKeyword(keyword)).toBe(expected)
  })

  it('떼어 내면 남는 글자가 없는 검색어는 그대로 사용한다', () => {
    expect(normalizeCourseKeyword('CC')).toBe('CC')
    expect(normalizeCourseKeyword('골프장')).toBe('골프장')
  })
})

describe('coursesApi.getList', () => {
  it('정리한 검색어를 요청에 사용하고 빈 검색어는 보내지 않는다', async () => {
    const get = jest.spyOn(apiClient, 'get')
      .mockResolvedValue({ content: [], last: true, totalElements: 0 })

    await coursesApi.getList({ keyword: '레이크 사이드 CC' })
    await coursesApi.getList({ keyword: '   ' })

    const queries = get.mock.calls.map(([path]) => new URLSearchParams(path.split('?')[1]).get('q'))
    expect(queries).toEqual(['레이크사이드', null])
    get.mockRestore()
  })
})

describe('coursesApi.getRankingPage', () => {
  it('회원 구분을 함께 전달한다', async () => {
    const item = {
      rank: 1, courseId: 283, name: '해운대(9000)', region: null,
      membershipType: 'REGULAR', currentPrice: 115_000_000, changeRate: 4.55,
    }
    const get = jest.spyOn(apiClient, 'get').mockResolvedValue({
      content: [item, { ...item, rank: 2, membershipType: undefined }],
      page: 0, size: 20, totalElements: 2, hasNext: false,
    })

    const page = await coursesApi.getRankingPage('rise', 7, 0)

    expect(page.content.map(({ membershipType }) => membershipType)).toEqual(['REGULAR', null])
    get.mockRestore()
  })
})
