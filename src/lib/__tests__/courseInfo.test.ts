import { addressRegion, streetAddress } from '../courseInfo'

describe('streetAddress', () => {
  it.each([
    '경기도 용인시 기흥구 석성로521번길 169',
    '경기도 가평군 설악면 다락재로 73-111(이천리 산2-1)',
    '경남 김해시 삼방동 산 1번지',
    '세종특별자치시 전의면 서정산길 38',
  ])('주소는 그대로 보여준다: %s', (value) => {
    expect(streetAddress(value)).toBe(value)
  })

  it.each([
    '서울 강남기준 약 30킬로미터 정도에 위치하면서, 접근성',
    '서울에서 경부고속도로를 이용하여 약1시간30분',
    '경기도 안성에서 30분, 대전에서 50분, 청주에서 50분내의 거리이다.',
    '서울 강남 / 서초 / 송파지역에서는 약 50~60분 이내,',
    '경기도 용인시 처인구 남사면 북리에 위치하고 있으며,',
    '',
    null,
    undefined,
  ])('주소가 아닌 설명문은 숨긴다: %s', (value) => {
    expect(streetAddress(value)).toBeNull()
  })
})

describe('addressRegion', () => {
  it('설명문이어도 앞부분이 시도와 시군구이면 지역만 사용한다', () => {
    expect(addressRegion('경기도 성남시 분당에 위치하고 있으며')).toBe('경기도 성남시')
  })

  it('지역으로 끊기지 않는 문장은 사용하지 않는다', () => {
    expect(addressRegion('서울 강남기준 약 30킬로미터 정도에 위치하면서')).toBeNull()
    expect(addressRegion('대전 유성구에 위치하고 있으며')).toBeNull()
  })
})
