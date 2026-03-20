/**
 * Toast — lightweight notification component with slide-in animation.
 */

import React, { useEffect, useState, useCallback } from 'react';

export interface ToastMessage {
  id: string;
  text: string;
  type: 'success' | 'error' | 'info';
}

interface ToastProps {
  messages: ToastMessage[];
  onDismiss: (id: string) => void;
}

const typeStyles: Record<ToastMessage['type'], string> = {
  success: 'bg-emerald-50/90 text-emerald-700 border-emerald-200/60',
  error: 'bg-red-50/90 text-red-700 border-red-200/60',
  info: 'bg-indigo-50/90 text-indigo-700 border-indigo-200/60',
};

const typeIcons: Record<ToastMessage['type'], string> = {
  success: '✓',
  error: '✕',
  info: 'ℹ',
};

export default function Toast({ messages, onDismiss }: ToastProps) {
  return (
    <div className="fixed bottom-4 right-4 z-50 space-y-2">
      {messages.map((msg) => (
        <ToastItem key={msg.id} message={msg} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

function ToastItem({
  message,
  onDismiss,
}: {
  message: ToastMessage;
  onDismiss: (id: string) => void;
}) {
  const [visible, setVisible] = useState(true);

  const dismiss = useCallback(() => {
    setVisible(false);
    setTimeout(() => onDismiss(message.id), 300);
  }, [message.id, onDismiss]);

  useEffect(() => {
    const timer = setTimeout(dismiss, 3000);
    return () => clearTimeout(timer);
  }, [dismiss]);

  return (
    <div
      role="alert"
      className={`px-4 py-3 rounded-xl border backdrop-blur-xl text-sm shadow-lg
                  transition-all duration-300 ${typeStyles[message.type]}
                  ${visible ? 'animate-slide-in-right opacity-100 translate-x-0' : 'opacity-0 translate-x-4'}`}
    >
      <div className="flex items-center gap-3">
        <span className="text-base">{typeIcons[message.type]}</span>
        <span className="flex-1">{message.text}</span>
        <button
          onClick={dismiss}
          className="text-current opacity-40 hover:opacity-80 transition-opacity"
          aria-label="关闭"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
