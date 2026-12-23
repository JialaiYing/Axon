"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ObjectiveForm } from "@/components/kanban/objective-form";
import type { ObjectiveInput } from "@/hooks/use-objectives";
import type { KanbanStatus, Objective } from "@/types";

interface ObjectiveDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  defaultStatus?: KanbanStatus;
  objective?: Objective;
  /** Other objectives available as dependency targets. */
  dependencyCandidates?: Objective[];
  onSubmit: (input: ObjectiveInput) => void;
}

export function ObjectiveDialog({
  open,
  onOpenChange,
  mode,
  defaultStatus,
  objective,
  dependencyCandidates,
  onSubmit,
}: ObjectiveDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "New objective" : "Edit objective"}</DialogTitle>
        </DialogHeader>

        <ObjectiveForm
          key={objective?.id ?? "new"}
          defaultStatus={defaultStatus}
          initialValues={objective}
          dependencyCandidates={dependencyCandidates}
          submitLabel={mode === "create" ? "Create objective" : "Save changes"}
          onCancel={() => onOpenChange(false)}
          onSubmit={(input) => {
            onSubmit(input);
            onOpenChange(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
