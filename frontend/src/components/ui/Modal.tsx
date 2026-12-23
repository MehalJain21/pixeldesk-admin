"use client";

import { useEffect, type ReactNode } from "react";

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  size?: "md" | "lg";
}

const widths = {
  md: "max-w-lg",
  lg: "max-w-2xl",
};

export default function Modal({
  title,
  onClose,
  children,
  size = "md",
}: ModalProps) {
  // Escape key closes the window
  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  return (
    <div
          className="modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
    >
      <div
               className={`modal-pop pixel-box max-h-[90vh] w-full ${widths[size]} overflow-y-auto p-6`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-6 flex items-start justify-between gap-4">
          <h2 className="font-pixel text-xs uppercase leading-relaxed text-sun">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="font-pixel text-xs text-hot"
          >
            X
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}