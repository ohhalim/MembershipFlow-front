import type { Metadata } from 'next'
import { serverFetch } from '@/lib/api/server'
import { formatPriceCompact, formatCategory } from '@/lib/utils'
import { courseDisplayTitle } from '@/lib/courseDisplay'
import { addressRegion } from '@/lib/courseInfo'
import { courseDetailSchema } from '@/lib/api/schemas'
import { CourseDetailClient } from './CourseDetailClient'

interface Props {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params

  try {
    const course = await serverFetch(`/api/v1/courses/${id}`, 3600, courseDetailSchema)
    const priceText = course.latestPrice != null ? formatPriceCompact(course.latestPrice) : '시세 문의'
    const displayName = courseDisplayTitle(course.name)
    const title = `${displayName} 회원권 시세 — ${priceText}`
    const category = formatCategory(course.category)
    // 주소 앞 두 어절(시/도 + 시/군/구)로 지역 검색 SEO 강화 — info 없으면 기존 문구 유지
    const region = addressRegion(course.info?.address)
    const regionPrefix = region ? `${region} · ` : ''
    const description = `${regionPrefix}${displayName}${category ? ` ${category}` : ''} 회원권 최신 시세 ${priceText}. `
      + `동아골프·동부회원권 등 거래소별 가격 비교와 시세 차트를 MembershipFlow에서 확인하세요.`

    return {
      title,
      description,
      alternates: { canonical: `/courses/${id}` },
      openGraph: { title, description },
    }
  } catch {
    // 코스 미존재/백엔드 장애 시에도 페이지 자체는 렌더링되도록 폴백 메타데이터만 반환
    return {
      title: '회원권 시세',
      alternates: { canonical: `/courses/${id}` },
    }
  }
}

export default function CourseDetailPage() {
  return <CourseDetailClient />
}
