import { AccessOverview } from '@/components/access/AccessOverview';
import { ModuleManager } from '@/components/admin/ModuleManager';
import { UserList } from '@/components/admin/UserList';
import { PageHeader } from '@/components/PageHeader';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useUserRole } from '@/hooks/useUserRole';

const PAGE = 'container mx-auto max-w-full px-4 pb-6 pt-4 sm:px-6 sm:py-8';

export default function UserManagement() {
  const { isAdmin, isModerator, loading } = useUserRole();

  if (loading) {
    return (
      <div className={`${PAGE} space-y-4`}>
        <Skeleton className="h-10 w-40 rounded-lg" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  // Everyone else sees only what their own plan includes.
  if (!isAdmin && !isModerator) {
    return (
      <div className={PAGE}>
        <PageHeader title="My plan" description="What your membership includes" />
        <AccessOverview />
      </div>
    );
  }

  return (
    <div className={PAGE}>
      <PageHeader title={isAdmin ? 'Users' : 'Pages'} description={isAdmin ? 'Who uses the app, and which pages they see' : 'Which pages people see'} />
      <Tabs defaultValue={isAdmin ? 'users' : 'pages'}>
        <TabsList className="mb-4 sm:mb-6">
          {isAdmin && <TabsTrigger value="users">People</TabsTrigger>}
          <TabsTrigger value="pages">Pages</TabsTrigger>
          <TabsTrigger value="my-plan">My plan</TabsTrigger>
        </TabsList>
        {isAdmin && <TabsContent value="users"><UserList /></TabsContent>}
        <TabsContent value="pages"><ModuleManager canChange={isAdmin} /></TabsContent>
        <TabsContent value="my-plan"><AccessOverview /></TabsContent>
      </Tabs>
    </div>
  );
}
