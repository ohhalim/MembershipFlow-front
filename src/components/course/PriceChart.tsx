'use client'

import {
  LineChart, Line, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid,
} from 'recharts'
import { calculatePriceChartDomain } from '@/lib/priceChart'
import type { PriceChartData } from '@/lib/types'
import { formatPrice, formatPriceCompact } from '@/lib/utils'

export interface PriceChartProps {
  points: PriceChartData['points']
}

export default function PriceChart({ points }: PriceChartProps) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
        <XAxis
          dataKey="date"
          tick={{ fontSize: 12, fill: '#6a7282' }}
          tickFormatter={(v) => v.slice(5)}
          interval="preserveStartEnd"
        />
        <YAxis
          domain={calculatePriceChartDomain(points)}
          allowDataOverflow
          tickCount={6}
          tick={{ fontSize: 12, fill: '#6a7282' }}
          tickFormatter={(v) => formatPriceCompact(v)}
          width={56}
        />
        <Tooltip
          formatter={(value) => [formatPrice(Number(value)), '시세']}
          labelFormatter={(label) => label}
          contentStyle={{ fontSize: 12, borderRadius: 8 }}
        />
        <Line
          type="monotone"
          dataKey="price"
          stroke="#3b82f6"
          strokeWidth={2}
          dot={points.length === 1 ? { r: 4, fill: '#3b82f6' } : false}
          activeDot={{ r: 4 }}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}
