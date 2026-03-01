"use client"

import { Progress } from "@/components/ui/progress"

interface StepIndicatorProps {
  currentStep: number
  totalSteps: number
}

export function StepIndicator({ currentStep, totalSteps }: StepIndicatorProps) {
  const progress = ((currentStep + 1) / totalSteps) * 100

  return (
    <div className="flex flex-col gap-2">
      <Progress value={progress} className="h-1" />
      <p className="text-xs text-muted-foreground text-right">
        {currentStep + 1} of {totalSteps}
      </p>
    </div>
  )
}
