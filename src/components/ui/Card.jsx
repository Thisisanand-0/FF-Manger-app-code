import React from 'react';

export default function Card({ children, className = '', padding = 'p-6', ...props }) {
  return (
    <div
      className={`glass-card rounded-2xl border border-white/5 shadow-xl ${padding} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
