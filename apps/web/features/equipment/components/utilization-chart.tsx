'use client';

import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

interface UtilizationChartProps {
  daysOut: number;
}

export function UtilizationChart({ daysOut }: UtilizationChartProps) {
  const safeDaysOut = Math.max(0, Math.min(30, daysOut));
  const data = [
    { name: 'Utilized', value: safeDaysOut, color: '#3b82f6' }, // Blue
    { name: 'Idle', value: 30 - safeDaysOut, color: '#e5e7eb' }, // Gray
  ];

  if (daysOut === 0) {
     return (
         <div className="h-[160px] flex items-center justify-center text-xs text-muted-foreground w-full bg-muted/10 rounded-full aspect-square max-w-[160px] mx-auto">
             0% Usage
         </div>
     )
  }

  return (
    <div className="h-[160px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={40}
            outerRadius={60}
            paddingAngle={5}
            dataKey="value"
            stroke="none"
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip 
            formatter={(value) => [`${value ?? 0} Days`, 'Time']}
            contentStyle={{ borderRadius: '8px', fontSize: '12px' }}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="text-center text-xs text-muted-foreground mt-[-90px] mb-[70px] font-medium">
          {Math.round((daysOut / 30) * 100)}% <br/> 30d
      </div>
    </div>
  );
}
