"use client";

import React from "react";

export function ContextModal({ 
  isOpen, 
  onClose, 
  onSave, 
  initialContext 
}: { 
  isOpen: boolean; 
  onClose: () => void; 
  onSave: (context: string) => void; 
  initialContext: string; 
}) {
  const [context, setContext] = React.useState(initialContext);

  React.useEffect(() => {
    setContext(initialContext);
  }, [initialContext]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">Edit Context</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl"
          >
            ×
          </button>
        </div>
        <div className="p-6">
          <textarea
            value={context}
            onChange={(e) => setContext(e.target.value)}
            placeholder="Enter context here..."
            className="w-full h-40 resize-none rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 placeholder-gray-500 outline-none"
          />
        </div>
        <div className="flex justify-end gap-3 p-6 border-t border-gray-200">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-600 hover:text-gray-800 transition"
          >
            Cancel
          </button>
          <button
            onClick={() => onSave(context)}
            className="px-6 py-2 bg-[#aa4673] text-white rounded-lg hover:bg-[#aa4673]/90 transition"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
