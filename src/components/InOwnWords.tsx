import { useEffect, useState } from 'react';
import { ChevronDown, Loader2, Mic, Send, Sparkles, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { useVoiceInput } from '@/hooks/useVoiceInput';
import { cn } from '@/lib/utils';

interface InOwnWordsProps {
  /** What someone could say, like "Spent 120 on groceries" */
  example: string;
  isLoading: boolean;
  error: string | null;
  /** Fills in the form from the sentence; false when that did not work. */
  onSubmit: (text: string) => Promise<boolean>;
}

/** Type or say one sentence, and it fills in the form above. */
export function InOwnWords({ example, isLoading, error, onSubmit }: InOwnWordsProps) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [filled, setFilled] = useState(false);
  const voice = useVoiceInput();

  useEffect(() => {
    if (voice.transcript) setText(voice.transcript);
  }, [voice.transcript]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || isLoading) return;
    setFilled(false);
    if (await onSubmit(text)) {
      setFilled(true);
      setText('');
    }
  };

  const problem = error ?? voice.error;

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="border-t border-border/60 pt-2">
      <CollapsibleTrigger className="tap-height flex h-10 w-full items-center justify-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <Sparkles className="h-4 w-4 text-primary" />
        Or say it in your own words
        <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-2 pt-2">
        <form onSubmit={handleSubmit} className="flex gap-2">
          <Input
            aria-label="In your own words"
            value={voice.isListening ? voice.interimTranscript : text}
            onChange={e => setText(e.target.value)}
            placeholder={voice.isListening ? 'Listening...' : example}
            readOnly={isLoading || voice.isListening}
            className="min-w-0 flex-1"
          />
          {voice.isSupported && (
            <Button
              type="button"
              size="icon"
              variant={voice.isListening ? 'destructive' : 'secondary'}
              onClick={voice.isListening ? voice.stopListening : voice.startListening}
              disabled={isLoading}
              aria-label={voice.isListening ? 'Stop listening' : 'Speak instead'}
              className="shrink-0"
            >
              {voice.isListening ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </Button>
          )}
          <Button type="submit" size="icon" disabled={!text.trim() || isLoading || voice.isListening} aria-label="Fill in the form" className="shrink-0">
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </Button>
        </form>
        <p role="status" className="text-xs text-muted-foreground">
          {problem
            ? <span className="text-destructive">{problem} You can still fill in the form yourself.</span>
            : filled
              ? 'Filled in above. Check it, then add it.'
              : 'It fills in the form above, and you check it before it is saved.'}
        </p>
      </CollapsibleContent>
    </Collapsible>
  );
}
