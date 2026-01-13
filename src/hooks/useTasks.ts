import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DerivedTask, Metrics, Task } from '@/types';
import {
  computeAverageROI,
  computePerformanceGrade,
  computeRevenuePerHour,
  computeTimeEfficiency,
  computeTotalRevenue,
  withDerived,
  sortTasks as sortDerived,
} from '@/utils/logic';
import { generateSalesTasks } from '@/utils/seed';

interface UseTasksState {
  tasks: Task[];
  loading: boolean;
  error: string | null;
  derivedSorted: DerivedTask[];
  metrics: Metrics;
  lastDeleted: Task | null;
  clearLastDeleted: () => void; 
  addTask: (task: Omit<Task, 'id'> & { id?: string }) => void;
  updateTask: (id: string, patch: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  undoDelete: () => void;
}

const INITIAL_METRICS: Metrics = {
  totalRevenue: 0,
  totalTimeTaken: 0,
  timeEfficiencyPct: 0,
  revenuePerHour: 0,
  averageROI: 0,
  performanceGrade: 'Needs Improvement',
};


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


const enhancedSortTasks = (tasks: DerivedTask[]): DerivedTask[] => {
  return [...tasks].sort((a, b) => {
    
    const roiA = a.roi ?? 0;
    const roiB = b.roi ?? 0;
    
    if (roiA !== roiB) {
      return roiB - roiA; 
    }
    
    
    const priorityOrder = { High: 3, Medium: 2, Low: 1 };
    const priorityA = priorityOrder[a.priority as keyof typeof priorityOrder] || 0;
    const priorityB = priorityOrder[b.priority as keyof typeof priorityOrder] || 0;
    
    if (priorityA !== priorityB) {
      return priorityB - priorityA; 
    }
    
    
    const titleA = a.title || '';
    const titleB = b.title || '';
    const titleCompare = titleA.localeCompare(titleB);
    if (titleCompare !== 0) {
      return titleCompare;
    }
    
    
    const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    
    if (dateA !== dateB) {
      return dateB - dateA; 
    }
    
    return 0;
  });
};

export function useTasks(): UseTasksState {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastDeleted, setLastDeleted] = useState<Task | null>(null);
  const fetchedRef = useRef(false);

  
  const clearLastDeleted = useCallback(() => {
    setLastDeleted(null);
  }, []);

  function normalizeTasks(input: any[]): Task[] {
    const now = Date.now();
    return (Array.isArray(input) ? input : []).map((t, idx) => {
      
      const revenue = Number(t.revenue);
      const timeTaken = Number(t.timeTaken);
      
      const created = t.createdAt ? new Date(t.createdAt) : new Date(now - (idx + 1) * 24 * 3600 * 1000);
      const completed = t.completedAt || (t.status === 'Done' ? new Date(created.getTime() + 24 * 3600 * 1000).toISOString() : undefined);
      
      return {
        id: t.id || crypto.randomUUID(),
        title: t.title || 'Untitled Task',
        revenue: Number.isFinite(revenue) ? revenue : 0,
        timeTaken: timeTaken > 0 ? timeTaken : 1, 
        priority: t.priority || 'Medium',
        status: t.status || 'Todo',
        notes: t.notes || '',
        createdAt: created.toISOString(),
        completedAt: completed,
      } as Task;
    });
  }

  
  useEffect(() => {
    
    if (fetchedRef.current) return;
    
    let isMounted = true;
    async function load() {
      try {
        setLoading(true);
        const res = await fetch('/tasks.json');
        if (!res.ok) throw new Error(`Failed to load tasks.json (${res.status})`);
        const data = (await res.json()) as any[];
        const normalized: Task[] = normalizeTasks(data);
        let finalData = normalized.length > 0 ? normalized : generateSalesTasks(50);
        
        
        finalData = finalData.filter(task => 
          task.id && 
          task.title && 
          Number.isFinite(task.revenue) && 
          Number.isFinite(task.timeTaken)
        );
        
        if (isMounted) {
          setTasks(finalData);
          fetchedRef.current = true; 
        }
      } catch (e: any) {
        if (isMounted) setError(e?.message ?? 'Failed to load tasks');
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }
    load();
    return () => {
      isMounted = false;
    };
  }, []); 

  
  const derivedSorted = useMemo<DerivedTask[]>(() => {
    const withRoi = tasks.map(task => {
      const derived = withDerived(task);
      
      return {
        ...derived,
        roi: calculateSafeROI(task.revenue, task.timeTaken)
      };
    });
    
    return enhancedSortTasks(withRoi);
  }, [tasks]);

  
  const metrics = useMemo<Metrics>(() => {
    if (tasks.length === 0) return INITIAL_METRICS;
    
 
    const validTasks = tasks.filter(task => 
      Number.isFinite(task.revenue) && 
      Number.isFinite(task.timeTaken) && 
      task.timeTaken > 0
    );
    
    const totalRevenue = computeTotalRevenue(validTasks);
    const totalTimeTaken = validTasks.reduce((s, t) => s + t.timeTaken, 0);
    const timeEfficiencyPct = computeTimeEfficiency(tasks); 
    const revenuePerHour = totalTimeTaken > 0 ? totalRevenue / totalTimeTaken : 0;
    
    
    const validROIs = validTasks.map(task => calculateSafeROI(task.revenue, task.timeTaken));
    const averageROI = validROIs.length > 0 
      ? validROIs.reduce((sum, roi) => sum + roi, 0) / validROIs.length
      : 0;
    
    const performanceGrade = computePerformanceGrade(averageROI);
    
    return { 
      totalRevenue, 
      totalTimeTaken, 
      timeEfficiencyPct, 
      revenuePerHour: Number.isFinite(revenuePerHour) ? revenuePerHour : 0, 
      averageROI: Number.isFinite(averageROI) ? averageROI : 0, 
      performanceGrade 
    };
  }, [tasks]);

  const addTask = useCallback((task: Omit<Task, 'id'> & { id?: string }) => {
    setTasks(prev => {
      const id = task.id ?? crypto.randomUUID();
      
      const timeTaken = task.timeTaken <= 0 ? 1 : task.timeTaken;
      const revenue = Number.isFinite(task.revenue) ? task.revenue : 0;
      const createdAt = new Date().toISOString();
      const status = task.status || 'Todo';
      const completedAt = status === 'Done' ? createdAt : undefined;
      
      return [...prev, { 
        ...task, 
        id, 
        timeTaken, 
        revenue,
        createdAt, 
        completedAt 
      }];
    });
  }, []);

  const updateTask = useCallback((id: string, patch: Partial<Task>) => {
    setTasks(prev => {
      const next = prev.map(t => {
        if (t.id !== id) return t;
        const merged = { ...t, ...patch } as Task;
        
        
        if (patch.revenue !== undefined && !Number.isFinite(patch.revenue)) {
          merged.revenue = t.revenue;
        }
        if (patch.timeTaken !== undefined && (!Number.isFinite(patch.timeTaken) || patch.timeTaken <= 0)) {
          merged.timeTaken = t.timeTaken > 0 ? t.timeTaken : 1;
        }
        
        if (t.status !== 'Done' && merged.status === 'Done' && !merged.completedAt) {
          merged.completedAt = new Date().toISOString();
        }
        return merged;
      });
      return next;
    });
  }, []);

  const deleteTask = useCallback((id: string) => {
    setTasks(prev => {
      const target = prev.find(t => t.id === id) || null;
      setLastDeleted(target);
      
      
      setTimeout(() => {
        setLastDeleted(prevLastDeleted => {
          if (prevLastDeleted?.id === target?.id) {
            return null;
          }
          return prevLastDeleted;
        });
      }, 5000);
      
      return prev.filter(t => t.id !== id);
    });
  }, []);

  const undoDelete = useCallback(() => {
    if (!lastDeleted) return;
    setTasks(prev => [...prev, lastDeleted]);
    setLastDeleted(null); 
  }, [lastDeleted]);

  return { 
    tasks, 
    loading, 
    error, 
    derivedSorted, 
    metrics, 
    lastDeleted, 
    clearLastDeleted, 
    addTask, 
    updateTask, 
    deleteTask, 
    undoDelete 
  };
}