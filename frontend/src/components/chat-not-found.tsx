import { Button } from "@/components/ui/button";
import { ChatCircleDotsIcon, ArrowLeftIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";

export default function ChatNotFound() {
  return (
    <div className="flex size-full items-center justify-center">
      <div className="flex flex-col items-center gap-6 px-4 text-center max-w-md animate-in fade-in slide-in-from-bottom-4 duration-500">
        {/* Icon container with subtle background */}
        <div className="relative">
          <div className="absolute inset-0 bg-muted/50 blur-2xl rounded-full scale-150" />
          <div className="relative flex items-center justify-center size-24 rounded-2xl bg-muted/80 border border-border">
            <ChatCircleDotsIcon className="size-12 text-muted-foreground" weight="duotone" />
          </div>
        </div>

        {/* Text content */}
        <div className="space-y-2">
          <h2 className="text-2xl font-semibold tracking-tight">
            Chat not found
          </h2>
          <p className="text-muted-foreground text-sm leading-relaxed">
            The conversation you're looking for doesn't exist or may have been deleted.
          </p>
        </div>

        {/* Action button */}
        <Button asChild variant="outline" className="gap-2">
          <Link to="/">
            <ArrowLeftIcon className="size-4" />
            Back to home
          </Link>
        </Button>
      </div>
    </div>
  );
}

