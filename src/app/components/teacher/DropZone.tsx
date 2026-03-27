import { useDrop } from "react-dnd";
import { ReactNode } from "react";

interface DropZoneProps {
  targetStatus: "attending" | "not-attending";
  onDrop: (studentId: string, newStatus: "attending" | "not-attending") => void;
  children: ReactNode;
}

const ItemType = "STUDENT";

export function DropZone({ targetStatus, onDrop, children }: DropZoneProps) {
  const [{ isOver, canDrop }, drop] = useDrop({
    accept: ItemType,
    drop: (item: { id: string; currentStatus: "attending" | "not-attending" }) => {
      // Only update if status is changing
      if (item.currentStatus !== targetStatus) {
        onDrop(item.id, targetStatus);
      }
    },
    canDrop: (item: { id: string; currentStatus: "attending" | "not-attending" }) => {
      // Can only drop if status is different
      return item.currentStatus !== targetStatus;
    },
    collect: (monitor) => ({
      isOver: monitor.isOver(),
      canDrop: monitor.canDrop(),
    }),
  });

  return (
    <div
      ref={drop}
      className={`transition-all ${
        isOver && canDrop
          ? "ring-4 ring-blue-400 ring-opacity-50"
          : ""
      }`}
    >
      {children}
    </div>
  );
}
