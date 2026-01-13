import { Box, Card, CardContent, Stack, Tooltip, Typography } from '@mui/material';
import { useTasksContext } from '@/context/TasksContext';
import { Metrics } from '@/types';
import { useMemo } from 'react';

const calculateSafeROI = (revenue: number, timeTaken: number): number => {
  if (!Number.isFinite(revenue) || !Number.isFinite(timeTaken)) {
    return 0;
  }
  if (timeTaken <= 0) {
    return 0; 
  }
  const roi = revenue / timeTaken;
  return Number.isFinite(roi) ? parseFloat(roi.toFixed(2)) : 0;
};

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  const content = (
    <Stack spacing={0.5}>
      <Typography variant="overline" color="text.secondary">{label}</Typography>
      <Typography variant="h5" fontWeight={700}>{value}</Typography>
    </Stack>
  );
  return hint ? <Tooltip title={hint}>{content}</Tooltip> : content;
}

export default function MetricsBar({ metricsOverride }: { metricsOverride?: Metrics }) {
  const { metrics } = useTasksContext();
  const m = metricsOverride ?? metrics;
  const { totalRevenue, timeEfficiencyPct, revenuePerHour, averageROI, performanceGrade, totalTimeTaken } = m;

  
  const calculatedROI = useMemo(() => {
    
    if (!Number.isFinite(totalRevenue) || !Number.isFinite(totalTimeTaken)) {
      return 0;
    }
    
    
    if (totalTimeTaken <= 0) {
      return 0;
    }
    
    const roi = totalRevenue / totalTimeTaken;
    
    
    return Number.isFinite(roi) ? roi : 0;
  }, [totalRevenue, totalTimeTaken]);

  
  const formatNumber = (num: number, decimals: number = 1): string => {
    if (!Number.isFinite(num) || isNaN(num)) return '0';
    return num.toFixed(decimals);
  };

  const formatCurrency = (num: number): string => {
    if (!Number.isFinite(num) || isNaN(num)) return '$0';
    return `$${num.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
  };

  const formatPercent = (num: number): string => {
    if (!Number.isFinite(num) || isNaN(num)) return '0%';
    return `${Math.round(num)}%`;
  };


  const safeRevenuePerHour = Number.isFinite(revenuePerHour) ? revenuePerHour : 0;
  
  
  const safeAverageROI = Number.isFinite(averageROI) ? averageROI : 0;

  return (
    <Card>
      <CardContent>
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: {
              xs: '1fr',
              sm: 'repeat(2, 1fr)',
              md: 'repeat(5, 1fr)',
            },
          }}
        >
          <Stat 
            label="Total Revenue" 
            value={formatCurrency(totalRevenue)} 
            hint="Sum of revenue for all tasks" 
          />
          
          <Stat 
            label="Time Efficiency" 
            value={formatPercent(timeEfficiencyPct)} 
            hint="(Done tasks / All tasks) * 100" 
          />
          
          <Stat 
            label="Revenue / Hour" 
            value={`$${formatNumber(safeRevenuePerHour)}`} 
            hint="Total revenue ÷ Total time taken" 
          />
          
         
          <Stat 
            label="ROI" 
            value={formatNumber(calculatedROI)} 
            hint={
              totalTimeTaken > 0 
                ? `ROI = Revenue ÷ Time = ${formatCurrency(totalRevenue).replace('$', '')} ÷ ${totalTimeTaken} = ${formatNumber(calculatedROI)}`
                : 'ROI = Revenue ÷ Time (requires valid time > 0)'
            }
          />
          
          <Stat 
            label="Grade" 
            value={performanceGrade || 'N/A'} 
            hint={
              `Based on metrics • Total time: ${totalTimeTaken}h • ` +
              `Avg ROI: ${formatNumber(safeAverageROI)} • ` +
              `Calculated ROI: ${formatNumber(calculatedROI)}`
            } 
          />
        </Box>
      </CardContent>
    </Card>
  );
}