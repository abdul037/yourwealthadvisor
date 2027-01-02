import { useState, useMemo, useCallback } from 'react';
import type { Json } from '@/integrations/supabase/types';
import { getCurrentProfile, useUserProfile, type Profile } from '@/hooks/useUserProfile';
import { achievements, Achievement, calculateLevel } from '@/lib/achievementsData';

export interface UnlockedAchievement {
  id: string;
  unlockedAt: string;
}

const unlockedIn = (profile: Profile | null) =>
  (profile?.achievements as unknown as UnlockedAchievement[] | null) ?? [];

const wholeDaysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / (1000 * 60 * 60 * 24));

export function useAchievements() {
  const { profile, updateProfile } = useUserProfile();
  const [newlyUnlocked, setNewlyUnlocked] = useState<Achievement | null>(null);

  const unlockedAchievements = useMemo(() => unlockedIn(profile), [profile]);
  const totalPoints = profile?.total_points ?? 0;
  const streakDays = profile?.streak_days ?? 0;
  const profileReady = !!profile;

  const unlockAchievement = useCallback(async (achievementId: string) => {
    // Read the latest profile: several badges can unlock one after another.
    const latest = getCurrentProfile();
    const achievement = achievements.find(a => a.id === achievementId);
    if (!latest || !achievement) return { alreadyUnlocked: true };

    // Check if already unlocked - return early, no celebration
    const unlocked = unlockedIn(latest);
    if (unlocked.some(a => a.id === achievementId)) return { alreadyUnlocked: true };

    const { error } = await updateProfile({
      achievements: [...unlocked, { id: achievementId, unlockedAt: new Date().toISOString() }] as unknown as Json,
      total_points: (latest.total_points ?? 0) + achievement.points,
    });

    // Only show celebration for newly unlocked achievements
    if (!error) setNewlyUnlocked(achievement);

    return { error, achievement, alreadyUnlocked: false };
  }, [updateProfile]);

  const updateStreak = useCallback(async () => {
    // Without the profile there is no last visit to compare with.
    const latest = getCurrentProfile();
    if (!profileReady || !latest) return;

    const today = new Date().toISOString().split('T')[0];
    const lastActivity = latest.last_activity_date;
    if (lastActivity === today) return;

    // The day after the last visit continues the streak; anything else restarts it.
    const continues = !!lastActivity && wholeDaysBetween(lastActivity, today) === 1;
    const newStreak = continues ? (latest.streak_days ?? 0) + 1 : 1;

    const { error } = await updateProfile({ streak_days: newStreak, last_activity_date: today });
    if (error) return;

    // Check streak achievements
    if (newStreak >= 7) await unlockAchievement('week_warrior');
    if (newStreak >= 30) await unlockAchievement('month_master');
  }, [profileReady, updateProfile, unlockAchievement]);

  const checkTransactionAchievements = useCallback(async (transactionCount: number) => {
    if (transactionCount >= 1) {
      await unlockAchievement('first_steps');
    }
    if (transactionCount >= 10) {
      await unlockAchievement('ten_tracker');
    }
    if (transactionCount >= 50) {
      await unlockAchievement('fifty_fanatic');
    }
    if (transactionCount >= 100) {
      await unlockAchievement('century_champion');
    }
  }, [unlockAchievement]);

  const clearNewlyUnlocked = useCallback(() => {
    setNewlyUnlocked(null);
  }, []);

  const isUnlocked = useCallback((achievementId: string): boolean => {
    return unlockedAchievements.some(a => a.id === achievementId);
  }, [unlockedAchievements]);

  const levelInfo = calculateLevel(totalPoints);

  return {
    achievements,
    unlockedAchievements,
    totalPoints,
    streakDays,
    levelInfo,
    newlyUnlocked,
    unlockAchievement,
    updateStreak,
    checkTransactionAchievements,
    clearNewlyUnlocked,
    isUnlocked
  };
}
