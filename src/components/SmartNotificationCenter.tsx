import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Bell, Calendar, CheckCheck, Info, LucideIcon, Target, Trash2, TrendingUp, X } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { useNotifications, Notification } from '@/hooks/useNotifications';
import { cn } from '@/lib/utils';

const ICONS: Record<string, LucideIcon> = {
  bill_reminder: Calendar,
  budget_alert: AlertTriangle,
  goal_milestone: TrendingUp,
  goal_achieved: Target,
  system: Info,
};

/** The bell in the top bar: what needs attention, newest first. A tap opens the page it is about. */
export function SmartNotificationCenter() {
  const { notifications, loading, unreadCount, markAsRead, markAllAsRead, deleteNotification, clearAll } = useNotifications();
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();

  const open = (notification: Notification) => {
    if (!notification.is_read) markAsRead(notification.id);
    if (!notification.action_url) return;
    setIsOpen(false);
    navigate(notification.action_url);
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-xs font-medium text-destructive-foreground">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-96 max-w-[calc(100vw-2rem)] rounded-xl p-0" align="end" collisionPadding={16}>
        <div className="flex min-h-14 items-center justify-between gap-2 border-b border-border/60 py-1 pl-4 pr-2">
          <h2 className="font-semibold">Notifications</h2>
          {notifications.length > 0 && (
            <div className="flex items-center">
              {unreadCount > 0 && (
                <Button variant="ghost" size="icon" onClick={markAllAsRead} aria-label="Mark all as read" title="Mark all as read">
                  <CheckCheck className="h-4 w-4" />
                </Button>
              )}
              <Button variant="ghost" size="icon" onClick={clearAll} aria-label="Delete all notifications" title="Delete all">
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="space-y-3 p-4">
            {[1, 2].map(i => <Skeleton key={i} className="h-14 rounded-lg" />)}
          </div>
        ) : notifications.length === 0 ? (
          <div className="px-6 py-8 text-center">
            <p className="text-sm font-medium">Nothing new</p>
            <p className="mt-1 text-sm text-muted-foreground">We tell you here when a bill is due or a goal is close.</p>
          </div>
        ) : (
          <ul className="max-h-[min(25rem,60dvh)] divide-y divide-border/60 overflow-y-auto">
            {notifications.map(notification => {
              const Icon = ICONS[notification.type] ?? Bell;
              return (
                <li key={notification.id} className={cn('flex items-start pr-1', !notification.is_read && 'bg-primary/5')}>
                  <button type="button" onClick={() => open(notification)} className="flex min-w-0 flex-1 items-start gap-3 py-3 pl-4 text-left">
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                        notification.priority === 'urgent' ? 'bg-destructive/10 text-destructive' : 'bg-muted text-muted-foreground'
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 text-sm font-medium">
                        <span className="line-clamp-2 break-words">{notification.title}</span>
                        {!notification.is_read && <span className="h-2 w-2 shrink-0 rounded-full bg-primary"><span className="sr-only">New</span></span>}
                      </span>
                      <span className="line-clamp-3 text-xs text-muted-foreground">{notification.message}</span>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(notification.created_at), { addSuffix: true })}
                      </span>
                    </span>
                  </button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => deleteNotification(notification.id)}
                    aria-label={`Delete ${notification.title}`}
                    className="mt-1 shrink-0 text-muted-foreground"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
