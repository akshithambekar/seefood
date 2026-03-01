"use client"

import { X, Youtube } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog"

const VIDEO_ID = "ACmydtFDTGs"

interface YoutubeModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function YoutubeModal({ open, onOpenChange }: YoutubeModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-2xl p-0 overflow-hidden border-border bg-black"
        showCloseButton={false}
      >
        <DialogTitle className="sr-only">Watch while you wait</DialogTitle>
        <div className="relative w-full" style={{ paddingBottom: "56.25%" }}>
          {/* Only mount the iframe while open — unmounting kills playback instantly */}
          {open && (
            <iframe
              className="absolute inset-0 h-full w-full"
              src={`https://www.youtube.com/embed/${VIDEO_ID}?autoplay=1&rel=1`}
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
              title="Watch while you wait"
            />
          )}
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => onOpenChange(false)}
          className="absolute top-2 right-2 size-7 rounded-full bg-black/60 text-white hover:bg-black/80 hover:text-white z-50"
          aria-label="Close video"
        >
          <X className="size-4" />
        </Button>
      </DialogContent>
    </Dialog>
  )
}

interface YoutubeModalToggleProps {
  onClick: () => void
}

export function YoutubeModalToggle({ onClick }: YoutubeModalToggleProps) {
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={onClick}
      className="gap-2 rounded-lg"
    >
      <Youtube className="size-4 text-red-500" />
      Watch something while you wait
    </Button>
  )
}
