/**
 * Toast — lightweight notification component.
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
  success: 'bg-green-50 text-green-800 border-green-200',
  error: 'bg-red-50 text-red-800 border-red-200',
  info: 'bg-blue-50 text-blue-800 border-blue-200',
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
    setTimeout(() => onDismiss(message.id), 200);
  }, [message.id, onDismiss]);

  useEffect(() => {
    const timer = setTimeout(dismiss, 3000);
    return () => clearTimeout(timer);
  }, [dismiss]);

  return (
    <div
      role="alert"
      className={`px-4 py-3 rounded-lg border text-sm shadow-md transition-opacity duration-200 ${
        typeStyles[message.type]
      } ${visible ? 'opacity-100' : 'opacity-0'}`}
    >
      <div className="flex items-center justify-between gap-3">
        <span>{message.text}</span>
        <button
          onClick={dismiss}
          className="text-current opacity-50 hover:opacity-100"
          aria-label="关闭"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
