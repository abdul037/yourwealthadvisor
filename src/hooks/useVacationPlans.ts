import { useCallback, useEffect, useRef, useState } from 'react';
import { getCurrentProfile, useUserProfile } from '@/hooks/useUserProfile';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';

export interface VacationExpense {
  id: string;
  category: 'flights' | 'accommodation' | 'food' | 'activities' | 'transport' | 'other';
  description: string;
  estimatedCost: number;
}

export interface Vacation {
  id: string;
  destination: string;
  startDate: string;
  endDate: string;
  targetBudget: number;
  savedAmount: number;
  monthlySavings: number;
  expenses: VacationExpense[];
}

type Preferences = { [key: string]: Json | undefined };

// Trip plans used to be saved here, on the device only.
const OLD_DEVICE_KEY = 'tharwa-vacation-plans';

const toPreferences = (saved: Json | undefined): Preferences =>
  saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};

const getSavedPlans = (preferences: Preferences): Vacation[] =>
  Array.isArray(preferences.vacation_plans) ? (preferences.vacation_plans as unknown as Vacation[]) : [];

// Starts from what the account holds now: this tab's copy may be older than a trip
// added on another device, and saving it would remove that trip.
const savePlans = async (
  userId: string,
  updateProfile: ReturnType<typeof useUserProfile>['updateProfile'],
  change: (plans: Vacation[]) => Vacation[],
): Promise<boolean> => {
  const { data, error } = await supabase.from('profiles').select('preferences').eq('id', userId).single();
  if (error) return false;
  const preferences = toPreferences(data.preferences);
  const vacation_plans = change(getSavedPlans(preferences)) as unknown as Json;
  const result = await updateProfile({ preferences: { ...preferences, vacation_plans } });
  return !result.error;
};

const readOldDevicePlans = (): Vacation[] => {
  try {
    const plans = JSON.parse(localStorage.getItem(OLD_DEVICE_KEY) ?? '[]');
    return Array.isArray(plans) ? plans : [];
  } catch {
    return [];
  }
};

/** The person's settings without their trip plans, for "Clear all data". */
export const preferencesWithoutVacationPlans = (): Json => {
  const { vacation_plans: _plans, ...rest } = toPreferences(getCurrentProfile()?.preferences);
  return rest;
};

/**
 * Trip plans, saved in the person's account so that they survive signing out and
 * show up on their other devices.
 */
export function useVacationPlans() {
  const { profile, updateProfile } = useUserProfile();
  const profileId = profile?.id;
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const saving = useRef(false);

  const vacations = profile ? getSavedPlans(toPreferences(profile.preferences)) : [];

  /** Saves the plans; false means they were not saved and the person has been told. */
  const changeVacations = useCallback(
    async (change: (plans: Vacation[]) => Vacation[]): Promise<boolean> => {
      // One save at a time, so that a double tap cannot save twice.
      if (!profileId || saving.current) return false;
      saving.current = true;
      setIsSaving(true);
      const saved = await savePlans(profileId, updateProfile, change);
      saving.current = false;
      setIsSaving(false);
      if (!saved) {
        toast({ title: 'Not saved', description: 'Check your connection and try again.', variant: 'destructive' });
      }
      return saved;
    },
    [profileId, updateProfile, toast],
  );

  return { vacations, changeVacations, isSaving };
}

/** Moves trip plans saved on this device by an older version into the person's account, once. */
export function useMoveOldVacationPlans() {
  const { profile, updateProfile } = useUserProfile();
  const profileId = profile?.id;

  useEffect(() => {
    if (!profileId) return;
    const oldPlans = readOldDevicePlans();
    if (oldPlans.length === 0) {
      localStorage.removeItem(OLD_DEVICE_KEY);
      return;
    }
    void savePlans(profileId, updateProfile, (saved) => [
      ...saved,
      ...oldPlans.filter((plan) => !saved.some((other) => other.id === plan.id)),
    ]).then((moved) => {
      // Keep the copy on the device until it is safely in the account.
      if (moved) localStorage.removeItem(OLD_DEVICE_KEY);
    });
  }, [profileId, updateProfile]);
}
