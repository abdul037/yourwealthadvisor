import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useNotifications } from '@/hooks/useNotifications';
import { localToday } from '@/lib/finance';
import { getCurrentUser } from '@/lib/session';

export interface SavingsGoal {
  id: string;
  name: string;
  target_amount: number;
  current_amount: number;
  target_date: string | null;
  category: string | null;
  priority: 'low' | 'medium' | 'high';
  is_achieved: boolean;
  achieved_date: string | null;
  notes: string | null;
  created_at: string;
}

export interface CreateSavingsGoal {
  name: string;
  target_amount: number;
  current_amount?: number;
  target_date?: string | null;
  category?: string | null;
  priority?: 'low' | 'medium' | 'high';
  notes?: string;
}

const MILESTONE_THRESHOLDS = [25, 50, 75, 100] as const;

export function useSavingsGoals() {
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const { createNotification } = useNotifications();
  const notifiedMilestonesRef = useRef<Set<string>>(new Set());

  const fetchGoals = useCallback(async () => {
    try {
      const user = await getCurrentUser();
      if (!user) {
        setGoals([]);
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('milestones')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const mappedGoals: SavingsGoal[] = (data || []).map(m => ({
        id: m.id,
        name: m.name,
        target_amount: m.target_amount,
        current_amount: m.current_amount || 0,
        target_date: m.target_date,
        category: m.category,
        priority: (m.priority as 'low' | 'medium' | 'high') || 'medium',
        is_achieved: m.is_achieved || false,
        achieved_date: m.achieved_date,
        notes: m.notes,
        created_at: m.created_at || new Date().toISOString(),
      }));

      setGoals(mappedGoals);
    } catch (error) {
      console.error('Error fetching savings goals:', error);
      toast({ title: 'Your goals could not be loaded', description: 'Check your connection and try again.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchGoals();
  }, [fetchGoals]);

  const addGoal = async (goal: CreateSavingsGoal) => {
    try {
      const user = await getCurrentUser();
      if (!user) {
        toast({ title: 'Sign in to add a goal', description: 'You need an account for that.', variant: 'destructive' });
        return null;
      }

      const reached = (goal.current_amount || 0) >= goal.target_amount;
      const { data, error } = await supabase
        .from('milestones')
        .insert({
          user_id: user.id,
          name: goal.name,
          target_amount: goal.target_amount,
          current_amount: goal.current_amount || 0,
          target_date: goal.target_date || null,
          category: goal.category || null,
          priority: goal.priority || 'medium',
          notes: goal.notes || null,
          is_achieved: reached,
          achieved_date: reached ? localToday() : null,
        })
        .select()
        .single();

      if (error) throw error;

      toast({ title: 'Goal added' });

      await fetchGoals();
      return data;
    } catch (error) {
      console.error('Error adding savings goal:', error);
      toast({ title: 'The goal was not added', description: 'Check your connection and try again.', variant: 'destructive' });
      return null;
    }
  };

  const updateGoal = async (id: string, updates: Partial<CreateSavingsGoal & { is_achieved: boolean }>, message = 'Goal changed') => {
    try {
      const updateData: Partial<SavingsGoal> = {};
      
      if (updates.name !== undefined) updateData.name = updates.name;
      if (updates.target_amount !== undefined) updateData.target_amount = updates.target_amount;
      if (updates.current_amount !== undefined) updateData.current_amount = updates.current_amount;
      if (updates.target_date !== undefined) updateData.target_date = updates.target_date;
      if (updates.category !== undefined) updateData.category = updates.category;
      if (updates.priority !== undefined) updateData.priority = updates.priority;
      if (updates.notes !== undefined) updateData.notes = updates.notes;
      if (updates.is_achieved !== undefined) {
        updateData.is_achieved = updates.is_achieved;
        updateData.achieved_date = updates.is_achieved ? localToday() : null;
      }

      const { error } = await supabase
        .from('milestones')
        .update(updateData)
        .eq('id', id);

      if (error) throw error;

      toast({ title: message });

      await fetchGoals();
      return true;
    } catch (error) {
      console.error('Error updating goal:', error);
      toast({ title: 'The goal was not changed', description: 'Check your connection and try again.', variant: 'destructive' });
      return false;
    }
  };

  const deleteGoal = async (id: string) => {
    try {
      const { error } = await supabase
        .from('milestones')
        .delete()
        .eq('id', id);

      if (error) throw error;

      toast({ title: 'Goal deleted' });

      await fetchGoals();
    } catch (error) {
      console.error('Error deleting goal:', error);
      toast({ title: 'The goal was not deleted', description: 'Check your connection and try again.', variant: 'destructive' });
    }
  };

  const addToGoal = async (id: string, amount: number) => {
    const goal = goals.find(g => g.id === id);
    if (!goal) return;

    const newAmount = goal.current_amount + amount;
    const isAchieved = newAmount >= goal.target_amount;

    const changed = await updateGoal(id, {
      current_amount: newAmount,
      is_achieved: isAchieved,
    }, 'Money added');
    if (!changed) return;

    // Check for milestone notifications
    const newPercentage = (newAmount / goal.target_amount) * 100;
    const oldPercentage = (goal.current_amount / goal.target_amount) * 100;

    for (const threshold of MILESTONE_THRESHOLDS) {
      const notifKey = `${id}-${threshold}`;
      
      if (newPercentage >= threshold && oldPercentage < threshold && !notifiedMilestonesRef.current.has(notifKey)) {
        notifiedMilestonesRef.current.add(notifKey);
        
        let title = `"${goal.name}" is at ${threshold}%`;
        let priority: 'low' | 'normal' | 'high' = 'normal';
        
        if (threshold === 100) {
          title = `You reached "${goal.name}"`;
          priority = 'high';
          toast({ title: `You reached your goal "${goal.name}"` });
        } else if (threshold === 75) {
          toast({ title: `"${goal.name}" is at 75%` });
        }

        const message = threshold === 100
          ? `You saved all of the AED ${goal.target_amount.toLocaleString()} you needed.`
          : `AED ${(goal.target_amount - newAmount).toLocaleString()} to go.`;

        try {
          await createNotification({
            type: 'goal_milestone',
            title,
            message,
            priority,
            related_id: id,
            related_type: 'milestone',
            action_url: '/savings',
            is_read: false,
          });
        } catch (error) {
          console.error('Error creating goal notification:', error);
        }
      }
    }
  };

  // Calculate totals
  const totalTargetAmount = goals.reduce((sum, g) => sum + g.target_amount, 0);
  const totalSavedAmount = goals.reduce((sum, g) => sum + g.current_amount, 0);
  const activeGoals = goals.filter(g => !g.is_achieved);
  const achievedGoals = goals.filter(g => g.is_achieved);
  const overallProgress = totalTargetAmount > 0 ? (totalSavedAmount / totalTargetAmount) * 100 : 0;

  return {
    goals,
    loading,
    addGoal,
    updateGoal,
    deleteGoal,
    addToGoal,
    refetch: fetchGoals,
    totalTargetAmount,
    totalSavedAmount,
    activeGoals,
    achievedGoals,
    overallProgress,
  };
}
