import { Component, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface CatchProps {
  /** Going to another page clears the error. */
  page: string;
  children: ReactNode;
}

class Catch extends Component<CatchProps, { failedOn: string | null }> {
  state = { failedOn: null as string | null };

  static getDerivedStateFromProps({ page }: CatchProps, { failedOn }: { failedOn: string | null }) {
    return failedOn !== null && failedOn !== '' && failedOn !== page ? { failedOn: null } : null;
  }

  static getDerivedStateFromError() {
    return { failedOn: '' };
  }

  componentDidCatch(error: Error) {
    console.error('This page could not be shown:', error);
    this.setState({ failedOn: this.props.page });
  }

  render() {
    if (this.state.failedOn === null) return this.props.children;
    return (
      <div role="alert" className="mx-auto flex max-w-sm flex-col items-center px-4 py-16 text-center">
        <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <TriangleAlert className="h-6 w-6" />
        </span>
        <h1 className="mt-4 text-lg font-semibold">This page didn't open</h1>
        <p className="mt-1 text-sm text-muted-foreground">What you saved is safe. Try again, or go back to Home.</p>
        <div className="mt-5 flex gap-2">
          <Button variant="secondary" onClick={() => location.assign('/')}>Go to Home</Button>
          <Button onClick={() => location.reload()}>Try again</Button>
        </div>
      </div>
    );
  }
}

/** Shows a message where something broke. Without it, one mistake leaves the whole screen blank. */
export function ErrorScreen({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <Catch page={pathname}>{children}</Catch>;
}
